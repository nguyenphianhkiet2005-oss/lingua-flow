import assert from "node:assert/strict";
import test from "node:test";
import { MAX_LOCAL_VIDEO_BYTES, validateLocalVideoFile } from "../src/lib/media/source.ts";

test("accepts supported video MIME types and extensions", () => {
  assert.equal(validateLocalVideoFile(new File(["video"], "lesson.webm", { type: "video/webm" })), null);
  assert.equal(validateLocalVideoFile(new File(["video"], "lesson.mp4")), null);
});

test("rejects unsupported, empty, and oversized video files", () => {
  assert.match(validateLocalVideoFile(new File(["text"], "notes.txt")) ?? "", /browser-compatible video/);
  assert.match(validateLocalVideoFile(new File([], "empty.mp4")) ?? "", /empty/);
  assert.match(validateLocalVideoFile(new File(["video"], "large.mp4"), 2) ?? "", /too large/);
  assert.equal(MAX_LOCAL_VIDEO_BYTES, 512 * 1024 * 1024);
});
