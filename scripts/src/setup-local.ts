/**
 * One-command local bootstrap:
 *   pnpm setup:local
 *
 * Copies .env.example → .env (if missing), waits for Postgres, pushes schema, seeds demo data.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadWorkspaceEnv } from "./load-env.js";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function run(command: string, args: string[], env?: NodeJS.ProcessEnv) {
  const result = spawnSync(command, args, {
    cwd: repoRoot,
    stdio: "inherit",
    env: env ?? process.env,
    shell: false,
  });
  if (result.status !== 0) {
    throw new Error(`Command failed (${result.status}): ${command} ${args.join(" ")}`);
  }
}

function ensureEnvFile() {
  const envPath = path.join(repoRoot, ".env");
  const examplePath = path.join(repoRoot, ".env.example");
  if (!fs.existsSync(envPath)) {
    if (!fs.existsSync(examplePath)) {
      throw new Error("Missing .env.example — cannot create .env");
    }
    fs.copyFileSync(examplePath, envPath);
    console.log("Created .env from .env.example");
  } else {
    console.log(".env already exists — leaving it unchanged");
  }
}

async function waitForPostgres(databaseUrl: string, attempts = 45) {
  const { default: pg } = await import("pg");
  for (let i = 1; i <= attempts; i++) {
    const client = new pg.Client({ connectionString: databaseUrl });
    try {
      await client.connect();
      await client.query("select 1");
      await client.end();
      console.log("Postgres is ready");
      return;
    } catch {
      try {
        await client.end();
      } catch {
        // ignore
      }
      if (i === attempts) {
        throw new Error("Timed out waiting for Postgres. Is docker compose running?");
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}

async function main() {
  ensureEnvFile();
  loadWorkspaceEnv(repoRoot);

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL missing after loading .env");
  }

  console.log("Starting Postgres via docker compose…");
  const dockerProbe = spawnSync("docker", ["info"], { stdio: "ignore" });
  if (dockerProbe.status === 0) {
    run("docker", ["compose", "up", "-d"]);
  } else {
    console.log("docker unavailable without elevation — retrying with sudo…");
    run("sudo", ["docker", "compose", "up", "-d"]);
  }

  await waitForPostgres(databaseUrl);

  console.log("Pushing database schema…");
  run("pnpm", ["--filter", "@workspace/db", "run", "push-force"], {
    ...process.env,
    DATABASE_URL: databaseUrl,
  });

  console.log("Seeding demo data…");
  run("pnpm", ["--filter", "@workspace/scripts", "run", "seed"], {
    ...process.env,
    DATABASE_URL: databaseUrl,
  });

  console.log("");
  console.log("Local setup complete.");
  console.log("Next:");
  console.log("  pnpm dev:api    # API on http://localhost:3000");
  console.log("  pnpm dev:web    # Web on http://localhost:5173");
  console.log("");
  console.log("Demo logins (password: demo1234): commissioner, alice, bob, carol");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
