import {
  Worker,
  isMainThread,
  parentPort,
  workerData,
} from "node:worker_threads";
import { getQuickJS } from "quickjs-emscripten";

type Run = {
  stdout: string;
  stderr: string;
  statusId: number;
  runtimeMs: number;
  timedOut: boolean;
};
function failed(message: string, statusId = 11, runtimeMs = 0): Run {
  return {
    stdout: "",
    stderr: message,
    statusId,
    runtimeMs,
    timedOut: statusId === 5,
  };
}

// The worker loads only this fixed module. User source is data for the WASM guest.
// Do not expose Node globals, host functions, module loaders or filesystem APIs.
async function evaluateGuest(source: string): Promise<Run> {
  const engine = await getQuickJS();
  const vm = engine.newContext();
  const start = performance.now();
  const elapsed = () => Math.round(performance.now() - start);
  let expired = false;
  try {
    vm.runtime.setMemoryLimit(16 * 1024 * 1024);
    vm.runtime.setMaxStackSize(512 * 1024);
    vm.runtime.setInterruptHandler(
      () => (expired ||= performance.now() - start > 3000),
    );
    // Keep serialization inside QuickJS, including for user objects with custom toJSON.
    const init = vm.evalCode(`(()=>{
    let out="";
    const repr=x=>typeof x==="string"?x:(JSON.stringify(x)??String(x))
    function write(...args){
      if(out.length>=12000)return
      out+=(args.map(repr).join(" ")+"\\n").slice(0,12000-out.length)
    }
    globalThis.console=Object.freeze({log:write,info:write,warn:write,error:write})
    return ()=>out
  })()`);
    if (init.error) {
      init.error.dispose();
      return failed("Could not initialize JavaScript.");
    }
    const read = init.value;
    try {
      const result = vm.evalCode(source, "solution.js", { type: "global" });
      if (result.error) {
        const handle = result.error;
        try {
          if (expired) return failed("Execution timed out.", 5, elapsed());
          const label =
            vm.typeof(handle) === "object" && !vm.eq(handle, vm.null)
              ? handle.consume((h) => {
                  const n = vm.getProp(h, "name");
                  const m = vm.getProp(h, "message");
                  try {
                    return vm.getString(n) + ": " + vm.getString(m);
                  } finally {
                    n.dispose();
                    m.dispose();
                  }
                })
              : handle.consume((h) => vm.getString(h));
          return failed(
            label.slice(0, 600),
            label.startsWith("SyntaxError:") ? 6 : 11,
            elapsed(),
          );
        } finally {
          if (handle.alive) handle.dispose();
        }
      }
      result.value.dispose();
      const output = vm.callFunction(read, vm.undefined);
      if (output.error) {
        output.error.dispose();
        return failed("Could not capture output.");
      }
      const stdout = output.value.consume((h) => vm.getString(h));
      return {
        stdout,
        stderr: "",
        runtimeMs: elapsed(),
        statusId: 3,
        timedOut: false,
      };
    } finally {
      read.dispose();
    }
  } finally {
    vm.dispose();
  }
}
if (!isMainThread && workerData?.kind === "prep-quickjs" && parentPort) {
  const channel = parentPort;
  evaluateGuest(workerData.source).then(
    (run) => channel.postMessage(run),
    () =>
      channel.postMessage(
        failed("The program exceeded a sandbox limit or failed to run."),
      ),
  );
}
let active = 0;
export async function runLocalJavaScript(source: string): Promise<Run> {
  if (active >= 2)
    return failed("Two JavaScript runs are active. Try again shortly.");
  active++;
  try {
    return await new Promise<Run>((resolve) => {
      const worker = new Worker(__filename, {
        env: {},
        execArgv: [],
        workerData: { kind: "prep-quickjs", source },
        resourceLimits: {
          maxOldGenerationSizeMb: 64,
          maxYoungGenerationSizeMb: 16,
          stackSizeMb: 4,
        },
      });
      let settled = false;
      const timer = setTimeout(
        () => finish(failed("Execution timed out.", 5, 3000)),
        5500,
      );
      function finish(run: Run) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        void worker.terminate();
        resolve(run);
      }
      worker.once("message", finish);
      worker.once("error", () =>
        finish(
          failed("Unable to start QuickJS. Check the server installation."),
        ),
      );
      worker.once("exit", () =>
        finish(failed("The JavaScript sandbox stopped.")),
      );
    });
  } finally {
    active--;
  }
}
