"use client";

import type { ReactNode } from "react";
import Sidebar from "./Sidebar";
import { initialSettings, STORAGE_KEYS } from "../lib/demoData";
import usePersistentState from "../lib/usePersistentState";

export default function AppShell({ children }: { children: ReactNode }) {
  const [settings] = usePersistentState(STORAGE_KEYS.settings, initialSettings);
  return (
    <div className="product-shell" data-theme={settings.theme.toLowerCase()}>
      <Sidebar />
      <main className="product-main">{children}</main>
    </div>
  );
}
