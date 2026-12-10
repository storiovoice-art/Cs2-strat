// Lokaler Datenspeicher. Alles bleibt auf dem Gerät (Capacitor Preferences bzw. localStorage im Browser).
import { Preferences } from '@capacitor/preferences';

export type Side = 'T' | 'CT';
export type MentionKind = 'role' | 'member' | 'item';

export type Token =
  | { t: 'text'; v: string }
  | { t: 'mention'; kind: MentionKind; id: string; label: string };

/**
 * Reserviert für den späteren Map-Editor: Zustand der Karte in einer Phase
 * (z. B. Positionen, Smokes, Laufwege). Wird derzeit nur unverändert mitgespeichert.
 */
export interface PhaseMapState {
  map?: string;
  markers: { id: string; x: number; y: number; label?: string; kind?: string }[];
  [key: string]: unknown;
}

/** Ein Abschnitt einer Strategie, z. B. Default, Execute, Post-Plant. */
export interface Phase {
  id: string;
  name: string;
  desc: Token[];
  order: number;
  mapState?: PhaseMapState;
}

export const DEFAULT_PHASE_NAME = 'Hauptplan';
export const PHASE_PRESETS = ['Default', 'Execute', 'Post-Plant', 'Retake', 'Fallback'];

export interface Strategy {
  id: string;
  name: string;
  /** Phasen, sortiert nach `order`. Es gibt immer mindestens eine. */
  phases: Phase[];
  /**
   * Beschreibung der ersten Phase – nur als Kopie für ältere App-Versionen und
   * Exportdateien ohne Phasen. Maßgeblich sind die Phasen.
   */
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
  /** 1 = ohne Phasen, 2 = mit Phasen */
  version: 2;
  strategies: Strategy[];
  members: Member[];
  maps: Record<string, MapData>;
  meta: { lastExport?: number };
}

const KEY = 'strat-planner-data';
/** Sicherheitskopie der Daten vor der Phasen-Migration (wird nur einmal geschrieben). */
const PRE_PHASES_BACKUP_KEY = 'strat-planner-data-before-phases';
export const EXPORT_APP_ID = 'strat-planner';

function empty(): AppData {
  return { version: 2, strategies: [], members: [], maps: {}, meta: {} };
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

let loading: Promise<void> | null = null;

/** Lädt die Daten. Mehrfache Aufrufe teilen sich denselben Ladevorgang (Migration läuft nur einmal). */
export function loadData(): Promise<void> {
  if (!loading) loading = doLoad();
  return loading;
}

async function doLoad(): Promise<void> {
  let value: string | null = null;
  try {
    value = (await Preferences.get({ key: KEY })).value;
    if (!value) return;
    const raw = JSON.parse(value);
    const needsMigration = needsPhaseMigration(raw);
    if (needsMigration) {
      // Vor der Umstellung eine unveränderte Kopie ablegen (nur beim allerersten Mal).
      const { value: existingBackup } = await Preferences.get({ key: PRE_PHASES_BACKUP_KEY });
      if (!existingBackup) await Preferences.set({ key: PRE_PHASES_BACKUP_KEY, value });
    }
    data = sanitizeData(raw);
    if (needsMigration) await persist();
  } catch (e) {
    console.error('Laden fehlgeschlagen', e);
    data = empty();
  }
}

/** Alte Daten (Version 1) oder Strategien ohne Phasen müssen umgestellt werden. */
function needsPhaseMigration(raw: unknown): boolean {
  if (!isObj(raw)) return false;
  if (raw.version !== 2) return true;
  return Array.isArray(raw.strategies) && raw.strategies.some((s: any) => !isObj(s) || !Array.isArray(s.phases) || !s.phases.length);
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

export interface StrategyInput {
  id?: string;
  name: string;
  phases: Omit<Phase, 'order'>[];
  map: string | null;
  side: Side | null;
}

export function saveStrategy(input: StrategyInput): Strategy {
  const now = Date.now();
  const existing = input.id ? getStrategy(input.id) : undefined;
  const phases: Phase[] = (input.phases.length ? input.phases : [{ id: uid(), name: DEFAULT_PHASE_NAME, desc: [] }]).map((p, i) => ({
    ...p,
    order: i,
  }));
  const desc = phases[0].desc;
  let s: Strategy;
  if (existing) {
    Object.assign(existing, {
      name: input.name,
      phases,
      desc,
      map: input.map,
      side: input.side,
      updatedAt: now,
    });
    s = existing;
  } else {
    s = { name: input.name, phases, desc, map: input.map, side: input.side, id: uid(), createdAt: now, updatedAt: now };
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

const sanitizeTokens = (v: unknown): Token[] =>
  (Array.isArray(v) ? v : []).map(sanitizeToken).filter((t: Token | null): t is Token => !!t);

/**
 * Liefert Phasen und die Kopie der ersten Beschreibung.
 * Strategien ohne Phasen (alte Daten/alte Exporte) bekommen genau eine Phase „Hauptplan“
 * mit ihrer bisherigen Beschreibung. Die ID ist fest, damit nie doppelte Phasen entstehen.
 */
function sanitizePhases(s: Record<string, any>, strategyId: string): { phases: Phase[]; desc: Token[] } {
  const rawPhases: Record<string, any>[] = Array.isArray(s.phases) ? s.phases.filter(isObj) : [];
  let phases: Phase[];
  if (!rawPhases.length) {
    phases = [{ id: `${strategyId}-hauptplan`, name: DEFAULT_PHASE_NAME, desc: sanitizeTokens(s.desc), order: 0 }];
  } else {
    const seen = new Set<string>();
    phases = rawPhases
      .map((p, i) => {
        let pid = str(p.id, 100);
        if (!pid || seen.has(pid)) pid = uid();
        seen.add(pid);
        const phase: Phase = {
          id: pid,
          name: str(p.name, 60) || `Phase ${i + 1}`,
          desc: sanitizeTokens(p.desc),
          order: num(p.order, i),
        };
        if (isObj(p.mapState)) {
          phase.mapState = { ...p.mapState, markers: Array.isArray(p.mapState.markers) ? p.mapState.markers.filter(isObj) : [] } as PhaseMapState;
        }
        return { phase, i };
      })
      .sort((a, b) => a.phase.order - b.phase.order || a.i - b.i)
      .map(({ phase }, i) => ({ ...phase, order: i }));
  }
  return { phases, desc: phases[0].desc };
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
      const id = freshId(s.id);
      return {
        id,
        name: str(s.name, 200) || 'Unbenannte Strategie',
        ...sanitizePhases(s, id),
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
  return { version: 2, strategies, members, maps, meta };
}
