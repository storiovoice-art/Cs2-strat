// Map-Liste. Wird später um einen Map-Editor erweitert
// (eigene Bilder importieren, Markierungen setzen) – siehe MapData in store.ts.

export interface MapDef {
  id: string;
  name: string;
}

export const MAPS: MapDef[] = [
  { id: 'ancient', name: 'Ancient' },
  { id: 'anubis', name: 'Anubis' },
  { id: 'dust2', name: 'Dust II' },
  { id: 'inferno', name: 'Inferno' },
  { id: 'mirage', name: 'Mirage' },
  { id: 'nuke', name: 'Nuke' },
  { id: 'overpass', name: 'Overpass' },
  { id: 'train', name: 'Train' },
  { id: 'vertigo', name: 'Vertigo' },
  { id: 'office', name: 'Office' },
  { id: 'italy', name: 'Italy' },
];

export function mapName(id: string | null | undefined): string | null {
  if (!id) return null;
  return MAPS.find((m) => m.id === id)?.name ?? id;
}
