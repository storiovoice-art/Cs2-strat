// Dialoge, Aktionsmenüs, Bestätigungen und Hinweise (Toasts).
import { h } from './dom';
import { icon } from './icons';

interface Layer {
  close: () => void;
}

/** Stapel offener Ebenen – die Zurück-Taste schließt immer die oberste. */
const stack: Layer[] = [];

export function closeTopLayer(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.close();
  return true;
}

export function hasOpenLayer(): boolean {
  return stack.length > 0;
}

function root(): HTMLElement {
  return document.getElementById('layers')!;
}

export interface DialogOptions {
  title: string;
  body: HTMLElement;
  footer?: HTMLElement;
  /** 'dialog' = Karte in der Mitte/oben, 'sheet' = von unten. */
  variant?: 'dialog' | 'sheet';
  className?: string;
  onClose?: () => void;
  /** Rückgabe false verhindert das Schließen (z. B. ungespeicherte Änderungen). */
  beforeClose?: () => boolean | Promise<boolean>;
}

export interface DialogHandle {
  el: HTMLElement;
  close: (force?: boolean) => void;
}

export function openDialog(opts: DialogOptions): DialogHandle {
  const variant = opts.variant ?? 'dialog';
  const scrim = h('div', { class: 'scrim' });
  const closeBtn = h('button', { class: 'icon-btn', 'aria-label': 'Schließen', html: icon('x') });
  const panel = h(
    'div',
    { class: `panel panel--${variant} ${opts.className ?? ''}`, role: 'dialog', 'aria-modal': 'true' },
    h('div', { class: 'panel-head' }, variant === 'sheet' ? h('div', { class: 'grabber' }) : null, h('h2', null, opts.title), closeBtn),
    h('div', { class: 'panel-body' }, opts.body),
    opts.footer ? h('div', { class: 'panel-foot' }, opts.footer) : null,
  );
  const wrap = h('div', { class: `overlay overlay--${variant}` }, scrim, panel);
  root().appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('is-open'));

  let closed = false;
  const layer: Layer = { close: () => void tryClose() };

  const doClose = () => {
    if (closed) return;
    closed = true;
    const i = stack.indexOf(layer);
    if (i >= 0) stack.splice(i, 1);
    wrap.classList.remove('is-open');
    wrap.classList.add('is-closing');
    const active = document.activeElement as HTMLElement | null;
    if (active && wrap.contains(active)) active.blur();
    setTimeout(() => wrap.remove(), 260);
    opts.onClose?.();
  };

  const tryClose = async (force = false) => {
    if (closed) return;
    if (!force && opts.beforeClose && !(await opts.beforeClose())) return;
    doClose();
  };

  stack.push(layer);
  scrim.addEventListener('click', () => void tryClose());
  closeBtn.addEventListener('click', () => void tryClose());
  return { el: panel, close: (force = true) => void tryClose(force) };
}

export interface SheetAction {
  label: string;
  icon?: string;
  danger?: boolean;
  onSelect: () => void;
}

/** Aktionsmenü von unten (gut mit dem Daumen erreichbar). */
export function actionSheet(title: string, actions: SheetAction[]) {
  const list = h('div', { class: 'action-list' });
  const d = openDialog({ title, body: list, variant: 'sheet', className: 'panel--actions' });
  for (const a of actions) {
    list.appendChild(
      h(
        'button',
        {
          class: `action-item${a.danger ? ' is-danger' : ''}`,
          onclick: () => {
            d.close();
            setTimeout(a.onSelect, 120);
          },
        },
        a.icon ? h('span', { class: 'action-ico', html: icon(a.icon) }) : null,
        h('span', null, a.label),
      ),
    );
  }
}

export function confirmDialog(opts: {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}): Promise<boolean> {
  return new Promise((resolve) => {
    let result = false;
    const footer = h('div', { class: 'btn-row' });
    const d = openDialog({
      title: opts.title,
      body: h('p', { class: 'dialog-text' }, opts.message),
      footer,
      className: 'panel--small',
      onClose: () => resolve(result),
    });
    footer.append(
      h('button', { class: 'btn btn--ghost', onclick: () => d.close() }, opts.cancelLabel ?? 'Abbrechen'),
      h(
        'button',
        {
          class: `btn ${opts.danger ? 'btn--danger' : 'btn--primary'}`,
          onclick: () => {
            result = true;
            d.close();
          },
        },
        opts.confirmLabel ?? 'OK',
      ),
    );
  });
}

/** Auswahl aus mehreren Optionen als Dialog. Liefert den Wert oder null. */
export function choiceDialog<T extends string>(opts: {
  title: string;
  message?: string;
  choices: { value: T; label: string; desc?: string; icon?: string; danger?: boolean }[];
}): Promise<T | null> {
  return new Promise((resolve) => {
    let result: T | null = null;
    const list = h('div', { class: 'choice-list' });
    const body = h('div', null, opts.message ? h('p', { class: 'dialog-text' }, opts.message) : null, list);
    const d = openDialog({ title: opts.title, body, variant: 'sheet', onClose: () => resolve(result) });
    for (const c of opts.choices) {
      list.appendChild(
        h(
          'button',
          {
            class: `choice${c.danger ? ' is-danger' : ''}`,
            onclick: () => {
              result = c.value;
              d.close();
            },
          },
          c.icon ? h('span', { class: 'choice-ico', html: icon(c.icon) }) : null,
          h('span', { class: 'choice-text' }, h('strong', null, c.label), c.desc ? h('small', null, c.desc) : null),
        ),
      );
    }
  });
}

// ---------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------

export function toast(message: string, opts: { action?: string; onAction?: () => void; duration?: number; kind?: 'error' | 'ok' } = {}) {
  const host = document.getElementById('toasts')!;
  host.querySelectorAll('.toast').forEach((t) => dismiss(t as HTMLElement));
  const el = h(
    'div',
    { class: `toast${opts.kind ? ' toast--' + opts.kind : ''}`, role: 'status' },
    h('span', { class: 'toast-msg' }, message),
    opts.action
      ? h(
          'button',
          {
            class: 'toast-action',
            onclick: () => {
              opts.onAction?.();
              dismiss(el);
            },
          },
          opts.action,
        )
      : null,
  );
  host.appendChild(el);
  requestAnimationFrame(() => el.classList.add('is-open'));
  const timer = setTimeout(() => dismiss(el), opts.duration ?? (opts.action ? 5000 : 2800));
  el.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('.toast-action')) return;
    clearTimeout(timer);
    dismiss(el);
  });
}

function dismiss(el: HTMLElement) {
  if (el.classList.contains('is-closing')) return;
  el.classList.remove('is-open');
  el.classList.add('is-closing');
  setTimeout(() => el.remove(), 250);
}
