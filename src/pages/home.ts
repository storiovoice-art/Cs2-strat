import { navigate } from '../router';
import { getMembers, getStrategies } from '../store';
import { h } from '../ui/dom';
import { icon } from '../ui/icons';
import { openStrategyDialog } from '../ui/strategyDialog';
import { emptyState, sectionTitle, strategyCard, type Page } from './shared';

export function homePage(): Page {
  const el = h('div', { class: 'page page--home' });

  const render = () => {
    el.innerHTML = '';
    const strategies = getStrategies();
    const members = getMembers();
    const tCount = strategies.filter((s) => s.side === 'T').length;
    const ctCount = strategies.filter((s) => s.side === 'CT').length;

    const create = () => openStrategyDialog(undefined, (s) => navigate(`/strategy/${s.id}`));

    el.append(
      h(
        'section',
        { class: 'hero' },
        h('div', { class: 'hero-glow' }),
        h('div', { class: 'hero-ico', html: icon('crosshair') }),
        h('h1', null, 'Bereit für die nächste Runde?'),
        h('p', null, 'Plane Strategien, verteile Rollen und lege Utility fest – alles offline auf deinem Gerät.'),
        h('button', { class: 'btn btn--primary btn--lg btn--block', onclick: create, html: icon('plus') + 'Strategie anlegen' }),
      ),
      h(
        'section',
        { class: 'stats' },
        stat(strategies.length, 'Strategien', () => navigate('/strategies')),
        stat(tCount, 'T-Seite', () => navigate('/strategies?side=T'), 't'),
        stat(ctCount, 'CT-Seite', () => navigate('/strategies?side=CT'), 'ct'),
        stat(members.length, 'Team', () => navigate('/team')),
      ),
    );

    const recent = [...strategies].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5);
    el.append(
      sectionTitle(
        'Zuletzt bearbeitet',
        strategies.length
          ? h('button', { class: 'link-btn', onclick: () => navigate('/strategies'), html: 'Alle anzeigen' + icon('chevronRight', 'ico ico--xs') })
          : null,
      ),
    );
    if (!recent.length) {
      el.append(
        emptyState({
          icon: 'list',
          title: 'Noch keine Strategien',
          text: 'Lege deine erste Strategie an. In der Beschreibung kannst du mit @ Spieler und mit / Waffen erwähnen.',
        }),
      );
    } else {
      el.append(h('div', { class: 'card-list stagger' }, recent.map((s) => strategyCard(s, { compact: true }))));
    }

    if (!members.length) {
      el.append(
        h(
          'button',
          { class: 'card card--hint tappable', onclick: () => navigate('/team') },
          h('span', { class: 'hint-ico', html: icon('users') }),
          h('span', { class: 'hint-text' }, h('strong', null, 'Team eintragen'), h('small', null, 'Trage deine Mitspieler ein, um sie mit @ zu erwähnen.')),
          h('span', { class: 'hint-chev', html: icon('chevronRight') }),
        ),
      );
    }
  };

  render();
  return { title: 'Strat Planner', el, update: render };
}

function stat(value: number, label: string, onClick: () => void, tone?: string) {
  return h(
    'button',
    { class: `stat tappable${tone ? ' stat--' + tone : ''}`, onclick: onClick },
    h('strong', null, String(value)),
    h('span', null, label),
  );
}
