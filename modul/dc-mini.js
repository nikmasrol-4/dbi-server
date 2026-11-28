/* DBI server — enjin kecil untuk skrin Model (BioScan, BioControl, Terminal, HoloMind).
   Membaca <template id="tpl"> dengan {{lubang}}, <sc-for>, <sc-if>, dan kelas Component. */
(function () {
  const HTMLNS = 'http://www.w3.org/1999/xhtml';

  // Hanya dibuka dari dalam app (selepas kunci dibuka)
  if (window.top === window) { location.replace('../'); return; }

  // Ikut tetapan suara app: hidup/mati dan suara Inggeris yang dipilih
  let pref = {};
  try { pref = JSON.parse(localStorage.getItem('dbi-server-v1') || '{}'); } catch (e) {}
  try {
    const orig = speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak = u => {
      if (pref.voice === false) { setTimeout(() => u.onend && u.onend(), 0); return; }
      const v = pref.voiceEn && speechSynthesis.getVoices().find(x => x.name === pref.voiceEn);
      if (v) { u.voice = v; u.lang = v.lang; }
      orig(u);
    };
  } catch (e) {}

  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(p) {
      const v = typeof p === 'function' ? p(this.state, this.props) : p;
      this.state = Object.assign({}, this.state, v); this.__sched();
    }
    forceUpdate() { this.__sched(); }
    __sched() {
      if (this.__q || !this.__render) return; this.__q = true;
      Promise.resolve().then(() => { this.__q = false; this.__render(); });
    }
  }

  const HOLE = /\{\{\s*([^}]*?)\s*\}\}/g;
  function holes(str) {
    HOLE.lastIndex = 0; if (!HOLE.test(str)) return null;
    const m = str.match(/^\s*\{\{\s*([^}]*?)\s*\}\}\s*$/); if (m) return { one: m[1] };
    const parts = []; let last = 0, x; HOLE.lastIndex = 0;
    while ((x = HOLE.exec(str))) { parts.push(str.slice(last, x.index), { e: x[1] }); last = HOLE.lastIndex; }
    parts.push(str.slice(last)); return { parts };
  }
  function ev(e, s) {
    if (e === 'true') return true; if (e === 'false') return false; if (e === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(e)) return +e;
    if (/^'.*'$|^".*"$/.test(e)) return e.slice(1, -1);
    const ps = e.split('.'); let v = s[ps[0]];
    for (let i = 1; i < ps.length && v != null; i++) v = v[ps[i]];
    return v;
  }
  const str = v => (v == null || v === false) ? '' : String(v);
  const fill = (h, s) => h.one != null ? ev(h.one, s) : h.parts.map(p => typeof p === 'string' ? p : str(ev(p.e, s))).join('');

  function kidsOf(nodes) {
    const fs = [...nodes].map(compile).filter(Boolean);
    return s => { const out = []; for (const f of fs) { const r = f(s); if (Array.isArray(r)) out.push(...r); else if (r) out.push(r); } return out; };
  }
  function compile(n) {
    if (n.nodeType === 3) {
      const h = holes(n.data); if (!h) { const t = n.data; return () => ({ t }); }
      return s => ({ t: str(fill(h, s)) });
    }
    if (n.nodeType !== 1) return null;
    const tag = n.localName;
    if (tag === 'sc-for') {
      const L = holes(n.getAttribute('list')).one, as = n.getAttribute('as'), k = kidsOf(n.childNodes);
      return s => { const out = []; (ev(L, s) || []).forEach(it => { const c = Object.create(s); c[as] = it; out.push(...k(c)); }); return out; };
    }
    if (tag === 'sc-if') {
      const V = holes(n.getAttribute('value')).one, k = kidsOf(n.childNodes);
      return s => ev(V, s) ? k(s) : [];
    }
    const ns = n.namespaceURI;
    const attrs = [...n.attributes].map(a => ({ name: a.name, h: holes(a.value), v: a.value }));
    const k = kidsOf(n.childNodes);
    return s => {
      const A = {}, E = {}; let ref = null;
      for (const a of attrs) {
        if (a.name === 'ref') { ref = a.h ? ev(a.h.one, s) : null; continue; }
        if (a.name.startsWith('on')) { const f = a.h ? ev(a.h.one, s) : null; if (typeof f === 'function') E[a.name.slice(2)] = f; continue; }
        A[a.name] = a.h ? fill(a.h, s) : a.v;
      }
      return { tag, ns, A, E, ref, c: k(s) };
    };
  }

  function setAttr(el, k, val) {
    if (k === 'value') { const s = val == null ? '' : String(val); if (el.value !== s) el.value = s; el.setAttribute('value', s); return; }
    if (k === 'checked' || k === 'disabled' || k === 'hidden' || k === 'readonly') {
      const b = !!val && val !== 'false'; if (k === 'checked') el.checked = b;
      if (b) el.setAttribute(k, ''); else el.removeAttribute(k); return;
    }
    if (val == null || val === false) { if (/^(aria|data)-/.test(k)) el.setAttribute(k, String(val)); else el.removeAttribute(k); return; }
    if (val === true) val = /^aria-/.test(k) ? 'true' : '';
    el.setAttribute(k, String(val));
  }
  function update(el, v) {
    const o = el.__v;
    for (const k in o.A) if (!(k in v.A)) el.removeAttribute(k);
    for (const k in v.A) if (o.A[k] !== v.A[k] || k === 'value' || k === 'checked') setAttr(el, k, v.A[k]);
    el.__h = v.E;
    for (const k in v.E) if (!o.E[k]) {
      const cap = k.endsWith('capture'), type = cap ? k.slice(0, -7) : k;
      el.addEventListener(type, e => { const h = el.__h[k]; if (h) h(e); }, cap);
    }
    el.__v = { A: v.A, E: Object.assign({}, o.E, v.E) };
    if (v.ref) v.ref(el);
  }
  function create(v) {
    if (v.t !== undefined) return document.createTextNode(v.t);
    const el = v.ns && v.ns !== HTMLNS ? document.createElementNS(v.ns, v.tag) : document.createElement(v.tag);
    el.__v = { A: {}, E: {} };
    for (const c of v.c) el.appendChild(create(c));
    update(el, v);
    return el;
  }
  function patch(p, vs) {
    const kids = p.childNodes;
    for (let i = 0; i < vs.length; i++) {
      const v = vs[i], n = kids[i];
      if (!n) { p.appendChild(create(v)); continue; }
      if (v.t !== undefined) { if (n.nodeType === 3) { if (n.data !== v.t) n.data = v.t; } else p.replaceChild(create(v), n); continue; }
      if (n.nodeType !== 1 || n.localName !== v.tag || !n.__v) { p.replaceChild(create(v), n); continue; }
      patch(n, v.c); update(n, v);
    }
    while (kids.length > vs.length) p.removeChild(p.lastChild);
  }

  function fit(host, w, h) {
    const sc = Math.min(1, innerWidth / w);
    host.style.width = w + 'px'; host.style.height = h + 'px';
    host.style.transformOrigin = '0 0'; host.style.transform = 'scale(' + sc + ')';
    host.parentNode.style.width = Math.ceil(w * sc) + 'px'; host.parentNode.style.height = Math.ceil(h * sc) + 'px';
  }

  function mount(Comp) {
    const tpl = document.getElementById('tpl');
    const meta = JSON.parse(tpl.dataset.props || '{}'), props = {};
    for (const k in meta) if (k[0] !== '$' && 'default' in meta[k]) props[k] = meta[k].default;
    const pv = meta.$preview || { width: 390, height: 844 };
    const host = document.getElementById('app');
    const render = kidsOf(tpl.content.childNodes);
    const c = new Comp(props); let mounted = false;
    c.__render = () => {
      const vals = c.renderVals ? c.renderVals() : {};
      patch(host, render(Object.assign(Object.create(null), props, vals)));
      if (mounted && c.componentDidUpdate) c.componentDidUpdate();
    };
    c.__render(); mounted = true;
    if (c.componentDidMount) c.componentDidMount();
    fit(host, pv.width, pv.height); addEventListener('resize', () => fit(host, pv.width, pv.height));
    addEventListener('pagehide', () => { try { c.componentWillUnmount && c.componentWillUnmount(); } catch (e) {} });
  }

  window.DCLogic = DCLogic;
  window.DCMini = { mount };
})();
