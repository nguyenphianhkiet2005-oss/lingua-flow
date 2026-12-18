import type { YouTubePlaylistEntry } from "./source";

export const PLAYLIST_SESSION_KEY = "linguaflow:playlist-session";

export type PlaylistSession = {
  playlistId: string;
  entries: YouTubePlaylistEntry[];
  total: number;
  selectedIndex: number;
  openedLessonId?: string;
};

export function readPlaylistSession(value: unknown): PlaylistSession | null {
  if (!value || typeof value !== "object") return null;
  const session = value as Partial<PlaylistSession>;
  if (typeof session.playlistId !== "string" || !/^[A-Za-z0-9_-]{2,80}$/.test(session.playlistId)
    || typeof session.total !== "number" || !Number.isSafeInteger(session.total) || session.total < 1
    || !Array.isArray(session.entries) || !session.entries.length || session.entries.length > session.total
    || typeof session.selectedIndex !== "number") return null;
  let lastIndex = -1;
  for (const entry of session.entries) {
    if (!entry || typeof entry.id !== "string" || !/^[a-zA-Z0-9_-]{11}$/.test(entry.id)
      || !Number.isSafeInteger(entry.index) || entry.index <= lastIndex || entry.index >= session.total) return null;
    lastIndex = entry.index;
  }
  if (!session.entries.some(entry => entry.index === session.selectedIndex)) return null;
  if (session.openedLessonId !== undefined && typeof session.openedLessonId !== "string") return null;
  return session as PlaylistSession;
}

export function selectPlaylistEntry(session: PlaylistSession, index: number): PlaylistSession {
  if (index === session.selectedIndex || !session.entries.some(entry => entry.index === index)) return session;
  return { ...session, selectedIndex: index, openedLessonId: undefined };
}

export function adjacentPlaylistEntry(session: PlaylistSession, direction: -1 | 1): YouTubePlaylistEntry | undefined {
  const position = session.entries.findIndex(entry => entry.index === session.selectedIndex);
  return position < 0 ? undefined : session.entries[position + direction];
}

export function matchesPlaylistLesson(session: PlaylistSession, lessonId: string | undefined, videoId: string | undefined): boolean {
  return !!lessonId && !!videoId && session.openedLessonId === lessonId &&
    session.entries.some(entry => entry.index === session.selectedIndex && entry.id === videoId);
}
