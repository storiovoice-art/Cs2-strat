// Rollen-Test: Rollen, Präferenzen, Fragen und die (nachvollziehbare) Punktevergabe.
// Alles läuft lokal – keine KI, kein Internet.

export type RoleId = 'entry' | 'support' | 'lurker' | 'awper' | 'igl' | 'anchor';
export type Points = Partial<Record<RoleId, number>>;

export interface RoleInfo {
  id: RoleId;
  name: string;
  short: string;
  description: string;
  tasks: string[];
  /** Item-IDs aus data/items.ts (für die Symbole). */
  weapons: string[];
  tips: string[];
}

export const ROLE_IDS: RoleId[] = ['entry', 'support', 'lurker', 'awper', 'igl', 'anchor'];

export const ROLE_INFO: Record<RoleId, RoleInfo> = {
  entry: {
    id: 'entry',
    name: 'Entry Fragger',
    short: 'Entry',
    description: 'Du gehst als Erste:r auf einen Bombenplatz, holst den Opening-Kill und schaffst Platz für dein Team.',
    tasks: ['Als Erste:r in Bombenplätze gehen', 'Frühe Duelle suchen und gewinnen', 'Infos über Gegnerpositionen holen'],
    weapons: ['ak47', 'm4a4', 'mac10', 'mp9', 'flash'],
    tips: [
      'Lass dir vor dem Reingehen eine Flash von deinem Support geben.',
      'Wähle feste Pre-Aim-Punkte für die häufigsten Gegnerpositionen.',
      'Sterben ist okay, wenn dein Team dich sofort traden kann – bleib nah zusammen.',
    ],
  },
  support: {
    id: 'support',
    name: 'Support',
    short: 'Support',
    description: 'Du sorgst mit Granaten und Utility dafür, dass dein Team Duelle unter guten Bedingungen spielt.',
    tasks: ['Smokes, Flashes und Molotows für das Team werfen', 'Den Entry-Fragger traden', 'Bomben-Plant absichern'],
    weapons: ['smoke', 'flash', 'molotov', 'famas', 'galil'],
    tips: [
      'Lerne pro Map die 3–4 wichtigsten Smoke- und Flash-Lineups.',
      'Kaufe Utility vor teuren Waffen – dein Team profitiert mehr davon.',
      'Bleib nah am Entry, damit du ihn direkt traden kannst.',
    ],
  },
  lurker: {
    id: 'lurker',
    name: 'Lurker',
    short: 'Lurker',
    description: 'Du spielst abseits vom Team, fängst rotierende Gegner ab und schlägst von hinten zu.',
    tasks: ['Gegnerische Rotationen beobachten und abfangen', 'Infos von der anderen Kartenseite liefern', 'Clutch-Situationen ruhig lösen'],
    weapons: ['ak47', 'm4a1s', 'usps', 'mp9'],
    tips: [
      'Timing ist alles: Schlag zu, wenn die Gegner zum Execute deines Teams rotieren.',
      'Bewege dich leise (Shift) und gib regelmäßig Infos durch.',
      'Gib dein Leben nicht billig ab – du bist oft der letzte Trumpf.',
    ],
  },
  awper: {
    id: 'awper',
    name: 'AWPer',
    short: 'AWPer',
    description: 'Du hältst mit dem Scharfschützengewehr lange Sichtlinien und holst wichtige Picks.',
    tasks: ['Lange Winkel mit der AWP halten', 'Frühe Picks für das Team holen', 'Gegner durch Präsenz verlangsamen'],
    weapons: ['awp', 'ssg08', 'deagle', 'p250'],
    tips: [
      'Nach einem Schuss die Position wechseln – nicht zweimal vom gleichen Ort spähen.',
      'Übe Flicks und das schnelle Wechseln auf die Pistole.',
      'Sprich mit deinem Team ab, wer für dich das Geld spart.',
    ],
  },
  igl: {
    id: 'igl',
    name: 'In-Game-Leader (IGL)',
    short: 'IGL',
    description: 'Du planst die Runden, sagst Taktiken an und passt den Plan an das gegnerische Verhalten an.',
    tasks: ['Taktiken und Wirtschaft (Economy) planen', 'Mitten in der Runde Entscheidungen treffen', 'Das Team ruhig und fokussiert halten'],
    weapons: ['m4a4', 'ak47', 'famas', 'smoke', 'flash'],
    tips: [
      'Halte Ansagen kurz und klar: Wohin, wann, mit welcher Utility.',
      'Merke dir, wie die Gegner verteidigen, und nutze es in späteren Runden.',
      'Bleib auch nach verlorenen Runden positiv – das Team folgt deiner Stimmung.',
    ],
  },
  anchor: {
    id: 'anchor',
    name: 'Anchor',
    short: 'Anchor',
    description: 'Du verteidigst als CT einen Bombenplatz oft allein und kaufst Zeit, bis Hilfe kommt.',
    tasks: ['Einen Bombenplatz halten', 'Zeit gewinnen und Infos geben', 'Retakes vorbereiten'],
    weapons: ['m4a1s', 'molotov', 'incendiary', 'xm1014', 'smoke'],
    tips: [
      'Nutze Molotows, um Pushes zu verzögern – Zeit ist dein Verbündeter.',
      'Wechsle zwischen Runden deine Position, damit du nicht vorhersehbar bist.',
      'Ziehe dich lieber zurück und spiele den Retake als sinnlos zu sterben.',
    ],
  },
};

// ---------------------------------------------------------------------------
// Teil A: Präferenzen
// ---------------------------------------------------------------------------

export interface SliderDef {
  id: 'style' | 'team' | 'lead' | 'utility';
  label: string;
  left: string;
  right: string;
  /** Punkte am linken Ende (Wert 0) bzw. rechten Ende (Wert 1). Dazwischen wird linear verteilt. */
  low: Points;
  high: Points;
}

export const SLIDERS: SliderDef[] = [
  { id: 'style', label: 'Spielstil', left: 'Aggressiv', right: 'Defensiv', low: { entry: 4, lurker: 1 }, high: { anchor: 4, awper: 2, lurker: 1 } },
  { id: 'team', label: 'Teamarbeit', left: 'Einzelgänger', right: 'Teamplayer', low: { lurker: 4, awper: 1 }, high: { support: 4, igl: 2, entry: 1 } },
  { id: 'lead', label: 'Lust auf Führung und Ansagen', left: 'Gering', right: 'Hoch', low: { lurker: 1, anchor: 1 }, high: { igl: 5 } },
  { id: 'utility', label: 'Granaten und Utility', left: 'Wenig', right: 'Viel', low: { awper: 2, entry: 1 }, high: { support: 4, igl: 2, anchor: 1 } },
];

export type WeaponPref = 'awp' | 'rifles' | 'smgs' | 'pistols';
export const WEAPON_PREFS: { id: WeaponPref; label: string; icon: string; points: Points }[] = [
  { id: 'awp', label: 'AWP', icon: 'awp', points: { awper: 5 } },
  { id: 'rifles', label: 'Gewehre', icon: 'ak47', points: { entry: 1, support: 1, igl: 1, lurker: 1, anchor: 1 } },
  { id: 'smgs', label: 'SMGs', icon: 'mp9', points: { entry: 2, lurker: 1 } },
  { id: 'pistols', label: 'Pistolen', icon: 'deagle', points: { entry: 1, lurker: 1 } },
];

export type SidePref = 'T' | 'CT' | 'any';
export const SIDE_PREFS: { id: SidePref; label: string; points: Points }[] = [
  { id: 'T', label: 'T', points: { entry: 2, lurker: 2, igl: 1 } },
  { id: 'CT', label: 'CT', points: { anchor: 3, awper: 1, support: 1 } },
  { id: 'any', label: 'Egal', points: { support: 1, igl: 1 } },
];

export interface Prefs {
  /** Schiebereglerwerte 0..4 */
  style: number;
  team: number;
  lead: number;
  utility: number;
  weapons: WeaponPref[];
  side: SidePref;
}

export const SLIDER_STEPS = 4;

export function defaultPrefs(): Prefs {
  return { style: 2, team: 2, lead: 2, utility: 2, weapons: [], side: 'any' };
}

// ---------------------------------------------------------------------------
// Teil B: Fragen
// ---------------------------------------------------------------------------

export interface Question {
  text: string;
  answers: { text: string; points: Points }[];
}

export const QUESTIONS: Question[] = [
  {
    text: 'Dein Team rusht Bombenplatz A. Was machst du?',
    answers: [
      { text: 'Ich gehe als Erste:r rein und suche den Opening-Kill.', points: { entry: 3 } },
      { text: 'Ich werfe Flashes und Smokes für mein Team.', points: { support: 3 } },
      { text: 'Ich halte einen Rotationsweg und fange Rotierer ab.', points: { lurker: 3 } },
      { text: 'Ich decke mit der AWP von hinten einen langen Winkel.', points: { awper: 3 } },
    ],
  },
  {
    text: 'Du hast nur noch wenig Leben. Wie spielst du weiter?',
    answers: [
      { text: 'Passiv – ich verteidige meine Position, so lange es geht.', points: { anchor: 3 } },
      { text: 'Ich ziehe mich zurück und gebe Infos ans Team.', points: { support: 2, igl: 1 } },
      { text: 'Ich suche trotzdem den Kampf – ein Kill kann die Runde drehen.', points: { entry: 3 } },
      { text: 'Ich verstecke mich und warte auf eine Chance von hinten.', points: { lurker: 3 } },
    ],
  },
  {
    text: 'Wie triffst du lieber Entscheidungen?',
    answers: [
      { text: 'Ich überlege mir einen Plan und sage ihn dem Team an.', points: { igl: 3 } },
      { text: 'Spontan, nach Gefühl.', points: { entry: 2, lurker: 1 } },
      { text: 'Ich folge dem Plan und passe mich an.', points: { support: 2, anchor: 1 } },
      { text: 'Ich warte auf Infos und reagiere dann gezielt.', points: { anchor: 2, awper: 1 } },
    ],
  },
  {
    text: 'Als CT stehst du allein auf einem Bombenplatz. Mehrere Gegner kommen.',
    answers: [
      { text: 'Ich halte die Stellung und kaufe Zeit, bis Hilfe kommt.', points: { anchor: 3 } },
      { text: 'Ich falle zurück und plane mit dem Team einen Retake.', points: { igl: 2, support: 1 } },
      { text: 'Ich gehe nach vorne und überrasche sie.', points: { entry: 2, lurker: 1 } },
      { text: 'Ich hole mit der AWP einen sicheren Pick und falle zurück.', points: { awper: 3 } },
    ],
  },
  {
    text: 'Es ist eine Eco-Runde (wenig Geld). Was machst du?',
    answers: [
      { text: 'Nichts kaufen, sparen und sicher eine Position halten.', points: { anchor: 2, igl: 1 } },
      { text: 'Eine günstige Pistole kaufen und mit dem Team aggressiv pushen.', points: { entry: 2 } },
      { text: 'Granaten kaufen, damit das Team bessere Chancen hat.', points: { support: 3 } },
      { text: 'Allein schleichen und später Waffen der Gegner aufsammeln.', points: { lurker: 2 } },
    ],
  },
  {
    text: 'Was macht dir in einer Runde am meisten Spaß?',
    answers: [
      { text: 'Den ersten Kill holen und Platz schaffen.', points: { entry: 3 } },
      { text: 'Einen perfekten Scope-Schuss treffen.', points: { awper: 3 } },
      { text: 'Die Gegner mit einer klugen Taktik überlisten.', points: { igl: 3 } },
      { text: 'Unbemerkt hinter die Gegner gelangen.', points: { lurker: 3 } },
    ],
  },
  {
    text: 'Dein Mitspieler wird direkt neben dir erschossen. Wie reagierst du?',
    answers: [
      { text: 'Ich trade ihn sofort und gehe auf den Gegner.', points: { entry: 2, support: 1 } },
      { text: 'Ich sage durch, wo der Gegner steht.', points: { support: 2, igl: 1 } },
      { text: 'Ich bleibe auf Position und lasse den Gegner zu mir kommen.', points: { anchor: 3 } },
      { text: 'Ich nutze die Ablenkung und wechsle die Position.', points: { lurker: 2, awper: 1 } },
    ],
  },
  {
    text: 'Wie viele Granaten-Lineups kennst du?',
    answers: [
      { text: 'Viele – für fast jede Map Smokes, Flashes und Molotows.', points: { support: 3, igl: 1 } },
      { text: 'Ein paar wichtige für meine eigenen Positionen.', points: { anchor: 2, lurker: 1 } },
      { text: 'Kaum welche, ich verlasse mich auf mein Aim.', points: { entry: 2, awper: 1 } },
    ],
  },
  {
    text: 'Es läuft schlecht, das Team ist verunsichert. Was tust du?',
    answers: [
      { text: 'Ich übernehme und sage eine klare Taktik an.', points: { igl: 3 } },
      { text: 'Ich motiviere das Team und unterstütze, wo ich kann.', points: { support: 3 } },
      { text: 'Ich konzentriere mich auf mein eigenes Spiel.', points: { lurker: 2, awper: 1 } },
      { text: 'Ich versuche, mit einem mutigen Push alles zu drehen.', points: { entry: 3 } },
    ],
  },
  {
    text: 'Welche Position spielst du auf der CT-Seite am liebsten?',
    answers: [
      { text: 'Allein auf einem Bombenplatz, den ich gut kenne.', points: { anchor: 3 } },
      { text: 'Eine lange Sichtlinie, z. B. Mid oder A-Long.', points: { awper: 3 } },
      { text: 'Weit vorne, um früh Infos zu holen.', points: { entry: 2, lurker: 1 } },
      { text: 'Flexibel – dort, wo das Team mich braucht.', points: { support: 2, igl: 1 } },
    ],
  },
  {
    text: 'Am Ende steht es 1 gegen 2. Wie gehst du den Clutch an?',
    answers: [
      { text: 'Ruhig bleiben, auf Schritte hören und die Gegner einzeln erwischen.', points: { lurker: 3 } },
      { text: 'Schnell und überraschend angreifen.', points: { entry: 3 } },
      { text: 'Mit dem Scope einen Winkel halten und warten.', points: { awper: 3 } },
      { text: 'Die Zeit im Blick behalten und die Bombe absichern.', points: { anchor: 2, igl: 1 } },
    ],
  },
  {
    text: 'Was sagen deine Mitspieler am ehesten über dich?',
    answers: [
      { text: '„Du gehst immer vorne rein.“', points: { entry: 3 } },
      { text: '„Auf deine Smokes und Flashes ist Verlass.“', points: { support: 3 } },
      { text: '„Du hast immer einen Plan.“', points: { igl: 3 } },
      { text: '„Du tauchst plötzlich hinter den Gegnern auf.“', points: { lurker: 3 } },
    ],
  },
];

// ---------------------------------------------------------------------------
// Auswertung
// ---------------------------------------------------------------------------

export interface Score {
  role: RoleId;
  points: number;
  max: number;
  /** Erreichte Punkte im Verhältnis zu den maximal möglichen Punkten dieser Rolle. */
  percent: number;
}

function zero(): Record<RoleId, number> {
  return { entry: 0, support: 0, lurker: 0, awper: 0, igl: 0, anchor: 0 };
}

function add(target: Record<RoleId, number>, p: Points, factor = 1) {
  for (const r of ROLE_IDS) target[r] += (p[r] ?? 0) * factor;
}

/** Höchste erreichbare Punktzahl je Rolle (für die Prozentwerte). */
function maxPoints(): Record<RoleId, number> {
  const max = zero();
  for (const r of ROLE_IDS) {
    for (const s of SLIDERS) max[r] += Math.max(s.low[r] ?? 0, s.high[r] ?? 0);
    for (const w of WEAPON_PREFS) max[r] += w.points[r] ?? 0;
    max[r] += Math.max(...SIDE_PREFS.map((s) => s.points[r] ?? 0));
    for (const q of QUESTIONS) max[r] += Math.max(...q.answers.map((a) => a.points[r] ?? 0));
  }
  return max;
}

/** answers[i] = Index der gewählten Antwort zu Frage i. */
export function evaluate(prefs: Prefs, answers: number[]): Score[] {
  const pts = zero();
  for (const s of SLIDERS) {
    const v = prefs[s.id] / SLIDER_STEPS;
    add(pts, s.low, 1 - v);
    add(pts, s.high, v);
  }
  for (const w of WEAPON_PREFS) if (prefs.weapons.includes(w.id)) add(pts, w.points);
  add(pts, SIDE_PREFS.find((s) => s.id === prefs.side)?.points ?? {});
  QUESTIONS.forEach((q, i) => {
    const a = q.answers[answers[i]];
    if (a) add(pts, a.points);
  });
  const max = maxPoints();
  return ROLE_IDS.map((role) => ({
    role,
    points: Math.round(pts[role] * 10) / 10,
    max: max[role],
    percent: max[role] ? Math.round((pts[role] / max[role]) * 100) : 0,
  })).sort((a, b) => b.percent - a.percent || b.points - a.points);
}
