/* Web Node — disegno e uso della mappa.
   Riceve l'albero del sito e ne mostra una parte per volta: le sezioni attorno
   alla home e il ramo che interessa. Gli elementi SVG nascono solo quando un nodo
   compare, quindi l'albero può contenere migliaia di pagine. */
(function () {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const CX = 380, CY = 280, RAD = 10.5, GAP = 4, AMP = 2, STAGGER = 38, FONT = 11.5;
  const MAX = 12;            // figli mostrati insieme; gli altri dietro «+N»
  const FULL = 130;          // nodi al massimo nello schema completo
  const INTENT = 110;        // ms di sosta prima di aprire un ramo
  const DEG = Math.PI / 180;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const E = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeBack = (t) => { const c = 1.2; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const ruler = document.createElement("canvas").getContext("2d");
  function measure(text) { ruler.font = FONT + 'px "Helvetica Neue",Helvetica,Arial,sans-serif'; return ruler.measureText(text).width; }

  function boot(cfg) {
    const ui = cfg.root, $ = (id) => ui.getElementById(id), svg = $("vmap");
    svg.replaceChildren();
    const defs = E("defs", {});
    defs.innerHTML = '<radialGradient id="vhalo"><stop offset="0%" stop-color="#1b1a19"/><stop offset="60%" stop-color="#1b1a19"/><stop offset="100%" stop-color="#1b1a19" stop-opacity="0"/></radialGradient><radialGradient id="vglow"><stop offset="0%" stop-color="#2d1513"/><stop offset="58%" stop-color="#241312" stop-opacity="0.97"/><stop offset="100%" stop-color="#1b1a19" stop-opacity="0"/></radialGradient>';
    const cam = E("g", {}), layer = {};
    for (const name of ["edge", "halo", "hit", "dot", "label", "front"]) cam.append(layer[name] = E("g", {}));
    svg.append(defs, cam);

    const nodes = new Map(), drawn = new Set();
    let home = null, here = null, mode = "branch", focus = null, over = null, front = null;
    let matches = [], total = 0, picked = 0;
    let zoom = 1, box = null, near = null, anchor = null, alive = true;
    const pointer = { x: 0.5, y: 0.5, cx: -1, cy: -1 }, origin = { x: 0.5, y: 0.5 };
    const view = { s: 1, x: 0, y: 0, ts: 1, w: 760, h: 560, px: 1 };

    /* --- Dati --- */

    function make(id) {
      return { id, label: "", full: "", url: null, parent: null, children: [], depth: 0, off: 0, more: null, hidden: true, x: CX, y: CY, vx: CX, vy: CY, tx: CX, ty: CY, r: 0, ang: 0, alpha: 0, born: 0, wob: 1, p1: Math.random() * 6.28, p2: Math.random() * 6.28, lab: null, quiet: false, w: 0 };
    }

    function sync(m, parent, depth, seen) {
      let n = nodes.get(m.id);
      if (!n) nodes.set(m.id, n = make(m.id));
      seen.add(n);
      n.parent = parent; n.depth = depth; n.url = m.url; n.outer = m.outer; n.read = m.read; n.full = m.fullLabel;
      const label = n.label, count = n.count;
      if (label !== m.label) { n.label = m.label; n.w = measure(m.label); }
      n.children = m.children.map((c) => sync(c, n, depth + 1, seen));
      n.count = n.children.reduce((s, c) => s + c.count + (c.url ? 1 : 0), 0);
      if (n.el && (label !== n.label || count !== n.count)) write(n);
      if (n.more) { n.more.depth = depth + 1; seen.add(n.more); }
      return n;
    }

    function load(tree, hereId) {
      const seen = new Set();
      home = sync(tree, null, 0, seen);
      for (const [id, n] of nodes) if (!seen.has(n)) { erase(n); nodes.delete(id); }
      for (const n of [...drawn]) if (n.more === true && !seen.has(n)) erase(n);
      here = nodes.get(hereId) || home;
      if (focus && !seen.has(focus)) focus = here;
      if (over && !seen.has(over)) over = null;
    }

    function moreOf(n) {
      if (!n.more) { n.more = make(n.id + "#altre"); n.more.more = true; n.more.children = []; n.more.count = 0; }
      n.more.parent = n; n.more.depth = n.depth + 1;
      return n.more;
    }

    function trail(n) { const out = []; for (; n; n = n.parent) out.unshift(n); return out; }

    function write(n) {
      n.lbl.textContent = n.label;
      n.el.setAttribute("aria-label", n.more === true ? n.label + ", mostra altre pagine" : n.full + (n.children.length ? ", " + n.count + " pagine" : ""));
      n.tip.textContent = n.full && n.full !== n.label ? n.full : "";
    }

    function draw(n) {
      if (n.el) return;
      n.edge = E("line", { class: "edge" });
      n.halo = E("ellipse", { fill: "url(#vhalo)", class: "halo", opacity: 0 });
      n.hit = E("circle", { class: "hit", r: 19 });
      n.el = E("circle", { class: "dot outline", r: 0, role: "link", tabindex: -1 });
      n.tip = E("title", {}); n.el.append(n.tip);
      n.lbl = E("text", { class: "nlbl", "dominant-baseline": "central" });
      n.lbl.style.opacity = 0;
      n.ul = E("line", { class: "under", opacity: 0 });
      n.halo._n = n.hit._n = n.el._n = n;
      n.u = 0; n.fs = 0;
      layer.edge.append(n.edge); layer.halo.append(n.halo); layer.hit.append(n.hit); layer.dot.append(n.el); layer.label.append(n.lbl, n.ul);
      drawn.add(n); write(n);
    }

    function erase(n) {
      if (!n.el) return;
      for (const e of [n.edge, n.halo, n.hit, n.el, n.lbl, n.ul]) e.remove();
      n.el = null; drawn.delete(n);
      if (front === n) front = null;
    }

    /* --- Quali nodi si vedono --- */

    // Figli da mostrare: al massimo `limit`, sempre compresi quelli in `keep`.
    function kidsOf(n, limit, keep) {
      const all = n.children;
      if (all.length <= limit + 1) return all;
      const start = n.off < all.length ? n.off : (n.off = 0);
      const win = all.slice(start, start + limit);
      let slot = win.length - 1;
      for (const k of all) if (keep.has(k) && !win.includes(k)) win[slot--] = k;
      const m = moreOf(n), label = "+" + (all.length - win.length);
      if (m.label !== label) { m.label = m.full = label; m.w = measure(label); if (m.el) write(m); }
      return [...win, m];
    }

    // Applica la scelta: chi entra nasce dal genitore, chi esce vi rientra.
    function show(open) {
      const visible = new Set([home]);
      for (const kids of open.values()) for (const k of kids) visible.add(k);
      const now = performance.now(), fresh = [];
      for (const n of visible) { if (n.hidden) { n.hidden = false; if (n !== home) fresh.push(n); } draw(n); }
      for (const n of drawn) if (!visible.has(n) && !n.hidden) { n.hidden = true; n.lab = null; }
      fresh.sort((a, b) => a.depth - b.depth);
      fresh.forEach((n, i) => { n.x = n.parent.x; n.y = n.parent.y; n.r = 0; n.alpha = 0; n.born = reduce ? 0 : now + Math.min(i * 12, 160); });
      return visible;
    }

    function leaves(n, open) { const k = open.get(n); if (!k || !k.length) return 1; return k.reduce((s, c) => s + leaves(c, open), 0); }

    /* --- Disposizioni --- */

    function placeSections(kids) {
      kids.forEach((s, i) => { s.ang = (-90 + i * (360 / kids.length)) * DEG; const R = Math.max(116, kids.length * 7.4); s.tx = CX + R * Math.cos(s.ang); s.ty = CY + R * Math.sin(s.ang); });
    }

    // Il ramo cresce dal nodo, non dal centro: ogni livello avanza verso l'esterno.
    function fan(n, a0, a1, open) {
      const kids = open.get(n);
      if (!kids || !kids.length) return;
      const lc = kids.map((k) => leaves(k, open)), sum = lc.reduce((a, b) => a + b, 0);
      const base = Math.max(145 + Math.min(3, n.depth - 1) * 16, (sum * 24) / Math.max(0.3, a1 - a0));
      let a = a0;
      kids.forEach((k, i) => {
        const w = (a1 - a0) * (lc[i] / sum);
        k.ang = a + w / 2;
        const reach = base * (1 + 0.22 * Math.cos(k.ang - n.ang));
        k.tx = n.tx + reach * Math.cos(k.ang); k.ty = n.ty + reach * Math.sin(k.ang);
        fan(k, a, a + w, open);
        a += w;
      });
    }

    // Livelli concentrici: ricerca e schema completo.
    function rings(open, pitch, first, step) {
      const tops = open.get(home), lc = tops.map((s) => leaves(s, open)), sum = lc.reduce((a, b) => a + b, 0) || 1;
      const gap = tops.length > 1 ? Math.min(9, 120 / tops.length) * DEG : 0, usable = 2 * Math.PI - gap * tops.length;
      const need = (sum * pitch) / usable, count = [];
      (function walk(n) { for (const k of open.get(n) || []) { count[k.depth] = (count[k.depth] || 0) + 1; walk(k); } })(home);
      const radius = [0];
      for (let d = 1; d < count.length; d++) radius[d] = Math.max(d === 1 ? first : radius[d - 1] + step, Math.min(need, (count[d] * pitch * 1.15) / usable));
      let a = -Math.PI / 2;
      const lay = (n, a0, a1, i) => {
        n.ang = (a0 + a1) / 2;
        const kids = open.get(n), R = radius[n.depth] + (n.depth > 1 && i % 2 ? STAGGER : 0);
        n.tx = CX + R * Math.cos(n.ang); n.ty = CY + R * Math.sin(n.ang);
        if (!kids) return;
        const s = kids.reduce((t, k) => t + leaves(k, open), 0); let b = a0;
        kids.forEach((k, j) => { const w = (a1 - a0) * (leaves(k, open) / s); lay(k, b, b + w, j); b += w; });
      };
      tops.forEach((s, i) => { const w = usable * (lc[i] / sum); lay(s, a, a + w, 0); a += w + gap; });
    }

    function settle(visible) {
      home.tx = CX; home.ty = CY;
      for (const n of drawn) if (n.hidden && n.parent) { n.tx = n.parent.tx; n.ty = n.parent.ty; }
      labels(visible);
      style();
    }

    // Un ramo aperto: le sezioni, il percorso fino a n, i suoi figli.
    function openBranch(n) {
      mode = "branch"; focus = n;
      const path = trail(n), keep = new Set([...path, ...trail(here)]), open = new Map();
      for (const p of path) if (p.children.length) open.set(p, kidsOf(p, MAX, keep));
      if (!open.has(home)) open.set(home, home.children);
      const was = n.el && !n.hidden ? { x: n.x, y: n.y } : null;
      const visible = show(open);
      placeSections(open.get(home));
      const top = path[1];
      if (top && open.has(top)) {
        const w = clamp(leaves(top, open) * 13, 58, 155) * DEG;
        fan(top, top.ang - w / 2, top.ang + w / 2, open);
      }
      settle(visible);
      // Il nodo indicato resta, per quanto possibile, sotto il puntatore.
      anchor = was && over === n ? { n, sx: was.x * view.s + view.x, sy: was.y * view.s + view.y } : null;
      // Se il ramo non sta tutto nella finestra si parte da n, da chi lo contiene e dai suoi figli.
      frameOn(bounds(visible), 8.6, n.depth ? bounds(new Set([n, n.parent, ...(open.get(n) || open.get(n.parent) || [])])) : null);
    }

    // smallest: corpo minimo dei nomi, in pixel sullo schermo (0: nessun limite).
    function frameOn(all, smallest, part) {
      box = all; near = part || all; box.smallest = smallest;
      origin.x = anchor ? pointer.x : 0.5; origin.y = anchor ? pointer.y : 0.5;
    }

    function openMatches(q) {
      const found = cfg.find(q);
      matches = found.ids.map((id) => nodes.get(id)).filter(Boolean); total = found.total;
      picked = clamp(picked, 0, Math.max(0, matches.length - 1));
      if (!matches.length) { openBranch(here); return; }
      mode = "search"; focus = null; anchor = null;
      const keep = new Set(matches.flatMap(trail)), open = new Map();
      for (const n of keep) { const k = n.children.filter((c) => keep.has(c)); if (k.length) open.set(n, k); }
      const visible = show(open);
      rings(open, 26, 92, 76);
      settle(visible);
      frameOn(bounds(visible), 7.5);
    }

    // Lo schema completo mostra quanti più livelli restano leggibili.
    function openAll() {
      mode = "full"; focus = null; anchor = null;
      const keep = new Set(trail(here));
      let open;
      for (const [deep, k2, k3] of [[9, 40, 40], [3, 40, 40], [3, 12, 12], [3, 12, 6], [3, 8, 4], [2, 24, 0], [2, 12, 0], [2, 8, 0], [2, 5, 0], [1, 0, 0]]) {
        open = new Map();
        let count = 1;
        (function walk(n) {
          if (n.depth >= deep || !n.children.length) return;
          const off = n.off; n.off = 0;
          const kids = kidsOf(n, n === home ? 40 : n.depth === 1 ? k2 : k3, keep);
          n.off = off;
          open.set(n, kids); count += kids.length; kids.forEach(walk);
        })(home);
        if (count <= FULL) break;
      }
      const visible = show(open);
      rings(open, 24, 150, 130);
      settle(visible);
      frameOn(bounds(visible), 0);
    }

    function redraw() {
      if (mode === "full") openAll();
      else if (mode === "search") openMatches(query());
      else openBranch(focus || here);
      say();
    }

    /* --- Etichette --- */

    function bounds(set) {
      const b = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
      const grow = (x0, y0, x1, y1) => { b.x0 = Math.min(b.x0, x0); b.y0 = Math.min(b.y0, y0); b.x1 = Math.max(b.x1, x1); b.y1 = Math.max(b.y1, y1); };
      for (const n of set) {
        if (!n) continue;
        grow(n.tx - RAD - 4, n.ty - RAD - 4, n.tx + RAD + 4, n.ty + RAD + 4);
        if (n.lab && !n.quiet) { const x = n.tx + n.lab.dx, y = n.ty + n.lab.dy, l = n.lab.anchor === "start" ? x : n.lab.anchor === "end" ? x - n.w : x - n.w / 2; grow(l - 8, y - 11, l + n.w + 8, y + 11); }
      }
      return b;
    }

    function labels(visible) {
      const rank = (n) => (n === home ? 0 : n === focus ? 1 : n === here ? 2 : matches.includes(n) && mode === "search" ? 3 : 4 + n.depth);
      const list = [...visible].sort((a, b) => rank(a) - rank(b));
      const boxes = list.map((n) => [n.tx - RAD - 4, n.ty - RAD - 4, n.tx + RAD + 4, n.ty + RAD + 4]);
      const hit = (a) => boxes.some((o) => a[0] < o[2] + 3 && a[2] > o[0] - 3 && a[1] < o[3] + 3 && a[3] > o[1] - 3);
      for (const n of list) {
        n.lab = null; n.quiet = false;
        const w = n.w, side = n === home ? 1 : n.tx >= n.parent.tx - 2 ? 1 : -1;
        for (let gap = 6; gap <= 41 && !n.lab; gap += 5) {
          const r = RAD + gap, d = r * 0.75;
          const spots = [[side * r, 0], [0, -r - 7], [0, r + 7], [-side * r, 0], [side * d, -d - 7], [side * d, d + 7], [-side * d, -d - 7], [-side * d, d + 7]];
          if (n === home) spots.unshift([0, -RAD - 14]);
          for (const [dx, dy] of spots) {
            const anchorAt = dx > 0 ? "start" : dx < 0 ? "end" : "middle";
            const l = n.tx + dx - (dx > 0 ? 0 : dx < 0 ? w : w / 2), y = n.ty + dy, b = [l, y - 7, l + w, y + 7];
            if (!hit(b)) { n.lab = { dx, dy, anchor: anchorAt }; boxes.push(b); break; }
          }
        }
        // Senza spazio il nome compare solo quando il nodo è indicato.
        if (!n.lab) { n.lab = { dx: side * (RAD + 6), dy: 0, anchor: side > 0 ? "start" : "end" }; n.quiet = true; }
      }
    }

    /* --- Aspetto --- */

    function style() {
      const lit = new Set(mode === "branch" ? trail(over && !over.more && over !== home ? over : focus) : over ? trail(over) : mode === "search" ? trail(matches[picked]) : trail(here));
      const holds = new Set(trail(here));
      const top = mode === "branch" && focus && focus.depth ? trail(focus)[1] : null;
      for (const n of drawn) {
        const red = lit.has(n) && n !== home, dim = !!top && n.depth === 1 && n !== top && !red;
        const isHere = n === here && n !== home, result = mode === "search" && matches.includes(n);
        n.el.setAttribute("class", "dot " + (n === home || result ? "filled" : "outline") + (n === home ? " home" : "") + (n.hidden ? " hid" : "") + (dim ? " dim" : "") + (red ? " redpath" : "") + (isHere ? " here" : holds.has(n) && n !== home && n.depth ? " holds" : "") + (!n.url && !n.more ? " group" : "") + (n.more === true ? " more" : "") + (n === over || (mode === "search" && !over && n === matches[picked]) ? " over" : ""));
        n.el.setAttribute("tabindex", n.hidden ? -1 : 0);
        if (n === here) n.el.setAttribute("aria-current", "page"); else n.el.removeAttribute("aria-current");
        n.lbl.setAttribute("class", "nlbl" + (red || isHere || result || n === over ? " bright" : "") + (dim ? " off" : ""));
        n.hit.classList.toggle("hid", n.hidden); n.halo.classList.toggle("hid", n.hidden);
        n.edge.setAttribute("class", "edge" + (n.hidden || !n.parent ? " hid" : red ? " redhot" : mode === "search" ? " hot" : ""));
      }
      const f = over && over !== home ? over : null;
      if (front && front !== f && front.el) { front.halo.setAttribute("fill", "url(#vhalo)"); layer.halo.append(front.halo); layer.label.append(front.lbl, front.ul); }
      if (f && f !== front) { f.halo.setAttribute("fill", "url(#vglow)"); layer.front.append(f.halo, f.lbl, f.ul); }
      front = f;
    }

    function query() { return $("vq").value.trim(); }

    function pathText(n) {
      const parts = trail(n).slice(1).map((x) => x.full);
      if (!parts.length) return n.full;
      const max = Math.max(18, $("vpath").clientWidth / 5.6 - 10);
      while (parts.join(" › ").length > max && (parts.length > 3 || (parts.length === 3 && parts[1] !== "…"))) parts[1] === "…" ? parts.splice(2, 1) : parts.splice(1, 1, "…");
      return parts.join(" › ");
    }

    function pages(n) { return n.count === 1 ? "1 pagina" : n.count + " pagine"; }

    function say() {
      let t;
      if (over && over.more === true) t = "click per vedere le altre pagine di " + over.parent.full;
      else if (over && over !== home) t = pathText(over) + (over.outer ? " · si apre in una nuova scheda" : !over.url ? " · " + pages(over) : "");
      else if (mode === "search" && !matches.length) t = "nessuna pagina per «" + query() + "»";
      else if (mode === "search") t = (total > matches.length ? matches.length + " di " : "") + (total === 1 ? "1 pagina" : total + " pagine") + " · invio apre «" + matches[picked].full + "»";
      else if (mode === "full") t = "schema completo · posati su un nodo";
      else t = here === home ? "sei nella home · posati su una sezione" : "sei qui: " + pathText(here);
      const el = $("vpath");
      el.textContent = t; el.title = t;
    }

    /* --- Interazione --- */

    let intent = 0, reading = 0;
    function point(n) {
      if (n === over) return;
      over = n;
      clearTimeout(intent); clearTimeout(reading);
      style(); say();
      if (!n || n.more === true || mode !== "branch") return;
      intent = setTimeout(() => { if (alive && over === n && mode === "branch") visit(n); }, INTENT);
    }

    // Apre il ramo e, se la pagina non è ancora stata letta, chiede di leggerla.
    function visit(n) {
      if (focus !== n) { openBranch(n); say(); }
      if (n !== home && n.url && !n.read) reading = setTimeout(() => { if (alive && over === n) cfg.onExplore?.(n.id); }, 180);
    }

    function activate(n, aside) {
      if (!n || n.hidden) return;
      if (n.more === true) { const p = n.parent; p.off = p.off + MAX >= p.children.length ? 0 : p.off + MAX; over = null; redraw(); return; }
      if (n.url) cfg.onNavigate({ url: n.url, outer: n.outer }, aside);
      else if (mode === "branch") visit(n);
    }

    function clearSearch() { $("vq").value = ""; picked = 0; matches = []; $("vtri").classList.remove("on"); over = null; openBranch(here); say(); }

    const off = new AbortController(), on = (t, type, fn) => t.addEventListener(type, fn, { signal: off.signal });
    on(svg, "pointermove", (e) => {
      // Se è la mappa a muoversi sotto un puntatore fermo, non si cambia ramo.
      if (e.clientX === pointer.cx && e.clientY === pointer.cy) return;
      pointer.cx = e.clientX; pointer.cy = e.clientY;
      const r = svg.getBoundingClientRect();
      pointer.x = clamp((e.clientX - r.left) / r.width, 0, 1); pointer.y = clamp((e.clientY - r.top) / r.height, 0, 1);
      const n = e.target._n;
      point(n && !n.hidden ? n : null);
    });
    on(svg, "pointerleave", () => point(null));
    on(svg, "click", (e) => activate(e.target._n, e.metaKey || e.ctrlKey));
    on(svg, "auxclick", (e) => { if (e.button === 1) activate(e.target._n, true); });
    on(svg, "keydown", (e) => {
      const n = e.target._n;
      if (!n) return;
      const row = n.parent ? [...drawn].filter((k) => !k.hidden && k.parent === n.parent).sort((a, b) => a.ang - b.ang) : [n];
      const step = (d) => row[(row.indexOf(n) + d + row.length) % row.length];
      const go = { ArrowUp: () => n.parent, ArrowDown: () => { if (mode === "branch") openBranch(n); return [...drawn].find((k) => !k.hidden && k.parent === n); }, ArrowLeft: () => step(-1), ArrowRight: () => step(1) }[e.key];
      if (go) { e.preventDefault(); go()?.el.focus(); } else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(n, e.metaKey || e.ctrlKey); } else if (e.key === "Escape") $("vq").focus();
    });

    on($("vq"), "input", () => {
      over = null; picked = 0;
      if (!query()) { clearSearch(); return; }
      openMatches(query());
      if (!matches.length) mode = "search";
      style(); say();
    });
    on($("vq"), "keydown", (e) => {
      if (e.key === "Escape") { if (query()) { e.preventDefault(); clearSearch(); } return; }
      if (e.key === "ArrowDown" && mode !== "search") { e.preventDefault(); here.el?.focus(); return; }
      if (mode !== "search" || !matches.length) return;
      if (e.key === "Enter") { e.preventDefault(); activate(matches[picked], e.metaKey || e.ctrlKey); }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); picked = (picked + (e.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length; style(); say(); }
    });
    on($("vtri"), "click", () => {
      zoom = 1; over = null; $("vq").value = ""; matches = [];
      if (mode === "full") openBranch(here); else openAll();
      $("vtri").classList.toggle("on", mode === "full");
      style(); say();
    });
    on($("vpath"), "click", () => { if (mode === "branch") { over = null; openBranch(here); say(); } });
    on($("zoomin"), "click", () => { zoom = Math.min(6, zoom * 1.25); });
    on($("zoomout"), "click", () => { zoom = Math.max(1, zoom / 1.25); });
    on($("vfull"), "click", () => cfg.onOpenSplit());
    on($("vclose"), "click", () => cfg.onClose());

    /* --- Animazione --- */

    // Posizione su un asse. a–b: tutta la mappa; na–nb: la parte che interessa.
    // Se la mappa è più grande della finestra, il puntatore la scorre: dov'era
    // all'apertura del ramo l'inquadratura sta ferma, ai bordi si vede il resto.
    function axis(a, b, na, nb, size, held, world, p, p0) {
      const s = view.ts, low = 12 - a * s, high = size - 12 - b * s;
      const within = (v, m, n) => clamp(v, Math.min(m, n), Math.max(m, n));
      let at = held === null ? size / 2 - (s * (na + nb)) / 2 : held - world * s;
      if (held !== null && (nb - na) * s + 24 <= size) at = within(at, 12 - na * s, size - 12 - nb * s);
      at = within(at, low, high);
      if (high >= low) return at;
      p = clamp((p - 0.06) / 0.88, 0, 1); p0 = clamp((p0 - 0.06) / 0.88, 0.02, 0.98);
      return p < p0 ? low + (at - low) * (p / p0) : at + (high - at) * ((p - p0) / (1 - p0));
    }

    let last = 0;
    function frame(now) {
      if (!alive || !svg.isConnected) return;
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
      const k = reduce ? 1 : 1 - Math.exp(-dt * 7), fast = reduce ? 1 : 1 - Math.exp(-dt * 14);
      const r = svg.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      const h = r.height < 480 ? r.height : clamp(r.height / 1.25, 480, 640), w = (h * r.width) / r.height;
      if (Math.abs(h - view.h) > 0.5 || Math.abs(w - view.w) > 0.5) { view.h = h; view.w = w; svg.setAttribute("viewBox", "0 0 " + w.toFixed(1) + " " + h.toFixed(1)); }
      view.px = r.height / h;
      if (box) {
        const fit = Math.min((w - 24) / (box.x1 - box.x0), (h - 24) / (box.y1 - box.y0), 1);
        view.ts = Math.max(fit, Math.min(1, box.smallest / (FONT * view.px))) * zoom;
        const tx = axis(box.x0, box.x1, near.x0, near.x1, w, anchor ? anchor.sx : null, anchor?.n.tx, pointer.x, origin.x);
        const ty = axis(box.y0, box.y1, near.y0, near.y1, h, anchor ? anchor.sy : null, anchor?.n.ty, pointer.y, origin.y);
        view.s += (view.ts - view.s) * k; view.x += (tx - view.x) * k; view.y += (ty - view.y) * k;
      }
      cam.setAttribute("transform", "translate(" + view.x.toFixed(2) + "," + view.y.toFixed(2) + ") scale(" + view.s.toFixed(4) + ")");
      const readable = FONT * view.s * view.px >= 7.5;

      for (const n of [...drawn].sort((a, b) => a.depth - b.depth)) {
        if (n.hidden && n.r < 0.05 && n.alpha < 0.01) { if (drawn.size > 400) erase(n); continue; }
        n.wob += ((n === over ? 0.2 : 1) - n.wob) * fast;
        const age = n.born ? (now - n.born) / 520 : 1;
        if (age < 1 && n.parent) {
          const p = Math.max(0, age), slide = easeOut(Math.min(1, p / 0.6));
          n.x = n.parent.x + (n.tx - n.parent.x) * slide; n.y = n.parent.y + (n.ty - n.parent.y) * slide;
          n.r = RAD * Math.max(0, easeBack(clamp((p - 0.3) / 0.7, 0, 1)));
        } else { n.born = 0; n.x += (n.tx - n.x) * k; n.y += (n.ty - n.y) * k; n.r += ((n.hidden ? 0 : n.more === true ? RAD * 0.72 : RAD) - n.r) * fast; }
        n.vx = n.x + (reduce ? 0 : AMP * n.wob * Math.sin(now * 0.00052 + n.p1)); n.vy = n.y + (reduce ? 0 : AMP * n.wob * Math.cos(now * 0.0007 + n.p2));
        n.el.setAttribute("r", Math.max(0, n.r).toFixed(2)); n.el.setAttribute("cx", n.vx.toFixed(2)); n.el.setAttribute("cy", n.vy.toFixed(2));
        n.hit.setAttribute("cx", n.vx.toFixed(2)); n.hit.setAttribute("cy", n.vy.toFixed(2));

        const lit = n === over || n === here || (mode === "search" && matches.includes(n));
        const shown = !n.hidden && age > 0.55 && (n === over || (!n.quiet && (mode !== "full" || n.depth < 2 || readable || lit)));
        n.alpha += ((shown ? 1 : 0) - n.alpha) * fast;
        // Nello schema completo i nomi delle sezioni restano leggibili a ogni scala.
        const fs = mode === "full" && (n.depth < 2 || lit) ? FONT * clamp(9.5 / (FONT * view.s * view.px), 1, 2.4) : FONT;
        if (Math.abs(fs - n.fs) > 0.15) { n.fs = fs; n.lbl.style.fontSize = fs.toFixed(1) + "px"; }
        const lab = n.lab || { dx: RAD + 6, dy: 0, anchor: "start" }, lx = n.x + lab.dx, ly = n.y + lab.dy, tw = (n.w * n.fs) / FONT;
        n.lbl.setAttribute("x", lx.toFixed(2)); n.lbl.setAttribute("y", ly.toFixed(2)); n.lbl.setAttribute("text-anchor", lab.anchor); n.lbl.style.opacity = n.alpha.toFixed(3);
        const mid = lab.anchor === "start" ? lx + tw / 2 : lab.anchor === "end" ? lx - tw / 2 : lx, big = n === front;
        n.halo.setAttribute("cx", mid.toFixed(2)); n.halo.setAttribute("cy", ly.toFixed(2)); n.halo.setAttribute("rx", (tw / 2 + (big ? 16 : 10)).toFixed(2)); n.halo.setAttribute("ry", ((big ? 13.5 : 11.5) * n.fs) / FONT); n.halo.setAttribute("opacity", n.alpha.toFixed(3));
        n.halo.style.pointerEvents = shown ? "" : "none";
        n.u += ((n === over && n !== home ? 1 : 0) - n.u) * fast;
        n.ul.setAttribute("x1", (mid - tw / 2).toFixed(2)); n.ul.setAttribute("x2", (mid - tw / 2 + tw * n.u).toFixed(2)); n.ul.setAttribute("y1", (ly + 8).toFixed(2)); n.ul.setAttribute("y2", (ly + 8).toFixed(2)); n.ul.setAttribute("opacity", (n.u * n.alpha).toFixed(3));

        const p = n.parent;
        if (p) {
          const dx = n.vx - p.vx, dy = n.vy - p.vy, L = Math.hypot(dx, dy) || 1, a = p.r + GAP, b = n.r + GAP, ok = a + b < L;
          n.edge.setAttribute("x1", (p.vx + (ok ? (dx / L) * a : 0)).toFixed(2)); n.edge.setAttribute("y1", (p.vy + (ok ? (dy / L) * a : 0)).toFixed(2));
          n.edge.setAttribute("x2", (ok ? n.vx - (dx / L) * b : p.vx).toFixed(2)); n.edge.setAttribute("y2", (ok ? n.vy - (dy / L) * b : p.vy).toFixed(2));
        }
      }
    }

    load(cfg.tree, cfg.here);
    home.r = RAD; home.alpha = 1;
    openBranch(here); say();
    requestAnimationFrame(frame);

    return {
      // Nuovi dati sulla stessa mappa: chi c'è già resta dov'è.
      update(tree, hereId) {
        const moved = here && hereId !== here.id, idle = mode === "branch" && focus === here;
        load(tree, hereId);
        // Cambiata la pagina senza ricaricare il sito, la ricerca ha finito, anche se non aveva trovato niente.
        if (moved && query()) { $("vq").value = ""; matches = []; picked = 0; mode = "branch"; focus = here; }
        else if (mode === "branch" && (moved || idle)) focus = here;
        redraw();
      },
      progress(text) { $("vscan").textContent = text; },
      // Un nodo raggiunto da tastiera si comporta come un nodo indicato.
      focus(el) { const n = el?._n; if (!n || !el.matches(":focus-visible")) return; over = n; style(); say(); if (mode === "branch" && n.more !== true) visit(n); },
      blur() { point(null); },
      clear() { if ($("vq").value) clearSearch(); },
      stop() { alive = false; off.abort(); clearTimeout(intent); clearTimeout(reading); }
    };
  }

  window.WebNode = { boot };
})();
