"use client";

import { useEffect, useState } from "react";
import AppShell from "../components/AppShell";
import { Bell, Check, Moon, Sun } from "lucide-react";
import { initialDailyGoal, initialHistory, initialSavedSentences, initialSettings, initialVocabulary, languages, STORAGE_KEYS, type LinguaSettings, type PracticeResult, type ReviewEvent, type DailyGoalSettings } from "../lib/demoData";
import usePersistentState, { replaceImportedState } from "../lib/usePersistentState";
import { createDataExport, parseDataImport } from "../lib/dataTransfer";
import { collectPortableLessons, restorePortableLessons } from "../lib/lessonBackupStorage";
import { LANGUAGE_PACKS, readLanguagePackState, type InstalledLanguagePack } from "@/lib/ai/language-packs";
import { removeLocalTranslationPack } from "@/lib/ai/local-translation";

const sections = [
  ["profile", "Profile"],
  ["languages", "Languages"],
  ["subtitles", "Subtitles"],
  ["preferences", "Preferences"],
  ["data", "Data management"],
];

export default function SettingsPage() {
  const [settings, setSettings] = usePersistentState(STORAGE_KEYS.settings, initialSettings);
  const [vocabulary] = usePersistentState(STORAGE_KEYS.vocabulary, initialVocabulary);
  const [history] = usePersistentState(STORAGE_KEYS.history, initialHistory);
  const [reviewEvents] = usePersistentState<ReviewEvent[]>(STORAGE_KEYS.reviewEvents, []);
  const [savedSentences] = usePersistentState(STORAGE_KEYS.savedSentences, initialSavedSentences);
  const [practiceResults] = usePersistentState<PracticeResult[]>(STORAGE_KEYS.practiceResults, []);
  const [dailyGoal] = usePersistentState<DailyGoalSettings>(STORAGE_KEYS.dailyGoal, initialDailyGoal);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState("");
  const [dataMessage, setDataMessage] = useState("");
  const [dataBusy, setDataBusy] = useState(false);
  const [dataError, setDataError] = useState(false);
  const [translationPackStates, setTranslationPackStates] = useState<InstalledLanguagePack[]>([]);

  useEffect(() => {
    void Promise.all(LANGUAGE_PACKS.map((pack) => readLanguagePackState(pack.packId))).then((states) => setTranslationPackStates(states.filter((state): state is InstalledLanguagePack => !!state))).catch(() => undefined);
  }, []);

  async function removeTranslationPack() {
    if (!window.confirm("Remove all locally cached translation packs and their cached translations? Saved learning data stays.")) return;
    await removeLocalTranslationPack();
    setTranslationPackStates([]);
    setDataMessage("Local translation packs removed. Existing lessons and original subtitles were kept.");
  }

  function update<K extends keyof LinguaSettings>(key: K, value: LinguaSettings[K]) {
    setSettings((current) => ({...current, [key]: value}));
    setSaved(false);
  }

  function saveSettings() {
    if (!settings.name.trim()) {
      setFormError("Please enter your name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.email)) {
      setFormError("Please enter a valid email address.");
      return;
    }
    setFormError("");
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  }

  async function exportData() {
    if (dataBusy) return;
    setDataBusy(true);
    setDataError(false);
    setDataMessage("Preparing local backup…");
    try {
      const portableLessons = await collectPortableLessons();
      const payload = createDataExport(vocabulary, history, reviewEvents, savedSentences, practiceResults, settings, dailyGoal, portableLessons);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `linguaflow-export-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDataMessage(`Export downloaded with ${portableLessons.length} saved lesson transcript(s). Media files are not included.`);
    } catch (error) {
      setDataError(true);
      setDataMessage(error instanceof Error ? error.message : "Unable to read local backup data.");
    } finally {
      setDataBusy(false);
    }
  }

  async function importData(file: File) {
    if (dataBusy) return;
    setDataBusy(true);
    setDataError(false);
    setDataMessage("Checking backup…");
    try {
      const payload = parseDataImport(JSON.parse(await file.text()));
      if (!window.confirm("Replace vocabulary, saved answers, history and settings with this backup? New lesson transcripts will be added; existing lessons and media will not be overwritten. Media files are not included.")) {
        setDataMessage("Import cancelled. Existing browser data was kept.");
        return;
      }
      const result = payload.data.portableLessons
        ? await restorePortableLessons(payload.data.portableLessons)
        : undefined;
      await replaceImportedState([
        [STORAGE_KEYS.savedSentences, payload.data.savedSentences],
        [STORAGE_KEYS.vocabulary, payload.data.vocabulary],
        [STORAGE_KEYS.history, payload.data.history],
        [STORAGE_KEYS.reviewEvents, payload.data.reviewEvents],
        [STORAGE_KEYS.practiceResults, payload.data.practiceResults],
        [STORAGE_KEYS.settings, payload.data.settings],
        [STORAGE_KEYS.dailyGoal, payload.data.dailyGoal],
      ]);
      setDataMessage(result
        ? `Import complete. ${result.restored} lesson transcript(s) restored; ${result.skipped} existing lesson(s) or stored runtime(s) skipped. Media files are not included.`
        : "Import complete. This older export has no lesson transcripts; existing lessons were kept.");
    } catch (error) {
      setDataError(true);
      setDataMessage((error instanceof Error ? error.message : "Unable to import this file.") + " Import not complete. Some new transcripts may already be stored. Retry the same backup; existing lessons and media are not overwritten.");
    } finally {
      setDataBusy(false);
    }
  }

  return (
    <AppShell>
      <header className="page-header"><div><span className="page-eyebrow">ACCOUNT PREFERENCES</span><h1>Settings</h1>{formError && <p className="form-message" role="alert">{formError}</p>}</div><button className="primary-button" onClick={saveSettings}>{saved ? <><Check size={16}/> Saved</> : "Save changes"}</button></header>
      <div className="settings-layout">
        <aside className="settings-menu" aria-label="Settings sections">
          {sections.map(([id, label]) => <button key={id} onClick={() => document.getElementById(id)?.scrollIntoView({behavior: "smooth", block: "start"})}>{label}</button>)}
        </aside>
        <div className="settings-content">
          <section className="settings-section" id="profile"><h2>Profile</h2><div className="profile-edit"><div className="profile-avatar large">AN</div><div><strong>{settings.name}</strong><p>Profile details are stored in this browser.</p></div></div><div className="form-grid"><label>Name<input value={settings.name} onChange={(event) => update("name", event.target.value)} required/></label><label>Email<input value={settings.email} onChange={(event) => update("email", event.target.value)} type="email" required/></label></div></section>
          <section className="settings-section" id="languages"><h2>Language preferences</h2><p className="settings-help">Choose the languages used in your learning workspace.</p><div className="form-grid">
            <label>Native language<select value={settings.nativeLanguage} onChange={(event) => update("nativeLanguage", event.target.value)}>{languages.map((language) => <option key={language}>{language}</option>)}</select></label>
            <label>Source language<select value={settings.sourceLanguage} onChange={(event) => update("sourceLanguage", event.target.value)}>{languages.map((language) => <option key={language}>{language}</option>)}</select></label>
            <label>Target language<select value={settings.targetLanguage} onChange={(event) => update("targetLanguage", event.target.value)}>{languages.map((language) => <option key={language}>{language}</option>)}</select></label>
            <label>Explanation language<select value={settings.explanationLanguage} onChange={(event) => update("explanationLanguage", event.target.value)}>{languages.map((language) => <option key={language}>{language}</option>)}</select></label>
            <label>Interface language<select value={settings.interfaceLanguage} onChange={(event) => update("interfaceLanguage", event.target.value)}>{languages.map((language) => <option key={language}>{language}</option>)}</select></label>
          </div></section>
          <section className="settings-section" id="language-pack"><h2>Local language packs</h2><p className="settings-help">Translation runs on this device. Packs download only after you request them from a learning sentence. M2M100 is an optional comparison for English → Vietnamese, not a verified automatic translator.</p>{LANGUAGE_PACKS.map((pack) => <div className="settings-choice-row" key={pack.packId}><div><strong>{pack.sourceLanguage} → {pack.targetLanguage}</strong><span>{pack.modelId} · ~{pack.requiredDownloadMiB.toFixed(0)} MiB · {translationPackStates.find((state) => state.packId === pack.packId)?.status ?? "Not installed"}</span></div><a href={pack.modelUrl} target="_blank" rel="noreferrer">Model info</a></div>)}{translationPackStates.length > 0 && <button className="secondary-button" type="button" onClick={() => void removeTranslationPack()}>Remove all local translation packs</button>}</section>
          <section className="settings-section" id="subtitles"><h2>Subtitle preferences</h2><div className="form-grid">
            <label>Default display mode<select value={settings.subtitleMode} onChange={(event) => update("subtitleMode", event.target.value as LinguaSettings["subtitleMode"])}><option value="Original">Original</option><option value="Translated">Translated</option><option value="Bilingual">Bilingual</option><option value="Adaptive">Adaptive</option><option value="Off">Off</option><option value="Both">Both (legacy)</option><option value="Original only">Original only (legacy)</option><option value="Translation only">Translation only (legacy)</option></select></label>
            <label>Subtitle position<select value={settings.subtitlePosition} onChange={(event) => update("subtitlePosition", event.target.value as LinguaSettings["subtitlePosition"])}><option>Top</option><option>Middle</option><option>Bottom</option></select></label>
          </div>
          <div className="range-setting"><div><label htmlFor="original-size">Original subtitle size</label><strong>{settings.originalSubtitleSize} px</strong></div><input id="original-size" type="range" min="16" max="36" value={settings.originalSubtitleSize} onChange={(event) => update("originalSubtitleSize", Number(event.target.value))}/></div>
          <div className="range-setting"><div><label htmlFor="translation-size">Translation subtitle size</label><strong>{settings.translationSubtitleSize} px</strong></div><input id="translation-size" type="range" min="14" max="32" value={settings.translationSubtitleSize} onChange={(event) => update("translationSubtitleSize", Number(event.target.value))}/></div>
          </section>
          <section className="settings-section" id="data"><h2>Data management</h2><p className="settings-help">Learning data stays in this browser. Backups include saved learning data and imported lesson transcripts with their timestamps. Local media files, downloaded models and generated translation caches are not included. Keep the original media separately.</p><div className="page-actions"><button className="secondary-button" type="button" disabled={dataBusy} onClick={() => void exportData()}>Export data</button><label>Import data<input type="file" accept="application/json,.json" disabled={dataBusy} onChange={(event) => { const file = event.target.files?.[0]; if (file) void importData(file); event.currentTarget.value = ""; }} /></label></div>{dataMessage && <p className="form-message" role={dataError ? "alert" : "status"}>{dataMessage}</p>}</section>
          <section className="settings-section" id="preferences"><h2>Playback & appearance</h2>
            <div className="settings-choice-row"><div><strong>Default playback speed</strong><span>Applied in the video workspace</span></div><select aria-label="Default playback speed" value={settings.playbackSpeed} onChange={(event) => update("playbackSpeed", Number(event.target.value))}><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option></select></div>
            <div className="settings-choice-row"><div><strong>Appearance</strong><span>Choose light, dark, or follow your system preference.</span></div><div className="theme-switch"><button className={settings.theme === "Light" ? "selected" : ""} onClick={() => update("theme", "Light")} aria-label="Use light theme"><Sun size={15}/> Light</button><button className={settings.theme === "Dark" ? "selected" : ""} onClick={() => update("theme", "Dark")} aria-label="Use dark theme"><Moon size={15}/> Dark</button><button className={settings.theme === "System" ? "selected" : ""} onClick={() => update("theme", "System")} aria-label="Follow system theme">Auto</button></div></div>
            <div className="settings-choice-row"><div><strong>Learning reminders</strong><span>Get a gentle reminder to practice</span></div><label className="toggle-switch"><input type="checkbox" checked={settings.notifications} onChange={(event) => update("notifications", event.target.checked)}/><span><Bell size={13}/></span></label></div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
