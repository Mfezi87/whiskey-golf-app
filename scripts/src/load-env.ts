import fs from "node:fs";
import path from "node:path";

/** Load KEY=VALUE pairs from .env files without overriding existing process.env. */
export function loadEnvFiles(filePaths: string[]): void {
  for (const filePath of filePaths) {
    if (!fs.existsSync(filePath)) continue;
    const text = fs.readFileSync(filePath, "utf8");
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let value = line.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  }
}

/** Resolve common .env locations from the monorepo root / cwd. */
export function loadWorkspaceEnv(cwd = process.cwd()): void {
  loadEnvFiles([
    path.resolve(cwd, ".env"),
    path.resolve(cwd, "artifacts/api-server/.env"),
    path.resolve(cwd, "../.env"),
    path.resolve(cwd, "../../.env"),
  ]);
}
