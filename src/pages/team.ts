// Team: Mitglieder eintragen, bearbeiten, löschen.
import { MEMBER_ROLE_SUGGESTIONS } from '../mentions';
import { deleteMember, getMembers, restoreMember, saveMember, type Member } from '../store';
import { h } from '../ui/dom';
import { icon } from '../ui/icons';
import { actionSheet, confirmDialog, openDialog, toast } from '../ui/overlay';
import { emptyState, type Page } from './shared';

export function teamPage(): Page {
  const el = h('div', { class: 'page page--team' });

  const render = () => {
    el.innerHTML = '';
    const members = getMembers();
    el.append(
      h(
        'div',
        { class: 'info-banner' },
        h('span', { html: icon('at') }),
        h('p', null, 'Eingetragene Mitglieder kannst du in Strategie-Beschreibungen mit ', h('strong', null, '@'), ' erwähnen.'),
      ),
    );
    if (!members.length) {
      el.append(
        emptyState({
          icon: 'users',
          title: 'Noch keine Mitglieder',
          text: 'Trage dein Team ein – Name und optional eine Rolle.',
          action: { label: 'Mitglied hinzufügen', onClick: () => openMemberDialog() },
        }),
      );
      return;
    }
    const list = h('div', { class: 'card-list stagger' });
    for (const m of members) list.append(memberCard(m));
    el.append(list);
  };

  render();
  return {
    title: 'Team',
    el,
    update: render,
    fab: { label: 'Mitglied hinzufügen', icon: 'plus', onClick: () => openMemberDialog() },
  };
}

function memberCard(m: Member) {
  return h(
    'article',
    { class: 'card card--member tappable', onclick: () => openMemberDialog(m) },
    h('span', { class: 'avatar' }, initials(m.name)),
    h('div', { class: 'member-text' }, h('strong', null, m.name), h('small', null, m.role || 'Keine Rolle')),
    h('button', {
      class: 'icon-btn',
      'aria-label': 'Aktionen',
      html: icon('more'),
      onclick: (e: Event) => {
        e.stopPropagation();
        actionSheet(m.name, [
          { label: 'Bearbeiten', icon: 'edit', onSelect: () => openMemberDialog(m) },
          { label: 'Löschen', icon: 'trash', danger: true, onSelect: () => removeMember(m) },
        ]);
      },
    }),
  );
}

async function removeMember(m: Member) {
  const ok = await confirmDialog({
    title: `${m.name} löschen?`,
    message: 'Bestehende Erwähnungen in Strategien bleiben als Text erhalten.',
    confirmLabel: 'Löschen',
    danger: true,
  });
  if (!ok) return;
  const res = deleteMember(m.id);
  if (res) toast('Mitglied gelöscht', { action: 'Rückgängig', onAction: () => restoreMember(res.member, res.index) });
}

function openMemberDialog(existing?: Member) {
  const name = h('input', {
    class: 'input',
    type: 'text',
    maxLength: 40,
    placeholder: 'Spielername',
    value: existing?.name ?? '',
    autocomplete: 'off',
    enterkeyhint: 'next',
  });
  const role = h('input', {
    class: 'input',
    type: 'text',
    maxLength: 40,
    placeholder: 'z. B. Entry, AWPer, IGL',
    value: existing?.role ?? '',
    autocomplete: 'off',
    enterkeyhint: 'done',
  });
  const err = h('div', { class: 'field-error' });
  const roleChips = h('div', { class: 'pill-row pill-row--wrap' });
  const renderChips = () => {
    roleChips.innerHTML = '';
    for (const r of MEMBER_ROLE_SUGGESTIONS) {
      roleChips.append(
        h(
          'button',
          {
            type: 'button',
            class: `pill pill--sm${role.value.trim().toLowerCase() === r.toLowerCase() ? ' is-active' : ''}`,
            onclick: () => {
              role.value = role.value.trim().toLowerCase() === r.toLowerCase() ? '' : r;
              renderChips();
            },
          },
          r,
        ),
      );
    }
  };
  renderChips();
  role.addEventListener('input', renderChips);

  const body = h(
    'div',
    { class: 'form' },
    h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Name'), name, err),
    h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Rolle ', h('em', null, 'optional')), role),
    roleChips,
  );
  const footer = h('div', { class: 'btn-row' });
  const d = openDialog({ title: existing ? 'Mitglied bearbeiten' : 'Mitglied hinzufügen', body, footer, className: 'panel--form' });

  const save = () => {
    const n = name.value.trim();
    if (!n) {
      err.textContent = 'Bitte gib einen Namen ein.';
      name.classList.add('has-error');
      name.focus();
      return;
    }
    const dup = getMembers().find((m) => m.id !== existing?.id && m.name.toLowerCase() === n.toLowerCase());
    if (dup) {
      err.textContent = 'Dieser Name ist bereits im Team.';
      name.classList.add('has-error');
      return;
    }
    saveMember({ id: existing?.id, name: n, role: role.value.trim() });
    d.close();
    toast(existing ? 'Mitglied gespeichert' : 'Mitglied hinzugefügt', { kind: 'ok' });
  };
  name.addEventListener('input', () => {
    err.textContent = '';
    name.classList.remove('has-error');
  });
  name.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      role.focus();
    }
  });
  role.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      save();
    }
  });
  footer.append(
    h('button', { class: 'btn btn--ghost', type: 'button', onclick: () => d.close() }, 'Abbrechen'),
    h('button', { class: 'btn btn--primary', type: 'button', onclick: save }, 'Speichern'),
  );
  if (!existing) setTimeout(() => name.focus(), 280);
}

function initials(name: string) {
  const p = name.trim().split(/\s+/);
  return ((p[0]?.[0] ?? '') + (p[1]?.[0] ?? '')).toUpperCase() || '?';
}
