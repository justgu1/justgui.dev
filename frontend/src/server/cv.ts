import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

type Cv = { bytes: Uint8Array<ArrayBuffer>; etag: string };

let files: Promise<Map<string, Cv>> | null = null;

async function load(): Promise<Map<string, Cv>> {
  const dir = path.resolve(process.cwd(), "cv");
  const found = new Map<string, Cv>();
  for (const name of await readdir(dir)) {
    const bytes = new Uint8Array(await readFile(path.join(dir, name)));
    const hash = createHash("sha256").update(bytes).digest("hex");
    found.set(name, { bytes, etag: `"${hash.slice(0, 32)}"` });
  }
  return found;
}

/** Lê os currículos uma vez e serve da memória; só os nomes da pasta existem. */
export async function findCv(name: string): Promise<Cv | undefined> {
  files ??= load().catch((error) => {
    files = null;
    throw error;
  });
  return (await files).get(name);
}
