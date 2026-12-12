/**
 * Deploys the built app to one long-lived BoxLite Cloud box and prints its public URL.
 *
 *   pnpm deploy:boxlite
 *
 * Reads BOXLITE_API_KEY, BOXLITE_REST_URL and the app's own keys from the environment
 * (use `--env-file=.env.local`). Re-running updates the same box in place.
 */
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { SocketAddress } from "node:net";
import path from "node:path";
import { ApiKeyCredential, BoxliteRestOptions, JsBoxlite } from "@boxlite-ai/boxlite";

const BOX_NAME = "second-look";
const IMAGE = "node:24-slim";
const PORT = 3000;
const ROOT = process.cwd();
const STAGE = path.join(ROOT, ".deploy");
const BUNDLE = path.join(STAGE, "app.tgz");

/** Keys the running app needs. Values are read here and never printed. */
const APP_ENV = ["ANTHROPIC_API_KEY", "SANDCOVERY_API_KEY", "WELLKNOWN_API_KEY", "BILL_READER_MODEL", "LETTER_MODEL"] as const;

/** Restarts the server whenever it exits, so a redeploy is "swap files, stop the old process". */
const SUPERVISOR =
  "while true; do if [ -f /app/server.js ]; then cd /app && node server.js; fi; sleep 1; done";

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} before deploying.`);
  return value;
};

async function collect(stream: { next(): Promise<string | null> }): Promise<string> {
  let output = "";
  for (let chunk = await stream.next(); chunk !== null; chunk = await stream.next()) output += chunk;
  return output;
}

function bundle(): void {
  console.log("Building…");
  execFileSync("pnpm", ["build"], { cwd: ROOT, stdio: "inherit" });

  rmSync(STAGE, { recursive: true, force: true });
  const app = path.join(STAGE, "app");
  mkdirSync(app, { recursive: true });
  cpSync(path.join(ROOT, ".next", "standalone"), app, { recursive: true, verbatimSymlinks: true });
  cpSync(path.join(ROOT, ".next", "static"), path.join(app, ".next", "static"), { recursive: true });
  cpSync(path.join(ROOT, "sandbox-assets"), path.join(app, "sandbox-assets"), { recursive: true });
  // The Reference Data snapshot is never committed, so it travels with the deployment instead.
  for (const file of ["reference-data.json", "coding-pairs.txt"]) {
    const source = path.join(ROOT, "data", file);
    if (existsSync(source)) cpSync(source, path.join(app, "data", file));
  }
  if (existsSync(path.join(ROOT, "public"))) cpSync(path.join(ROOT, "public"), path.join(app, "public"), { recursive: true });
  rmSync(path.join(app, ".env.local"), { force: true });

  execFileSync("tar", ["-czf", BUNDLE, "-C", app, "."], { env: { ...process.env, COPYFILE_DISABLE: "1" } });
}

async function main(): Promise<void> {
  const runtime = JsBoxlite.rest(
    new BoxliteRestOptions({ url: required("BOXLITE_REST_URL"), credential: new ApiKeyCredential(required("BOXLITE_API_KEY")) }),
  );
  try {
    bundle();

    let box = await runtime.get(BOX_NAME);
    if (!box) {
      console.log("Creating the box…");
      box = await runtime.create(
        {
          image: IMAGE,
          cpus: 1,
          memoryMib: 2048,
          autoStop: 0,
          autoDelete: 0,
          detach: true,
          entrypoint: ["sh", "-c"],
          cmd: [SUPERVISOR],
          env: [
            { key: "NODE_ENV", value: "production" },
            { key: "PORT", value: String(PORT) },
            { key: "HOSTNAME", value: "0.0.0.0" },
            { key: "SANDCOVERY_TELEMETRY_DISABLED", value: "1" },
            ...APP_ENV.flatMap((key) => (process.env[key] ? [{ key, value: process.env[key] as string }] : [])),
          ],
          network: { inbound: { mode: "enabled" }, outbound: { mode: "enabled" } },
        },
        BOX_NAME,
      );
    }
    await box.start();
    console.log(`Box: ${box.id}`);

    console.log("Uploading…");
    await box.copyIn(BUNDLE, "/workspace/app.tgz");
    const swap = await box.exec("sh", [
      "-c",
      "set -e; rm -rf /app-next /app-old; mkdir /app-next; tar -xzf /workspace/app.tgz -C /app-next; " +
        "if [ -d /app ]; then mv /app /app-old; fi; mv /app-next /app; rm -rf /app-old /workspace/app.tgz; " +
        // The slim image has no pkill or ps, so find the server by its executable; the supervisor restarts it.
        'NODE=$(readlink -f "$(command -v node)"); for d in /proc/[0-9]*; do ' +
        'if [ "$(readlink -f "$d/exe" 2>/dev/null)" = "$NODE" ]; then kill "${d#/proc/}" 2>/dev/null || true; fi; done; echo swapped',
    ]);
    const [stdout, stderr, result] = await Promise.all([swap.stdout().then(collect), swap.stderr().then(collect), swap.wait()]);
    if (result.exitCode !== 0) throw new Error(`Swap failed: ${stderr || stdout}`);

    const tunnel = await box.network.tunnel(new SocketAddress({ address: "127.0.0.1", port: PORT }));
    console.log(`Public URL: ${tunnel.uri()}`);
  } finally {
    runtime.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
