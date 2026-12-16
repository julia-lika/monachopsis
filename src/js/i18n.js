// Idiomas do jogo: português (o texto original, escrito no código) e inglês.
// O inglês sai de um dicionário (js/i18n-en.js) indexado pela frase em
// português, então o resto do código continua escrevendo em português e a
// tradução acontece na saída:
//   - DOM: um MutationObserver troca os textos e os atributos (placeholder,
//     title, aria-label) e guarda o original para voltar ao português.
//   - Canvas: fillText, strokeText e measureText traduzem a frase inteira
//     (quem quebra linha ou digita letra a letra chama window.t antes).
// Frases com partes variáveis usam {} no dicionário ("ANDAR {}" -> "FLOOR {}").
// O idioma fica no localStorage (monachopsis-lang) e ?lang=en|pt força um.
// Script clássico: tem que carregar antes de tudo que desenha texto.
(function () {
  const STORAGE_KEY = 'monachopsis-lang';
  const LANGS = ['pt', 'en'];
  const HTML_LANG = { pt: 'pt-BR', en: 'en' };

  function readLang() {
    try {
      const forced = new URLSearchParams(location.search).get('lang');
      if (LANGS.includes(forced)) {
        localStorage.setItem(STORAGE_KEY, forced);
        return forced;
      }
      const saved = localStorage.getItem(STORAGE_KEY);
      return LANGS.includes(saved) ? saved : 'pt';
    } catch {
      return 'pt';
    }
  }

  let lang = readLang();
  const exact = new Map();
  const upper = new Map();
  const patterns = [];
  let phrases = null;
  let cache = new Map();

  const LETTER = /[A-Za-zÀ-ÿ]/;
  const isUpper = (s) => LETTER.test(s) && s === s.toUpperCase();
  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function compile(pt, en) {
    const parts = pt.split('{}');
    const re = new RegExp(`^${parts.map(escapeRe).join('([\\s\\S]*?)')}$`, 'u');
    const reUpper = new RegExp(`^${parts.map((p) => escapeRe(p.toUpperCase())).join('([\\s\\S]*?)')}$`, 'u');
    return { re, reUpper, en, keyUpper: isUpper(pt.replace(/\{\}/g, '')) };
  }

  function fill(template, values) {
    let next = 0;
    return template.replace(/\{(\d*)\}/g, (_, index) => {
      const value = values[index === '' ? next++ : Number(index)];
      return value == null ? '' : translate(value);
    });
  }

  function register(dict) {
    for (const [pt, en] of Object.entries(dict)) {
      if (pt.includes('{}')) {
        patterns.push(compile(pt, en));
      } else {
        exact.set(pt, en);
        if (!upper.has(pt.toUpperCase())) upper.set(pt.toUpperCase(), en.toUpperCase());
      }
    }
    // Padrões com mais texto fixo primeiro: "O {} ESTÁ PRONTO" antes de "O {}".
    patterns.sort((a, b) => b.re.source.length - a.re.source.length);
    phrases = null;
    cache = new Map();
  }

  // Trechos longos conhecidos dentro de um texto montado na hora.
  function phraseList() {
    if (phrases) return phrases;
    phrases = [...exact.entries()]
      .filter(([pt, en]) => pt !== en && pt.length >= 14 && /\s/.test(pt))
      .sort((a, b) => b[0].length - a[0].length);
    return phrases;
  }

  function lookup(body) {
    if (exact.has(body)) return exact.get(body);
    if (upper.has(body) && isUpper(body)) return upper.get(body);
    for (const p of patterns) {
      let match = p.re.exec(body);
      let up = false;
      if (!match && isUpper(body) && !p.keyUpper) {
        match = p.reUpper.exec(body);
        up = Boolean(match);
      }
      if (match) {
        const out = fill(p.en, match.slice(1));
        return up ? out.toUpperCase() : out;
      }
    }
    return null;
  }

  function core(text, depth) {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
    const [, lead, body, trail] = m;
    if (!body || !LETTER.test(body)) return text;
    let found = lookup(body);
    if (found != null) return lead + found + trail;
    if (depth > 3) return text;
    // Símbolos na ponta ("> ", "▶ ", "[ ... ]", "■ ", "✓ ", "…").
    const sym = /^([^A-Za-zÀ-ÿ0-9]+)?([\s\S]*?[A-Za-zÀ-ÿ0-9])([^A-Za-zÀ-ÿ0-9]+)?$/.exec(body);
    if (sym && (sym[1] || sym[3])) {
      found = lookup(sym[2]);
      if (found != null) return lead + (sym[1] || '') + found + (sym[3] || '') + trail;
    }
    // Várias linhas, ou partes juntadas com " — ", " · ", " // ", " | ".
    for (const sep of ['\n', ' — ', ' · ', ' // ', ' | ', ': ', ', ']) {
      if (!body.includes(sep)) continue;
      const pieces = body.split(sep);
      const out = pieces.map((piece) => core(piece, depth + 1));
      if (out.some((piece, i) => piece !== pieces[i])) return lead + out.join(sep) + trail;
    }
    // Último recurso: troca as frases longas conhecidas que aparecem no meio.
    let replaced = body;
    for (const [pt, en] of phraseList()) {
      if (replaced.includes(pt)) replaced = replaced.split(pt).join(en);
      else if (isUpper(replaced) && replaced.includes(pt.toUpperCase())) replaced = replaced.split(pt.toUpperCase()).join(en.toUpperCase());
    }
    return replaced === body ? text : lead + replaced + trail;
  }

  function translate(text) {
    if (lang === 'pt' || typeof text !== 'string' || !text) return text;
    const hit = cache.get(text);
    if (hit !== undefined) return hit;
    const out = core(text, 0);
    if (cache.size > 6000) cache = new Map();
    cache.set(text, out);
    return out;
  }

  // ---------- Canvas ----------
  function patchCanvas(proto) {
    if (!proto || proto.__i18n) return;
    proto.__i18n = true;
    for (const name of ['fillText', 'strokeText', 'measureText']) {
      const original = proto[name];
      if (typeof original !== 'function') continue;
      proto[name] = function (text, ...rest) {
        return original.call(this, typeof text === 'string' ? translate(text) : text, ...rest);
      };
    }
  }
  patchCanvas(window.CanvasRenderingContext2D?.prototype);
  patchCanvas(window.OffscreenCanvasRenderingContext2D?.prototype);

  // ---------- DOM ----------
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT', 'svg']);
  const textSource = new WeakMap();
  const attrSource = new WeakMap();
  let applying = false;

  const skipped = (el) => !el || SKIP.has(el.nodeName) || Boolean(el.closest?.('[data-i18n-skip]'));

  function applyText(node) {
    if (skipped(node.parentElement)) return;
    const current = node.nodeValue;
    let rec = textSource.get(node);
    if (!rec || current !== rec.shown) {
      rec = { src: current, shown: current };
      textSource.set(node, rec);
    }
    const want = lang === 'pt' ? rec.src : translate(rec.src);
    if (want !== current) {
      rec.shown = want;
      node.nodeValue = want;
    }
  }

  function applyAttr(el, name) {
    if (!el.hasAttribute(name) || skipped(el)) return;
    const current = el.getAttribute(name);
    let recs = attrSource.get(el);
    if (!recs) attrSource.set(el, (recs = {}));
    let rec = recs[name];
    if (!rec || current !== rec.shown) rec = recs[name] = { src: current, shown: current };
    const want = lang === 'pt' ? rec.src : translate(rec.src);
    if (want !== current) {
      rec.shown = want;
      el.setAttribute(name, want);
    }
  }

  function applyTree(root) {
    if (!root) return;
    if (root.nodeType === Node.TEXT_NODE) {
      applyText(root);
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) applyText(node);
    const els = root.querySelectorAll ? root.querySelectorAll(ATTRS.map((a) => `[${a}]`).join(',')) : [];
    for (const el of els) for (const name of ATTRS) applyAttr(el, name);
    if (root.nodeType === Node.ELEMENT_NODE) for (const name of ATTRS) applyAttr(root, name);
  }

  let titleSource = null;
  let titleShown = null;
  function applyTitle() {
    if (titleSource == null || document.title !== titleShown) titleSource = document.title;
    const want = lang === 'pt' ? titleSource : translate(titleSource);
    titleShown = want;
    if (document.title !== want) document.title = want;
  }

  function applyAll() {
    if (!document.body) return;
    applying = true;
    applyTree(document.body);
    applyTitle();
    document.documentElement.lang = HTML_LANG[lang];
    document.documentElement.dataset.lang = lang;
    applying = false;
  }

  let observer = null;
  function observe() {
    if (observer || !document.body) return;
    observer = new MutationObserver((records) => {
      if (lang === 'pt' && !applying) {
        // Em português só precisa lembrar o original de quem já foi traduzido.
        for (const r of records) if (r.type === 'characterData' && textSource.has(r.target)) applyText(r.target);
        return;
      }
      for (const r of records) {
        if (r.type === 'characterData') applyText(r.target);
        else if (r.type === 'attributes') applyAttr(r.target, r.attributeName);
        else for (const node of r.addedNodes) applyTree(node);
      }
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS,
    });
    const titleEl = document.querySelector('title');
    if (titleEl) new MutationObserver(() => applyTitle()).observe(titleEl, { childList: true, characterData: true, subtree: true });
  }

  // Texto original (português) de um elemento, mesmo depois de traduzido.
  function source(el) {
    if (!el) return '';
    if (el.nodeType === Node.TEXT_NODE) {
      const rec = textSource.get(el);
      return rec && rec.shown === el.nodeValue ? rec.src : el.nodeValue;
    }
    let out = '';
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) out += source(node);
    return out;
  }

  function setLang(next) {
    if (!LANGS.includes(next) || next === lang) return;
    lang = next;
    cache = new Map();
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* sem armazenamento */ }
    applyAll();
    window.dispatchEvent(new CustomEvent('langchange', { detail: { lang } }));
    refreshScene();
  }

  // Texturas de canvas que o jogo só desenha uma vez (placas, HUDs, slides):
  // cada componente que sabe se redesenhar tem um i18nRefresh().
  function refreshScene() {
    const scene = document.querySelector('a-scene');
    if (!scene) return;
    for (const el of [scene, ...scene.querySelectorAll('*')]) {
      if (!el.components) continue;
      for (const component of Object.values(el.components)) {
        if (typeof component.i18nRefresh !== 'function') continue;
        try {
          component.i18nRefresh();
        } catch (error) {
          console.warn('[i18n] não redesenhou', component.name, error);
        }
      }
    }
  }

  // Bandeiras (Brasil e Reino Unido) em SVG: viram <img> nos botões do HTML
  // e imagem no canvas do menu do VR (window.i18n.flag).
  const FLAG_SVG = {
    pt: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"><rect width="30" height="20" fill="#009c3b"/><path d="M15 2.2 27.6 10 15 17.8 2.4 10z" fill="#ffdf00"/><circle cx="15" cy="10" r="4.6" fill="#002776"/><path d="M10.6 9.1c3-.7 6.2-.3 8.9 1.2l-.3.8c-2.6-1.4-5.6-1.7-8.4-1.1z" fill="#fff"/></svg>',
    en: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 30"><clipPath id="c"><path d="M30 15h30v15zv15H0zH0V0zV0h30z"/></clipPath><path d="M0 0v30h60V0z" fill="#012169"/><path d="m0 0 60 30m0-30L0 30" stroke="#fff" stroke-width="6"/><path d="m0 0 60 30m0-30L0 30" clip-path="url(#c)" stroke="#c8102e" stroke-width="4"/><path d="M30 0v30M0 15h60" stroke="#fff" stroke-width="10"/><path d="M30 0v30M0 15h60" stroke="#c8102e" stroke-width="6"/></svg>',
  };
  const flagUrl = (code) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(FLAG_SVG[code])}`;
  const flagImages = {};
  function flag(code) {
    if (!FLAG_SVG[code]) return null;
    if (!flagImages[code]) {
      flagImages[code] = new Image();
      flagImages[code].src = flagUrl(code);
    }
    return flagImages[code];
  }

  // Botões de idioma: qualquer [data-lang-option="pt|en"] troca o idioma.
  function syncSwitches() {
    document.querySelectorAll('[data-lang-option]').forEach((button) => {
      const on = button.dataset.langOption === lang;
      button.setAttribute('aria-pressed', String(on));
      if (!button.querySelector('.lang-flag') && FLAG_SVG[button.dataset.langOption]) {
        const img = document.createElement('img');
        img.className = 'lang-flag';
        img.alt = '';
        img.src = flagUrl(button.dataset.langOption);
        button.prepend(img);
      }
    });
  }
  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-lang-option]');
    if (!button) return;
    event.preventDefault();
    setLang(button.dataset.langOption);
    syncSwitches();
  });
  window.addEventListener('langchange', syncSwitches);

  function start() {
    applyAll();
    observe();
    syncSwitches();
  }
  // DOMContentLoaded vem depois dos módulos: quem lê o texto do HTML na
  // carga (start-menu.js) ainda pega o português.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();

  window.i18n = {
    get lang() { return lang; },
    setLang,
    register,
    t: translate,
    source,
    flag,
    LANGS,
  };
  window.t = translate;
  if (window.I18N_PENDING) window.I18N_PENDING.forEach(register);
})();
