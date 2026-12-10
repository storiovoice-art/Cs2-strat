// Darstellung: Akzentfarbe, Hintergrund, Chip-Farben und Layout.
// Eigener Speicherbereich – unabhängig von Strategien/Team und nicht Teil von Export/Import.
// Alle Werte landen als zentrale CSS-Variablen bzw. Klassen auf <html> und wirken sofort überall.
import { Preferences } from '@capacitor/preferences';
import { CATEGORIES, type ItemCategory } from './data/items';
import { ROLES } from './mentions';
import { getMembers, subscribe } from './store';

const KEY = 'strat-planner-appearance';

export type Background = 'dark' | 'amoled';
export type FontSize = 'small' | 'normal' | 'large';
export type Density = 'compact' | 'normal' | 'comfy';
export type Radius = 'square' | 'medium' | 'round';
export type MenuSide = 'left' | 'right';

export interface Appearance {
  accent: string;
  background: Background;
  coloredItems: boolean;
  coloredPlayers: boolean;
  chipIcons: boolean;
  /** Nur geänderte Kategoriefarben; sonst gelten die Standardwerte. */
  catColors: Partial<Record<ItemCategory, string>>;
  /** Nur geänderte Spielerfarben. Schlüssel: "role:player1" oder "member:<id>". */
  playerColors: Record<string, string>;
  fontSize: FontSize;
  density: Density;
  radius: Radius;
  menuSide: MenuSide;
}

export const DEFAULT_ACCENT = '#ff7a3d';

export const ACCENT_PRESETS: { name: string; color: string }[] = [
  { name: 'Orange', color: DEFAULT_ACCENT },
  { name: 'Blau', color: '#4c8dff' },
  { name: 'Türkis', color: '#22c7b8' },
  { name: 'Grün', color: '#4cc96f' },
  { name: 'Gelb', color: '#f5c518' },
  { name: 'Rot', color: '#ef4444' },
  { name: 'Pink', color: '#ec4899' },
  { name: 'Violett', color: '#8b5cf6' },
  { name: 'Silber', color: '#b8c2d1' },
];

export const DEFAULT_CAT_COLORS: Record<ItemCategory, string> = {
  pistol: '#9fb3c8',
  smg: '#3dd6c6',
  rifle: '#f6a54c',
  heavy: '#ff6b6b',
  grenade: '#63d471',
  gear: '#5aa9f0',
  knife: '#b48cf2',
};

/** Standard-Spielerfarben, der Reihe nach vergeben. */
export const PLAYER_PALETTE = ['#ff6b6b', '#4dabf7', '#51cf66', '#fcc419', '#cc5de8', '#20c997', '#ff922b', '#f06595', '#748ffc', '#a9e34b'];

export function defaultAppearance(): Appearance {
  return {
    accent: DEFAULT_ACCENT,
    background: 'dark',
    coloredItems: false,
    coloredPlayers: false,
    chipIcons: true,
    catColors: {},
    playerColors: {},
    fontSize: 'normal',
    density: 'normal',
    radius: 'medium',
    menuSide: 'left',
  };
}

const FS: Record<FontSize, number> = { small: 0.9, normal: 1, large: 1.12 };
const DENS: Record<Density, number> = { compact: 0.72, normal: 1, comfy: 1.3 };
const RAD: Record<Radius, number> = { square: 0.3, medium: 1, round: 1.55 };

let current: Appearance = defaultAppearance();
const listeners = new Set<() => void>();

export const getAppearance = (): Appearance => current;

export function onAppearanceChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function loadAppearance(): Promise<void> {
  try {
    const { value } = await Preferences.get({ key: KEY });
    if (value) current = sanitize(JSON.parse(value));
  } catch (e) {
    console.error('Darstellung laden fehlgeschlagen', e);
    current = defaultAppearance();
  }
  applyAppearance();
  // Neue/gelöschte Teammitglieder brauchen eigene Chip-Farben.
  subscribe(() => applyChipColors());
}

export function updateAppearance(patch: Partial<Appearance>) {
  current = { ...current, ...patch };
  applyAppearance();
  void Preferences.set({ key: KEY, value: JSON.stringify(current) }).catch((e) => console.error('Darstellung speichern fehlgeschlagen', e));
  for (const fn of listeners) fn();
}

export function resetAppearance() {
  updateAppearance(defaultAppearance());
}

export const isMenuRight = () => current.menuSide === 'right';

// ---------------------------------------------------------------------------
// Farbrechnung
// ---------------------------------------------------------------------------

type RGB = [number, number, number];

export function isHex(v: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(v);
}

/** Akzeptiert "#abc", "abc", "#aabbcc" und "aabbcc". */
export function normalizeHex(v: string): string | null {
  let s = v.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(s)) s = s.split('').map((c) => c + c).join('');
  return /^[0-9a-f]{6}$/.test(s) ? '#' + s : null;
}

function rgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function hex([r, g, b]: RGB): string {
  return '#' + [r, g, b].map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
}

const rgbStr = (h: string) => rgb(h).join(', ');

function mix(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  return hex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

function luminance(h: string): number {
  const [r, g, b] = rgb(h).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Textfarbe für Flächen in der Farbe `bg`: hell oder dunkel – je nachdem, was besser lesbar ist. */
export function inkFor(bg: string): string {
  const dark = mix('#000000', bg, 0.12);
  return contrast(dark, bg) >= contrast('#ffffff', bg) ? dark : '#ffffff';
}

/** Hellt eine Farbe auf, bis sie auf dem Hintergrund gut lesbar ist (Kontrast ≥ 4,5). */
function readableOn(color: string, bg: string, min = 4.5): string {
  let c = color;
  for (let i = 0; i < 20 && contrast(c, bg) < min; i++) c = mix(c, '#ffffff', 0.12);
  return c;
}

// ---------------------------------------------------------------------------
// Anwenden
// ---------------------------------------------------------------------------

const BACKGROUNDS: Record<Background, Record<string, string>> = {
  // Entspricht exakt den Standardwerten in styles.css
  dark: {
    '--bg': '#0d0f14',
    '--bg-rgb': '13, 15, 20',
    '--surface': '#151922',
    '--surface-2': '#1b202b',
    '--surface-3': '#252b38',
    '--topbar-bg': 'rgba(13, 15, 20, 0.82)',
    '--toast-bg': '#2a303d',
    '--avatar-1': '#2e3442',
    '--avatar-2': '#232836',
  },
  amoled: {
    '--bg': '#000000',
    '--bg-rgb': '0, 0, 0',
    '--surface': '#0b0d11',
    '--surface-2': '#12151b',
    '--surface-3': '#1c2029',
    '--topbar-bg': 'rgba(0, 0, 0, 0.85)',
    '--toast-bg': '#1e222b',
    '--avatar-1': '#1f232c',
    '--avatar-2': '#171a21',
  },
};

/** Exakte bisherige Werte für Orange auf Dunkel – damit ohne Änderung alles aussieht wie vorher. */
const DEFAULT_ACCENT_VARS: Record<string, string> = {
  '--accent-2': '#ff9a5c',
  '--accent-ink': '#1d0d03',
  '--hero-1': '#211812',
  '--hero-2': '#17140f',
  '--soon-1': '#1d1712',
};

function accentVars(accent: string, bgName: Background): Record<string, string> {
  const bg = BACKGROUNDS[bgName];
  const isDefault = accent === DEFAULT_ACCENT;
  const surface = bg['--surface'];
  const accent2 = isDefault ? DEFAULT_ACCENT_VARS['--accent-2'] : readableOn(mix(accent, '#ffffff', 0.18), surface);
  const vars: Record<string, string> = {
    '--accent': accent,
    '--accent-rgb': rgbStr(accent),
    // Akzent als Schrift-/Symbolfarbe: notfalls aufgehellt, damit er auf dem Hintergrund lesbar bleibt.
    '--accent-text': isDefault ? accent : readableOn(accent, surface, 3),
    '--accent-2': accent2,
    '--accent-2-rgb': rgbStr(accent2),
    '--accent-ink': isDefault ? DEFAULT_ACCENT_VARS['--accent-ink'] : inkFor(accent),
    '--accent-soft': `rgba(${rgbStr(accent)}, 0.14)`,
    '--accent-line': `rgba(${rgbStr(accent)}, 0.38)`,
  };
  if (isDefault && bgName === 'dark') {
    vars['--hero-1'] = DEFAULT_ACCENT_VARS['--hero-1'];
    vars['--hero-2'] = DEFAULT_ACCENT_VARS['--hero-2'];
    vars['--soon-1'] = DEFAULT_ACCENT_VARS['--soon-1'];
  } else {
    vars['--hero-1'] = mix(bg['--bg'], accent, 0.1);
    vars['--hero-2'] = mix(bg['--bg'], accent, 0.05);
    vars['--soon-1'] = mix(bg['--bg'], accent, 0.08);
  }
  return vars;
}

export function applyAppearance() {
  const root = document.documentElement;
  const a = current;
  const vars: Record<string, string> = {
    ...BACKGROUNDS[a.background],
    ...accentVars(a.accent, a.background),
    '--fs': String(FS[a.fontSize]),
    '--dens': String(DENS[a.density]),
    '--rad': String(RAD[a.radius]),
  };
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  root.classList.toggle('colored-items', a.coloredItems);
  root.classList.toggle('colored-players', a.coloredPlayers);
  root.classList.toggle('hide-chip-icons', !a.chipIcons);
  root.classList.toggle('menu-right', a.menuSide === 'right');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', vars['--bg']);
  applyChipColors();
}

export function catColor(cat: ItemCategory): string {
  return current.catColors[cat] ?? DEFAULT_CAT_COLORS[cat];
}

/** Standardfarbe eines Spielers/einer Rolle. */
export function defaultPlayerColor(key: string): string {
  const [kind, id] = key.split(':');
  if (kind === 'role') {
    const i = ROLES.findIndex((r) => r.id === id);
    return PLAYER_PALETTE[(i < 0 ? 0 : i) % PLAYER_PALETTE.length];
  }
  const i = getMembers().findIndex((m) => m.id === id);
  // Teammitglieder beginnen nach den fünf Player-Platzhaltern, damit sie sich von ihnen abheben.
  return PLAYER_PALETTE[((i < 0 ? 0 : i) + 5) % PLAYER_PALETTE.length];
}

export function playerColor(key: string): string {
  return current.playerColors[key] ?? defaultPlayerColor(key);
}

function chipRule(selector: string, color: string, surface: string) {
  const c = rgbStr(color);
  return `${selector}{--chip-c:${readableOn(color, surface, 3)};--chip-fg:${readableOn(mix(color, '#ffffff', 0.25), surface)};--chip-bg:rgba(${c},0.15);--chip-line:rgba(${c},0.42)}`;
}

/** Erzeugt die Farbregeln für Waffen- und Spieler-Chips (zentral als Stylesheet). */
function applyChipColors() {
  let style = document.getElementById('chip-colors') as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement('style');
    style.id = 'chip-colors';
    document.head.appendChild(style);
  }
  const surface = BACKGROUNDS[current.background]['--surface'];
  const rules: string[] = [];
  for (const c of CATEGORIES) rules.push(chipRule(`.chip--item[data-cat="${c.id}"]`, catColor(c.id), surface));
  for (const r of ROLES) rules.push(chipRule(`.chip[data-kind="role"][data-id="${CSS.escape(r.id)}"]`, playerColor('role:' + r.id), surface));
  for (const m of getMembers()) rules.push(chipRule(`.chip[data-kind="member"][data-id="${CSS.escape(m.id)}"]`, playerColor('member:' + m.id), surface));
  style.textContent = rules.join('\n');
}

// ---------------------------------------------------------------------------
// Bereinigung gespeicherter Werte
// ---------------------------------------------------------------------------

function sanitize(raw: any): Appearance {
  const d = defaultAppearance();
  if (!raw || typeof raw !== 'object') return d;
  const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);
  const colors = (v: unknown): Record<string, string> => {
    const out: Record<string, string> = {};
    if (v && typeof v === 'object') for (const [k, c] of Object.entries(v)) if (typeof c === 'string' && isHex(c)) out[k] = c.toLowerCase();
    return out;
  };
  return {
    accent: typeof raw.accent === 'string' && isHex(raw.accent) ? raw.accent.toLowerCase() : d.accent,
    background: pick(raw.background, ['dark', 'amoled'] as const, d.background),
    coloredItems: typeof raw.coloredItems === 'boolean' ? raw.coloredItems : d.coloredItems,
    coloredPlayers: typeof raw.coloredPlayers === 'boolean' ? raw.coloredPlayers : d.coloredPlayers,
    chipIcons: typeof raw.chipIcons === 'boolean' ? raw.chipIcons : d.chipIcons,
    catColors: colors(raw.catColors) as Partial<Record<ItemCategory, string>>,
    playerColors: colors(raw.playerColors),
    fontSize: pick(raw.fontSize, ['small', 'normal', 'large'] as const, d.fontSize),
    density: pick(raw.density, ['compact', 'normal', 'comfy'] as const, d.density),
    radius: pick(raw.radius, ['square', 'medium', 'round'] as const, d.radius),
    menuSide: pick(raw.menuSide, ['left', 'right'] as const, d.menuSide),
  };
}
