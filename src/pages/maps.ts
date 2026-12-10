// Maps – vorerst Platzhalter. Später: Map-Editor (eigenes Bild importieren, Markierungen setzen).
// Die Daten dafür sind in store.ts (AppData.maps / MapData) bereits vorgesehen.
import { MAPS } from '../data/maps';
import { navigate } from '../router';
import { getStrategies } from '../store';
import { h } from '../ui/dom';
import { icon } from '../ui/icons';
import type { Page } from './shared';

export function mapsPage(): Page {
  const el = h('div', { class: 'page page--maps' });
  const render = () => {
    el.innerHTML = '';
    const counts = new Map<string, number>();
    for (const s of getStrategies()) if (s.map) counts.set(s.map, (counts.get(s.map) ?? 0) + 1);

    el.append(
      h(
        'section',
        { class: 'card soon' },
        h('div', { class: 'soon-ico', html: icon('image') }),
        h('div', null, h('h2', null, 'Map-Editor kommt bald'), h('p', null, 'Hier kannst du später eigene Map-Bilder importieren und Positionen, Smokes und Laufwege markieren.')),
      ),
      h('p', { class: 'muted small' }, 'Tippe auf eine Map, um die zugehörigen Strategien zu sehen.'),
      h(
        'div',
        { class: 'map-grid stagger' },
        MAPS.map((m) =>
          h(
            'button',
            { class: `map-tile tappable map-tile--${m.id}`, onclick: () => navigate(`/strategies?map=${m.id}&side=`) },
            h('span', { class: 'map-tile-ico', html: icon('pin') }),
            h('strong', null, m.name),
            h('small', null, `${counts.get(m.id) ?? 0} ${counts.get(m.id) === 1 ? 'Strategie' : 'Strategien'}`),
          ),
        ),
      ),
    );
  };
  render();
  return { title: 'Maps', el, update: render };
}
