// Eigener Speicherbereich für den Rollen-Test.
// Getrennt vom Hauptspeicher (store.ts), dessen Datenformat unverändert bleibt.
import { Preferences } from '@capacitor/preferences';
import { uid } from '../store';
import { ROLE_IDS, type RoleId } from './data';

const KEY = 'strat-planner-roletest';

export interface SavedResult {
  id: string;
  date: number;
  top: RoleId;
  /** Prozentwerte je Rolle */
  scores: Record<RoleId, number>;
}

interface RoleTestData {
  version: 1;
  results: SavedResult[];
}

let data: RoleTestData = { version: 1, results: [] };
let loaded: Promise<void> | null = null;

export function loadRoleTest(): Promise<void> {
  if (!loaded) {
    loaded = Preferences.get({ key: KEY })
      .then(({ value }) => {
        if (!value) return;
        const raw = JSON.parse(value);
        const results = Array.isArray(raw?.results) ? raw.results : [];
        data.results = results
          .filter((r: any) => r && typeof r.id === 'string' && ROLE_IDS.includes(r.top))
          .map((r: any) => ({
            id: r.id,
            date: typeof r.date === 'number' ? r.date : Date.now(),
            top: r.top,
            scores: Object.fromEntries(ROLE_IDS.map((id) => [id, Number(r.scores?.[id]) || 0])) as Record<RoleId, number>,
          }));
      })
      .catch((e) => console.error('Rollen-Test laden fehlgeschlagen', e));
  }
  return loaded;
}

function persist() {
  return Preferences.set({ key: KEY, value: JSON.stringify(data) }).catch((e) => console.error('Rollen-Test speichern fehlgeschlagen', e));
}

export const getResults = (): SavedResult[] => [...data.results].sort((a, b) => b.date - a.date);

export function saveResult(top: RoleId, scores: Record<RoleId, number>): SavedResult {
  const r: SavedResult = { id: uid(), date: Date.now(), top, scores };
  data.results.push(r);
  void persist();
  return r;
}

export function deleteResult(id: string): { result: SavedResult; index: number } | undefined {
  const index = data.results.findIndex((r) => r.id === id);
  if (index < 0) return;
  const [result] = data.results.splice(index, 1);
  void persist();
  return { result, index };
}

export function restoreResult(result: SavedResult, index: number) {
  if (data.results.some((r) => r.id === result.id)) return;
  data.results.splice(Math.min(index, data.results.length), 0, result);
  void persist();
}
