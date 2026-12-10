// Alle Waffen und Items aus CS2, nach Kategorien sortiert.

export type ItemCategory = 'pistol' | 'smg' | 'rifle' | 'heavy' | 'grenade' | 'gear' | 'knife';

export interface Category {
  id: ItemCategory;
  label: string;
}

export interface Item {
  id: string;
  name: string;
  cat: ItemCategory;
  /** Zusätzliche Suchbegriffe (Spitznamen, Kurzformen). */
  aliases?: string[];
}

export const CATEGORIES: Category[] = [
  { id: 'pistol', label: 'Pistolen' },
  { id: 'smg', label: 'SMGs' },
  { id: 'rifle', label: 'Gewehre' },
  { id: 'heavy', label: 'Schwere Waffen' },
  { id: 'grenade', label: 'Granaten' },
  { id: 'gear', label: 'Ausrüstung' },
  { id: 'knife', label: 'Messer' },
];

export const ITEMS: Item[] = [
  // Pistolen
  { id: 'glock', name: 'Glock-18', cat: 'pistol', aliases: ['glock'] },
  { id: 'usps', name: 'USP-S', cat: 'pistol', aliases: ['usp'] },
  { id: 'p2000', name: 'P2000', cat: 'pistol', aliases: ['p2k'] },
  { id: 'dualies', name: 'Dual Berettas', cat: 'pistol', aliases: ['dualies', 'elites', 'berettas'] },
  { id: 'p250', name: 'P250', cat: 'pistol' },
  { id: 'tec9', name: 'Tec-9', cat: 'pistol', aliases: ['tec'] },
  { id: 'fiveseven', name: 'Five-SeveN', cat: 'pistol', aliases: ['57', 'fiveseven'] },
  { id: 'cz75', name: 'CZ75-Auto', cat: 'pistol', aliases: ['cz'] },
  { id: 'deagle', name: 'Desert Eagle', cat: 'pistol', aliases: ['deagle', 'deag'] },
  { id: 'r8', name: 'R8 Revolver', cat: 'pistol', aliases: ['revolver', 'r8'] },
  // SMGs
  { id: 'mac10', name: 'MAC-10', cat: 'smg', aliases: ['mac'] },
  { id: 'mp9', name: 'MP9', cat: 'smg' },
  { id: 'mp7', name: 'MP7', cat: 'smg' },
  { id: 'mp5sd', name: 'MP5-SD', cat: 'smg', aliases: ['mp5'] },
  { id: 'ump45', name: 'UMP-45', cat: 'smg', aliases: ['ump'] },
  { id: 'p90', name: 'P90', cat: 'smg' },
  { id: 'bizon', name: 'PP-Bizon', cat: 'smg', aliases: ['bizon'] },
  // Gewehre
  { id: 'galil', name: 'Galil AR', cat: 'rifle', aliases: ['galil'] },
  { id: 'famas', name: 'FAMAS', cat: 'rifle' },
  { id: 'ak47', name: 'AK-47', cat: 'rifle', aliases: ['ak'] },
  { id: 'm4a4', name: 'M4A4', cat: 'rifle', aliases: ['m4'] },
  { id: 'm4a1s', name: 'M4A1-S', cat: 'rifle', aliases: ['m4', 'm4a1'] },
  { id: 'ssg08', name: 'SSG 08', cat: 'rifle', aliases: ['scout', 'ssg'] },
  { id: 'sg553', name: 'SG 553', cat: 'rifle', aliases: ['krieg', 'sg'] },
  { id: 'aug', name: 'AUG', cat: 'rifle' },
  { id: 'awp', name: 'AWP', cat: 'rifle', aliases: ['awp', 'sniper'] },
  { id: 'g3sg1', name: 'G3SG1', cat: 'rifle', aliases: ['auto', 'autosniper'] },
  { id: 'scar20', name: 'SCAR-20', cat: 'rifle', aliases: ['auto', 'autosniper', 'scar'] },
  // Schwere Waffen
  { id: 'nova', name: 'Nova', cat: 'heavy', aliases: ['shotgun'] },
  { id: 'xm1014', name: 'XM1014', cat: 'heavy', aliases: ['xm', 'shotgun'] },
  { id: 'sawedoff', name: 'Sawed-Off', cat: 'heavy', aliases: ['sawed', 'shotgun'] },
  { id: 'mag7', name: 'MAG-7', cat: 'heavy', aliases: ['mag', 'shotgun'] },
  { id: 'm249', name: 'M249', cat: 'heavy', aliases: ['lmg'] },
  { id: 'negev', name: 'Negev', cat: 'heavy', aliases: ['lmg'] },
  // Granaten
  { id: 'he', name: 'HE-Granate', cat: 'grenade', aliases: ['he', 'nade', 'grenade'] },
  { id: 'flash', name: 'Blendgranate', cat: 'grenade', aliases: ['flash', 'flashbang', 'blend'] },
  { id: 'smoke', name: 'Rauchgranate', cat: 'grenade', aliases: ['smoke', 'rauch'] },
  { id: 'molotov', name: 'Molotow', cat: 'grenade', aliases: ['molly', 'molotov', 'fire'] },
  { id: 'incendiary', name: 'Brandgranate', cat: 'grenade', aliases: ['inc', 'incendiary', 'molly', 'fire'] },
  { id: 'decoy', name: 'Täuschkörper', cat: 'grenade', aliases: ['decoy', 'tausch'] },
  // Ausrüstung
  { id: 'kevlar', name: 'Kevlar', cat: 'gear', aliases: ['armor', 'weste', 'vest'] },
  { id: 'kevlarhelm', name: 'Kevlar + Helm', cat: 'gear', aliases: ['armor', 'helm', 'helmet', 'full buy'] },
  { id: 'defuser', name: 'Entschärfungsset', cat: 'gear', aliases: ['kit', 'defuse', 'defuser', 'entschärfer'] },
  { id: 'zeus', name: 'Zeus x27', cat: 'gear', aliases: ['taser', 'zeus'] },
  // Messer
  { id: 'knife', name: 'Messer', cat: 'knife', aliases: ['knife'] },
];

const byId = new Map(ITEMS.map((i) => [i.id, i]));

export function getItem(id: string): Item | undefined {
  return byId.get(id);
}

/** Normalisiert Text für die Suche (klein, ohne Sonderzeichen). */
export function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function searchItems(query: string): Item[] {
  const q = norm(query);
  if (!q) return ITEMS;
  return ITEMS.filter(
    (i) => norm(i.name).includes(q) || (i.aliases ?? []).some((a) => norm(a).includes(q)),
  );
}
