"use client";

import type { ReactNode } from "react";
import Sidebar from "./Sidebar";
import { useTheme } from "./ThemeProvider";

export default function AppShell({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <div className="product-shell" data-theme={theme}>
      <Sidebar />
      <main className="product-main">{children}</main>
    </div>
  );
}
