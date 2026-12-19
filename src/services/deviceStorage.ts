// What this device keeps between visits: the access key, once the backend accepted it, and a
// copy of the last read so the app opens at once. Both go away when the backend refuses the key.
// Storage can be missing or full (private windows, old browsers): then nothing is kept.

const ACCESS_KEY_STORAGE = 'armaduki-access-key';
const LAST_READ_STORAGE = 'armaduki-last-read-v1';

/** The rows exactly as the backend sent them, so the usual parsers read them again. */
export interface SavedRead {
  players: unknown[];
  teams: unknown[];
  /** Only from a backend that knows groups (Sprint 6 on). */
  groups?: unknown[];
  /** Who played each match (1/12), so the list opens in its order before the sheet answers. */
  matchLog?: unknown[];
}

export function readAccessKey(): string {
  try {
    return localStorage.getItem(ACCESS_KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

/** An empty key forgets it. */
export function saveAccessKey(key: string): void {
  try {
    if (key) localStorage.setItem(ACCESS_KEY_STORAGE, key);
    else localStorage.removeItem(ACCESS_KEY_STORAGE);
  } catch {
    /* storage unavailable */
  }
}

export function readSavedRead(): SavedRead | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(LAST_READ_STORAGE) ?? 'null');
    if (!parsed || typeof parsed !== 'object') return null;
    const { players, teams, groups, matchLog } = parsed as Partial<SavedRead>;
    if (!Array.isArray(players) || players.length === 0) return null;
    return {
      players,
      teams: Array.isArray(teams) ? teams : [],
      ...(Array.isArray(groups) ? { groups } : {}),
      ...(Array.isArray(matchLog) ? { matchLog } : {}),
    };
  } catch {
    return null;
  }
}

export function saveRead(read: SavedRead): void {
  try {
    localStorage.setItem(LAST_READ_STORAGE, JSON.stringify(read));
  } catch {
    /* storage full or unavailable: the app just opens with a normal read next time */
  }
}

export function clearSavedRead(): void {
  try {
    localStorage.removeItem(LAST_READ_STORAGE);
  } catch {
    /* storage unavailable */
  }
}

const LANGUAGE_STORAGE = 'armaduki-lang';

/** The language picked on this device; empty when it never picked one. It outlives the key. */
export function readLanguage(): string {
  try {
    return localStorage.getItem(LANGUAGE_STORAGE) ?? '';
  } catch {
    return '';
  }
}

export function saveLanguage(lang: string): void {
  try {
    localStorage.setItem(LANGUAGE_STORAGE, lang);
  } catch {
    /* storage unavailable: the choice lasts for this visit */
  }
}

// Until 18/12 the eye (privacy mode) was kept here too ('armaduki-privacy'). It went away: the app
// is either the demo, with nothing real to hide, or hers.

// For the visit only (sessionStorage): a new tab starts without them.
const CODE_REFUSED_STORAGE = 'armaduki-code-refused';
const DEMO_NOTE_STORAGE = 'armaduki-demo-note-hidden';

function readSession(name: string): string | null {
  try {
    return sessionStorage.getItem(name);
  } catch {
    return null;
  }
}

function writeSession(name: string, value: string | null): void {
  try {
    if (value === null) sessionStorage.removeItem(name);
    else sessionStorage.setItem(name, value);
  } catch {
    /* storage unavailable */
  }
}

/** The backend refused the code this device had (18/12): the demo opens with the penal, saying so. */
export function noteCodeRefused(): void {
  writeSession(CODE_REFUSED_STORAGE, '1');
}

/** Whether the code was just refused; asking forgets it. */
export function takeCodeRefused(): boolean {
  const refused = readSession(CODE_REFUSED_STORAGE) === '1';
  writeSession(CODE_REFUSED_STORAGE, null);
  return refused;
}

/** The demo's note was closed in this visit. */
export function readDemoNoteHidden(): boolean {
  return readSession(DEMO_NOTE_STORAGE) === '1';
}

export function hideDemoNote(): void {
  writeSession(DEMO_NOTE_STORAGE, '1');
}
