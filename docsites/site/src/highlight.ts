/**
 * @module highlight Build-time syntax highlighting with Prism. Pages ship
 * pre-tokenised HTML (`<span class="token keyword">`) and site.css colors the
 * tokens from Void DS roles, so no highlighter runs in the browser.
 */
import Prism from "prismjs";
import loadLanguages from "prismjs/components/index.js";

loadLanguages([
  "typescript",
  "tsx",
  "json",
  "bash",
  "sql",
  "rust",
  "toml",
  "css",
]);

const ALIASES: Record<string, string> = {
  ts: "typescript",
  typescript: "typescript",
  tsx: "tsx",
  js: "javascript",
  javascript: "javascript",
  mjs: "javascript",
  json: "json",
  sh: "bash",
  shell: "bash",
  bash: "bash",
  sql: "sql",
  rs: "rust",
  rust: "rust",
  toml: "toml",
  css: "css",
  html: "markup",
  xml: "markup",
};

/** Human label shown on the block. */
export const LABELS: Record<string, string> = {
  ts: "TypeScript",
  tsx: "TSX",
  js: "JavaScript",
  json: "JSON",
  sh: "Shell",
  bash: "Shell",
  sql: "SQL",
  html: "HTML",
  rs: "Rust",
  toml: "TOML",
  css: "CSS",
  text: "Text",
};

/** Highlighted HTML for `code`, or null when the language is unknown or plain text. */
export function highlight(code: string, language?: string): string | null {
  const id = language ? ALIASES[language] : undefined;
  const grammar = id ? Prism.languages[id] : undefined;
  if (!id || !grammar) return null;
  return Prism.highlight(code, grammar, id);
}
