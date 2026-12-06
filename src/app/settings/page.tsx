"use client";

import { useState } from "react";
import AppShell from "../components/AppShell";
import { Bell, Check, Moon, Sun } from "lucide-react";
import { initialSettings, languages, STORAGE_KEYS, type LinguaSettings } from "../lib/demoData";
import usePersistentState from "../lib/usePersistentState";

const sections = [
  ["profile", "Profile"],
  ["languages", "Languages"],
  ["subtitles", "Subtitles"],
  ["preferences", "Preferences"],
];

export default function SettingsPage() {
  const [settings, setSettings] = usePersistentState(STORAGE_KEYS.settings, initialSettings);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState("");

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
            <label>Learning language<select value={settings.learningLanguage} onChange={(event) => update("learningLanguage", event.target.value)}>{languages.map((language) => <option key={language}>{language}</option>)}</select></label>
            <label>Interface language<select value={settings.interfaceLanguage} onChange={(event) => update("interfaceLanguage", event.target.value)}>{languages.map((language) => <option key={language}>{language}</option>)}</select></label>
          </div></section>
          <section className="settings-section" id="subtitles"><h2>Subtitle preferences</h2><div className="form-grid">
            <label>Default display mode<select value={settings.subtitleMode} onChange={(event) => update("subtitleMode", event.target.value as LinguaSettings["subtitleMode"])}><option>Both</option><option>Original only</option><option>Translation only</option></select></label>
            <label>Subtitle position<select value={settings.subtitlePosition} onChange={(event) => update("subtitlePosition", event.target.value as LinguaSettings["subtitlePosition"])}><option>Top</option><option>Middle</option><option>Bottom</option></select></label>
          </div>
          <div className="range-setting"><div><label htmlFor="original-size">Original subtitle size</label><strong>{settings.originalSubtitleSize} px</strong></div><input id="original-size" type="range" min="16" max="36" value={settings.originalSubtitleSize} onChange={(event) => update("originalSubtitleSize", Number(event.target.value))}/></div>
          <div className="range-setting"><div><label htmlFor="translation-size">Translation subtitle size</label><strong>{settings.translationSubtitleSize} px</strong></div><input id="translation-size" type="range" min="14" max="32" value={settings.translationSubtitleSize} onChange={(event) => update("translationSubtitleSize", Number(event.target.value))}/></div>
          </section>
          <section className="settings-section" id="preferences"><h2>Playback & appearance</h2>
            <div className="settings-choice-row"><div><strong>Default playback speed</strong><span>Applied in the video workspace</span></div><select aria-label="Default playback speed" value={settings.playbackSpeed} onChange={(event) => update("playbackSpeed", Number(event.target.value))}><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option></select></div>
            <div className="settings-choice-row"><div><strong>Appearance</strong><span>Choose your workspace theme</span></div><div className="theme-switch"><button className={settings.theme === "Light" ? "selected" : ""} onClick={() => update("theme", "Light")} aria-label="Use light theme"><Sun size={15}/> Light</button><button className={settings.theme === "Dark" ? "selected" : ""} onClick={() => update("theme", "Dark")} aria-label="Use dark theme"><Moon size={15}/> Dark</button></div></div>
            <div className="settings-choice-row"><div><strong>Learning reminders</strong><span>Get a gentle reminder to practice</span></div><label className="toggle-switch"><input type="checkbox" checked={settings.notifications} onChange={(event) => update("notifications", event.target.checked)}/><span><Bell size={13}/></span></label></div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
