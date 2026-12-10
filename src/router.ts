// Einfacher Hash-Router: #/pfad?param=wert

export interface Route {
  path: string;
  parts: string[];
  query: URLSearchParams;
}

export function currentRoute(): Route {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = raw.split('?');
  return { path, parts: path.split('/').filter(Boolean), query: new URLSearchParams(qs ?? '') };
}

export function navigate(path: string, opts: { replace?: boolean } = {}) {
  const target = '#' + path;
  if (location.hash === target) return;
  if (opts.replace) history.replaceState(null, '', target);
  else location.hash = path;
  if (opts.replace) window.dispatchEvent(new HashChangeEvent('hashchange'));
}

export function onRouteChange(fn: () => void) {
  window.addEventListener('hashchange', fn);
}
