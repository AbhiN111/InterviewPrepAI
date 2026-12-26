import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
if (Number(process.versions.node.split(".")[0]) < 24)
  throw Error("Use Node.js 24 or later.");
if (!existsSync("server/.env")) {
  const config = readFileSync("server/.env.example", "utf8").replace(
    "GENERATE_ON_SETUP",
    randomBytes(48).toString("hex"),
  );
  writeFileSync("server/.env", config, { flag: "wx", mode: 0o600 });
  console.log(
    "Created private server/.env for local MongoDB. Practice mode is ready without an AI key.",
  );
} else console.log("Keeping your existing server/.env.");
