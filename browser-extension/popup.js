const caption = document.getElementById("caption");
chrome.runtime.sendMessage({ type: "GET_LATEST_CAPTION" }, (record) => {
  if (chrome.runtime.lastError || !record) return;
  caption.textContent = `${record.text} (${record.videoId})`;
});
document.getElementById("open").addEventListener("click", () => chrome.runtime.sendMessage({ type: "OPEN_LINGUAFLOW" }));
