/**
 * @module examples Files from examples/guides, shown on guide pages with `:::file <path>`.
 *
 * Each guide has a small project in examples/guides/<name> that installs the
 * published packages and was run before the page was written. Pages read the
 * files directly, so the code on a page is the code in the project.
 */
import { existsSync, readFileSync } from "node:fs";
import { extname, join, relative } from "node:path";

const REPO = new URL("../../../", import.meta.url).pathname;
const EXAMPLES = join(REPO, "examples/guides");

const LANGUAGES: Record<string, string> = {
  ".ts": "ts",
  ".tsx": "tsx",
  ".mjs": "js",
  ".js": "js",
  ".json": "json",
  ".rs": "rs",
  ".toml": "toml",
  ".css": "css",
  ".html": "html",
  ".sh": "sh",
};

export interface ExampleFile {
  text: string;
  language: string;
  /** Path inside its example project, e.g. "worker/worker.ts". */
  label: string;
}

export function exampleFile(path: string): ExampleFile {
  const abs = join(REPO, path);
  if (!abs.startsWith(EXAMPLES) || !existsSync(abs))
    throw new Error(`:::file ${path}: not a file under examples/guides`);
  const label = relative(EXAMPLES, abs).split("/").slice(1).join("/");
  return {
    text: readFileSync(abs, "utf8").replace(/\n$/, ""),
    language: LANGUAGES[extname(abs)] ?? "text",
    label,
  };
}
