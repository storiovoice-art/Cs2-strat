// Rollen-Test: Präferenzen + Situationsfragen -> passende CS2-Rolle.
import { itemIcon } from '../data/icons';
import { getItem } from '../data/items';
import {
  QUESTIONS,
  ROLE_IDS,
  ROLE_INFO,
  SIDE_PREFS,
  SLIDERS,
  SLIDER_STEPS,
  WEAPON_PREFS,
  defaultPrefs,
  evaluate,
  type Prefs,
  type RoleId,
  type Score,
} from '../roletest/data';
import { deleteResult, getResults, loadRoleTest, restoreResult, saveResult, type SavedResult } from '../roletest/store';
import { getMembers, saveMember } from '../store';
import { fullDate, h } from '../ui/dom';
import { icon } from '../ui/icons';
import { choiceDialog, toast } from '../ui/overlay';
import { emptyState, sectionTitle, type Page } from './shared';

type Step =
  | { kind: 'start' }
  | { kind: 'prefs' }
  | { kind: 'question'; index: number }
  | { kind: 'result'; scores: Score[]; saved: SavedResult | null; fromHistory: boolean };

export function roleTestPage(): Page {
  const el = h('div', { class: 'page page--roletest' });
  let step: Step = { kind: 'start' };
  let prefs: Prefs = defaultPrefs();
  let answers: number[] = [];

  const go = (next: Step) => {
    step = next;
    render();
    window.scrollTo({ top: 0 });
  };

  const startTest = () => {
    prefs = defaultPrefs();
    answers = [];
    go({ kind: 'prefs' });
  };

  const render = () => {
    el.innerHTML = '';
    const content =
      step.kind === 'start'
        ? renderStart()
        : step.kind === 'prefs'
          ? renderPrefs()
          : step.kind === 'question'
            ? renderQuestion(step.index)
            : renderResult(step);
    content.classList.add('page-enter');
    el.append(content);
  };

  // --- Startbildschirm ------------------------------------------------------

  const renderStart = () => {
    const wrap = h('div', { class: 'rt-screen' });
    wrap.append(
      h(
        'section',
        { class: 'hero' },
        h('div', { class: 'hero-glow' }),
        h('div', { class: 'hero-ico', html: icon('crosshair') }),
        h('h1', null, 'Welche Rolle passt zu dir?'),
        h(
          'p',
          null,
          `Stell in Teil A deine Vorlieben ein und beantworte in Teil B ${QUESTIONS.length} kurze Fragen zu Spielsituationen. ` +
            'Jede Antwort gibt Punkte für passende Rollen – die Auswertung läuft komplett auf deinem Gerät.',
        ),
        h('button', { class: 'btn btn--primary btn--lg btn--block', onclick: startTest, html: icon('sparkle') + 'Test starten' }),
      ),
      h(
        'div',
        { class: 'rt-role-strip' },
        ROLE_IDS.map((r) => h('span', { class: 'badge' }, ROLE_INFO[r].short)),
      ),
      sectionTitle('Letzte Ergebnisse'),
    );
    const results = getResults();
    if (!results.length) {
      wrap.append(
        emptyState({
          icon: 'clock',
          title: 'Noch keine Ergebnisse',
          text: 'Nach dem Test kannst du dein Ergebnis speichern. Es erscheint dann hier.',
        }),
      );
    } else {
      wrap.append(h('div', { class: 'card-list stagger' }, results.map(resultCard)));
    }
    return wrap;
  };

  const resultCard = (r: SavedResult) => {
    const sorted = ROLE_IDS.map((id) => ({ id, pct: r.scores[id] })).sort((a, b) => b.pct - a.pct);
    return h(
      'article',
      {
        class: 'card card--rt-result tappable',
        onclick: () =>
          go({
            kind: 'result',
            scores: sorted.map((s) => ({ role: s.id, percent: s.pct, points: 0, max: 0 })),
            saved: r,
            fromHistory: true,
          }),
      },
      h(
        'div',
        { class: 'card-top' },
        h(
          'div',
          { class: 'card-title-wrap' },
          h('h3', { class: 'card-title' }, ROLE_INFO[r.top].name, h('span', { class: 'rt-pct' }, ` ${r.scores[r.top]} %`)),
          h('div', { class: 'card-meta', html: icon('clock', 'ico ico--xs') }, fullDate(r.date)),
        ),
        h('button', {
          class: 'icon-btn card-more',
          'aria-label': 'Ergebnis löschen',
          html: icon('trash'),
          onclick: (e: Event) => {
            e.stopPropagation();
            const res = deleteResult(r.id);
            render();
            if (res)
              toast('Ergebnis gelöscht', {
                action: 'Rückgängig',
                onAction: () => {
                  restoreResult(res.result, res.index);
                  if (step.kind === 'start') render();
                },
              });
          },
        }),
      ),
      h(
        'div',
        { class: 'rt-mini' },
        sorted.slice(0, 3).map((s) =>
          h(
            'div',
            { class: 'rt-mini-row' },
            h('span', null, ROLE_INFO[s.id].short),
            h('div', { class: 'rt-bar rt-bar--sm' }, h('div', { class: 'rt-bar-fill', style: `width:${s.pct}%` })),
            h('span', { class: 'rt-mini-pct' }, `${s.pct} %`),
          ),
        ),
      ),
    );
  };

  // --- Teil A: Präferenzen -------------------------------------------------

  const progress = (label: string, current: number, total: number) =>
    h(
      'div',
      { class: 'rt-progress' },
      h('div', { class: 'rt-progress-text' }, h('span', null, label), h('span', null, `${current} / ${total}`)),
      h('div', { class: 'rt-bar' }, h('div', { class: 'rt-bar-fill', style: `width:${(current / total) * 100}%` })),
    );

  const totalSteps = QUESTIONS.length + 1;

  const renderPrefs = () => {
    const wrap = h('div', { class: 'rt-screen' });
    wrap.append(progress('Teil A · Präferenzen', 1, totalSteps));

    const sliderCards = SLIDERS.map((s) => {
      const input = h('input', {
        class: 'rt-range',
        type: 'range',
        min: '0',
        max: String(SLIDER_STEPS),
        step: '1',
        value: String(prefs[s.id]),
        'aria-label': s.label,
      });
      const setFill = () => input.style.setProperty('--fill', `${(prefs[s.id] / SLIDER_STEPS) * 100}%`);
      setFill();
      input.addEventListener('input', () => {
        prefs[s.id] = Number(input.value);
        setFill();
      });
      return h(
        'section',
        { class: 'card rt-pref' },
        h('h2', { class: 'card-label' }, s.label),
        input,
        h('div', { class: 'rt-range-ends' }, h('span', null, s.left), h('span', null, s.right)),
      );
    });

    const weaponRow = h('div', { class: 'rt-weapons' });
    const renderWeapons = () => {
      weaponRow.innerHTML = '';
      for (const w of WEAPON_PREFS) {
        const on = prefs.weapons.includes(w.id);
        weaponRow.append(
          h(
            'button',
            {
              type: 'button',
              class: `sg-item rt-weapon${on ? ' is-active' : ''}`,
              'aria-pressed': String(on),
              onclick: () => {
                prefs.weapons = on ? prefs.weapons.filter((x) => x !== w.id) : [...prefs.weapons, w.id];
                renderWeapons();
              },
            },
            h('span', { class: 'sg-ico', html: itemIcon(w.icon) }),
            h('span', { class: 'sg-name' }, w.label),
            h('span', { class: 'rt-check', html: icon('check') }),
          ),
        );
      }
    };
    renderWeapons();

    const sideSeg = h('div', { class: 'segmented' });
    const renderSide = () => {
      sideSeg.innerHTML = '';
      for (const s of SIDE_PREFS) {
        sideSeg.append(
          h(
            'button',
            {
              type: 'button',
              class: `seg${prefs.side === s.id ? ' is-active' : ''}${s.id !== 'any' ? ' seg--' + s.id.toLowerCase() : ''}`,
              onclick: () => {
                prefs.side = s.id;
                renderSide();
              },
            },
            s.label,
          ),
        );
      }
    };
    renderSide();

    wrap.append(
      sliderCards[0],
      h(
        'section',
        { class: 'card rt-pref' },
        h('h2', { class: 'card-label' }, 'Bevorzugte Waffen ', h('em', { class: 'rt-hint' }, 'Mehrfachauswahl')),
        weaponRow,
      ),
      h('section', { class: 'card rt-pref' }, h('h2', { class: 'card-label' }, 'Lieber Seite'), sideSeg),
      ...sliderCards.slice(1),
      h(
        'div',
        { class: 'rt-nav' },
        h('button', { class: 'btn btn--ghost', onclick: () => go({ kind: 'start' }), html: icon('chevronLeft') + 'Zurück' }),
        h('button', { class: 'btn btn--primary', onclick: () => go({ kind: 'question', index: 0 }) }, 'Zu den Fragen'),
      ),
    );
    return wrap;
  };

  // --- Teil B: Fragen ------------------------------------------------------

  const renderQuestion = (index: number) => {
    const q = QUESTIONS[index];
    const wrap = h('div', { class: 'rt-screen' });
    wrap.append(
      progress(`Teil B · Frage ${index + 1} von ${QUESTIONS.length}`, index + 2, totalSteps),
      h('section', { class: 'card rt-question' }, h('h2', null, q.text)),
    );
    const list = h('div', { class: 'rt-answers stagger' });
    let locked = false;
    q.answers.forEach((a, i) => {
      list.append(
        h(
          'button',
          {
            class: `choice rt-answer${answers[index] === i ? ' is-active' : ''}`,
            onclick: (e: Event) => {
              if (locked) return;
              locked = true;
              answers[index] = i;
              list.querySelectorAll('.rt-answer').forEach((b) => b.classList.remove('is-active'));
              (e.currentTarget as HTMLElement).classList.add('is-active');
              setTimeout(() => {
                if (index + 1 < QUESTIONS.length) go({ kind: 'question', index: index + 1 });
                else go({ kind: 'result', scores: evaluate(prefs, answers), saved: null, fromHistory: false });
              }, 260);
            },
          },
          h('span', { class: 'rt-answer-key' }, String.fromCharCode(65 + i)),
          h('span', { class: 'choice-text' }, h('strong', null, a.text)),
        ),
      );
    });
    wrap.append(
      list,
      h(
        'div',
        { class: 'rt-nav' },
        h('button', {
          class: 'btn btn--ghost',
          onclick: () => (index === 0 ? go({ kind: 'prefs' }) : go({ kind: 'question', index: index - 1 })),
          html: icon('chevronLeft') + 'Zurück',
        }),
        answers[index] !== undefined
          ? h(
              'button',
              {
                class: 'btn btn--soft',
                onclick: () =>
                  index + 1 < QUESTIONS.length
                    ? go({ kind: 'question', index: index + 1 })
                    : go({ kind: 'result', scores: evaluate(prefs, answers), saved: null, fromHistory: false }),
                html: 'Weiter' + icon('chevronRight'),
              },
            )
          : null,
      ),
    );
    return wrap;
  };

  // --- Ergebnis -------------------------------------------------------------

  const renderResult = (st: Extract<Step, { kind: 'result' }>) => {
    const { scores } = st;
    const top = scores[0];
    const info = ROLE_INFO[top.role];
    const wrap = h('div', { class: 'rt-screen' });

    if (st.fromHistory && st.saved) {
      wrap.append(
        h('button', { class: 'link-btn back-link', onclick: () => go({ kind: 'start' }), html: icon('chevronLeft', 'ico ico--xs') + 'Rollen-Test' }),
        h('div', { class: 'detail-meta' }, `Gespeichertes Ergebnis vom ${fullDate(st.saved.date)}`),
      );
    }

    wrap.append(
      h(
        'section',
        { class: 'hero rt-top' },
        h('div', { class: 'hero-glow' }),
        h('span', { class: 'rt-top-label' }, 'Deine beste Rolle'),
        h('div', { class: 'rt-top-row' }, h('h1', null, info.name), h('strong', { class: 'rt-top-pct' }, `${top.percent} %`)),
        h('div', { class: 'rt-bar' }, h('div', { class: 'rt-bar-fill', style: `width:${top.percent}%` })),
        h('p', null, info.description),
      ),
      h(
        'section',
        { class: 'card' },
        h('h2', { class: 'card-label' }, 'Typische Aufgaben'),
        h('ul', { class: 'rt-list' }, info.tasks.map((t) => h('li', null, t))),
      ),
      h(
        'section',
        { class: 'card' },
        h('h2', { class: 'card-label' }, 'Passende Waffen & Utility'),
        h(
          'div',
          { class: 'chip-cloud' },
          info.weapons.map((id) =>
            h('span', { class: 'chip chip--item', html: `<span class="chip-ico">${itemIcon(id)}</span>` }, getItem(id)?.name ?? id),
          ),
        ),
      ),
      h(
        'section',
        { class: 'card' },
        h('h2', { class: 'card-label' }, 'Tipps'),
        h('ul', { class: 'rt-list rt-list--tips' }, info.tips.map((t) => h('li', null, t))),
      ),
      h(
        'section',
        { class: 'card' },
        h('h2', { class: 'card-label' }, 'Weitere Rollen'),
        h(
          'div',
          { class: 'rt-bars' },
          scores.slice(1).map((s) =>
            h(
              'div',
              { class: 'rt-bar-row' },
              h('div', { class: 'rt-bar-head' }, h('span', null, ROLE_INFO[s.role].name), h('strong', null, `${s.percent} %`)),
              h('div', { class: 'rt-bar' }, h('div', { class: 'rt-bar-fill rt-bar-fill--muted', style: `width:${s.percent}%` })),
            ),
          ),
        ),
        !st.fromHistory
          ? h(
              'details',
              { class: 'rt-explain' },
              h('summary', null, 'Wie wird gerechnet?'),
              h(
                'p',
                { class: 'muted small' },
                'Jede Präferenz und jede Antwort vergibt Punkte an passende Rollen (Schieberegler anteilig). ' +
                  'Der Prozentwert ist der Anteil der erreichten an den maximal möglichen Punkten der jeweiligen Rolle.',
              ),
              h(
                'ul',
                { class: 'rt-list small' },
                scores.map((s) => h('li', null, `${ROLE_INFO[s.role].name}: ${fmt(s.points)} von ${s.max} Punkten`)),
              ),
            )
          : null,
      ),
    );

    const actions = h('div', { class: 'rt-actions' });
    const saveBtn = h('button', {
      class: 'btn btn--primary btn--lg',
      disabled: !!st.saved,
      html: st.saved ? icon('check') + 'Gespeichert' : icon('download') + 'Ergebnis speichern',
      onclick: () => {
        if (st.saved) return;
        st.saved = saveResult(top.role, Object.fromEntries(scores.map((s) => [s.role, s.percent])) as Record<RoleId, number>);
        saveBtn.innerHTML = icon('check') + 'Gespeichert';
        saveBtn.disabled = true;
        toast('Ergebnis gespeichert', { kind: 'ok' });
      },
    });
    if (!st.fromHistory) actions.append(saveBtn);
    actions.append(h('button', { class: 'btn btn--soft', onclick: startTest, html: icon('sparkle') + 'Test wiederholen' }));
    if (getMembers().length) {
      actions.append(
        h('button', {
          class: 'btn btn--soft',
          onclick: () => assignToMember(info.short),
          html: icon('users') + 'Einem Teammitglied zuordnen',
        }),
      );
    }
    wrap.append(actions);
    return wrap;
  };

  const assignToMember = async (roleName: string) => {
    const members = getMembers();
    const id = await choiceDialog({
      title: `„${roleName}“ zuordnen`,
      message: 'Die Rolle wird beim gewählten Mitglied im Team eingetragen.',
      choices: members.map((m) => ({ value: m.id, label: m.name, desc: m.role ? `Bisher: ${m.role}` : 'Noch keine Rolle', icon: 'users' })),
    });
    const m = members.find((x) => x.id === id);
    if (!m) return;
    saveMember({ id: m.id, name: m.name, role: roleName });
    toast(`${m.name} ist jetzt ${roleName}`, { kind: 'ok' });
  };

  // Gespeicherte Ergebnisse laden, dann anzeigen.
  render();
  void loadRoleTest().then(() => {
    if (step.kind === 'start') render();
  });

  return {
    title: 'Rollen-Test',
    el,
    // Änderungen an Strategien/Team sollen einen laufenden Test nicht zurücksetzen.
    update: () => {
      if (step.kind === 'start') render();
    },
    onBack: () => {
      if (step.kind === 'start') return false;
      if (step.kind === 'prefs') go({ kind: 'start' });
      else if (step.kind === 'question') go(step.index === 0 ? { kind: 'prefs' } : { kind: 'question', index: step.index - 1 });
      else go({ kind: 'start' });
      return true;
    },
  };
}

function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');
}
