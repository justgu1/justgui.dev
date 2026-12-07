#!/usr/bin/env node
// Aplica os limites de eslint.limits.config.js só aos arquivos alterados em relação
// à base. Base: LIMITS_BASE, ou o merge-base com origin/homolog.
import { execFileSync, spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const git = (...args) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();

let base = process.env.LIMITS_BASE;
if (!base) {
  try {
    base = git("merge-base", "HEAD", "origin/homolog");
  } catch {
    console.warn("check-limits: sem base para comparar; nada a verificar.");
    process.exit(0);
  }
}

let changed;
try {
  const top = git("rev-parse", "--show-toplevel");
  changed = git("diff", "--name-only", "--diff-filter=ACMR", base, "--", ".")
    .split("\n")
    .filter(Boolean)
    .map((file) => path.relative(root, path.join(top, file)))
    .filter(
      (file) =>
        /^(src\/.*\.(ts|tsx|astro)|scripts\/.*\.mjs)$/.test(file) &&
        !file.endsWith(".test.ts")
    );
} catch {
  // base inexistente (por exemplo, primeiro push de uma branch)
  console.warn(`check-limits: base ${base} inválida; nada a verificar.`);
  process.exit(0);
}

if (changed.length === 0) {
  console.log("check-limits: nenhum arquivo de código alterado.");
  process.exit(0);
}

console.log(
  `check-limits: ${changed.length} arquivo(s) alterado(s) desde ${base.slice(0, 7)}`
);
const result = spawnSync(
  "npx",
  [
    "eslint",
    "-c",
    "eslint.limits.config.js",
    "--max-warnings",
    "1000",
    ...changed,
  ],
  { cwd: root, stdio: "inherit", shell: process.platform === "win32" }
);
process.exit(result.status ?? 1);
