// Lokaler Datenspeicher. Alles bleibt auf dem Gerät (Capacitor Preferences bzw. localStorage im Browser).
import { Preferences } from '@capacitor/preferences';

export type Side = 'T' | 'CT';
export type MentionKind = 'role' | 'member' | 'item';

export type Token =
  | { t: 'text'; v: string }
  | { t: 'mention'; kind: MentionKind; id: string; label: string };

export interface Strategy {
  id: string;
  name: string;
  desc: Token[];
  map: string | null;
  side: Side | null;
  createdAt: number;
  updatedAt: number;
}

export interface Member {
  id: string;
  name: string;
  role: string;
  createdAt: number;
}

/**
 * Reserviert für den späteren Map-Editor: eigenes Bild (Dateiname im App-Speicher)
 * und Markierungen (Position relativ zum Bild, 0..1).
 */
export interface MapData {
  id: string;
  image?: string;
  markers: { id: string; x: number; y: number; label?: string; kind?: string }[];
}

export interface AppData {
  version: 1;
  strategies: Strategy[];
  members: Member[];
  maps: Record<string, MapData>;
  meta: { lastExport?: number };
}

const KEY = 'strat-planner-data';
export const EXPORT_APP_ID = 'strat-planner';

function empty(): AppData {
  return { version: 1, strategies: [], members: [], maps: {}, meta: {} };
}

let data: AppData = empty();
const listeners = new Set<() => void>();

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  for (const fn of listeners) fn();
}

let saveChain: Promise<void> = Promise.resolve();

function persist(): Promise<void> {
  const json = JSON.stringify(data);
  saveChain = saveChain
    .then(() => Preferences.set({ key: KEY, value: json }))
    .catch((e) => console.error('Speichern fehlgeschlagen', e));
  return saveChain;
}

function commit() {
  emit();
  return persist();
}

export async function loadData(): Promise<void> {
  try {
    const { value } = await Preferences.get({ key: KEY });
    if (value) data = sanitizeData(JSON.parse(value));
  } catch (e) {
    console.error('Laden fehlgeschlagen', e);
    data = empty();
  }
}

// ---------------------------------------------------------------------------
// Lesen
// ---------------------------------------------------------------------------

export const getStrategies = (): Strategy[] => data.strategies;
export const getStrategy = (id: string) => data.strategies.find((s) => s.id === id);
export const getMembers = (): Member[] => data.members;
export const getMember = (id: string) => data.members.find((m) => m.id === id);
export const getMeta = () => data.meta;

// ---------------------------------------------------------------------------
// Strategien
// ---------------------------------------------------------------------------

export function saveStrategy(input: Omit<Strategy, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Strategy {
  const now = Date.now();
  const existing = input.id ? getStrategy(input.id) : undefined;
  let s: Strategy;
  if (existing) {
    Object.assign(existing, {
      name: input.name,
      desc: input.desc,
      map: input.map,
      side: input.side,
      updatedAt: now,
    });
    s = existing;
  } else {
    s = { ...input, id: uid(), createdAt: now, updatedAt: now };
    data.strategies.push(s);
  }
  commit();
  return s;
}

export function duplicateStrategy(id: string): Strategy | undefined {
  const src = getStrategy(id);
  if (!src) return;
  const now = Date.now();
  const copy: Strategy = {
    ...structuredClone(src),
    id: uid(),
    name: `${src.name} (Kopie)`,
    createdAt: now,
    updatedAt: now,
  };
  data.strategies.push(copy);
  commit();
  return copy;
}

export function deleteStrategy(id: string): { strategy: Strategy; index: number } | undefined {
  const index = data.strategies.findIndex((s) => s.id === id);
  if (index < 0) return;
  const [strategy] = data.strategies.splice(index, 1);
  commit();
  return { strategy, index };
}

export function restoreStrategy(strategy: Strategy, index: number) {
  if (getStrategy(strategy.id)) return;
  data.strategies.splice(Math.min(index, data.strategies.length), 0, strategy);
  commit();
}

// ---------------------------------------------------------------------------
// Team
// ---------------------------------------------------------------------------

export function saveMember(input: { id?: string; name: string; role: string }): Member {
  const existing = input.id ? getMember(input.id) : undefined;
  let m: Member;
  if (existing) {
    existing.name = input.name;
    existing.role = input.role;
    m = existing;
  } else {
    m = { id: uid(), name: input.name, role: input.role, createdAt: Date.now() };
    data.members.push(m);
  }
  commit();
  return m;
}

export function deleteMember(id: string): { member: Member; index: number } | undefined {
  const index = data.members.findIndex((m) => m.id === id);
  if (index < 0) return;
  const [member] = data.members.splice(index, 1);
  commit();
  return { member, index };
}

export function restoreMember(member: Member, index: number) {
  if (getMember(member.id)) return;
  data.members.splice(Math.min(index, data.members.length), 0, member);
  commit();
}

// ---------------------------------------------------------------------------
// Backup
// ---------------------------------------------------------------------------

export interface ExportFile {
  app: typeof EXPORT_APP_ID;
  format: 1;
  exportedAt: string;
  data: AppData;
}

export function exportJson(): string {
  const file: ExportFile = {
    app: EXPORT_APP_ID,
    format: 1,
    exportedAt: new Date().toISOString(),
    data,
  };
  return JSON.stringify(file, null, 2);
}

export function markExported() {
  data.meta.lastExport = Date.now();
  commit();
}

/** Prüft eine Backup-Datei und liefert die bereinigten Daten oder wirft einen Fehler mit deutscher Meldung. */
export function parseBackup(text: string): AppData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Die Datei ist kein gültiges Backup (kein JSON).');
  }
  if (!isObj(parsed)) throw new Error('Die Datei ist kein gültiges Backup.');
  const raw = parsed.app === EXPORT_APP_ID && isObj(parsed.data) ? parsed.data : parsed;
  if (!isObj(raw) || (!Array.isArray(raw.strategies) && !Array.isArray(raw.members))) {
    throw new Error('In der Datei wurden keine Strat-Planner-Daten gefunden.');
  }
  return sanitizeData(raw);
}

export function importData(incoming: AppData, mode: 'replace' | 'merge') {
  if (mode === 'replace') {
    data = { ...incoming, meta: { ...data.meta } };
  } else {
    const mergeList = <T extends { id: string }>(cur: T[], inc: T[], newer: (a: T, b: T) => boolean) => {
      const out = [...cur];
      for (const item of inc) {
        const i = out.findIndex((x) => x.id === item.id);
        if (i < 0) out.push(item);
        else if (newer(item, out[i])) out[i] = item;
      }
      return out;
    };
    data.strategies = mergeList(data.strategies, incoming.strategies, (a, b) => a.updatedAt > b.updatedAt);
    data.members = mergeList(data.members, incoming.members, () => false);
    data.maps = { ...incoming.maps, ...data.maps };
  }
  commit();
}

export function clearAll() {
  data = empty();
  commit();
}

// ---------------------------------------------------------------------------
// Bereinigung (schützt vor kaputten oder fremden Dateien)
// ---------------------------------------------------------------------------

function isObj(v: unknown): v is Record<string, any> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

const str = (v: unknown, max = 10000) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown, fallback: number) => (typeof v === 'number' && isFinite(v) ? v : fallback);

function sanitizeToken(t: unknown): Token | null {
  if (!isObj(t)) return null;
  if (t.t === 'text') return { t: 'text', v: str(t.v, 100000) };
  if (t.t === 'mention' && ['role', 'member', 'item'].includes(t.kind)) {
    const id = str(t.id, 200);
    if (!id) return null;
    return { t: 'mention', kind: t.kind, id, label: str(t.label, 200) || id };
  }
  return null;
}

function sanitizeData(raw: Record<string, any>): AppData {
  const now = Date.now();
  const ids = new Set<string>();
  const freshId = (v: unknown) => {
    let id = str(v, 100);
    if (!id || ids.has(id)) id = uid();
    ids.add(id);
    return id;
  };
  const strategies: Strategy[] = (Array.isArray(raw.strategies) ? raw.strategies : [])
    .filter(isObj)
    .map((s: Record<string, any>) => {
      const createdAt = num(s.createdAt, now);
      return {
        id: freshId(s.id),
        name: str(s.name, 200) || 'Unbenannte Strategie',
        desc: (Array.isArray(s.desc) ? s.desc : []).map(sanitizeToken).filter((t: Token | null): t is Token => !!t),
        map: str(s.map, 100) || null,
        side: s.side === 'T' || s.side === 'CT' ? s.side : null,
        createdAt,
        updatedAt: num(s.updatedAt, createdAt),
      };
    });
  const members: Member[] = (Array.isArray(raw.members) ? raw.members : [])
    .filter(isObj)
    .map((m: Record<string, any>) => ({
      id: freshId(m.id),
      name: str(m.name, 100) || 'Unbenannt',
      role: str(m.role, 100),
      createdAt: num(m.createdAt, now),
    }));
  const maps: Record<string, MapData> = {};
  if (isObj(raw.maps)) {
    for (const [k, v] of Object.entries(raw.maps)) {
      if (!isObj(v)) continue;
      maps[k] = {
        id: k,
        image: typeof v.image === 'string' ? v.image : undefined,
        markers: Array.isArray(v.markers) ? v.markers.filter(isObj) : [],
      } as MapData;
    }
  }
  const meta = isObj(raw.meta) ? { lastExport: typeof raw.meta.lastExport === 'number' ? raw.meta.lastExport : undefined } : {};
  return { version: 1, strategies, members, maps, meta };
}
