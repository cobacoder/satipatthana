(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  // the version from this script's link (tools/stamp-version.mjs), passed on to the scripts loaded later
  const VER = document.currentScript ? new URL(document.currentScript.src).searchParams.get('v') : null;
  const CUES = window.CUES || {};
  const PAGES = window.PAGES || [];
  const NPAGES = 11;

  // ---------- transliteration ----------
  const VOW = { 'अ':'a','आ':'ā','इ':'i','ई':'ī','उ':'u','ऊ':'ū','ए':'e','ओ':'o' };
  const MAT = { 'ा':'ā','ि':'i','ी':'ī','ु':'u','ू':'ū','े':'e','ो':'o' };
  const CON = { 'क':'k','ख':'kh','ग':'g','घ':'gh','ङ':'ṅ','च':'c','छ':'ch','ज':'j','झ':'jh','ञ':'ñ',
    'ट':'ṭ','ठ':'ṭh','ड':'ḍ','ढ':'ḍh','ण':'ṇ','त':'t','थ':'th','द':'d','ध':'dh','न':'n',
    'प':'p','फ':'ph','ब':'b','भ':'bh','म':'m','य':'y','र':'r','ल':'l','ळ':'ḷ','व':'v',
    'स':'s','ह':'h' };
  const DEV_DIGITS = '०१२३४५६७८९';
  const RING = String.fromCharCode(0x325), MACRON = String.fromCharCode(0x304), DOT = String.fromCharCode(0x323);

  // Pali in Devanagari → IAST (every consonant carries an inherent a)
  function devaToIast(s) {
    let out = '';
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (CON[ch]) {
        out += CON[ch];
        const nx = s[i + 1];
        if (nx === '्') i++;
        else if (MAT[nx]) { out += MAT[nx]; i++; }
        else out += 'a';
      } else if (VOW[ch]) out += VOW[ch];
      else if (ch === 'ं') out += 'ṃ';
      else if (ch === '।' || ch === '॥') out += '.';
      else if (DEV_DIGITS.includes(ch)) out += DEV_DIGITS.indexOf(ch);
      else out += ch;
    }
    return out;
  }

  const capFirst = s => s.replace(/^([^\p{L}]*)(\p{L})/u, (m, a, b) => a + b.toUpperCase());

  // Hindi and Marathi come with a hand-made ISO 15919 transliteration: r̥ is the vowel ऋ, ṛ the flap ड़
  function toPlain(s, hi) {
    let x = s.normalize('NFC');
    if (hi) x = x.replace(/ṃ/g, 'n');
    x = x.split('r' + RING).join('ri').replace(/ṛh/g, 'rh').replace(/[śṣ]/g, 'sh').replace(/[ŚṢ]/g, 'Sh');
    return x.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');
  }

  const CY_ONE = { a:'а',ā:'а',i:'и',ī:'и',u:'у',ū:'у',e:'е',o:'о',k:'к',g:'г',ṅ:'н',c:'ч',j:'дж',ñ:'н',
    ṭ:'т',ḍ:'д',ṇ:'н',t:'т',d:'д',n:'н',p:'п',b:'б',m:'м',y:'й',r:'р',ṛ:'р',l:'л',ḷ:'л',v:'в',s:'с',h:'х',ṃ:'м',
    ś:'ш',ṣ:'ш',z:'з',f:'ф',ḥ:'х' };
  const CY_TWO = { kh:'кх',gh:'гх',ch:'чх',jh:'джх','ṭh':'тх','ḍh':'дх',th:'тх',dh:'дх',ph:'пх',bh:'бх','ṛh':'рх',
    ['r' + RING]:'ри' };
  const CY_IOT = { a:'я',ā:'я',u:'ю',ū:'ю' };
  const VOWELS = 'aāiīuūeo';
  const isLetter = c => /\p{L}/u.test(c);

  // Variant with diacritics: long vowels, retroflexes and nasals keep their marks (ка̄йа), y is always й
  const SCI_ONE = { ...CY_ONE, ā: 'а' + MACRON, ī: 'и' + MACRON, ū: 'у' + MACRON,
    ṅ: 'н' + String.fromCharCode(0x307), ñ: 'н' + String.fromCharCode(0x303), ṭ: 'т' + DOT, ḍ: 'д' + DOT,
    ṇ: 'н' + DOT, ḷ: 'л' + DOT, ṃ: 'м' + DOT, ṣ: 'ш' + DOT, ṛ: 'р' + DOT, ḥ: 'х' + DOT };
  const SCI_TWO = { ...CY_TWO, 'ṭh': 'т' + DOT + 'х', 'ḍh': 'д' + DOT + 'х', 'ṛh': 'р' + DOT + 'х', ['r' + RING]: 'р' + RING };

  function toCyr(src, hi, sci) {
    const ONE = sci ? SCI_ONE : CY_ONE, TWO = sci ? SCI_TWO : CY_TWO;
    const s = src.normalize('NFC'), lo = s.toLowerCase();
    let out = '';
    for (let i = 0; i < s.length;) {
      const ch = lo[i], two = lo.slice(i, i + 2), prev = i ? lo[i - 1] : ' ', nx = lo[i + 1] || ' ';
      let r, len = 1;
      if (TWO[two]) { r = TWO[two]; len = 2; }
      else if (hi && (two === 'ai' || two === 'au')) { r = two === 'ai' ? 'ай' : 'ау'; len = 2; }
      else if (!sci && ch === 'ñ' && CY_IOT[nx]) { r = 'н' + CY_IOT[nx]; len = 2; }
      else if (!sci && ch === 'y' && CY_IOT[nx]) {
        const soft = isLetter(prev) && !VOWELS.includes(prev) && prev !== 'y' && prev !== 'ṃ';
        r = (soft ? 'ь' : '') + CY_IOT[nx]; len = 2;
      }
      else if (ch === 'e' && (!isLetter(prev) || VOWELS.includes(prev))) r = 'э';
      else if (!sci && hi && ch === 'ṃ') r = 'н';
      else if (ONE[ch]) r = ONE[ch];
      else r = s[i];
      if (s[i] !== lo[i]) r = r[0].toUpperCase() + r.slice(1);
      out += r; i += len;
    }
    return out.normalize('NFC');
  }

  // Syllables for the vertical boxes (pa / jā / nā / ti)
  const ASP = new Set(['kh','gh','ch','jh','ṭh','ḍh','th','dh','ph','bh']);
  function sylIast(ia) {
    const out = [];
    ia.split(/\s+/).filter(Boolean).forEach(word => {
      const tk = [];
      for (let i = 0; i < word.length;) {
        const two = word.slice(i, i + 2);
        if (ASP.has(two)) { tk.push(two); i += 2; } else { tk.push(word[i]); i++; }
      }
      const parts = [];
      let cur = '', hasV = false;
      tk.forEach((t, k) => {
        const nx = tk[k + 1] || '';
        const cons = isLetter(t) && !VOWELS.includes(t) && t !== 'ṃ';
        if (cons && hasV && nx && VOWELS.includes(nx[0])) { parts.push(cur); cur = ''; hasV = false; }
        cur += t;
        if (VOWELS.includes(t)) hasV = true;
      });
      if (cur) parts.push(cur);
      parts.forEach((p, k) => out.push({ text: p, end: k === parts.length - 1 }));
    });
    return out;
  }
  function aksharas(dev) {
    const out = [];
    dev.split(/\s+/).filter(Boolean).forEach(word => {
      const raw = word.match(/(?:[क-ह](?:्[क-ह])*[ा-ौ]?|[अ-औ])ं?|[^क-हअ-औ]+/g) || [word];
      const parts = [];
      raw.forEach(p => { if (/^[क-हअ-औ]/.test(p) || !parts.length) parts.push(p); else parts[parts.length - 1] += p; });
      parts.forEach((p, k) => out.push({ text: p, end: k === parts.length - 1 }));
    });
    return out;
  }

  // ---------- state ----------
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  const SCRIPTS = ['iast', 'plain', 'cyr', 'cyrs', 'dev'];
  // switching the language also switches the script to its usual one: IAST for English, Cyrillic with diacritics for Russian, Devanagari for Hindi
  const LANG_SCRIPT = { en: 'iast', ru: 'cyrs', hi: 'dev' };
  let lang = ['en', 'ru', 'hi'].includes(store.get('mspm-lang')) ? store.get('mspm-lang') : 'en';
  let script = SCRIPTS.includes(store.get('mspm-script')) ? store.get('mspm-script') : LANG_SCRIPT[lang];
  const SCRIPT_LANG = { iast: 'Latn', plain: 'Latn', cyr: 'Cyrl', cyrs: 'Cyrl', dev: 'Deva' };

  const conv = (ia, hi) => script === 'iast' ? ia : script === 'plain' ? toPlain(ia, hi) : toCyr(ia, hi, script === 'cyrs');
  function translit(dev, l, ia, cap) {
    if (script === 'dev') return dev;
    let x = l === 'pi' ? devaToIast(dev) : ia;
    if (cap) x = capFirst(x);
    return conv(x, l !== 'pi');
  }

  function renderT(el) {
    const l = el.dataset.l, dev = el.dataset.dev;
    if (el.classList.contains('vt')) {
      const parts = script === 'dev' ? aksharas(dev)
        : sylIast(devaToIast(dev)).map(p => ({ end: p.end, text: conv(p.text, false) }));
      el.replaceChildren(...parts.map(p => {
        const s = document.createElement('span');
        s.className = p.end ? 'sy we' : 'sy';
        s.textContent = p.text;
        return s;
      }));
    } else el.textContent = translit(dev, l, el.dataset.iast, el.hasAttribute('data-cap'));
    el.lang = (l === 'pi' ? 'pi-' : l + '-') + SCRIPT_LANG[script];
  }

  // ---------- building the pages from data ----------
  const UNITS = new Map();
  function mk(tag, cls, kids) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (kids != null) e.append(...[].concat(kids).filter(k => k != null));
    return e;
  }
  function numEl(n, f) {
    const s = mk('span', 'n');
    s.dataset.n = n;
    s.dataset.f = f || '%)';
    return s;
  }
  function tEl(d, l, o = {}) {
    const s = mk('span', 't');
    s.dataset.l = l;
    s.dataset.dev = d;
    if (o.ia) s.dataset.iast = o.ia;
    if (o.cap) s.dataset.cap = '';
    if (d.includes('\n')) s.classList.add('ml');
    if (o.v) s.classList.add('vt');
    return s;
  }
  function trEl(o, tag) {
    if (!o || !(o.en || o.ru)) return null;
    const s = mk(tag || 'span', 'tr');
    s.dataset.en = o.en || '';
    s.dataset.ru = o.ru || '';
    if (o.hindi) s.dataset.hi = o.hindi;
    return s;
  }
  function hiEl(h, cls) {
    const tr = trEl(h);
    if (tr && (h.l || 'hi') === 'hi') tr.dataset.source = 'hi';   // the brochure's own Hindi needs no translation into Hindi
    return mk('span', cls || 'hi', [tEl(h.d, h.l || 'hi', { ia: h.ia }), tr]);
  }
  // Hindi translations (js/hindi.js) are keyed by line id; every line or label with the same English gets the same Hindi
  let hiMap = null, hiMapN = -1;
  function hiFor(en) {
    if (!en || !window.HINDI) return '';
    if (hiMapN !== UNITS.size) {   // (re)built once all the lines are known
      hiMapN = UNITS.size;
      hiMap = new Map(Object.entries(window.HINDI.byEn || {}));
      for (const [id, t] of UNITS) {
        const h = window.HINDI.byId[id];
        if (h && t.en && !hiMap.has(t.en)) hiMap.set(t.en, h);
      }
    }
    return hiMap.get(en) || '';
  }
  const trIn = (o, l) => o[l] || (l === 'hi' && hiFor(o.en)) || '';
  function remember(id, tr) {
    if (UNITS.has(id)) console.warn('Duplicate line id', id);
    UNITS.set(id, tr);
  }
  function unitEl(x, inline) {
    const b = mk(inline ? 'span' : 'button', 'ln');
    if (inline) { b.setAttribute('role', 'button'); b.tabIndex = 0; } else b.type = 'button';
    b.dataset.id = x.id;
    if (x.n != null) b.append(numEl(String(x.n), x.f));
    b.append(tEl(x.d, 'pi', x));
    if (x.full) b.dataset.full = x.full;
    remember(x.id, { en: x.en, ru: x.ru });
    return b;
  }
  const fillD = (tpl, f) => tpl.replace(/\{(\w+)\}/g, (m, k) => f[k] != null ? f[k] : '');
  function fillT(tpl, forms) {
    const f = typeof forms === 'string' ? { t: forms } : forms;
    return tpl.replace(/\{(\w+)\}/g, (m, k) => k === 'T' ? capFirst(f.t) : f[k] != null ? f[k] : '');
  }
  const arrows = () => [mk('span', 'arr arr-r d-only'), mk('span', 'arr arr-d m-only')];

  const R = {
    sec(b) {
      const h = mk('h2', 'sec-h');
      if (b.n && b.pi) {
        // a numbered section title is a line too (id s3 for section 3): it has its own explanation in the talks
        const x = mk('span', 'ln', [numEl(String(b.n), '(%)'), tEl(b.pi, 'pi', { cap: 1 })]);
        x.setAttribute('role', 'button');
        x.tabIndex = 0;
        x.dataset.id = 's' + b.n;
        remember(x.dataset.id, { en: b.en, ru: b.ru });
        h.append(x);
      } else {
        if (b.n) h.append(numEl(String(b.n), '(%)'));
        h.append(b.pi ? tEl(b.pi, 'pi', { cap: 1 }) : tEl(b.hi.d, 'hi', { ia: b.hi.ia, cap: 1 }));
      }
      if (b.gl) h.append(mk('span', 'gl', tEl(b.gl.d, 'hi', { ia: b.gl.ia })));
      const tr = trEl(b, 'p');
      if (tr && b.hi) tr.dataset.source = 'hi';
      return [h, tr];
    },
    h(b) {
      const tr = trEl(b, 'p');
      if (tr) tr.dataset.source = 'hi';
      return [mk('h2', 'big-h', tEl(b.d, 'hi', { ia: b.ia, cap: 1 })), tr];
    },
    prose(b) {
      const p = mk('p', 'prose' + (b.box ? ' box boxp' : '') + (b.center ? ' center' : ''));
      b.u.forEach((x, i) => { if (i) p.append(' '); p.append(unitEl(x, true)); });
      return p;
    },
    lines(b) {
      const d = mk('div', 'lines' + (b.box ? ' box' : '') + (b.sep ? ' stack' : '') + (b.center ? ' center' : '') + (b.indent ? ' indent' : ''));
      b.u.forEach(x => d.append(unitEl(x)));
      return d;
    },
    down() { return mk('span', 'arr arr-d solo-d'); },
    plus() { return mk('div', 'plus', '+'); },
    marks() { return mk('div', 'marks', '| | |'); },
    cap(b) { return mk('p', 'cap' + (b.left ? ' left' : ''), hiEl(b)); },
    leader(b) {
      const x = b.u;
      const btn = mk('button', 'ln leader', [tEl(x.a, 'pi', { cap: 1 }), mk('span', 'dots'), tEl(x.b, 'pi')]);
      btn.type = 'button';
      btn.dataset.id = x.id;
      btn.dataset.full = x.a + ' … ' + x.b;
      remember(x.id, { en: x.en, ru: x.ru });
      const box = mk('div', 'box leader-box', btn);
      if (b.note) box.append(hiEl(b.note, 'hi leader-note'));
      return box;
    },
    fan(b) {
      const g = mk('div', 'fan' + (b.v ? ' fan-v' : ''));
      const N = b.left.length;
      b.left.forEach((x, i) => {
        const e = unitEl(x);
        e.classList.add('fl');
        if (i === 0) e.classList.add('first');
        e.style.gridRow = i + 1;
        const a = mk('span', 'arr arr-r fa');
        a.style.gridRow = i + 1;
        g.append(e, a);
      });
      g.append(mk('span', 'arr arr-d m-only fan-d'));
      const r = mk('div', 'fr box');
      r.style.gridRow = '1 / span ' + N;
      if (b.v) { r.classList.add('vbox'); r.append(unitEl(Object.assign({ v: 1 }, b.v))); }
      else {
        if (b.right.length === N) r.classList.add('sub');
        b.right.forEach(x => r.append(unitEl(x)));
      }
      g.append(r);
      return g;
    },
    flow(b) {
      const g = mk('div', 'flow');
      if (b.cols) g.style.setProperty('--cols', b.cols);
      b.parts.forEach((p, i) => {
        if (i) g.append(...arrows());
        let e;
        if (p.para) {
          e = mk('p', 'box boxp');
          p.u.forEach((x, k) => { if (k) e.append(' '); e.append(unitEl(x, true)); });
        } else {
          e = mk('div', 'box lines' + (p.sep ? ' stack' : '') + (p.solo ? ' solo' : ''));
          p.u.forEach(x => e.append(unitEl(x)));
        }
        g.append(e);
      });
      return g;
    },
    brk(b) {
      const side = list => mk('div', 'brk', list.map(x => unitEl(x)));
      return mk('div', 'bf', [side(b.left), ...arrows(), side(b.right)]);
    },
    cols2(b) { return mk('div', 'ten', b.u.map(x => unitEl(x))); },
    chips(b) {
      const groups = mk('div', 'chips-groups');
      b.groups.forEach(g => {
        const lab = mk('div', 'chips-label', hiEl(g.label));
        if (g.count) lab.append(mk('span', 'count', numEl(g.count, '%')));
        const list = mk('div', 'chips-list', g.u.map(x => { const e = unitEl(x); e.classList.add('chip'); return e; }));
        groups.append(mk('div', 'chips-row', [lab, list]));
      });
      return mk('div', 'chips', [b.side ? hiEl(b.side, 'hi chips-side') : null, groups]);
    },
    table(b) {
      const t = mk('table', 'tbl' + (b.cls ? ' ' + b.cls : ''));
      b.rows.forEach((row, ri) => {
        const tr = mk('tr');
        row.forEach(c => {
          const cell = mk(ri === 0 || c.th ? 'th' : 'td');
          if (c.u) cell.append(unitEl(c.u));
          else if (c.hi) cell.append(hiEl(c.hi));
          else if (c.ref) {
            const r = mk('button', 'ref', [numEl(c.n, '(%)'), ' ″']);
            r.type = 'button';
            r.dataset.ref = c.ref;
            cell.append(r);
          }
          tr.append(cell);
        });
        t.append(tr);
      });
      return mk('div', 'tbl-wrap', t);
    },
    pairs(b) {
      const w = mk('div', 'pairs');
      if (b.head) w.append(mk('div', 'pairs-head', b.head.map(h => hiEl(h))));
      b.rows.forEach(r => w.append(mk('div', 'pair', [
        mk('div', 'pair-lines', r.u.map(x => unitEl(x))),
        mk('div', 'pair-label', tEl(r.label, 'pi'))
      ])));
      return w;
    },
    terms(b) {
      const grid = mk('div', 'terms-grid', b.items.map(it => mk('div', 'term', [unitEl(it.u), it.gl ? hiEl(it.gl, 'hi term-gl') : null])));
      return mk('div', 'terms', [b.lead ? hiEl(b.lead, 'hi terms-lead') : null, grid]);
    },
    matA(b) {
      // Rows are templates; choosing a column puts its term into the [ ] slots, as the brochure asks the reader to do
      const t = mk('table', 'tbl mat-tbl');
      const head = mk('tr', null, mk('th', 'corner', b.corner != null ? b.corner : '[ ]'));
      b.cols.forEach((c, ci) => {
        const e = unitEl({ id: c.id, d: c.d, en: c.h[0], ru: c.h[1] });
        e.dataset.col = ci;
        e.append(mk('span', 'cn', numEl(String(ci + 1), '%')));
        head.append(mk('th', 'colh', e));
      });
      t.append(head);
      const rowEls = [];
      b.rows.forEach((r, ri) => {
        const re = unitEl({ id: r.id, d: fillD(r.d, b.cols[0].f), en: fillT(r.en, b.cols[0].e), ru: fillT(r.ru, b.cols[0].r), n: String(ri + 1), f: '(%)' });
        rowEls.push(re);
        const tr = mk('tr', null, mk('th', 'rowh', re));
        b.cols.forEach((c, ci) => {
          const cid = b.id + '.' + (ri + 1) + '.' + (ci + 1);
          const ce = mk('button', 'ln cell', mk('span', 'cell-dot'));
          ce.type = 'button';
          ce.dataset.id = cid;
          ce.dataset.col = ci;
          ce.dataset.full = fillD(r.d, c.f).replace(/[[\]]/g, '');
          remember(cid, { en: fillT(r.en, c.e), ru: fillT(r.ru, c.r) });
          tr.append(mk('td', null, ce));
        });
        t.append(tr);
      });
      const w = mk('div', 'mat', [b.title ? hiEl(b.title, 'hi mat-title') : null, mk('div', 'tbl-wrap', t), b.note ? hiEl(b.note, 'hi mat-note') : null]);
      const select = ci => {
        rowEls.forEach((re, ri) => {
          const r = b.rows[ri], te = re.querySelector('.t');
          te.dataset.dev = fillD(r.d, b.cols[ci].f);
          renderT(te);
          UNITS.set(re.dataset.id, { en: fillT(r.en, b.cols[ci].e), ru: fillT(r.ru, b.cols[ci].r) });
        });
        t.querySelectorAll('.colh').forEach((th, i) => th.classList.toggle('sel', i === ci));
      };
      w.addEventListener('click', e => { const x = e.target.closest('[data-col]'); if (x) select(+x.dataset.col); }, true);
      t.querySelector('.colh').classList.add('sel');
      return w;
    },
    matB(b) {
      // Cells carry their own text; the chosen cell goes into the [ ] of the sentence next to the table
      const cellT = cell => fillT(b.tpl.en, { C: capFirst(cell.en), c: cell.en });
      const cellR = cell => fillT(b.tpl.ru, { C: capFirst(cell.ru), c: cell.ru });
      const first = b.rows[0].cells[0];
      const te = unitEl({ id: b.tpl.id, d: fillD(b.tpl.d, { c: first.d }), en: cellT(first), ru: cellR(first), cap: 1 });
      const t = mk('table', 'tbl matb-tbl');
      const head = mk('tr', null, mk('th', 'corner', b.corner != null ? b.corner : '[ ]'));
      b.cols.forEach((c, ci) => {
        const e = unitEl({ id: b.id + '.h' + (ci + 1), d: c.d, en: c.h[0], ru: c.h[1] });
        head.append(mk('th', 'colh', [e, c.gl ? hiEl(c.gl, 'hi gl-s') : null, mk('span', 'cn', numEl(String(ci + 1), '%'))]));
      });
      t.append(head);
      let k = 0;
      b.rows.forEach((r, ri) => {
        const tr = mk('tr', null, mk('th', 'rowh', [numEl(String(ri + 1), '(%)'), hiEl(r.label)]));
        r.cells.forEach((c, ci) => {
          k++;
          const cid = b.id + '.' + (ri + 1) + '.' + (ci + 1);
          const ce = mk('button', 'ln cell filled', [tEl(c.d, 'pi'), numEl(String(k), '%')]);
          ce.type = 'button';
          ce.dataset.id = cid;
          ce.dataset.full = fillD(b.tpl.d, { c: c.d }).replace(/[[\]]/g, '');
          ce._cell = c;
          remember(cid, { en: cellT(c), ru: cellR(c) });
          tr.append(mk('td', null, ce));
        });
        t.append(tr);
      });
      t.addEventListener('click', e => {
        const ce = e.target.closest('.cell');
        if (!ce) return;
        const tt = te.querySelector('.t');
        tt.dataset.dev = fillD(b.tpl.d, { c: ce._cell.d });
        renderT(tt);
        UNITS.set(b.tpl.id, { en: cellT(ce._cell), ru: cellR(ce._cell) });
      }, true);
      const table = [b.title ? hiEl(b.title, 'hi mat-title') : null, mk('div', 'tbl-wrap', t)];
      const sentence = mk('div', 'matb-tpl', te);
      return mk('div', 'mat', b.tplFirst ? [sentence, ...table, b.note ? hiEl(b.note, 'hi mat-note') : null]
        : [...table, sentence, b.note ? hiEl(b.note, 'hi mat-note') : null]);
    },
    ayt(b) {
      const pairs = mk('div', 'ayt-pairs', b.pairs.map(p => mk('div', 'box ayt-pair', p.map(x => unitEl(x)))));
      const vb = mk('div', 'box vbox ayt-v', unitEl(Object.assign({ v: 1 }, b.v)));
      const st = mk('div', 'box lines ayt-st', b.st.map(x => unitEl(x)));
      return mk('div', 'ayt-wrap', [b.title ? hiEl(b.title, 'hi mat-title') : null,
        mk('div', 'ayt', [pairs, ...arrows(), vb, ...arrows(), st])]);
    },
    grid6(b) {
      const t = mk('table', 'g6');
      t.append(mk('tr', null, [mk('th'), ...b.cols.map((c, i) => mk('th', 'g6-n', numEl(String(i + 1), '%')))]));
      t.append(mk('tr', null, [mk('th', 'g6-l', hiEl(b.rows[0])), ...b.cols.map(c => mk('td', null, [unitEl(c.a), c.ag ? hiEl(c.ag, 'hi gl-s') : null]))]));
      t.append(mk('tr', null, [mk('th'), ...b.cols.map(() => mk('td', 'g6-a', mk('span', 'arr arr-d')))]));
      t.append(mk('tr', null, [mk('th', 'g6-l', hiEl(b.rows[1])), ...b.cols.map(c => mk('td', null, [unitEl(c.b), c.bg ? hiEl(c.bg, 'hi gl-s') : null]))]));
      return mk('div', 'tbl-wrap', t);
    },
    supp(b) {
      const l = mk('p', 'supp-label ui');
      l.dataset.en = b.en;
      l.dataset.ru = b.ru;
      const w = mk('div', 'supp', l);
      renderBlocks(b.blocks, w);
      return w;
    }
  };
  function renderBlocks(blocks, parent) {
    blocks.forEach(b => {
      if (!R[b.t]) { console.warn('Unknown block', b.t); return; }
      [].concat(R[b.t](b)).filter(Boolean).forEach(e => parent.append(e));
    });
  }

  // Pages shown on the site are listed in js/config.js; ?all in the address shows every page
  const ALL = Array.from({ length: NPAGES }, (_, i) => i + 1).filter(n => PAGES[n]);
  const SHOWN = new URLSearchParams(location.search).has('all') ? ALL
    : (window.PUBLISHED_PAGES || ALL).filter(n => PAGES[n]);
  const main = $('pages');
  SHOWN.forEach(n => {
    const sec = mk('section', 'page');
    sec.id = 'p' + n;
    sec.dataset.page = n;
    sec.hidden = true;
    renderBlocks(PAGES[n].blocks, sec);
    main.append(sec);
  });

  // ---------- interface text ----------
  const UI = {
    hi: {
      page: 'दीघ निकाय 22 · पृष्ठ {n} / 11', pages: 'पृष्ठ',
      credit: 'तालिकाएँ: श्री बेदनाथ, विपश्यना आचार्य, नेपाल; सुत्त की सभी पुनरावृत्तियाँ छोड़ दी गई हैं। हर पंक्ति पर उसकी ऑडियो व्याख्या खुलती है।',
      script: 'लिपि', translation: 'भाषा',
      playPage: 'पृष्ठ सुनें', pausePage: 'रोकें',
      hint: 'सुत्त की किसी भी पंक्ति पर टैप करें: उसकी व्याख्या सुनें और अनुवाद देखें। तालिकाओं में किसी खाने पर टैप करने से उसका शब्द [ ] कोष्ठक में आ जाता है।',
      demo: 'इस पंक्ति का ऑडियो अभी उपलब्ध नहीं है', lineOf: 'पंक्ति {n} / {N}', cell: 'तालिका का खाना',
      orig: 'मूल पृष्ठ (स्कैन)',
      note: 'पालि पाठ का मिलान दीघ निकाय के 22वें सुत्त के छट्ठ संगायन संस्करण से किया गया है; पुस्तिका की छपाई की भूलें ठीक कर दी गई हैं।',
      prev: 'पिछली पंक्ति', next: 'अगली पंक्ति', play: 'चलाएँ', pause: 'रोकें', close: 'प्लेयर बंद करें', seek: 'व्याख्या में स्थान',
      line0: 'पंक्ति 0 · शीर्षक', secLine: 'खंड ({n}) · शीर्षक', loadErr: 'रिकॉर्डिंग लोड नहीं हुई। फिर से चलाएँ।',
      prevPage: 'पिछला पृष्ठ', nextPage: 'अगला पृष्ठ',
      loginTitle: 'पुराने साधकों के लिए रिकॉर्डिंग',
      loginText: 'ये व्याख्याएँ सतिपट्ठान शिविर के प्रवचन हैं। पुराने साधकों का लॉगिन और पासवर्ड दर्ज करें, वही जो discourses.dhamma.org पर है।',
      loginName: 'लॉगिन', loginPass: 'पासवर्ड', loginGo: 'रिकॉर्डिंग खोलें', loginWait: 'जाँच हो रही है…', cancel: 'रद्द करें',
      loginErr: 'यह लॉगिन और पासवर्ड काम नहीं आया। जाँचकर फिर कोशिश करें।',
      tIast: 'डायक्रिटिक्स सहित लैटिन (IAST)', tPlain: 'बिना डायक्रिटिक्स के लैटिन', tCyr: 'सिरिलिक', tCyrs: 'डायक्रिटिक्स सहित सिरिलिक', tDev: 'मूल देवनागरी'
    },
    en: {
      page: 'Dīgha Nikāya 22 · Page {n} of 11', pages: 'Pages',
      credit: 'Tables by Sri Bednath, Vipassana Acharya, Nepal, with every repetition of the sutta left out. Each line opens its audio explanation.',
      script: 'Script', translation: 'Language',
      playPage: 'Play page', pausePage: 'Pause',
      hint: 'Tap any line of the sutta to hear its explanation and see its translation. In the matrices, tap a cell to put its term into the [ ] brackets.',
      demo: 'No audio for this line yet', lineOf: 'Line {n} of {N}', cell: 'Matrix cell',
      orig: 'Original page (scan)',
      note: 'Pali checked against the Chaṭṭha Saṅgāyana edition of the Dīgha Nikāya 22, the 22nd sutta of the Long Discourses; misprints in the brochure are corrected.',
      prev: 'Previous line', next: 'Next line', play: 'Play', pause: 'Pause', close: 'Close player', seek: 'Position in the explanation',
      line0: 'Line 0 · the title', secLine: 'Section ({n}) · the title', loadErr: 'The recording did not load. Tap play again.',
      prevPage: 'Previous page', nextPage: 'Next page',
      loginTitle: 'Recordings for old students',
      loginText: 'The explanations are talks from the Satipaṭṭhāna course. Enter the login and password for old students, the same as on discourses.dhamma.org.',
      loginName: 'Login', loginPass: 'Password', loginGo: 'Open recordings', loginWait: 'Checking…', cancel: 'Cancel',
      loginErr: 'This login and password did not work. Check them and try again.',
      tIast: 'Latin with diacritics (IAST)', tPlain: 'Latin without diacritics', tCyr: 'Cyrillic', tCyrs: 'Cyrillic with diacritics', tDev: 'Original Devanagari'
    },
    ru: {
      page: 'Дигха-никая 22 · Страница {n} из 11', pages: 'Страницы',
      credit: 'Схемы Шри Беднатха, ачарьи Випассаны из Непала, без повторов, которые есть в сутте. По каждой строке открывается аудиопояснение.',
      script: 'Письмо', translation: 'Язык',
      playPage: 'Слушать страницу', pausePage: 'Пауза',
      hint: 'Нажмите на любую строку сутты, чтобы услышать объяснение и увидеть перевод. В матрицах нажмите на ячейку, чтобы подставить её термин в скобки [ ].',
      demo: 'Для этой строки аудио пока нет', lineOf: 'Строка {n} из {N}', cell: 'Ячейка матрицы',
      orig: 'Оригинал страницы (скан)',
      note: 'Текст на пали сверен с изданием Чаттха Сангаяна: Дигха-никая 22, двадцать вторая сутта Собрания длинных наставлений. Опечатки брошюры исправлены.',
      prev: 'Предыдущая строка', next: 'Следующая строка', play: 'Слушать', pause: 'Пауза', close: 'Закрыть плеер', seek: 'Место в объяснении',
      line0: 'Строка 0 · название', secLine: 'Раздел ({n}) · название', loadErr: 'Запись не загрузилась. Нажмите «Слушать» ещё раз.',
      prevPage: 'Предыдущая страница', nextPage: 'Следующая страница',
      loginTitle: 'Записи для старых студентов',
      loginText: 'Пояснения — это беседы с курса Сатипаттханы. Введите логин и пароль для старых студентов, такие же, как на discourses.dhamma.org.',
      loginName: 'Логин', loginPass: 'Пароль', loginGo: 'Открыть записи', loginWait: 'Проверяю…', cancel: 'Отмена',
      loginErr: 'Логин или пароль не подошли. Проверьте их и попробуйте ещё раз.',
      tIast: 'Латиница с диакритикой (IAST)', tPlain: 'Латиница без диакритики', tCyr: 'Кириллица', tCyrs: 'Кириллица с диакритикой', tDev: 'Оригинал на деванагари'
    }
  };

  let page = 1;
  let lines = [], seq = [];
  // The order in which a page is read. A table of templates (6.n, 6.k, 8.m) goes column by column, as the brochure asks:
  // every sentence with the first term, then with the second, and so on; the sentence itself comes before its first cell.
  function readingOrder(all) {
    const out = [], seen = new Set();
    all.forEach(l => {
      if (seen.has(l)) return;
      const tb = l.closest('.rowh, .cell') && l.closest('.mat-tbl');
      if (!tb) { out.push(l); seen.add(l); return; }
      const rows = [...tb.querySelectorAll('tr')].filter(tr => tr.querySelector('.cell'));
      const cols = rows[0].querySelectorAll('.cell').length;
      for (let c = 0; c < cols; c++) rows.forEach(tr => {
        const list = c === 0 ? [tr.querySelector('.rowh .ln')] : [];
        list.push(tr.querySelectorAll('.cell')[c]);
        list.filter(Boolean).forEach(x => { out.push(x); seen.add(x); });
      });
    });
    return out;
  }

  function renderText() {
    document.body.classList.toggle('script-dev', script === 'dev');
    document.querySelectorAll('.t').forEach(renderT);
    document.querySelectorAll('.n').forEach(el => {
      const n = script === 'dev' ? el.dataset.n.replace(/\d/g, d => DEV_DIGITS[d]) : el.dataset.n;
      el.textContent = el.dataset.f.replace('%', n);
    });
    updatePlayer();
  }

  function renderLang() {
    const L = UI[lang];
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = L[el.dataset.i18n]; });
    document.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = L[el.dataset.i18nTitle]; });
    document.querySelectorAll('[data-i18n-label]').forEach(el => { el.setAttribute('aria-label', L[el.dataset.i18nLabel]); });
    document.querySelectorAll('.ui').forEach(el => { el.textContent = trIn(el.dataset, lang) || el.dataset.en; });
    document.querySelectorAll('.tr').forEach(el => {
      const t = trIn(el.dataset, lang);
      el.textContent = lang === 'hi' && el.dataset.source === 'hi' ? '' : t || el.dataset.en;
      el.lang = t ? lang : 'en';
    });
    $('page-label').textContent = L.page.replace('{n}', page);
    updatePlayer();
  }

  // ---------- pages ----------
  const pager = $('pager');
  SHOWN.forEach(n => {
    const a = mk('a', 'pg', String(n));
    a.href = '#p' + n;
    a.dataset.page = n;
    pager.append(a);
  });
  pager.closest('.pager-row').hidden = SHOWN.length < 2;
  $('pg-prev').closest('.pg-nav').hidden = SHOWN.length < 2;

  function showPage(n, scroll) {
    if (!SHOWN.includes(n)) n = SHOWN[0];
    closePlayer();
    page = n;
    document.querySelectorAll('.page').forEach(s => { s.hidden = +s.dataset.page !== n; });
    const sec = $('p' + n);
    const all = [...sec.querySelectorAll('.ln')];
    seq = all.filter(l => !l.classList.contains('cell'));
    lines = readingOrder(all);
    pager.querySelectorAll('.pg').forEach(a => {
      if (+a.dataset.page === n) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    $('page-label').textContent = UI[lang].page.replace('{n}', n);
    $('scan').src = 'scans/page-' + String(n).padStart(2, '0') + '.jpg';
    $('scan').alt = 'Scan of page ' + n + ' of the printed brochure, in Devanagari';
    $('pg-prev').disabled = SHOWN.indexOf(n) === 0;
    $('pg-next').disabled = SHOWN.indexOf(n) === SHOWN.length - 1;
    if (location.hash !== '#p' + n) history.replaceState(null, '', '#p' + n);
    if (scroll) window.scrollTo({ top: 0, behavior: 'auto' });
  }

  // ---------- player ----------
  // two elements, `audio` the sounding one and a warming spare, and no muted playback anywhere:
  // muted mp3 playback breaks the element for good since iOS 27 (WebKit bug 328633) — but volume = 0
  // is not muted, the iPhone probe showed silent playback at volume 0 decodes and keeps the element
  // healthy. so the spare warms the next recording of the line playing at volume 0, freezes right at
  // the piece the line will continue with, and the transition is a swap of roles, not a cold load.
  // positions are correct without any muted playback: currentTime is set before play(), and a reseek
  // restarts playback only after the seek lands (a pause and a play in one task leave WebKit draining)
  const els = [new Audio(), new Audio()];
  els.forEach(a => { a.preload = 'none'; });
  let audio = els[0];
  const spareEl = () => els[0] === audio ? els[1] : els[0];
  // the spare's warm-up: which piece of the cue it stands ready at, and how far it got
  let warm = null;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ICON_PLAY = 'M4 2v12l10-6z', ICON_PAUSE = 'M3 2h3.5v12H3zM9.5 2H13v12H9.5z';

  let cur = null, playing = false, pageMode = false, t0 = 0, done = 0, dur = 0, raf = 0, playToken = 0;
  // cue of the current line: its pieces of the recordings, played one after another
  let cue = null, cueLang = null, part = 0, dragging = false;
  // line 0: the title, explained at the start of the reading; it stands before 1.01 of page 1
  const titleLn = $('title-ln');
  UNITS.set('0', { en: 'The Great Discourse on the Establishing of Awareness', ru: 'Большая беседа об установлении осознанности' });

  // ---------- recordings: the links are encrypted in js/audio-lock.js and open after the old-student login ----------
  const LOCK = window.AUDIO_LOCK;
  let LINKS = null;
  try {
    const saved = JSON.parse(localStorage.getItem('mspm-links'));
    if (saved && LOCK && saved.salt === LOCK.salt) LINKS = saved.links;
  } catch (e) {}
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function unlock(login, password) {
    const enc = new TextEncoder();
    const base = await crypto.subtle.importKey('raw', enc.encode(login.trim().toLowerCase() + ':' + password), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(LOCK.salt), iterations: LOCK.iter, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(LOCK.iv) }, key, b64(LOCK.data));
    return JSON.parse(new TextDecoder().decode(plain));
  }

  const toSec = v => typeof v === 'number' ? v : String(v).split(':').map(Number).reduce((a, b) => a * 60 + b, 0);
  const rawCue = el => el && (CUES[lang] || {})[el.dataset.id];
  // a cue is [day, start, end] or a list of such pieces: the Pali read out, then the explanation, possibly from different places
  function cueFor(el) {
    const c = rawCue(el), links = LINKS && LINKS[lang];
    if (!c || !links) return null;
    const parts = (Array.isArray(c[0]) ? c : [c]).map(p => ({ day: p[0], src: links[p[0]], start: toSec(p[1]), end: toSec(p[2]) }));
    if (parts.some(p => !p.src)) return null;
    let at = 0;
    parts.forEach(p => { p.at = at; at += p.end - p.start; });
    return { parts, dur: at };
  }
  // page mode plays the lines strictly in their order, even when a passage repeats one played before;
  // it skips only a line that has no audio yet, once this language has any audio
  const cueKey = el => { const c = rawCue(el); return c ? JSON.stringify(c) : ''; };
  // the sentence of a matrix row, when it plays the same audio as the first cell of its row
  const repeatsCell = el => {
    const tr = el.closest('.rowh') && el.closest('tr');
    const first = tr && tr.querySelector('.cell');
    return !!first && !!cueKey(el) && cueKey(el) === cueKey(first);
  };
  const skipped = el => repeatsCell(el) || (!rawCue(el) && Object.keys(CUES[lang] || {}).length > 0);
  function unitText(el) {
    if (el.dataset.full) return translit(el.dataset.full, 'pi', null, true);
    return [...el.querySelectorAll('.n, .t')].map(x =>
      x.classList.contains('vt') ? translit(x.dataset.dev, 'pi') : x.textContent
    ).join(' ').replace(/\s+/g, ' ').trim();
  }
  const demoDur = el => Math.min(7, Math.max(2.5, 1.5 + unitText(el).length * 0.045));
  const fmt = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + String(r).padStart(2, '0'); };

  function elapsed() {
    if (cue) {
      const p = cue.parts[part];
      return p.at + Math.min(p.end - p.start, Math.max(0, audio.currentTime - p.start));
    }
    return playing ? done + (performance.now() - t0) / 1000 : done;
  }

  // how many seconds past `pos` already sit in the element's buffer
  function bufferedAhead(el, pos) {
    for (let i = 0; i < el.buffered.length; i++)
      if (el.buffered.start(i) <= pos + 0.5 && el.buffered.end(i) > pos)
        return el.buffered.end(i) - pos;
    return 0;
  }

  function cancelWarm() {
    if (!warm) return;
    const s = warm.el;
    s.pause();
    s.removeAttribute('src');
    delete s.dataset.src;
    s.load();
    warm = null;
  }

  // what the listener will most likely need next, in priority order:
  // 1. the coming in-line piece that lives in another recording (seconds away)
  // 2. the first piece of the next line in reading order (minutes away — enough
  //    even for a cold Cloudflare position, whose TTFB is 3–9 s on a miss)
  function warmTarget() {
    if (!cue) return null;
    for (let i = Math.max(part + 1, 1); i < cue.parts.length; i++) {
      if (cue.parts[i].src !== cue.parts[i - 1].src) return { ...cue.parts[i], inline: true };
    }
    let nx = cur && neighborOf(cur, 1);
    while (nx && skipped(nx)) nx = neighborOf(nx, 1);
    const nc = nx && cueFor(nx);
    return nc ? { ...nc.parts[0], inline: false } : null;
  }

  // iOS ignores HTMLMediaElement.volume (the system volume is the only control) —
  // a silently playing warm-up is impossible there, it would sound in parallel.
  // but the iPhone probe showed playback is not needed at all: an element that is
  // src-loaded and seeked inside the tap buffers ~180 s ahead while paused, in
  // complete silence, and may be play()ed later outside the gesture. the recipe is
  // strict: detached element, preload 'auto', no explicit load() — that one and
  // attaching to the DOM both break the buffering
  const noSilent = /iP(hone|ad|od)/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // an element is cleared for programmatic play once it has played, or once it was
  // src-loaded in the starting tap. playback can only ever begin inside a tap, so
  // a warm created before any playback is de-facto inside that tap — the mark is
  // permanent, both elements carry it after the first transition
  let anyPlayed = false;

  // the spare starts the target silently (volume 0, never muted) inside the tap when
  // there is one, buffers ahead, then freezes rewound to the piece's exact start —
  // a consumption is then a swap of roles, not a cold load
  function warmAhead() {
    const p = warmTarget();
    if (!p) { cancelWarm(); return; }
    if (warm && warm.src === p.src && Math.abs(warm.start - p.start) < 0.5) return;
    cancelWarm();
    // the sounding element may already hold the position — then the start is fast anyway
    if (audio.dataset.src === p.src && bufferedAhead(audio, p.start) >= 8) return;
    const s = spareEl();
    // the next line is minutes away, so its warm can wait for headroom: it starts only
    // once the sounding playback runs 10 s of buffer ahead — never against a starving main.
    // exception on iOS: a spare not yet cleared for programmatic play must load right
    // now, inside the tap — after it the clearance is gone for good
    if (!p.inline && playing && bufferedAhead(audio, audio.currentTime) < 10 &&
        !(noSilent && !s._iosReady)) {
      if (!warmAhead.retry) warmAhead.retry = setTimeout(() => {
        warmAhead.retry = 0;
        if (!warm) warmAhead();
      }, 5000);
      return;
    }
    const w = warm = { src: p.src, start: p.start, state: 'heating', el: s, t0: performance.now() };
    if (noSilent) {
      // iOS: no playback anywhere in the warm-up — the element just loads and buffers
      // at the seek position, in silence. nothing to freeze: nothing ever plays
      s.preload = 'auto';
      if (s.dataset.src !== p.src) {
        s.src = p.src;
        s.dataset.src = p.src;
      }
      try { s.currentTime = p.start; } catch (e) {}
      if (!anyPlayed) s._iosReady = true;
      w.state = 'ready';
      return;
    }
    s.volume = 0;
    // a spare already holding this recording keeps it: its buffer often covers the target
    // already (the explanation of the next line sits ahead in the same file, buffered
    // while the current one played) — reassigning src would throw all that away
    if (s.dataset.src !== p.src) {
      s.src = p.src;
      s.dataset.src = p.src;
    }
    s.currentTime = p.start;
    s.play().catch(() => { if (warm === w) cancelWarm(); });
    const freeze = () => {
      if (warm !== w || w.state !== 'heating') return;
      w.state = 'freezing';
      s.pause();
      const done = () => { if (warm === w) w.state = 'ready'; };
      if (Math.abs(s.currentTime - p.start) < 0.05) done();
      else {
        s.addEventListener('seeked', done, { once: true });
        s.currentTime = p.start;
      }
    };
    const iv = setInterval(() => {
      if (warm !== w) { clearInterval(iv); return; }
      if (s.error) { clearInterval(iv); cancelWarm(); return; }
      // the clock of silent playback may stand still in Safari while data pours in —
      // only the buffer is a reliable measure of progress
      const buf = bufferedAhead(s, p.start);
      if (buf >= 6 || s.currentTime - p.start >= 4) { clearInterval(iv); freeze(); return; }
      const age = performance.now() - w.t0;
      if ((age > 8000 && buf >= 1) || age > 20000) { clearInterval(iv); freeze(); }
    }, 400);
  }

  // goes to piece i, `off` seconds into it; when paused, only moves there
  function playPart(i, off = 0, play = true) {
    const token = ++playToken, p = cue.parts[i], at = p.start + off;
    part = i;
    const fail = () => { if (token === playToken) { playing = false; loading(false); updatePlayer(); } };
    // the spare has this piece's start in its buffer: swap roles instead of a cold load.
    // the rewind happens still silent (volume 0) — whatever WebKit drains before the pause
    // processes stays inaudible; the volume rises only when the position is exact
    if (play && !off && warm && warm.src === p.src && Math.abs(warm.start - p.start) < 0.5 &&
        !warm.el.error && (!noSilent || warm.el._iosReady)) {
      const s = warm.el, old = audio;
      warm = null;
      old.pause();
      audio = s;
      s.pause();
      const exact = Math.abs(s.currentTime - p.start) < 0.05;
      if (!exact) s.currentTime = p.start;
      if (bufferedAhead(s, p.start) < 1) loading(true);
      const go = () => {
        if (token !== playToken || !playing) return;
        s.volume = 1;
        s.play().catch(fail);
      };
      if (exact) go();
      else s.addEventListener('seeked', go, { once: true });
      warmAhead();
      return;
    }
    // a player that failed to load (a network hiccup) loads the recording again
    const fresh = audio.dataset.src !== p.src || audio.error;
    if (fresh) {
      audio.pause();
      audio.src = p.src;
      audio.dataset.src = p.src;
    }
    if (audio.readyState >= 1) {
      // a reseek inside the same recording: the restart waits for the seek —
      // a pause and a play in one task leave WebKit draining the previous fragment audibly
      const atOnce = Math.abs(audio.currentTime - at) < 0.05;
      audio.pause();
      if (!atOnce) audio.currentTime = at;
      if (!play) { warmAhead(); return; }
      if (bufferedAhead(audio, at) < 1) loading(true);
      // a real seek always ends in seeked; a seek that is a no-op does not — then playback simply resumes
      if (atOnce) { audio.play().catch(fail); warmAhead(); return; }
      audio.addEventListener('seeked', () => {
        if (token === playToken && playing) audio.play().catch(fail);
      }, { once: true });
      warmAhead();
    } else {
      // a fresh recording: the pipeline is empty, nothing can drain — start right away,
      // inside the tap when there is one; this is also the element's unlock on the phone.
      // set before the metadata, currentTime is the default playback start position,
      // so playback begins right at the fragment; the loadedmetadata seek is insurance
      audio.currentTime = at;
      audio.addEventListener('loadedmetadata', () => {
        if (token === playToken && Math.abs(audio.currentTime - at) > 0.25) audio.currentTime = at;
      }, { once: true });
      if (!play) { warmAhead(); return; }
      if (bufferedAhead(audio, at) < 1) loading(true);
      audio.play().catch(fail);
    }
    warmAhead();
  }

  // a ring turns around the play button while the recording loads (the first start of a talk takes seconds)
  function loading(on) {
    $('pl-toggle').classList.toggle('loading', on);
    if (on) $('pl-toggle').setAttribute('aria-busy', 'true'); else $('pl-toggle').removeAttribute('aria-busy');
  }

  // seeking inside the line: e seconds from its start, across its pieces
  function seekTo(e) {
    if (!cur || !dur) return;
    if (cueLang !== lang) { start(cur, false); if (!playing) return; }
    e = Math.max(0, Math.min(dur - 0.1, e));
    if (cue) {
      let i = cue.parts.findIndex(p => e < p.at + p.end - p.start);
      if (i < 0) i = cue.parts.length - 1;
      playPart(i, e - cue.parts[i].at, playing);
    } else { done = e; t0 = performance.now(); }
    setProgress(e);
  }

  function mark(el) {
    [titleLn, ...lines].forEach(l => { l.classList.remove('on'); l.removeAttribute('aria-current'); });
    if (el) { el.classList.add('on'); el.setAttribute('aria-current', 'true'); }
  }

  function start(el, scroll) {
    if (!el) return;
    if (rawCue(el) && !LINKS && LOCK) { askLogin(el, scroll); return; }
    cancelAnimationFrame(raf);
    audio.pause();
    cur = el;
    mark(el);
    if (window.MSPM && window.MSPM.onSelect) window.MSPM.onSelect(el);
    $('player').hidden = false;
    document.body.classList.add('has-player');
    if (scroll) el.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
    cue = cueFor(el);
    cueLang = lang;
    if (cue) {
      playPart(0);
      dur = cue.dur;
    } else dur = demoDur(el);
    done = 0;
    t0 = performance.now();
    playing = true;
    loop();
    updatePlayer();
  }

  // moves to the next piece and ends the line; runs on animation frames and, for a hidden tab, on the audio's timeupdate
  function tick() {
    if (!playing) return;
    if (cue && part < cue.parts.length - 1 && audio.currentTime >= cue.parts[part].end) playPart(part + 1);
    const e = elapsed();
    setProgress(e);
    if (e >= dur) finished();
  }
  function loop() {
    cancelAnimationFrame(raf);
    const step = () => { tick(); if (playing) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }
  // both elements carry the listeners, but only the sounding one drives the line —
  // the spare's events are its own warm-up business, except an error, which just cancels it
  els.forEach(el => {
    el.addEventListener('timeupdate', () => { if (el === audio) tick(); });
    // actual playback clears the element for programmatic play for good
    el.addEventListener('playing', () => { el._iosReady = true; anyPlayed = true; });
    el.addEventListener('waiting', () => { if (el === audio && playing) loading(true); });
    el.addEventListener('error', () => {
      if (el !== audio) { if (warm && warm.el === el) cancelWarm(); return; }
      loading(false);
      if (playing) { playing = false; cancelAnimationFrame(raf); updatePlayer(); }
      $('pl-note').textContent = UI[lang].loadErr;
    });
  });
  setInterval(() => { if (document.hidden && !cue) tick(); }, 500);
  // WebKit fires 'playing' before any data has arrived — the ring would hide seconds
  // before the sound actually starts. It spins honestly instead: until the buffer
  // physically covers the playback position
  setInterval(() => {
    if (!$('pl-toggle').classList.contains('loading')) return;
    if (!audio.paused && bufferedAhead(audio, audio.currentTime) > 0.15) loading(false);
  }, 200);

  function pause() {
    if (!playing) return;
    done = elapsed();
    loading(false);
    audio.pause();
    playing = false;
    cancelAnimationFrame(raf);
    updatePlayer();
  }

  function resume() {
    if (playing || !cur) return;
    if (elapsed() >= dur || cueLang !== lang) { start(cur, false); return; }
    if (cue && audio.error) playPart(part, Math.max(0, elapsed() - cue.parts[part].at));
    else if (cue) audio.play().catch(() => {});
    else t0 = performance.now();
    playing = true;
    loop();
    updatePlayer();
  }

  // the next or previous line in reading order, cells included; a line that only repeats the audio it follows is passed over
  function neighborOf(el, dir) {
    const i = lines.indexOf(el);
    for (let k = i + dir; k >= 0 && k < lines.length; k += dir) {
      const x = lines[k];
      if (repeatsCell(x) || (cueKey(x) && cueKey(x) === cueKey(el))) continue;
      return x;
    }
    return dir < 0 && page === 1 && el !== titleLn ? titleLn : null;
  }
  const neighbor = dir => neighborOf(cur, dir);

  function finished() {
    playing = false;
    audio.pause();
    setProgress(dur);
    let nx = pageMode && neighbor(1);
    while (nx && skipped(nx)) nx = neighborOf(nx, 1);
    if (nx) start(nx, true);
    else { pageMode = false; updatePlayer(); }
  }

  function closePlayer() {
    pause();
    cancelWarm();
    pageMode = false;
    mark(null);
    cur = null;
    $('player').hidden = true;
    document.body.classList.remove('has-player');
    updatePlayer();
  }

  function drawProgress(e) {
    const pct = (dur ? Math.min(100, e / dur * 100) : 0) + '%';
    $('pl-prog').style.width = pct;
    $('pl-thumb').style.left = pct;
    $('pl-time').textContent = fmt(e) + ' / ' + fmt(dur);
    const s = $('pl-seek');
    s.setAttribute('aria-valuemax', Math.round(dur));
    s.setAttribute('aria-valuenow', Math.round(e));
    s.setAttribute('aria-valuetext', fmt(e) + ' / ' + fmt(dur));
  }
  function setProgress(e) { if (!dragging) drawProgress(e); }

  function updatePlayer() {
    const L = UI[lang];
    $('pl-icon').firstElementChild.setAttribute('d', playing ? ICON_PAUSE : ICON_PLAY);
    $('pl-toggle').setAttribute('aria-label', playing ? L.pause : L.play);
    const pagePlaying = pageMode && playing;
    $('pa-label').textContent = pagePlaying ? L.pausePage : L.playPage;
    $('pa-icon').firstElementChild.setAttribute('d', pagePlaying ? ICON_PAUSE : ICON_PLAY);
    if (!cur) return;
    $('pl-text').textContent = unitText(cur);
    const tr = UNITS.get(cur.dataset.id);
    const own = tr ? trIn(tr, lang) : '';
    const trText = own || (tr && tr.en);
    const trP = trText ? mk('p', null, trText) : null;
    if (trP) trP.lang = own ? lang : 'en';
    $('pl-tr').replaceChildren(...(trP ? [trP] : []));
    const shown = lines.filter(l => !repeatsCell(l));
    const si = shown.indexOf(repeatsCell(cur) ? cur.closest('tr').querySelector('.cell') : cur);
    const secN = /^s(\d+)$/.exec(cur.dataset.id);
    $('pl-count').textContent = cur === titleLn ? L.line0 : secN ? L.secLine.replace('{n}', secN[1])
      : si >= 0 ? L.lineOf.replace('{n}', si + 1).replace('{N}', shown.length) : L.cell;
    $('pl-note').textContent = cueFor(cur) ? '' : L.demo;
    $('pl-prev').disabled = !neighbor(-1);
    $('pl-next').disabled = !neighbor(1);
    setProgress(elapsed());
  }

  function activate(el) {
    if (el === cur) playing ? pause() : resume();
    else start(el, false);
  }

  // login dialog: asks once, then the links stay in this browser
  let pending = null;
  function askLogin(el, scroll) {
    pending = { el, scroll };
    $('login-err').hidden = true;
    $('login-dialog').showModal();
    $('login-name').focus();
  }
  $('login-form').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = $('login-go');
    btn.disabled = true;
    btn.textContent = UI[lang].loginWait;
    try {
      LINKS = await unlock($('login-name').value, $('login-pass').value);
      try { localStorage.setItem('mspm-links', JSON.stringify({ salt: LOCK.salt, links: LINKS })); } catch (err) {}
      $('login-pass').value = '';
      $('login-dialog').close();
      if (window.MSPM && window.MSPM.onLogin) window.MSPM.onLogin();
      if (pending) start(pending.el, pending.scroll);
      pending = null;
    } catch (err) {
      $('login-err').hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = UI[lang].loginGo;
    }
  });
  $('login-cancel').addEventListener('click', () => { $('login-dialog').close(); });
  $('login-dialog').addEventListener('close', () => { if (pending) { pending = null; pageMode = false; updatePlayer(); } });

  document.addEventListener('click', e => {
    const ref = e.target.closest('.ref');
    if (ref) {
      const target = $('p' + page).querySelector('.ln[data-id="' + ref.dataset.ref + '"]');
      if (target) { target.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' }); activate(target); }
      return;
    }
    const ln = e.target.closest('.ln');
    if (ln && (main.contains(ln) || ln === titleLn)) activate(ln);
  });
  const lineKeys = e => {
    const ln = e.target.closest('span.ln');
    if (ln && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ln.click(); }
  };
  main.addEventListener('keydown', lineKeys);
  titleLn.addEventListener('keydown', lineKeys);
  $('pl-toggle').addEventListener('click', () => playing ? pause() : resume());
  $('pl-prev').addEventListener('click', () => start(neighbor(-1), true));
  $('pl-next').addEventListener('click', () => start(neighbor(1), true));
  $('pl-close').addEventListener('click', closePlayer);
  // the progress bar is a slider: drag or tap to move, arrows ±5 s, Page Up/Down ±30 s
  const seekBar = $('pl-seek');
  const atPointer = ev => { const r = seekBar.querySelector('.pl-track').getBoundingClientRect(); return Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * dur; };
  seekBar.addEventListener('pointerdown', ev => {
    if (!cur || !dur) return;
    dragging = true;
    seekBar.setPointerCapture(ev.pointerId);
    drawProgress(atPointer(ev));
  });
  seekBar.addEventListener('pointermove', ev => { if (dragging) drawProgress(atPointer(ev)); });
  const endDrag = ev => { if (!dragging) return; dragging = false; seekTo(atPointer(ev)); };
  seekBar.addEventListener('pointerup', endDrag);
  seekBar.addEventListener('pointercancel', () => { dragging = false; setProgress(elapsed()); });
  seekBar.addEventListener('keydown', ev => {
    const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -30, PageUp: 30 }[ev.key];
    if (step == null && ev.key !== 'Home' && ev.key !== 'End') return;
    ev.preventDefault();
    seekTo(ev.key === 'Home' ? 0 : ev.key === 'End' ? dur : elapsed() + step);
  });
  // ← → move ±5 s (with Shift ±30 s) from anywhere while a line is open, unless the focus is in a field
  document.addEventListener('keydown', ev => {
    if (!cur || ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    if (ev.target.closest && ev.target.closest('input, textarea, select, [contenteditable], dialog, #pl-seek')) return;
    ev.preventDefault();
    seekTo(elapsed() + (ev.key === 'ArrowRight' ? 1 : -1) * (ev.shiftKey ? 30 : 5));
  });
  $('play-all').addEventListener('click', () => {
    if (pageMode && playing) pause();
    else if (pageMode && cur) resume();
    else { pageMode = true; start([...(page === 1 ? [titleLn] : []), ...lines].find(l => !skipped(l)) || lines[0], true); }
  });
  audio.addEventListener('ended', () => {
    if (!playing) return;
    if (cue && part < cue.parts.length - 1) playPart(part + 1); else finished();
  });

  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      const h = $('player').offsetHeight;
      if (h) document.documentElement.style.setProperty('--pl-h', h + 'px');
    }).observe($('player'));
  }

  // ---------- switches and navigation ----------
  document.querySelectorAll('input[name="script"]').forEach(r => {
    r.checked = r.value === script;
    r.addEventListener('change', () => { script = r.value; store.set('mspm-script', script); renderText(); });
  });
  document.querySelectorAll('input[name="lang"]').forEach(r => {
    r.checked = r.value === lang;
    r.addEventListener('change', () => {
      lang = r.value;
      store.set('mspm-lang', lang);
      script = LANG_SCRIPT[lang];
      store.set('mspm-script', script);
      document.querySelectorAll('input[name="script"]').forEach(s => { s.checked = s.value === script; });
      renderText();
      renderLang();
      // the talk follows the language: restart the current line in the other recording
      if (cur && playing && rawCue(cur)) { pause(); start(cur, false); }
    });
  });
  pager.addEventListener('click', e => {
    const a = e.target.closest('.pg');
    if (!a) return;
    e.preventDefault();
    showPage(+a.dataset.page, true);
  });
  $('pg-prev').addEventListener('click', () => showPage(SHOWN[SHOWN.indexOf(page) - 1], true));
  $('pg-next').addEventListener('click', () => showPage(SHOWN[SHOWN.indexOf(page) + 1], true));
  window.addEventListener('hashchange', () => {
    const m = location.hash.match(/^#p(\d+)$/);
    if (m && +m[1] !== page) showPage(+m[1], true);
  });

  const m = location.hash.match(/^#p(\d+)$/);
  showPage(m ? +m[1] : SHOWN[0], false);
  renderLang();
  renderText();

  // ---------- review mode (?review): js/review.js checks and corrects the fragments; these are its hooks ----------
  window.MSPM = {
    state: () => ({ el: cur, lang, playing, cue, part, time: audio.currentTime, src: audio.dataset.src }),
    links: () => LINKS,
    lines: () => [titleLn, ...seq],
    text: unitText,
    replay: () => { if (cur) start(cur, false); },
    pause: () => pause(),
    login: () => askLogin(null, false),
    onSelect: null,
    onLogin: null
  };
  if (new URLSearchParams(location.search).has('review')) {
    for (const src of ['js/audio-auto.js', 'js/review.js']) {
      const s = document.createElement('script');
      s.src = src + (VER ? '?v=' + VER : '');
      s.async = false;
      document.body.append(s);
    }
  }
})();
