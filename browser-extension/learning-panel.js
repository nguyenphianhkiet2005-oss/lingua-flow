(function exposeLearningPanel(global) {
  const TAB_LABELS = ["Translation", "Vocabulary", "Grammar", "Sentence Structure", "Expression", "Practice"];

  function createLearningPanel(options) {
    const host = document.createElement("div");
    host.id = "linguaflow-youtube-panel-host";
    const shadow = host.attachShadow({ mode: "closed" });
    (options.mount ?? document.body ?? document.documentElement).appendChild(host);
    const state = { enabled: true, mode: "bilingual", sourceLanguage: "English", targetLanguage: "Vietnamese", activeTab: "Translation", captions: [], activeIndex: -1, selectedIndex: -1, translation: null, translationState: "idle", connection: "disconnected" };

    const style = document.createElement("style");
    style.textContent = `
      :host { all: initial; display:block; position:relative; z-index:2147483646; flex:0 0 clamp(360px, 35vw, 440px); width:clamp(360px, 35vw, 440px); max-width:100%; max-height:calc(100vh - 96px); color:#18213d; font:14px/1.5 system-ui, sans-serif; }
      .panel { background:#fff; border:1px solid #dfe4f2; border-radius:16px; box-shadow:0 12px 36px #17213b2b; overflow:hidden; max-height:calc(100vh - 96px); display:flex; flex-direction:column; }
      header { display:flex; justify-content:space-between; align-items:center; padding:15px 17px; background:#5148c8; color:#fff; }
      header strong { font-size:16px; } header small { display:block; opacity:.8; font-size:11px; }
      button, select { font: inherit; } button { border:0; cursor:pointer; } .icon { background:transparent; color:inherit; font-size:17px; }
      .settings, .selected, .tools, .transcript { padding:13px 15px; border-top:1px solid #edf0f7; }
      .settings { display:grid; grid-template-columns:1fr 1fr; gap:9px; } select { min-width:0; border:1px solid #dfe4f2; border-radius:8px; padding:8px; color:inherit; background:#fff; }
      .status { color:#64708c; font-size:12px; margin:0 0 9px; } .status.ok { color:#16734a; }
      .transcript { overflow:auto; max-height:42vh; } .caption { width:100%; text-align:left; background:#f7f8fd; color:inherit; border-radius:9px; padding:10px; margin:5px 0; font-size:14px; }
      .caption.active { outline:2px solid #7067db; background:#eeedff; } .caption time { color:#6b7190; font-size:10px; margin-right:6px; }
      .caption:hover { background:#f0efff; } .empty { color:#68738d; padding:8px 0; }
      .selected strong { display:block; margin-bottom:6px; font-size:15px; } .translation { color:#5148c8; margin:5px 0 0; font-size:14px; }
      .tabs { display:flex; gap:5px; overflow-x:auto; padding-bottom:7px; } .tab { white-space:nowrap; border:1px solid #dfe4f2; border-radius:999px; padding:7px 10px; background:#fff; color:#4d5876; font-size:12px; } .tab.active { background:#5148c8; border-color:#5148c8; color:#fff; }
      .tool-copy { color:#66718c; margin:6px 0 0; font-size:13px; } .save { background:#5148c8; color:#fff; border-radius:8px; padding:8px 11px; margin-top:9px; } .save:disabled { opacity:.5; cursor:not-allowed; }
      @media (max-width: 1100px) { :host { width:100%; max-width:none; flex-basis:100%; } .panel { max-height:none; } .transcript { max-height:34vh; } }
    `;
    shadow.append(style);
    const root = document.createElement("div");
    root.className = "panel";
    shadow.append(root);

    function formatTime(seconds) {
      const value = Math.max(0, Number(seconds) || 0);
      return `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, "0")}`;
    }

    function escapeHtml(value) {
      return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));
    }

    function render() {
      const selected = state.captions[state.selectedIndex] || state.captions[state.activeIndex];
      const translation = selected && state.translation?.captionId === selected.id ? state.translation.text : null;
      root.innerHTML = `
        <header><div><strong>LinguaFlow</strong><small>YouTube learning panel</small></div><button class="icon" data-action="close" aria-label="Disable LinguaFlow">×</button></header>
        <div class="settings"><label>From<select data-setting="source"><option ${state.sourceLanguage === "English" ? "selected" : ""}>English</option></select></label><label>To<select data-setting="target"><option ${state.targetLanguage === "Vietnamese" ? "selected" : ""}>Vietnamese</option></select></label></div>
        <div class="transcript"><p class="status ${state.connection === "connected" ? "ok" : ""}">${state.connection === "connected" ? "Local LinguaFlow connected" : "Captions stay on this device"} · ${state.captions.length} cue${state.captions.length === 1 ? "" : "s"}</p><div class="modes"><select data-setting="mode"><option value="original" ${state.mode === "original" ? "selected" : ""}>Original</option><option value="translated" ${state.mode === "translated" ? "selected" : ""}>Translated</option><option value="bilingual" ${state.mode === "bilingual" ? "selected" : ""}>Bilingual</option><option value="off" ${state.mode === "off" ? "selected" : ""}>Off</option></select></div>${state.mode === "off" ? '<p class="empty">Subtitles are off.</p>' : state.captions.length ? state.captions.map((caption, index) => `<button class="caption ${index === state.activeIndex ? "active" : ""}" data-caption="${index}"><time>${formatTime(caption.startTime)}</time>${escapeHtml(caption.text)}</button>`).join("") : '<p class="empty">No visible captions currently rendered.</p>'}</div>
      <div class="selected"><strong>${selected ? "Selected sentence" : "Select a caption to learn"}</strong>${selected ? `<div>${escapeHtml(selected.text)}</div><p class="translation">${escapeHtml(translation || (state.translationState === "loading" ? "Translating locally…" : state.mode === "original" ? "" : "Translation unavailable until the local LinguaFlow bridge is connected."))}</p><button class="save" data-action="save" disabled>Save sentence in LinguaFlow</button>` : '<p class="empty">Click a timestamped caption above.</p>'}</div>
        <div class="tools"><div class="tabs">${TAB_LABELS.map((tab) => `<button class="tab ${tab === state.activeTab ? "active" : ""}" data-tab="${tab}">${tab}</button>`).join("")}</div><p class="tool-copy">${state.activeTab === "Translation" ? "Uses the existing local OptimaMT engine when the LinguaFlow bridge is connected." : `${state.activeTab} is available in the full LinguaFlow workspace after selecting this sentence.`}</p></div>`;
      root.querySelectorAll("[data-caption]").forEach((button) => button.addEventListener("click", () => options.onSeek(Number(button.dataset.caption))));
      root.querySelectorAll("[data-tab]").forEach((button) => button.addEventListener("click", () => { state.activeTab = button.dataset.tab; render(); }));
      root.querySelectorAll("[data-setting]").forEach((control) => control.addEventListener("change", () => { const key = control.dataset.setting; if (key === "mode") state.mode = control.value; if (key === "source") state.sourceLanguage = control.value; if (key === "target") state.targetLanguage = control.value; options.onSettings?.({ ...state }); render(); if (key === "mode" && (state.mode === "translated" || state.mode === "bilingual")) requestTranslation(); }));
      root.querySelector("[data-action=close]")?.addEventListener("click", () => options.onClose?.());
      root.querySelector("[data-action=save]")?.addEventListener("click", () => selected && options.onSave?.(selected));
    }

    function update(next) { Object.assign(state, next); render(); }
    function requestTranslation() {
      if (state.mode === "original" || state.mode === "off") return;
      const selected = state.captions[state.selectedIndex] || state.captions[state.activeIndex];
      if (!selected || state.translation?.captionId === selected.id || state.translationState === "loading") return;
      state.translationState = "loading";
      render();
      options.onTranslate?.(selected);
    }
    function setTranslation(captionId, text, error) { state.translationState = error ? "error" : "ready"; state.translation = error ? null : { captionId, text }; render(); }
    render();
    return { update, requestTranslation, setTranslation, show: () => { host.style.display = "block"; }, hide: () => { host.style.display = "none"; }, destroy: () => { host.remove(); options.onDestroy?.(); } };
  }

  function createSubtitleOverlay(options = {}) {
    const overlay = document.createElement("div");
    overlay.className = "linguaflow-youtube-subtitles";
    overlay.setAttribute("aria-live", "polite");
    const style = document.createElement("style");
    style.textContent = ".linguaflow-youtube-subtitles{position:absolute;left:5%;right:5%;bottom:72px;z-index:2147483645;pointer-events:none;text-align:center;font:600 20px/1.35 system-ui,sans-serif;text-shadow:0 2px 4px #000,0 0 8px #000;color:#fff}.linguaflow-youtube-subtitles p{margin:3px 0}.linguaflow-youtube-subtitles .translation{color:#b9f3ff;font-size:.86em}.linguaflow-youtube-subtitles.pending .translation{opacity:.72;font-style:italic}@media(max-width:700px){.linguaflow-youtube-subtitles{bottom:58px;font-size:15px}}";
    const container = options.mount ?? document.querySelector("#movie_player") ?? document.querySelector(".html5-video-player");
    if (!container) return null;
    if (getComputedStyle(container).position === "static") container.style.position = "relative";
    container.append(style, overlay);
    function escape(value) { return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character])); }
    function update(next = {}) {
      if (next.mode === "off" || !next.original) { overlay.innerHTML = ""; overlay.classList.remove("pending"); return; }
      const translated = next.translation ? `<p class="translation">${escape(next.translation)}</p>` : next.mode === "translated" || next.mode === "bilingual" ? `<p class="translation">${next.pending ? "Translating locally…" : ""}</p>` : "";
      overlay.innerHTML = `<p>${escape(next.original)}</p>${translated}`;
      overlay.classList.toggle("pending", Boolean(next.pending));
    }
    return { update, destroy: () => { overlay.remove(); style.remove(); } };
  }

  global.LinguaFlowLearningPanel = { createLearningPanel, createSubtitleOverlay };
  if (typeof module !== "undefined") module.exports = { createLearningPanel, createSubtitleOverlay };
})(typeof globalThis !== "undefined" ? globalThis : window);
