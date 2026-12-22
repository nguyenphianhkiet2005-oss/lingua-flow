"use client";

import Link from "next/link";
import { useRef } from "react";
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
  Ellipsis,
} from "lucide-react";
import { useAuthenticatedUser } from "./authenticated-user-provider";
import CatMascot from "./CatMascot";
import { initialSettings, STORAGE_KEYS } from "../lib/demoData";
import usePersistentState from "../lib/usePersistentState";

const mobilePrimary = [
  { href: "/learn", label: "Học", icon: PlaySquare },
  { href: "/vocabulary", label: "Từ vựng", icon: Library },
  { href: "/review", label: "Ôn tập", icon: RotateCcw },
];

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
  const mobileMore = useRef<HTMLDetailsElement>(null);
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
          const active = pathname === item.href || (item.href === "/learn" && pathname.startsWith("/learn/"));
          return (
            <Link key={item.href} className={active ? "sidebar-link active" : "sidebar-link"} href={item.href} aria-label={item.label} aria-current={active ? "page" : undefined} title={item.label}>
              <Icon size={18} strokeWidth={1.8} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <nav className="mobile-learning-nav" aria-label="Điều hướng học tập">
        {mobilePrimary.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href === "/learn" && pathname.startsWith("/learn/"));
          return <Link key={href} href={href} aria-current={active ? "page" : undefined} onClick={() => { if (mobileMore.current) mobileMore.current.open = false; }}><Icon size={21} aria-hidden="true" /><span>{label}</span></Link>;
        })}
        <details className="mobile-more" ref={mobileMore} onKeyDown={event => {
          if (event.key === "Escape" && mobileMore.current?.open) {
            mobileMore.current.open = false;
            mobileMore.current.querySelector("summary")?.focus();
          }
        }}>
          <summary><Ellipsis size={21} aria-hidden="true" /><span>Thêm</span></summary>
          <div className="mobile-more-panel">
            {items.filter(item => !mobilePrimary.some(primary => primary.href === item.href)).map(({ href, label, icon: Icon }) =>
              <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} onClick={() => { if (mobileMore.current) mobileMore.current.open = false; }}><Icon size={20} aria-hidden="true" />{label}</Link>)}
            <button type="button" onClick={() => setSettings(current => ({...current, theme: current.theme === "Dark" ? "Light" : "Dark"}))}>{settings.theme === "Dark" ? <Sun size={20} /> : <Moon size={20} />}{settings.theme === "Dark" ? "Giao diện sáng" : "Giao diện tối"}</button>
          </div>
        </details>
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
