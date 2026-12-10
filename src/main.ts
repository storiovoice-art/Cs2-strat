import './styles.css';
import { appearancePage } from './pages/appearance';
import { homePage } from './pages/home';
import { mapsPage } from './pages/maps';
import { roleTestPage } from './pages/roleTest';
import { settingsPage } from './pages/settings';
import type { Page } from './pages/shared';
import { strategiesPage } from './pages/strategies';
import { strategyDetailPage } from './pages/strategyDetail';
import { teamPage } from './pages/team';
import { exitApp, onBackButton } from './platform';
import { currentRoute, navigate, onRouteChange } from './router';
import { loadData, subscribe } from './store';
import { isMenuRight, loadAppearance } from './theme';
import { h } from './ui/dom';
import { icon } from './ui/icons';
import { closeTopLayer, hasOpenLayer, toast } from './ui/overlay';
import { openStrategyDialog } from './ui/strategyDialog';

const app = document.getElementById('app')!;

// --- Grundgerüst -----------------------------------------------------------

const menuBtn = h('button', { class: 'icon-btn topbar-menu', 'aria-label': 'Menü öffnen', html: icon('menu') });
const titleEl = h('h1', { class: 'topbar-title' });
const topbar = h('header', { class: 'topbar' }, menuBtn, titleEl);
const view = h('main', { class: 'view', id: 'view' });
const fab = h('button', { class: 'fab' });
const drawerScrim = h('div', { class: 'drawer-scrim' });
const drawer = h('nav', { class: 'drawer', 'aria-label': 'Hauptmenü' });

app.append(topbar, view, fab, drawerScrim, drawer, h('div', { id: 'layers' }), h('div', { id: 'toasts' }));

// --- Seitenmenü ------------------------------------------------------------

let strategiesOpen = true;

function navItem(opts: { ico: string; label: string; route?: string; onClick?: () => void; sub?: boolean; badge?: string }) {
  const r = currentRoute();
  const active = opts.route !== undefined && (r.path === opts.route || (opts.route === '/strategies' && r.path.startsWith('/strategy/')) || (opts.route === '/settings' && r.path.startsWith('/settings/')));
  return h(
    'button',
    {
      class: `nav-item${opts.sub ? ' nav-item--sub' : ''}${active ? ' is-active' : ''}`,
      onclick: () => {
        closeDrawer();
        if (opts.onClick) setTimeout(opts.onClick, 180);
        else if (opts.route) navigate(opts.route);
      },
    },
    h('span', { class: 'nav-ico', html: icon(opts.ico) }),
    h('span', { class: 'nav-label' }, opts.label),
    opts.badge ? h('span', { class: 'nav-badge' }, opts.badge) : null,
  );
}

function renderDrawer() {
  drawer.innerHTML = '';
  const group = h(
    'div',
    { class: `nav-group${strategiesOpen ? ' is-open' : ''}` },
    h(
      'button',
      {
        class: 'nav-item nav-group-head',
        'aria-expanded': String(strategiesOpen),
        onclick: () => {
          strategiesOpen = !strategiesOpen;
          group.classList.toggle('is-open', strategiesOpen);
        },
      },
      h('span', { class: 'nav-ico', html: icon('list') }),
      h('span', { class: 'nav-label' }, 'Strategien'),
      h('span', { class: 'nav-chev', html: icon('chevronDown') }),
    ),
    h(
      'div',
      { class: 'nav-sub' },
      h(
        'div',
        { class: 'nav-sub-inner' },
        navItem({ ico: 'plus', label: 'Strategie anlegen', sub: true, onClick: () => openStrategyDialog(undefined, (s) => navigate(`/strategy/${s.id}`)) }),
        navItem({ ico: 'filter', label: 'Strategie verwalten', route: '/strategies', sub: true }),
      ),
    ),
  );
  drawer.append(
    h(
      'div',
      { class: 'drawer-head' },
      h('div', { class: 'drawer-logo', html: icon('crosshair') }),
      h('div', null, h('strong', null, 'Strat Planner'), h('small', null, 'Counter-Strike 2')),
    ),
    h(
      'div',
      { class: 'drawer-nav' },
      navItem({ ico: 'home', label: 'Startseite', route: '/' }),
      group,
      navItem({ ico: 'users', label: 'Team', route: '/team' }),
      navItem({ ico: 'map', label: 'Maps', route: '/maps', badge: 'bald' }),
      navItem({ ico: 'sparkle', label: 'Rollen-Test', route: '/roletest' }),
      navItem({ ico: 'settings', label: 'Einstellungen', route: '/settings' }),
    ),
    h('div', { class: 'drawer-foot', html: icon('shield', 'ico ico--xs') + 'Offline · Daten nur auf diesem Gerät' }),
  );
}

function openDrawer() {
  renderDrawer();
  document.body.classList.add('drawer-open');
  (document.activeElement as HTMLElement | null)?.blur();
}
function closeDrawer() {
  document.body.classList.remove('drawer-open');
}
const drawerIsOpen = () => document.body.classList.contains('drawer-open');

menuBtn.addEventListener('click', openDrawer);
drawerScrim.addEventListener('click', closeDrawer);

// Wischen zur Menüseite schließt das Menü, Wischen vom Bildschirmrand öffnet es (Seite einstellbar).
let touchX = 0;
let touchY = 0;
let edgeSwipe = false;
document.addEventListener(
  'touchstart',
  (e) => {
    const t = e.touches[0];
    touchX = t.clientX;
    touchY = t.clientY;
    edgeSwipe = (isMenuRight() ? t.clientX > window.innerWidth - 18 : t.clientX < 18) && !hasOpenLayer();
  },
  { passive: true },
);
document.addEventListener(
  'touchend',
  (e) => {
    const t = e.changedTouches[0];
    const dx = (t.clientX - touchX) * (isMenuRight() ? -1 : 1);
    const dy = Math.abs(t.clientY - touchY);
    if (drawerIsOpen() && dx < -60 && dy < 60) closeDrawer();
    else if (edgeSwipe && dx > 60 && dy < 60) openDrawer();
  },
  { passive: true },
);

// --- Routing ---------------------------------------------------------------

let page: Page | null = null;

function resolvePage(): Page {
  const r = currentRoute();
  switch (r.parts[0]) {
    case 'strategies':
      return strategiesPage(r);
    case 'strategy':
      return strategyDetailPage(r.parts[1] ?? '');
    case 'team':
      return teamPage();
    case 'maps':
      return mapsPage();
    case 'settings':
      return r.parts[1] === 'appearance' ? appearancePage() : settingsPage();
    case 'roletest':
      return roleTestPage();
    default:
      return homePage();
  }
}

function render() {
  page?.destroy?.();
  page = resolvePage();
  titleEl.textContent = page.title;
  view.innerHTML = '';
  view.appendChild(page.el);
  page.el.classList.add('page-enter');
  view.scrollTop = 0;
  window.scrollTo(0, 0);

  if (page.fab) {
    fab.innerHTML = icon(page.fab.icon);
    fab.setAttribute('aria-label', page.fab.label);
    fab.onclick = page.fab.onClick;
    fab.classList.add('is-visible');
  } else {
    fab.classList.remove('is-visible');
    fab.onclick = null;
  }
  if (drawerIsOpen()) renderDrawer();
}

onRouteChange(render);
subscribe(() => {
  if (!page) return;
  if (page.update) page.update();
  else render();
});

// --- Android-Zurück-Taste --------------------------------------------------

let lastBack = 0;
onBackButton(() => {
  if (closeTopLayer()) return;
  if (drawerIsOpen()) return closeDrawer();
  if (page?.onBack?.()) return;
  if (currentRoute().path !== '/') {
    if (history.length > 1) history.back();
    else navigate('/', { replace: true });
    return;
  }
  const now = Date.now();
  if (now - lastBack < 2000) exitApp();
  else {
    lastBack = now;
    toast('Zum Beenden erneut „Zurück“ drücken');
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (closeTopLayer()) return;
    if (drawerIsOpen()) closeDrawer();
  }
});

// --- Start -----------------------------------------------------------------

(async () => {
  await Promise.all([loadData(), loadAppearance()]);
  render();
  requestAnimationFrame(() => document.body.classList.add('is-ready'));
})();
