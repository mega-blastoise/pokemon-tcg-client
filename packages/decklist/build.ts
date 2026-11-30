/** @module build_decklist Builds the runtime-agnostic decklist entry. */
import { buildPackage } from "../../scripts/build-package";

// No runtime-specific imports: one browser-safe bundle serves Bun, Node and browsers.
await buildPackage(import.meta.dir, [{ name: "index", target: "browser" }]);
