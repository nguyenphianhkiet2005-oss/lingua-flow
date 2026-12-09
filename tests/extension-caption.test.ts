import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const { readVisibleCaptionText } = require("../browser-extension/caption-parser.js") as { readVisibleCaptionText: (root: { querySelectorAll: (selector: string) => Array<{ textContent: string }> }) => string };

test("extension caption parser reads only visible YouTube caption segments", () => {
  const root = { querySelectorAll: (selector: string) => selector === ".ytp-caption-segment" ? [{ textContent: " Hello " }, { textContent: "from\nYouTube" }] : [] };
  assert.equal(readVisibleCaptionText(root), "Hello from YouTube");
});
