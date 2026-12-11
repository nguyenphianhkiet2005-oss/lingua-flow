const caption = document.getElementById("caption");
const status = document.getElementById("status");
const enabled = document.getElementById("enabled");
const mode = document.getElementById("mode");
const install = document.getElementById("install");

function render(result) {
  enabled.checked = result?.enabled !== false;
  mode.value = result?.subtitleMode || "bilingual";
  const modelStatus = result?.translationStatus === "ready" ? "Local translation ready" : result?.translationStatus === "downloading" ? "Installing local translation pack…" : result?.translationError ? `Translation unavailable: ${result.translationError}` : "Local translation pack not installed";
  document.getElementById("model").textContent = modelStatus;
  install.disabled = result?.translationStatus === "downloading";
  const latestStatus = result?.status;
  status.textContent = !enabled.checked ? "Disabled" : latestStatus?.available ? `Visible captions available · ${latestStatus.playbackState}` : "No visible caption currently rendered";
  const record = result?.latestCaption;
  caption.textContent = record ? `${record.text} · ${Number(record.currentTime ?? 0).toFixed(1)}s` : "No visible caption captured.";
}

function refresh() { chrome.runtime.sendMessage({ type: "GET_STATUS" }, (result) => { if (!chrome.runtime.lastError) render(result); }); }
enabled.addEventListener("change", () => chrome.runtime.sendMessage({ type: "SET_ENABLED", enabled: enabled.checked }, refresh));
mode.addEventListener("change", () => chrome.runtime.sendMessage({ type: "SET_SUBTITLE_MODE", subtitleMode: mode.value }, refresh));
document.getElementById("open").addEventListener("click", () => {
  status.textContent = "Opening panel on the active YouTube tab...";
  chrome.runtime.sendMessage({ type: "OPEN_PANEL" }, (result) => {
    if (chrome.runtime.lastError || !result?.ok) {
      status.textContent = result?.error || chrome.runtime.lastError?.message || "Could not open the learning panel.";
      return;
    }
    window.close();
  });
});
document.getElementById("website").addEventListener("click", () => chrome.runtime.sendMessage({ type: "OPEN_LINGUAFLOW" }));
document.getElementById("refresh").addEventListener("click", refresh);
install.addEventListener("click", () => {
  install.disabled = true;
  document.getElementById("model").textContent = "Installing local translation pack…";
  chrome.runtime.sendMessage({ type: "INSTALL_TRANSLATION" }, (result) => {
    if (chrome.runtime.lastError || !result?.ok) document.getElementById("model").textContent = result?.error || chrome.runtime.lastError?.message || "Local translation installation failed.";
    refresh();
  });
});
refresh();
