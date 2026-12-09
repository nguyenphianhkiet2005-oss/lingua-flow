(function exposeCaptionParser(global) {
  function readVisibleCaptionText(root) {
    const segments = Array.from(root.querySelectorAll?.(".ytp-caption-segment") ?? []);
    return segments.map((segment) => segment.textContent?.replace(/\s+/g, " ").trim() ?? "").filter(Boolean).join(" ").trim();
  }
  global.LinguaFlowCaptionParser = { readVisibleCaptionText };
  if (typeof module !== "undefined") module.exports = { readVisibleCaptionText };
})(typeof globalThis !== "undefined" ? globalThis : window);
