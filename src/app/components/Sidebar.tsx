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
  GraduationCap,
  CalendarDays,
  Brain,
  Moon,
  Sun,
  Eye,
} from "lucide-react";
import { useAuthenticatedUser } from "./authenticated-user-provider";
import CatMascot from "./CatMascot";
import { initialSettings, STORAGE_KEYS } from "../lib/demoData";
import usePersistentState from "../lib/usePersistentState";

const items = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/academy", label: "Academy", icon: GraduationCap },
  { href: "/preview", label: "Founder Preview", icon: Eye },
  { href: "/daily", label: "Daily Knowledge", icon: CalendarDays },
  { href: "/teacher", label: "Personal Teacher", icon: Brain },
  { href: "/learn", label: "Learn", icon: PlaySquare },
  { href: "/vocabulary", label: "Vocabulary", icon: Library },
  { href: "/review", label: "Review", icon: RotateCcw },
  { href: "/history", label: "Learning History", icon: Clock3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();
  const user = useAuthenticatedUser();
  const [settings, setSettings] = usePersistentState(STORAGE_KEYS.settings, initialSettings);
  const displayName = user?.name ?? "Guest learner";
  const initials = displayName.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();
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
      <div className="sidebar-encouragement"><CatMascot size="small" mood="learn" /><span>Small steps,<br /><strong>big progress.</strong></span></div>
      <button className="sidebar-theme-toggle" type="button" onClick={() => setSettings((current) => ({...current, theme: current.theme === "Dark" ? "Light" : "Dark"}))} aria-label={`Switch to ${settings.theme === "Dark" ? "light" : "dark"} mode`} title="Toggle theme">
        {settings.theme === "Dark" ? <Sun size={16} /> : <Moon size={16} />}<span>{settings.theme === "Dark" ? "Light mode" : "Dark mode"}</span>
      </button>
      <div className="sidebar-profile">
        <div className="profile-avatar">{initials}</div>
        <div>
          <strong>{displayName}</strong>
          <span>{user?.email || "Progress saved on this device"}</span>
        </div>
      </div>
    </aside>
  );
}
