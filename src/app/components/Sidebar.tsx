"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Clock3,
  LayoutDashboard,
  Library,
  PlaySquare,
  RotateCcw,
  Settings,
  Sparkles,
} from "lucide-react";
import { initialSettings, STORAGE_KEYS } from "../lib/demoData";
import usePersistentState from "../lib/usePersistentState";

const items = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/learn", label: "Learn", icon: PlaySquare },
  { href: "/vocabulary", label: "Vocabulary", icon: Library },
  { href: "/review", label: "Review", icon: RotateCcw },
  { href: "/history", label: "Learning History", icon: Clock3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [settings] = usePersistentState(STORAGE_KEYS.settings, initialSettings);
  return (
    <aside className="app-sidebar">
      <Link className="sidebar-brand" href="/dashboard">
        <span className="sidebar-logo"><Sparkles size={18} /></span>
        <span>LinguaFlow</span>
      </Link>
      <nav className="sidebar-nav" aria-label="Application navigation">
        {items.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link key={item.href} className={active ? "sidebar-link active" : "sidebar-link"} href={item.href} aria-label={item.label} title={item.label}>
              <Icon size={18} strokeWidth={1.8} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="sidebar-profile">
        <div className="profile-avatar">{settings.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</div>
        <div>
          <strong>{settings.name}</strong>
          <span>Free plan</span>
        </div>
        <Settings size={16} />
      </div>
    </aside>
  );
}
