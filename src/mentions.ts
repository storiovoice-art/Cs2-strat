// Erwähnungen (@Personen, /Waffen) – Darstellung als Chips und Umwandlung in Text.
import { getItem } from './data/items';
import { itemIcon } from './data/icons';
import { getMember, getMembers, type MentionKind, type Token } from './store';
import { esc } from './ui/dom';

export interface RoleDef {
  id: string;
  label: string;
  hint: string;
}

/** Vorgefertigte Rollen. Player1–5 sind feste Platzhalter. */
export const ROLES: RoleDef[] = [
  { id: 'player1', label: 'Player1', hint: 'Platzhalter' },
  { id: 'player2', label: 'Player2', hint: 'Platzhalter' },
  { id: 'player3', label: 'Player3', hint: 'Platzhalter' },
  { id: 'player4', label: 'Player4', hint: 'Platzhalter' },
  { id: 'player5', label: 'Player5', hint: 'Platzhalter' },
  { id: 'igl', label: 'IGL', hint: 'Ingame-Leader' },
  { id: 'entry', label: 'Entry', hint: 'Entry-Fragger' },
  { id: 'awper', label: 'AWPer', hint: 'Scharfschütze' },
  { id: 'support', label: 'Support', hint: 'Unterstützung' },
  { id: 'lurker', label: 'Lurker', hint: 'Einzelgänger' },
];

export const MEMBER_ROLE_SUGGESTIONS = ['IGL', 'Entry', 'AWPer', 'Support', 'Lurker', 'Rifler', 'Anchor', 'Coach', 'Ersatz'];

export interface MentionRef {
  kind: MentionKind;
  id: string;
  label: string;
}

/** Aktueller Anzeigename (Teammitglieder können umbenannt oder gelöscht werden). */
export function resolveLabel(m: MentionRef): { label: string; missing: boolean } {
  if (m.kind === 'member') {
    const mem = getMember(m.id);
    return mem ? { label: mem.name, missing: false } : { label: m.label, missing: true };
  }
  if (m.kind === 'item') {
    const it = getItem(m.id);
    return it ? { label: it.name, missing: false } : { label: m.label, missing: true };
  }
  const r = ROLES.find((x) => x.id === m.id);
  return { label: r?.label ?? m.label, missing: false };
}

/** HTML eines Chips. Im Editor ist er nicht editierbar und wird als Ganzes gelöscht. */
export function chipHtml(m: MentionRef, editable: boolean): string {
  const { label, missing } = resolveLabel(m);
  const cls = `chip chip--${m.kind}${missing ? ' chip--missing' : ''}`;
  const attrs =
    `class="${cls}" data-kind="${m.kind}" data-id="${esc(m.id)}" data-label="${esc(label)}"` +
    (m.kind === 'item' ? ` data-cat="${getItem(m.id)?.cat ?? 'knife'}"` : '') +
    (editable ? ' contenteditable="false"' : '') +
    (missing ? ' title="Nicht mehr im Team"' : '');
  const inner =
    m.kind === 'item' ? `<span class="chip-ico">${itemIcon(m.id)}</span>${esc(label)}` : `<span class="chip-at">@</span>${esc(label)}`;
  return `<span ${attrs}>${inner}</span>`;
}

/** Wandelt Tokens in anzeigbares HTML (nur lesen). */
export function tokensToHtml(tokens: Token[]): string {
  return tokens
    .map((t) => (t.t === 'text' ? esc(t.v) : chipHtml(t, false)))
    .join('');
}

/** Reiner Text (für Suche und Vorschau). */
export function tokensToPlain(tokens: Token[]): string {
  return tokens
    .map((t) => {
      if (t.t === 'text') return t.v;
      const { label } = resolveLabel(t);
      return t.kind === 'item' ? label : '@' + label;
    })
    .join('');
}

export function isEmptyDesc(tokens: Token[]): boolean {
  return !tokens.some((t) => t.t === 'mention' || t.v.trim());
}

/** Alle erwähnten Items/Personen (eindeutig) – für die Übersicht in der Detailansicht. */
export function collectMentions(tokens: Token[]) {
  const seen = new Set<string>();
  const out: MentionRef[] = [];
  for (const t of tokens) {
    if (t.t !== 'mention') continue;
    const key = t.kind + ':' + t.id;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}

export interface PersonOption extends MentionRef {
  hint: string;
  group: 'Team' | 'Rollen';
}

export function personOptions(): PersonOption[] {
  const members: PersonOption[] = getMembers().map((m) => ({
    kind: 'member',
    id: m.id,
    label: m.name,
    hint: m.role || 'Teammitglied',
    group: 'Team',
  }));
  const roles: PersonOption[] = ROLES.map((r) => ({ kind: 'role', id: r.id, label: r.label, hint: r.hint, group: 'Rollen' }));
  return [...members, ...roles];
}
