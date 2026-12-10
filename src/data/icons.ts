// Eigene, einheitliche Vektor-Symbole für alle Waffen und Items.
// Alle Symbole sind Silhouetten in einer Farbe (currentColor), Mündung zeigt nach rechts.
// Höhe ist immer 24 Einheiten, die Breite hängt von der Waffe ab.

type Num = number;

class Sketch {
  private fills: string[] = [];
  private strokes: string[] = [];
  readonly w: Num;
  constructor(w: Num) {
    this.w = w;
  }

  /** Gefülltes Polygon aus Punktpaaren. */
  poly(...p: Num[]): this {
    let d = '';
    for (let i = 0; i < p.length; i += 2) d += (i ? 'L' : 'M') + r(p[i]) + ' ' + r(p[i + 1]);
    this.fills.push(`<path d="${d}Z"/>`);
    return this;
  }
  /** Gefülltes Rechteck. */
  rect(x: Num, y: Num, w: Num, h: Num): this {
    return this.poly(x, y, x + w, y, x + w, y + h, x, y + h);
  }
  /** Freier Pfad (gefüllt). evenodd erlaubt Löcher. */
  path(d: string, evenodd = false): this {
    this.fills.push(`<path d="${d}"${evenodd ? ' fill-rule="evenodd"' : ''}/>`);
    return this;
  }
  circle(cx: Num, cy: Num, rad: Num): this {
    this.fills.push(`<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(rad)}"/>`);
    return this;
  }
  /** Linie (nur Kontur). */
  line(d: string, width = 1.3): this {
    this.strokes.push(`<path d="${d}" stroke-width="${width}"/>`);
    return this;
  }
  raw(svg: string): this {
    this.fills.push(svg);
    return this;
  }

  // ---- Bauteile für Schusswaffen ----
  /** Pistolengriff, nach hinten geneigt. */
  grip(x: Num, yb: Num, len = 7, w = 3.8, slant = 2.4): this {
    return this.poly(x, yb - 0.3, x + w, yb - 0.3, x + w - slant, yb + len, x - slant - 0.6, yb + len, x - 0.4, yb + 1);
  }
  /** Abzugsbügel. */
  guard(x: Num, yb: Num, w = 4.4, depth = 3): this {
    return this.line(`M${r(x)} ${r(yb + depth)}H${r(x + w - 1.2)}Q${r(x + w)} ${r(yb + depth)} ${r(x + w)} ${r(yb)}`, 1.1);
  }
  /** Gerades Magazin. */
  mag(x: Num, yb: Num, w: Num, len: Num, rake = 1): this {
    return this.poly(x, yb - 0.2, x + w, yb - 0.2, x + w + rake, yb + len, x + rake, yb + len);
  }
  /** Gebogenes Magazin (Bananenform). */
  curvedMag(x: Num, yb: Num, w: Num, len: Num, bend: Num): this {
    const y2 = yb + len;
    return this.path(
      `M${r(x)} ${r(yb - 0.2)}H${r(x + w)}Q${r(x + w + bend * 0.25)} ${r(yb + len * 0.65)} ${r(x + w + bend)} ${r(y2)}` +
        `L${r(x + bend + 0.2)} ${r(y2 + 0.4)}Q${r(x + bend * 0.2)} ${r(yb + len * 0.65)} ${r(x)} ${r(yb - 0.2)}Z`,
    );
  }
  /** Volle Schulterstütze (Holz/Polymer). */
  stock(xr: Num, yt: Num, yb: Num, x0: Num, drop = 4): this {
    return this.poly(xr, yt, x0 + 1.2, yt + 1, x0, yt + 1.6, x0, yb + drop, x0 + 2.2, yb + drop, xr, yb);
  }
  /** Skelett-Schaft mit Aussparung. */
  skelStock(xr: Num, yt: Num, yb: Num, x0: Num, drop = 3.6): this {
    const o = `M${r(xr)} ${r(yt)}L${r(x0)} ${r(yt + 0.8)}L${r(x0)} ${r(yb + drop)}L${r(x0 + 2)} ${r(yb + drop)}L${r(xr)} ${r(yb)}Z`;
    const hx0 = x0 + 2;
    const hx1 = xr - 2.4;
    const i = `M${r(hx0)} ${r(yt + 2.3)}L${r(hx1)} ${r(yt + 1.9)}L${r(hx1)} ${r(yb - 1.2)}L${r(hx0)} ${r(yb + drop - 1.6)}Z`;
    return this.path(o + i, true);
  }
  /** Teleskopschaft (AR-Stil) mit Pufferrohr. */
  arStock(xr: Num, yt: Num, x0: Num, h = 7.5): this {
    this.rect(x0 + 4, yt + 1, xr - x0 - 4, 2.6);
    return this.poly(x0, yt + 0.4, x0 + 7, yt + 0.4, x0 + 7.6, yt + 2.4, x0 + 6, yt + h - 1.4, x0, yt + h);
  }
  /** Lauf. */
  barrel(x0: Num, x1: Num, y: Num, h = 1.6): this {
    return this.rect(x0, y, x1 - x0, h);
  }
  /** Zielfernrohr. */
  scope(x0: Num, x1: Num, y: Num, h = 2.4, bell = 1): this {
    const len = x1 - x0;
    this.rect(x0 + 2.4, y, len - 4.8, h);
    this.poly(x0, y - bell, x0 + 2.6, y, x0 + 2.6, y + h, x0, y + h + bell);
    this.poly(x1, y - bell, x1 - 2.6, y, x1 - 2.6, y + h, x1, y + h + bell);
    this.rect(x0 + len * 0.3, y + h, 1.1, 1.6);
    this.rect(x0 + len * 0.66, y + h, 1.1, 1.6);
    return this;
  }
  /** Schalldämpfer. */
  suppressor(x0: Num, x1: Num, yc: Num, h = 3.2): this {
    return this.rect(x0, yc - h / 2, x1 - x0, h);
  }

  svg(cls = 'wicon'): string {
    return (
      `<svg class="${cls}" viewBox="0 0 ${this.w} 24" aria-hidden="true" focusable="false">` +
      `<g fill="currentColor" stroke="currentColor" stroke-width=".5" stroke-linejoin="round">${this.fills.join('')}</g>` +
      (this.strokes.length
        ? `<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${this.strokes.join('')}</g>`
        : '') +
      `</svg>`
    );
  }
}

const r = (n: Num) => Math.round(n * 100) / 100;

// ---------------------------------------------------------------------------
// Pistolen (Breite 32)
// ---------------------------------------------------------------------------

function pistolBase(s: Sketch, opts: { x0?: Num; x1?: Num; top?: Num; slideH?: Num; gripX?: Num; gripLen?: Num } = {}) {
  const x0 = opts.x0 ?? 5;
  const x1 = opts.x1 ?? 26;
  const top = opts.top ?? 5;
  const sh = opts.slideH ?? 3.6;
  const yb = top + sh + 1.6;
  s.rect(x0, top, x1 - x0, sh); // Schlitten
  s.poly(x0 + 1, top + sh, x1 - 2.5, top + sh, x1 - 2.5, yb, x0 + 1, yb); // Rahmen
  const gx = opts.gripX ?? x0 + 2.2;
  s.grip(gx, yb, opts.gripLen ?? 10, 5, 3);
  s.guard(gx + 4.6, yb, 4.8, 3.2);
  return { x0, x1, top, sh, yb, gx };
}

const pistols: Record<string, () => string> = {
  glock: () => {
    const s = new Sketch(32);
    const b = pistolBase(s);
    s.rect(b.x1 - 3, b.top - 0.8, 1, 0.9); // Korn
    s.rect(b.x0 + 0.6, b.top - 0.8, 1.4, 0.9); // Kimme
    return s.svg();
  },
  usps: () => {
    const s = new Sketch(32);
    const b = pistolBase(s, { x0: 2, x1: 19, top: 6 });
    s.suppressor(19, 31, 7.8, 3.4);
    s.rect(b.x0 - 0.6, b.top - 0.6, 1.6, 1.2); // Hahn
    return s.svg();
  },
  p2000: () => {
    const s = new Sketch(32);
    const b = pistolBase(s, { x0: 5, x1: 25, slideH: 3.9 });
    s.poly(b.x0 - 1.2, b.top + 0.3, b.x0, b.top + 0.3, b.x0, b.top + 2.6, b.x0 - 0.8, b.top + 2.4); // Hahn
    s.rect(b.x1 - 2.6, b.top - 0.8, 1, 0.9);
    return s.svg();
  },
  dualies: () => {
    const back = new Sketch(32);
    pistolBase(back, { x0: 9, x1: 29, top: 3, slideH: 3.2, gripLen: 9 });
    const front = new Sketch(32);
    pistolBase(front, { x0: 3, x1: 23, top: 7, slideH: 3.2, gripLen: 9 });
    const inner = (svg: string) => svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    return (
      `<svg class="wicon" viewBox="0 0 32 24" aria-hidden="true" focusable="false">` +
      `<g opacity=".5">${inner(back.svg())}</g>${inner(front.svg())}</svg>`
    );
  },
  p250: () => {
    const s = new Sketch(32);
    const b = pistolBase(s, { x0: 6, x1: 24, slideH: 4 });
    s.poly(b.x0 - 1.4, b.top + 0.2, b.x0, b.top + 0.6, b.x0, b.top + 2.4); // Hahn
    s.rect(b.x1 - 2.4, b.top - 0.7, 1, 0.8);
    return s.svg();
  },
  tec9: () => {
    const s = new Sketch(32);
    // Gehäuse mit Laufmantel
    s.poly(4, 6, 18, 6, 18, 11, 6, 11, 4, 9);
    s.path('M18 6.6H29V10.4H18Z M20 7.8H21.3V9.2H20Z M22.6 7.8H23.9V9.2H22.6Z M25.2 7.8H26.5V9.2H25.2Z', true);
    s.barrel(29, 31, 7.7, 1.6);
    s.grip(6, 11, 9, 4.6, 3);
    s.mag(12.4, 11, 3, 10, 0.4); // Magazin vor dem Griff
    s.guard(10.6, 11, 2, 2.6);
    return s.svg();
  },
  fiveseven: () => {
    const s = new Sketch(32);
    const b = pistolBase(s, { x0: 4, x1: 27, slideH: 3.4 });
    s.line(`M${b.gx + 4.6} ${b.yb + 3.2}H${b.gx + 9.6}V${b.yb}`, 1.1); // eckiger Bügel
    s.rect(b.x1 - 3, b.top - 0.7, 1, 0.8);
    return s.svg();
  },
  cz75: () => {
    const s = new Sketch(32);
    const b = pistolBase(s, { x0: 5, x1: 25, slideH: 3.6 });
    s.mag(b.x1 - 6.5, b.yb, 2.6, 6.5, 0.2); // Ersatzmagazin vorne
    s.poly(b.x0 - 1.2, b.top + 0.3, b.x0, b.top + 0.6, b.x0, b.top + 2.2);
    return s.svg();
  },
  deagle: () => {
    const s = new Sketch(32);
    s.poly(3, 4.6, 28, 4.6, 28, 9.6, 6, 9.6, 3, 8.4); // massiver Schlitten
    s.poly(26, 3.6, 29, 3.6, 29, 4.6, 26, 4.6); // Korn
    s.rect(6, 9.6, 15, 2);
    s.grip(6.4, 11.4, 10, 5.4, 3.2);
    s.guard(11.6, 11.4, 5, 3.2);
    return s.svg();
  },
  r8: () => {
    const s = new Sketch(32);
    s.barrel(14, 30, 6.2, 2.4); // Lauf
    s.rect(14, 8.4, 12, 1.2); // Ausstoßerstange
    s.rect(28.6, 5, 1.2, 1.4); // Korn
    s.path('M8 5.2H15V11.4H8Z M9 7.2H14V7.9H9Z M9 9.1H14V9.8H9Z', true); // Trommel mit Rillen
    s.poly(4, 4.6, 8, 5.4, 8, 10.8, 5.6, 11.4, 4.2, 7.4); // Rahmen hinten
    s.poly(2.6, 3.4, 5, 4.2, 5, 5.4, 3, 5.2); // Hahn
    s.path('M4.6 11H8.6C8.6 14.8 7.6 18.2 6.4 20.6H2.6C1.8 18 2.8 13.6 4.6 11Z'); // Holzgriff
    s.guard(8.6, 11.2, 4.2, 3);
    return s.svg();
  },
};

// ---------------------------------------------------------------------------
// SMGs (Breite 48)
// ---------------------------------------------------------------------------

const smgs: Record<string, () => string> = {
  mac10: () => {
    const s = new Sketch(40);
    s.poly(10, 6, 30, 6, 30, 11.6, 10, 11.6); // kastenförmiges Gehäuse
    s.barrel(30, 36, 7.6, 1.8);
    s.rect(34.6, 6.8, 2.2, 3.6); // Gewinde
    s.mag(13, 11.6, 4, 11, -0.8); // Griff + Magazin
    s.guard(17.4, 11.6, 4.6, 3);
    s.line('M10 7.2H3.2V11', 1.2); // eingeklappte Drahtschulterstütze
    s.rect(28, 4.8, 1.2, 1.4);
    return s.svg();
  },
  mp9: () => {
    const s = new Sketch(44);
    s.poly(12, 6, 32, 6, 33, 7, 33, 11.6, 12, 11.6);
    s.barrel(33, 38, 7.8, 1.6);
    s.rect(37, 7, 2.6, 3.4);
    s.mag(17, 11.6, 4, 11, -1.2);
    s.guard(21.4, 11.6, 4, 2.8);
    s.poly(28, 11.6, 30.4, 11.6, 30, 17, 28.4, 17); // Vordergriff
    s.line('M12 8H4.4V12.4H12', 1.2); // Klappschaft
    s.rect(4, 7.4, 1.6, 6.6);
    s.rect(14, 4.6, 16, 1.4); // Schiene
    return s.svg();
  },
  mp7: () => {
    const s = new Sketch(44);
    s.poly(12, 5.6, 31, 5.6, 33, 7, 33, 11.4, 14, 11.4, 12, 9.6);
    s.barrel(33, 39, 7.8, 1.6);
    s.rect(38.6, 7.1, 2.4, 3);
    s.mag(17.2, 11.4, 4, 11, -1.4);
    s.guard(21.4, 11.4, 4, 2.8);
    s.poly(27.6, 11.4, 30, 11.4, 29.6, 17.4, 28, 17.4);
    s.rect(4, 6.4, 8, 2); // Teleskopschaft-Stangen
    s.rect(4, 9.6, 8, 1.2);
    s.rect(2.2, 5.6, 2.4, 7.6);
    s.rect(15, 4.2, 14, 1.4);
    return s.svg();
  },
  mp5sd: () => {
    const s = new Sketch(48);
    s.poly(12, 6.2, 26, 6.2, 26, 11.4, 13, 11.4, 12, 10);
    s.suppressor(26, 46, 8.6, 4.4);
    s.curvedMag(20, 11.4, 3, 9, 2.4);
    s.grip(14.4, 11.4, 7.6, 4, 2.4);
    s.guard(18, 11.4, 2.8, 2.6);
    s.rect(4, 6.6, 8, 1.4); // einschiebbare Schulterstütze
    s.rect(4, 9.6, 8, 1.4);
    s.rect(2, 6, 2.4, 8.6);
    s.rect(15, 4.6, 3, 1.6); // Diopter
    return s.svg();
  },
  ump45: () => {
    const s = new Sketch(48);
    s.poly(13, 5.6, 34, 5.6, 35, 6.6, 35, 11.8, 13, 11.8);
    s.barrel(35, 41, 7.8, 1.8);
    s.rect(40.6, 7.2, 2.4, 3);
    s.mag(25, 11.8, 4, 9, 1.6); // Magazin vor dem Abzug
    s.grip(16, 11.8, 8, 4.2, 2.6);
    s.guard(20, 11.8, 3.6, 2.8);
    s.skelStock(13, 6, 11.4, 3, 3.6);
    s.rect(16, 4.2, 14, 1.4);
    return s.svg();
  },
  p90: () => {
    const s = new Sketch(48);
    // Bullpup-Körper mit Daumenloch-Griff
    s.path(
      'M4 9.2C4 6.4 6 5.6 9 5.6H34C38 5.6 40 7 40.6 9.4L40.6 12.6H32C31 15.6 29.6 18 27 18.6H12C8 18.6 4 16 4 12Z' +
        'M14 11.6C14 10.8 14.6 10.4 15.4 10.4H24.4C25.2 10.4 25.6 10.8 25.6 11.6V14.4C25.6 15.6 25 16 24 16H15.4C14.6 16 14 15.6 14 14.8Z',
      true,
    );
    s.rect(9, 3.6, 25, 2); // Magazin oben
    s.barrel(40.6, 45, 9.6, 1.8);
    s.rect(30, 2.4, 3, 1.4);
    return s.svg();
  },
  bizon: () => {
    const s = new Sketch(48);
    s.poly(13, 6, 30, 6, 30, 11.2, 13, 11.2);
    s.rect(18, 5, 10, 1.2); // Deckel
    s.barrel(30, 42, 7.8, 1.6);
    s.rect(41, 7.2, 3, 2.8);
    s.path('M22 11.2H38.6C40 11.2 40.6 12.2 40.6 13.6C40.6 15 40 16 38.6 16H22Z'); // Helix-Magazin
    s.grip(15, 11.2, 8.4, 4.2, 2.6);
    s.guard(19, 11.2, 2.8, 2.6);
    s.line('M13 7.2H3.2V12.6L13 10.8', 1.2); // Klappschaft
    s.rect(38.6, 4.8, 1.2, 3);
    return s.svg();
  },
};

// ---------------------------------------------------------------------------
// Gewehre (Breite 64)
// ---------------------------------------------------------------------------

const rifles: Record<string, () => string> = {
  ak47: () => {
    const s = new Sketch(64);
    s.stock(19, 8, 12.4, 2, 4.4);
    s.poly(19, 7.6, 37, 7.6, 37, 12.4, 19, 12.4); // Gehäuse
    s.poly(37, 8.2, 47, 8.2, 47, 12, 37, 12); // Handschutz
    s.rect(37, 6.4, 13, 1.4); // Gasrohr
    s.barrel(47, 61, 9.2, 1.6);
    s.rect(57.6, 6.6, 1.1, 2.6); // Korn
    s.rect(36, 6.4, 1.6, 1.2); // Kimme
    s.curvedMag(30, 12.4, 4.2, 9.4, 4.8);
    s.grip(23, 12.4, 7.2, 3.8, 2.4);
    s.guard(26.4, 12.4, 3.4, 2.8);
    return s.svg();
  },
  m4a4: () => {
    const s = new Sketch(64);
    s.arStock(19, 7.8, 2, 8.2);
    s.poly(19, 7.4, 34, 7.4, 34, 12.6, 19, 12.6);
    s.rect(20, 5.8, 12, 1.6); // Schiene
    s.rect(27, 4.6, 3.6, 1.4); // Visier
    s.poly(34, 7.8, 48, 7.8, 48, 12.6, 34, 12.6); // Handschutz
    s.poly(46, 7.8, 47.8, 4.6, 48.8, 4.6, 48.8, 7.8); // Kornträger
    s.barrel(48, 59, 9.2, 1.6);
    s.rect(58.6, 8.4, 3.6, 3.2); // Mündungsfeuerdämpfer
    s.curvedMag(28, 12.6, 4, 8.4, 1.4);
    s.grip(22, 12.6, 7.2, 3.8, 2.4);
    s.guard(25.4, 12.6, 2.6, 2.8);
    return s.svg();
  },
  m4a1s: () => {
    const s = new Sketch(64);
    s.arStock(19, 7.8, 2, 8.2);
    s.poly(19, 7.4, 34, 7.4, 34, 12.6, 19, 12.6);
    s.rect(20, 5.8, 12, 1.6);
    s.rect(27, 4.6, 3.6, 1.4);
    s.poly(34, 8, 46, 8, 46, 12.2, 34, 12.2);
    s.poly(44, 8, 45.6, 5, 46.6, 5, 46.6, 8);
    s.barrel(46, 49, 9.3, 1.5);
    s.suppressor(49, 62.5, 10, 3.4);
    s.mag(28, 12.6, 4, 7.6, 1);
    s.grip(22, 12.6, 7.2, 3.8, 2.4);
    s.guard(25.4, 12.6, 2.6, 2.8);
    return s.svg();
  },
  galil: () => {
    const s = new Sketch(64);
    // Rohrschaft
    s.path('M19 8.4H5.4C3.8 8.4 3 9.4 3 10.6V15.2C3 16 3.6 16.6 4.4 16.6H6C6.8 16.6 7.2 16 7.2 15.2V11.2H19Z');
    s.poly(19, 7.4, 36, 7.4, 36, 12.4, 19, 12.4);
    s.rect(22, 5.6, 6, 1.8); // Tragegriff-Basis
    s.poly(36, 8, 46, 8, 46, 12, 36, 12);
    s.rect(36, 6.4, 12, 1.2);
    s.barrel(46, 59, 9.2, 1.6);
    s.rect(58.4, 8.4, 3.4, 3.2);
    s.rect(55.6, 6.4, 1.1, 2.8);
    s.curvedMag(29.6, 12.4, 4.2, 8.6, 2.6);
    s.grip(22.6, 12.4, 7.2, 3.8, 2.4);
    s.guard(26, 12.4, 3, 2.8);
    return s.svg();
  },
  famas: () => {
    const s = new Sketch(64);
    // Bullpup-Körper
    s.poly(4, 8, 44, 8, 44, 13, 34, 13, 32, 14, 8, 14.6, 4, 15.6);
    s.line('M10 7.6V5.2Q10 3.8 11.6 3.8H37Q38.6 3.8 38.6 5.2V7.6', 1.5); // langer Tragegriff
    s.rect(9.6, 6, 1, 2);
    s.barrel(44, 58, 9.4, 1.6);
    s.rect(57.6, 8.6, 3.4, 3.2);
    s.poly(46, 11, 47, 11, 47.6, 14.8, 46.6, 14.8); // Zweibein eingeklappt
    s.mag(14, 14.4, 4, 7, 0.6); // Magazin hinter dem Griff
    s.grip(25, 13.4, 7.2, 3.8, 2.4);
    s.line('M23 16.4H32Q33 16.4 33 14', 1.1); // großer Bügel
    return s.svg();
  },
  aug: () => {
    const s = new Sketch(64);
    // geschwungener Bullpup-Körper
    s.path('M3 9.6C3 8 4 7.4 6 7.4H40C41.4 7.4 42 8 42 9V12.4H34L30 16.2H24C22.6 16.2 21.4 15.4 20.6 14.4L10 14.4C6 14.4 3 13.6 3 11.6Z');
    s.scope(20, 38, 3.4, 2.4, 0.9); // integriertes Zielfernrohr
    s.barrel(42, 59, 9.2, 1.6);
    s.rect(58.4, 8.6, 3, 2.8);
    s.poly(43.8, 10.8, 46, 10.8, 45.6, 17.6, 44, 17.6); // Vordergriff
    s.mag(13, 14.4, 4, 7.6, 0.8);
    s.grip(28, 14.6, 6.4, 3.6, 2);
    s.line('M21.6 16H31', 1.1);
    return s.svg();
  },
  sg553: () => {
    const s = new Sketch(64);
    s.skelStock(18, 7.8, 12.2, 2, 3.8);
    s.poly(18, 7.4, 34, 7.4, 34, 12.4, 18, 12.4);
    s.scope(19, 32, 3.6, 2.2, 0.8);
    s.poly(34, 7.8, 48, 7.8, 48, 12.2, 34, 12.2); // Handschutz
    s.barrel(48, 59, 9.2, 1.6);
    s.rect(58.4, 8.4, 3.6, 3.2);
    s.curvedMag(27.6, 12.4, 4, 8.6, 3.2);
    s.grip(21.6, 12.4, 7, 3.8, 2.4);
    s.guard(25, 12.4, 2.4, 2.8);
    return s.svg();
  },
  ssg08: () => {
    const s = new Sketch(64);
    s.skelStock(20, 8.4, 12.2, 2, 4);
    s.poly(20, 8, 34, 8, 34, 11.4, 20, 11.4);
    s.scope(19, 35, 4, 2.2, 0.9);
    s.poly(34, 8.4, 44, 8.4, 44, 11, 34, 11);
    s.barrel(44, 62, 9.2, 1.2); // langer, schlanker Lauf
    s.rect(28, 11.4, 3, 3.4); // kleines Magazin
    s.grip(22.4, 11.6, 6.6, 3.6, 2.2);
    s.guard(25.6, 11.6, 2.2, 2.6);
    s.line('M30 8L31.6 6.4', 1.1); // Kammerstängel
    return s.svg();
  },
  awp: () => {
    const s = new Sketch(64);
    // Daumenloch-Schaft
    s.path(
      'M22 7.6H4.6C3.4 7.6 2.6 8.4 2.6 9.6V17.4H5.4C6.4 17.4 7 16.8 7.4 16L9 13.4H22Z' +
        'M10.6 9.6H19V11.6H11.6Z',
      true,
    );
    s.poly(22, 7.4, 38, 7.4, 38, 12.4, 22, 12.4);
    s.scope(20, 38, 3, 3, 1.2); // großes Zielfernrohr
    s.poly(38, 8, 46, 8, 46, 11.8, 38, 11.8);
    s.barrel(46, 58, 9, 1.8);
    s.rect(57.6, 7.8, 4.6, 4.2); // Mündungsbremse
    s.rect(31, 12.4, 3.8, 4.4); // Magazin
    s.grip(24.8, 12.4, 7, 3.8, 2.4);
    s.guard(28.2, 12.4, 2.4, 2.8);
    s.line('M34 7.6L36 6', 1.2);
    return s.svg();
  },
  g3sg1: () => {
    const s = new Sketch(64);
    s.stock(18, 7.6, 12.6, 2, 4.2);
    s.rect(6, 6.4, 9, 1.6); // Wangenauflage
    s.poly(18, 7.4, 33, 7.4, 33, 12.4, 18, 12.4);
    s.scope(17, 33, 3, 2.4, 1);
    s.path('M33 7.8H49V12.2H33Z M36 9.4H38V10.6H36Z M40 9.4H42V10.6H40Z M44 9.4H46V10.6H44Z', true); // Handschutz mit Schlitzen
    s.barrel(49, 60, 9.2, 1.6);
    s.rect(59.4, 8.4, 3, 3.2);
    s.mag(27, 12.4, 4.2, 7.6, 1.2);
    s.grip(21, 12.4, 7.2, 3.8, 2.4);
    s.guard(24.4, 12.4, 2.4, 2.8);
    return s.svg();
  },
  scar20: () => {
    const s = new Sketch(64);
    s.poly(19, 8, 3, 8.2, 2.4, 9, 2.4, 16.4, 5, 16.4, 9, 12.6, 19, 12.4); // Polymerschaft
    s.rect(5, 6.6, 10, 1.6); // Wangenauflage
    s.poly(19, 7.2, 47, 7.2, 47, 12.4, 19, 12.4); // langes Gehäuse
    s.scope(19, 35, 2.8, 2.4, 1);
    s.barrel(47, 59, 9.2, 1.6);
    s.rect(58.4, 8.2, 3.8, 3.6);
    s.rect(38, 12.4, 6, 1.2); // Schiene unten
    s.mag(29, 12.4, 4, 7.6, 0.8);
    s.grip(22.6, 12.4, 7.2, 3.8, 2.4);
    s.guard(26, 12.4, 2.4, 2.8);
    return s.svg();
  },
};

// ---------------------------------------------------------------------------
// Schwere Waffen (Breite 64)
// ---------------------------------------------------------------------------

const heavies: Record<string, () => string> = {
  nova: () => {
    const s = new Sketch(64);
    s.stock(20, 8, 12, 2, 4.4);
    s.poly(20, 7.6, 32, 7.6, 32, 12.4, 20, 12.4);
    s.barrel(32, 61, 8.2, 1.8);
    s.rect(32, 10.4, 24, 1.8); // Röhrenmagazin
    s.poly(37, 10, 47, 10, 47, 13.2, 37, 13.2); // Pumpe
    s.rect(59.6, 6.8, 1.1, 1.6);
    s.grip(23.4, 12.4, 6.6, 3.6, 2.2);
    s.guard(26.6, 12.4, 3, 2.6);
    return s.svg();
  },
  xm1014: () => {
    const s = new Sketch(64);
    s.arStock(19, 7.8, 2, 8);
    s.poly(19, 7.4, 33, 7.4, 33, 12.6, 19, 12.6);
    s.rect(21, 5.8, 10, 1.6);
    s.rect(30, 4.6, 1.4, 1.4);
    s.barrel(33, 61, 8.2, 1.8);
    s.rect(33, 10.4, 25, 2); // Röhrenmagazin
    s.rect(33, 7.8, 12, 4.8); // Vorderschaft
    s.rect(59.6, 6.6, 1.2, 1.8);
    s.grip(22.4, 12.6, 7, 3.8, 2.4);
    s.guard(25.8, 12.6, 3, 2.8);
    return s.svg();
  },
  sawedoff: () => {
    const s = new Sketch(48);
    s.path('M14 8H8C6 8 4.8 9.2 4 11L2.6 16.8C2.4 17.6 3 18 3.8 18H6.2C7 18 7.4 17.6 7.6 16.8L9 12.6H14Z'); // Griffstummel
    s.poly(14, 7.6, 26, 7.6, 26, 12.4, 14, 12.4);
    s.barrel(26, 41, 8.2, 2);
    s.rect(26, 10.6, 12, 1.8);
    s.poly(29, 10.2, 37, 10.2, 37, 13.4, 29, 13.4);
    s.rect(39.4, 7.4, 2.2, 3.4); // Mündung
    s.guard(16, 12.4, 4.4, 2.8);
    return s.svg();
  },
  mag7: () => {
    const s = new Sketch(48);
    s.poly(12, 6.6, 30, 6.6, 30, 12.4, 12, 12.4, 10, 10);
    s.line('M12 8H4V12.4L10 11', 1.2); // Klappschaft
    s.barrel(30, 44, 7.6, 2);
    s.rect(30, 9.8, 8, 3.2); // Pumpe
    s.rect(42.6, 6.8, 2.4, 3.6);
    s.mag(16, 12.4, 4.4, 9.6, -1.2); // Magazin im Griff
    s.guard(20.6, 12.4, 4, 2.8);
    s.poly(31, 13, 33.6, 13, 33.2, 18, 31.4, 18); // Vordergriff
    return s.svg();
  },
  m249: () => {
    const s = new Sketch(64);
    s.stock(18, 7.8, 12.2, 2, 3.6);
    s.poly(18, 6.6, 36, 6.6, 36, 12.6, 18, 12.6);
    s.line('M24 6.4V4.4H31V6.4', 1.3); // Tragegriff
    s.path('M36 7.6H46V12H36Z M38 8.6H40V9.6H38Z M42 8.6H44V9.6H42Z', true); // Hitzeschild
    s.barrel(46, 59, 8.8, 1.8);
    s.rect(58.4, 8, 3.6, 3.4);
    s.poly(48, 10.8, 49.2, 10.8, 53, 18, 51.8, 18); // Zweibein
    s.poly(49, 10.8, 50.2, 10.8, 47, 18, 45.8, 18);
    s.path('M27 12.6H36V18.6C36 19.4 35.4 20 34.6 20H28.4C27.6 20 27 19.4 27 18.6Z'); // Munitionskasten
    s.grip(20.6, 12.6, 7, 3.8, 2.4);
    s.guard(24, 12.6, 2.4, 2.8);
    return s.svg();
  },
  negev: () => {
    const s = new Sketch(64);
    s.skelStock(17, 7.6, 12.2, 2, 3.4);
    s.poly(17, 6.8, 35, 6.8, 35, 12.4, 17, 12.4);
    s.rect(20, 5.4, 13, 1.4);
    s.poly(35, 7.4, 47, 7.4, 47, 11.8, 35, 11.8);
    s.barrel(47, 60, 8.8, 1.8);
    s.rect(59.4, 8, 3, 3.4);
    s.poly(40, 11.8, 42.4, 11.8, 42, 17.4, 40.4, 17.4); // Vordergriff
    s.poly(50, 10.6, 51.2, 10.6, 54.6, 17.6, 53.4, 17.6);
    s.path('M24.6 12.4H34V19.4C34 20.2 33.4 20.8 32.6 20.8H26C25.2 20.8 24.6 20.2 24.6 19.4Z');
    s.grip(19.4, 12.4, 7, 3.8, 2.4);
    s.guard(22.8, 12.4, 1.6, 2.8);
    return s.svg();
  },
};

// ---------------------------------------------------------------------------
// Granaten (Breite 24)
// ---------------------------------------------------------------------------

/** Zünderkopf mit Sicherungsbügel und Ring, oben auf einer Granate. */
function fuze(s: Sketch, cx: Num, top: Num) {
  s.rect(cx - 2.4, top - 2.6, 4.8, 2.8); // Zünder
  s.path(`M${cx + 2.2} ${top - 2.4}H${cx + 4.4}C${cx + 5.4} ${top - 2.4} ${cx + 5.6} ${top - 1.6} ${cx + 5.6} ${top}V${top + 7}H${cx + 4.4}V${top}C${cx + 4.4} ${top - 1} ${cx + 4} ${top - 1.2} ${cx + 3.4} ${top - 1.2}H${cx + 2.2}Z`); // Bügel
  s.line(`M${cx - 4.6} ${top - 2}a2 2 0 1 0 2.2 -0.2`, 1.1); // Ring
}

const grenades: Record<string, () => string> = {
  he: () => {
    const s = new Sketch(24);
    s.circle(11, 14.4, 6.8);
    s.rect(8.4, 7, 5.2, 2);
    fuze(s, 11, 6.6);
    return s.svg();
  },
  flash: () => {
    const s = new Sketch(24);
    s.path('M7.4 7.4H14.6V21.6H7.4Z M7.4 11.4H14.6V12.6H7.4Z M7.4 16.4H14.6V17.6H7.4Z', true);
    fuze(s, 11, 7.2);
    return s.svg();
  },
  smoke: () => {
    const s = new Sketch(24);
    s.path(
      'M6.2 9.4C6.2 8.2 6.8 7.6 8 7.6H14C15.2 7.6 15.8 8.2 15.8 9.4V20C15.8 21 15.2 21.6 14 21.6H8C6.8 21.6 6.2 21 6.2 20Z' +
        'M8 18H9.4V19.4H8Z M10.3 18H11.7V19.4H10.3Z M12.6 18H14V19.4H12.6Z',
      true,
    );
    fuze(s, 11, 7.4);
    s.line('M17.4 13.4c1.6-.4 2.6.6 2.4 1.8c1.4.2 1.8 1.8.6 2.4', 1.1); // Rauchwolke
    return s.svg();
  },
  molotov: () => {
    const s = new Sketch(24);
    s.path('M9.4 9.2H13V11.4C15.6 12.4 16.6 14 16.6 16.4V20.4C16.6 21.2 16 21.8 15.2 21.8H7.2C6.4 21.8 5.8 21.2 5.8 20.4V16.4C5.8 14 6.8 12.4 9.4 11.4Z');
    s.poly(9.2, 7.6, 13.2, 7.6, 13.2, 9.2, 9.2, 9.2); // Hals
    s.poly(10, 7.8, 12.4, 7.8, 13.2, 5.6, 10.8, 5.8); // Lappen
    s.path('M12.4 5.8C11.4 4.4 12 2.8 13.2 1.8C13.2 3 14 3.4 14.6 2.6C15.6 4 15.4 5.4 14.2 6.2Z'); // Flamme
    return s.svg();
  },
  incendiary: () => {
    const s = new Sketch(24);
    s.path(
      'M6.4 8H15.6V21.6H6.4Z' +
        'M11 11C9.6 12.4 9 13.6 9 15.4C9 17 9.8 18.2 11 18.2C12.2 18.2 13 17 13 15.6C13 14.6 12.6 13.8 12 13.2C11.8 14 11.4 14.4 11 14.4C11.4 13.2 11.4 12 11 11Z',
      true,
    );
    fuze(s, 11, 7.8);
    return s.svg();
  },
  decoy: () => {
    const s = new Sketch(24);
    s.path('M5.6 12.4C5.6 11 6.4 10.2 7.8 10.2H12.2C13.6 10.2 14.4 11 14.4 12.4V20C14.4 21 13.8 21.6 12.8 21.6H7.2C6.2 21.6 5.6 21 5.6 20Z');
    fuze(s, 10, 10);
    s.line('M17 13.6q1.4 1.8 0 3.6', 1.1); // Schallwellen
    s.line('M19.4 12q2.6 3.4 0 6.8', 1.1);
    return s.svg();
  },
};

// ---------------------------------------------------------------------------
// Ausrüstung und Messer
// ---------------------------------------------------------------------------

const VEST =
  'M7 4.6H9.6C10 6.4 11 7.4 12 7.4C13 7.4 14 6.4 14.4 4.6H17L17.6 8.8L19.6 10V20.4C19.6 21.2 19 21.8 18.2 21.8H5.8C5 21.8 4.4 21.2 4.4 20.4V10L6.4 8.8Z' +
  'M7 13H17V14.4H7Z M7 16.6H17V18H7Z';

const gear: Record<string, () => string> = {
  kevlar: () => new Sketch(24).path(VEST, true).svg(),
  kevlarhelm: () => {
    const s = new Sketch(32);
    s.raw(`<g transform="translate(0 0)"><path d="${VEST}" fill-rule="evenodd"/></g>`);
    // Helm
    s.path('M19 12.4C19 7.6 22 5 25.6 5C29.2 5 31.4 7.8 31.4 11.6V12.6H29.4V13.6C29.4 14.2 29 14.6 28.4 14.6H21C19.8 14.6 19 13.8 19 12.4Z M21.4 11H29V11.8H21.4Z', true);
    return s.svg();
  },
  defuser: () => {
    const s = new Sketch(24);
    // Zange (Seitenschneider)
    s.path('M10.4 10.8L4.6 3.4C5.6 2.6 6.8 2.8 7.6 3.8L12 9.4Z');
    s.path('M13.6 10.8L19.4 3.4C18.4 2.6 17.2 2.8 16.4 3.8L12 9.4Z');
    s.circle(12, 11.6, 1.8);
    s.path('M10.6 12.8L7.4 20.8C7.2 21.6 7.8 22 8.6 21.8L12 14Z');
    s.path('M13.4 12.8L16.6 20.8C16.8 21.6 16.2 22 15.4 21.8L12 14Z');
    return s.svg();
  },
  zeus: () => {
    const s = new Sketch(32);
    s.path(
      'M4 6.2C4 5.4 4.6 4.8 5.4 4.8H25C26.6 4.8 27.4 5.8 27.4 7.2V10.4C27.4 11 27 11.4 26.4 11.4H12.6L11.2 19.6C11 20.4 10.4 20.8 9.6 20.8H6.6C5.8 20.8 5.4 20.2 5.6 19.4L7.4 11.4H5.4C4.6 11.4 4 10.8 4 10Z' +
        'M17 5.8L14.6 8.4H16.6L15.4 10.6L19 7.6H17L18.2 5.8Z',
      true,
    );
    s.rect(27.4, 5.6, 2.2, 1.4); // Elektroden
    s.rect(27.4, 8.8, 2.2, 1.4);
    s.guard(12, 11.4, 4.2, 3);
    return s.svg();
  },
  knife: () => {
    const s = new Sketch(40);
    s.path('M3.4 13.4C3.4 12.2 4.2 11.6 5.4 11.6H14V16H5.4C4.2 16 3.4 15.4 3.4 14.4Z'); // Griff
    s.rect(14, 9.4, 1.8, 8.8); // Parierstange
    s.path('M15.8 11.2H31C34 11.2 36.4 12 38 13.6C35.4 15 32.6 15.6 29.4 15.6H15.8Z'); // Klinge
    s.line('M6 13.8H12', 0.6);
    return s.svg();
  },
};

const ALL: Record<string, () => string> = { ...pistols, ...smgs, ...rifles, ...heavies, ...grenades, ...gear };

const cache = new Map<string, string>();

/** Liefert das SVG-Symbol eines Items als Markup-String. */
export function itemIcon(id: string): string {
  let svg = cache.get(id);
  if (!svg) {
    const fn = ALL[id];
    svg = fn ? fn() : new Sketch(24).circle(12, 12, 6).svg();
    cache.set(id, svg);
  }
  return svg;
}

export const ICON_IDS = Object.keys(ALL);
