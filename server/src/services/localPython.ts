import { readFile } from "node:fs/promises";
import {
  Worker,
  isMainThread,
  parentPort,
  workerData,
} from "node:worker_threads";

type Run = {
  stdout: string;
  stderr: string;
  statusId: number;
  runtimeMs: number;
  timedOut: boolean;
};
function failed(stderr: string, statusId = 11, runtimeMs = 0): Run {
  return { stdout: "", stderr, statusId, runtimeMs, timedOut: statusId === 5 };
}

// Worker heap limits do not cover WebAssembly linear memory. Set a maximum
// in the pinned Python 3.12.0 module before compiling it. The package on disk
// remains untouched. Reject different memory layouts instead of running uncapped.
async function compilePython(): Promise<WebAssembly.Module> {
  const wasm = await readFile(
    require.resolve("@antonz/python-wasi/dist/python.wasm"),
  );
  // WebAssembly section 5, payload size 4, one memory without a max, 160 pages.
  const header = Buffer.from([5, 4, 1, 0, 0xa0, 1]);
  const offset = 14123;
  if (!wasm.subarray(offset, offset + header.length).equals(header))
    throw new Error("Unexpected Python WASM build");
  // Same minimum, with a limit of 1024 x 64 KiB = 64 MiB.
  const bounded = Buffer.concat([
    wasm.subarray(0, offset),
    Buffer.from([5, 6, 1, 1, 0xa0, 1, 0x80, 8]),
    wasm.subarray(offset + header.length),
  ]);
  return WebAssembly.compile(bounded);
}

async function evaluate(
  module: WebAssembly.Module,
  source: string,
): Promise<Run> {
  const { WASI, ConsoleStdout, File, OpenFile } =
    await import("@bjorn3/browser_wasi_shim");
  const out = new Uint8Array(12000),
    err = new Uint8Array(12000);
  let written = 0,
    errors = 0;
  function append(target: Uint8Array, offset: number, chunk: Uint8Array) {
    if (chunk.length > target.length - offset)
      throw new RangeError("Output limit");
    target.set(chunk, offset);
    return offset + chunk.length;
  }
  // No environment variables, preopened directories, network or host bindings.
  // Input is a script. Interactive stdin is empty. Output is bounded in bytes.
  const wasi = new WASI(
    ["python", "-I", "-B", "-u", "-c", source],
    [],
    [
      new OpenFile(new File(new Uint8Array())),
      new ConsoleStdout((data) => {
        written = append(out, written, data);
      }),
      new ConsoleStdout((data) => {
        errors = append(err, errors, data);
      }),
    ],
    { debug: false },
  );
  const guest = await WebAssembly.instantiate(module, {
    wasi_snapshot_preview1: wasi.wasiImport,
  });
  parentPort!.postMessage("ready");
  const start = performance.now();
  try {
    const exit = wasi.start(guest as Parameters<typeof wasi.start>[0]);
    const runtimeMs = Math.round(performance.now() - start);
    const stdout = new TextDecoder().decode(out.subarray(0, written));
    const stderr = new TextDecoder().decode(err.subarray(0, errors));
    const syntax = /(SyntaxError|IndentationError|TabError):/.test(stderr);
    if (exit !== 0)
      return failed(
        stderr || "Python exited with code " + exit,
        syntax ? 6 : 11,
        runtimeMs,
      );
    return {
      statusId: 3,
      stdout: stdout + stderr,
      stderr: "",
      runtimeMs,
      timedOut: false,
    };
  } catch (e) {
    return failed(
      e instanceof RangeError && e.message === "Output limit"
        ? "Python output exceeds 12,000 bytes."
        : "Python stopped at a sandbox or memory limit.",
    );
  }
}
if (!isMainThread && workerData?.kind === "prep-python" && parentPort) {
  const channel = parentPort;
  evaluate(workerData.module, workerData.source).then(
    (result) => channel.postMessage(result),
    () =>
      channel.postMessage(
        failed("Python could not start. Check the server dependencies."),
      ),
  );
}
let compiled: Promise<WebAssembly.Module> | undefined;
let active = 0;
export async function runLocalPython(source: string): Promise<Run> {
  if (source.includes("\u0000"))
    return failed("Python source contains a null character.", 6);
  if (active >= 2)
    return failed("Two Python runs are active. Try again shortly.");
  active++;
  try {
    const module = await (compiled ??= compilePython());
    return await new Promise<Run>((resolve) => {
      const worker = new Worker(__filename, {
        env: {},
        execArgv: [],
        resourceLimits: {
          maxOldGenerationSizeMb: 64,
          maxYoungGenerationSizeMb: 16,
          stackSizeMb: 4,
        },
        workerData: { kind: "prep-python", source, module },
      });
      let finished = false;
      let timer = setTimeout(
        () => finish(failed("Python startup timed out.")),
        12000,
      );
      function finish(result: Run) {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        void worker.terminate();
        resolve(result);
      }
      worker.on("message", (msg: Run | "ready") => {
        if (finished) return;
        if (msg === "ready") {
          clearTimeout(timer);
          timer = setTimeout(
            () => finish(failed("Execution timed out.", 5, 3000)),
            3000,
          );
        } else finish(msg);
      });
      worker.once("error", () =>
        finish(failed("Python worker error. Check the server installation.")),
      );
      worker.once("exit", () => finish(failed("Python worker stopped.")));
    });
  } catch {
    compiled = undefined;
    return failed(
      "Cannot load local Python. Install the pinned Python WASI dependencies and restart.",
    );
  } finally {
    active--;
  }
}
