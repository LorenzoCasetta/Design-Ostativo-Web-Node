/* Web Node — la mappa del sito.
   Un solo albero per tutto il sito, che resta lo stesso di pagina in pagina.
   Ogni pagina compare una volta. Il suo posto lo decide la fonte più affidabile:
   prima il menu principale, poi gli altri menu, le briciole di pane, il percorso
   dell'indirizzo, i collegamenti del contenuto, la sitemap. */
(function (root) {
  "use strict";

  const RANK = { orphan: 0, folder: 1, content: 2, path: 3, crumb: 4, menu: 5, primary: 6 };
  const MAX_NODES = 3000;
  const LANG = /^([a-z]{2})([-_][a-z]{2})?(\.html?)?$/i;
  const LANGS = new Set("it en fr de es pt nl pl ro sl hr sq ar zh ja ru uk cs hu da sv fi no el tr ca eu gl".split(" "));
  const INDEX = /^(index|home|homepage|default)\.(html?|php|aspx?|jsp)$/i;
  const TRACKING = /^(utm_|fbclid$|gclid$|mc_|ref$|_ga)/i;
  const STOP = new Set("il lo la i gli le l un uno una di a da in con su per tra fra e o del della dei delle dello al alla ai alle the of and to for".split(" "));

  function strip(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function words(s) { return strip(s).split(/[^a-z0-9]+/).filter(Boolean); }

  function compactNodeLabel(value) {
    const full = String(value || "").replace(/\s+/g, " ").trim();
    let short = full.split(" ").slice(0, 5).join(" ");
    if (short.length > 41) {
      short = short.slice(0, 41).replace(/[\uD800-\uDBFF]$/, "");
      const end = short.lastIndexOf(" ");
      if (end > 15) short = short.slice(0, end);
    }
    return short.length < full.length ? short.replace(/[.,;:!—–-]+$/, "").trimEnd() + "…" : short;
  }

  // Nome ricavato dall'indirizzo, quando nessuna pagina ne suggerisce uno.
  function humanize(seg) {
    try { seg = decodeURIComponent(seg); } catch { /* resta com'è */ }
    seg = seg.replace(/^#!?/, "").replace(/\.(html?|php|aspx?|jsp)$/i, "");
    if ((seg.match(/\./g) || []).length > 1) seg = seg.slice(seg.lastIndexOf(".") + 1);
    seg = seg.replace(/[-_+]+/g, " ").replace(/\s+/g, " ").trim();
    return seg ? seg.charAt(0).toUpperCase() + seg.slice(1) : "";
  }

  // Scompone un indirizzo: lingua, segmenti del percorso, chiave che lo identifica.
  function parse(url) {
    let u;
    try { u = new URL(url); } catch { return null; }
    const segs = u.pathname.split("/").filter(Boolean);
    let lang = "";
    while (segs.length) {
      const m = LANG.exec(segs[0]);
      if (!m || !LANGS.has(m[1].toLowerCase())) break;
      lang = lang || m[1].toLowerCase();
      segs.shift();
    }
    if (segs.length && INDEX.test(segs[segs.length - 1])) segs.pop();
    if (segs.length) segs[segs.length - 1] = segs[segs.length - 1].replace(/\.(html?|php|aspx?|jsp)$/i, "");
    const query = [...u.searchParams].filter(([k]) => !TRACKING.test(k)).map(([k, v]) => k + "=" + v).sort().join("&");
    // «#progetti/nome» è un percorso come gli altri; «#home» e «#top» sono la pagina stessa.
    const hash = /^#!?\/?(home|top|inizio)?$/i.test(u.hash) ? "" : u.hash;
    if (hash) segs.push(...hash.replace(/^#!?\/?/, "").split("/").filter(Boolean).map((s, i) => (i ? s : "#" + s)));
    const path = segs.join("/").toLowerCase();
    return { host: u.host.replace(/^www\./, ""), lang, segs, path, query, hash, key: u.host.replace(/^www\./, "") + "|" + lang + "|" + path + (query ? "?" + query : "") };
  }

  class SiteMap {
    constructor({ home, lang, docLang }) {
      const p = parse(home);
      this.lang = lang || "";
      this.docLang = docLang || "";
      this.nodes = new Map();
      this.keys = new Map();
      this.paths = new Map();
      this.home = { id: "home", label: p.host, url: home, parent: null, kids: [], rank: 9, read: false };
      this.nodes.set("home", this.home);
      this.keys.set(p.key, "home");
    }

    static homeOf(page) {
      const here = parse(page.url);
      for (const url of page.homeLinks) {
        const p = parse(url);
        if (p && !p.path && !p.query && !p.hash && (p.lang === here.lang || !p.lang)) return url;
      }
      return new URL(page.url).origin + "/";
    }

    // Una mappa racconta il sito in una lingua sola: quella della pagina aperta.
    speaks(p) {
      if (p.lang === this.lang) return true;
      if (!this.lang) return p.lang === this.docLang;
      return false;
    }

    get size() { let n = 0; for (const x of this.nodes.values()) if (x.url) n++; return n; }
    get(id) { return this.nodes.get(id); }

    find(url) {
      const p = parse(url);
      if (!p) return null;
      // Le due forme della home (con e senza lingua) sono la stessa pagina.
      if (!p.path && !p.query && !p.hash && p.host === parse(this.home.url).host && (this.speaks(p) || !p.lang)) return this.home;
      const id = this.keys.get(p.key);
      return id ? this.nodes.get(id) : null;
    }

    register(node, url, p = parse(url)) {
      node.url = url;
      this.keys.set(p.key, node.id);
      if (p.path && !p.query && !node.outer && !this.paths.has(p.path)) this.paths.set(p.path, node.id);
    }

    isInside(node, ancestor) { for (let n = node; n; n = this.nodes.get(n.parent)) if (n === ancestor) return true; return false; }

    move(node, parent) {
      if (node === this.home || node.parent === parent.id || this.isInside(parent, node)) return false;
      const old = this.nodes.get(node.parent);
      old.kids.splice(old.kids.indexOf(node.id), 1);
      node.parent = parent.id;
      parent.kids.push(node.id);
      return true;
    }

    // Aggiunge una voce sotto parent, o riconosce quella che c'è già.
    add(parent, { label, url, outer }, rank) {
      const p = url ? parse(url) : null;
      let node = url ? this.find(url) : null;
      if (node === this.home) return node;
      if (!node && p && !p.query && !outer) {
        const folder = this.nodes.get(this.paths.get(p.path));
        if (folder && !folder.url) { node = folder; this.register(node, url, p); }
      }
      const plain = p && !outer ? humanize(p.segs[p.segs.length - 1] || "") : "";
      if (!node && (label || plain)) {
        const same = strip(label || plain);
        node = parent.kids.map((k) => this.nodes.get(k)).find((k) => strip(k.label) === same && (!k.url || !url)) || null;
        if (node && url && !node.url) this.register(node, url, p);
      }
      if (node) {
        if (rank > node.rank) {
          if (label) node.label = this.trim(label, parent);
          this.move(node, parent);
          node.rank = rank;
        }
        return node;
      }
      if (this.nodes.size >= MAX_NODES) return null;
      const name = this.trim(label || plain || p?.query || "", parent);
      if (!name) return null;
      const id = p ? p.key : parent.id + "›" + strip(name);
      if (this.nodes.has(id)) return this.nodes.get(id);
      node = { id, label: name, url: null, parent: parent.id, kids: [], rank, read: false };
      if (outer) node.outer = true;
      if (p?.hash) node.read = true;
      this.nodes.set(id, node);
      parent.kids.push(id);
      if (p) this.register(node, url, p);
      return node;
    }

    // «Servizi generali – Pensione e Previdenza» dentro «Pensione e Previdenza».
    trim(label, parent) {
      const tail = strip(parent.label);
      const m = /^(.+?)\s+[–—|-]\s+(.+)$/.exec(label);
      return m && parent !== this.home && strip(m[2]) === tail ? m[1] : label;
    }

    // Raggruppamenti in fondo alla mappa: si vedono solo se contengono qualcosa.
    group(name) {
      const id = "group:" + name;
      let g = this.nodes.get(id);
      if (!g) {
        g = { id, label: name, url: null, parent: "home", kids: [], rank: 9, read: true, last: true };
        this.nodes.set(id, g);
        this.home.kids.push(id);
      }
      return g;
    }

    // La pagina più vicina lungo il percorso: /lavoro per /lavoro/malattia.
    above(p) {
      for (let i = p.segs.length - 1; i > 0; i--) {
        const id = this.paths.get(p.segs.slice(0, i).join("/").toLowerCase());
        if (id) return this.nodes.get(id);
      }
      return null;
    }

    // Un solo contenitore («Menu») attorno a tutte le voci non è una sezione.
    static unwrap(items) {
      while (items.length === 1 && !items[0].url && items[0].children.length) items = items[0].children;
      return items;
    }

    addMenu(items, parent, rank) {
      const primary = rank === RANK.primary;
      for (const it of items) {
        if (it.url) { const p = parse(it.url); if (!it.outer && p.lang && !this.speaks(p)) continue; }
        const node = this.add(parent, it, rank);
        if (!node) continue;
        if (node === this.home) { if (it.children.length) this.addMenu(it.children, this.home, rank); continue; }
        if (primary && parent === this.home) node.section = true;
        if (it.children.length) this.addMenu(it.children, node, rank);
      }
    }

    get hasPrimary() { return this.home.kids.some((k) => this.nodes.get(k).section); }

    // Menu della home: valgono per tutto il sito.
    addMenus(menus) {
      const first = !this.hasPrimary;
      menus.forEach((items, i) => {
        items = SiteMap.unwrap(items);
        if (i === 0 && first) { this.addMenu(items, this.home, RANK.primary); return; }
        // Un menu secondario aggiunge sezioni solo se è un vero menu a più livelli.
        const deep = items.filter((it) => it.children.length > 1).length > 1;
        for (const it of items) {
          const known = (it.url && this.find(it.url)) || this.home.kids.map((k) => this.nodes.get(k)).find((k) => strip(k.label) === strip(it.label));
          if (known === this.home) continue;
          const settled = known && known.parent !== "home" && known.rank >= RANK.menu;
          if (deep && !settled) this.addMenu([it], this.home, RANK.menu);
          else if (known) { if (!settled) this.addMenu(it.children, known, RANK.menu); }
          else this.addMenu([it], this.group("Altre voci"), RANK.menu);
        }
      });
    }

    addCrumbs(page) {
      const chain = page.crumbs.filter((c, i) => !(i === 0 && (/^(home( ?page)?|pagina iniziale|start)$/i.test(c.label) || (c.url && this.find(c.url) === this.home))));
      const here = parse(page.url).key;
      let parent = this.home;
      for (const [i, c] of chain.entries()) {
        const p = c.url && parse(c.url);
        const last = i === chain.length - 1 && (!c.url || p.key === here);
        if (last) break;
        if (p && !p.path && !p.query) continue;
        const node = this.add(parent, c, RANK.crumb);
        if (!node) return null;
        if (node !== this.home) parent = node;
      }
      return parent === this.home ? null : parent;
    }

    addLinks(from, links, { weak }) {
      for (const l of links) {
        const p = parse(l.url);
        if (!p || (p.hash && !l.route) || (p.lang && !this.speaks(p))) continue;
        const known = this.find(l.url);
        if (known && (known.rank >= RANK.path || known === from)) continue;
        // L'indirizzo dice già a quale sezione appartiene.
        const near = this.above(p);
        if (near) { this.add(near, l, RANK.path); continue; }
        if (known && known.rank >= RANK.content) {
          // Ciò che è collegato dalla home sta sotto la home, non sotto la pagina visitata per prima.
          if (from === this.home && known.rank === RANK.content && !l.inline) this.move(known, from);
          continue;
        }
        if (weak && !l.inline) this.add(from, l, RANK.content);
      }
    }

    addFooter(links) {
      const g = this.group("A fondo pagina");
      for (const l of links) {
        const p = parse(l.url);
        if (!p || (p.lang && !this.speaks(p))) continue;
        const known = this.find(l.url);
        if (known && known.rank > RANK.folder) continue;
        this.add(g, l, RANK.content);
      }
    }

    addSitemap(urls) {
      const fresh = urls.map((url) => ({ url, p: parse(url) })).filter((x) => x.p && x.p.path && this.speaks(x.p) && !this.find(x.url));
      const inside = new Map();
      for (const { p } of fresh) for (let i = 1; i < p.segs.length; i++) {
        const k = p.segs.slice(0, i).join("/").toLowerCase();
        inside.set(k, (inside.get(k) || 0) + 1);
      }
      // Una cartella che contiene quasi tutto il sito non distingue nulla.
      const useless = new Set([...inside].filter(([, n]) => n > 10 && n > fresh.length * 0.8).map(([k]) => k));
      fresh.sort((a, b) => a.p.segs.length - b.p.segs.length);
      for (const { url, p } of fresh) {
        if (this.nodes.size >= MAX_NODES) break;
        let parent = null, depth = 0;
        for (let i = 1; i < p.segs.length; i++) {
          const k = p.segs.slice(0, i).join("/").toLowerCase();
          const id = this.paths.get(k);
          if (id) { parent = this.nodes.get(id); depth = i; continue; }
          // Una cartella senza pagina diventa un nodo solo se raccoglie più pagine.
          if (inside.get(k) < 2 || useless.has(k)) continue;
          const label = humanize(p.segs[i - 1]);
          if (!label || /^\d+$/.test(label)) continue;
          const at = parent || this.home;
          const folder = { id: "dir:" + k, label, url: null, parent: at.id, kids: [], rank: RANK.folder, read: true };
          if (this.nodes.has(folder.id)) { parent = this.nodes.get(folder.id); continue; }
          this.nodes.set(folder.id, folder);
          at.kids.push(folder.id);
          this.paths.set(k, folder.id);
          parent = folder;
          depth = i;
        }
        if (parent) this.add(parent, { url }, depth ? RANK.path : RANK.folder);
        else this.add(this.group("Altre pagine"), { url }, RANK.orphan);
      }
    }

    /* Inserisce ciò che una pagina racconta della struttura del sito.
       fromId: nodo da cui si è arrivati, usato se la pagina non dice dov'è. */
    addPage(page, { fromId = null, visited = false } = {}) {
      const at = parse(page.url);
      let node = this.find(page.url);
      if (!node && page.canonical) {
        const c = this.find(page.canonical);
        if (c && (c !== this.home || !at.path)) node = c;
      }
      // Stessa pagina con parametri in più («lavoro?da=home»).
      if (!node && at.query && at.path) {
        const same = this.nodes.get(this.paths.get(at.path));
        if (same?.url) node = same;
      }
      if (node && node !== this.home) this.keys.set(at.key, node.id);
      const isHome = node === this.home;
      if (isHome) this.addMenus(page.menus);
      else if (!this.hasPrimary && page.menus.length) this.addMenu(SiteMap.unwrap(page.menus[0]), this.home, RANK.primary);
      const parent = isHome ? null : this.addCrumbs(page);
      // Il percorso o il menu appena letti possono averla aggiunta.
      node ??= this.find(page.url);
      const route = !!at.hash;
      const name = route ? "" : page.h1 && page.h1.length <= 90 ? page.h1 : page.title.split(/\s+[|–—-]\s+/)[0];
      if (!node) {
        const near = this.above(at);
        const from = fromId && this.nodes.get(fromId);
        // Senza nessun indizio resta fra le «Altre pagine» finché una pagina non la richiama.
        const spot = parent || near || (from && !from.outer && from !== this.home ? from : this.hasPrimary ? this.group("Altre pagine") : this.home);
        node = this.add(spot, { label: name, url: page.url }, parent ? RANK.crumb : near ? RANK.path : spot === from ? RANK.content : RANK.orphan);
      } else if (node !== this.home) {
        if (parent && node.rank < RANK.crumb) { this.move(node, parent); node.rank = RANK.crumb; }
        // Un nome preso dall'indirizzo vale meno del titolo della pagina.
        if (name && name === page.h1 && strip(node.label) === strip(humanize(parse(node.url).segs.slice(-1)[0] || ""))) node.label = this.trim(name, this.nodes.get(node.parent));
      }
      if (!node) return this.home;
      node.read = node.read || !visited || page.size > 3;
      const depth = this.path(node.id).length - 1;
      // Letta la home, un menu ancora sconosciuto appartiene a questa pagina.
      const own = isHome ? page.local : [...page.local, ...(this.home.read ? page.menus : [])];
      for (const items of own) this.addLocal(node, SiteMap.unwrap(items));
      if (isHome) {
        const target = this.home.kids.length > 2 ? this.group(page.routed ? "Altre pagine" : "In homepage") : this.home;
        this.addLinks(target, page.links, { weak: true });
      } else this.addLinks(node, page.links, { weak: depth <= 2 });
      this.addFooter(page.footer);
      return node;
    }

    // Menu di sezione: le voci già collocate restano dove sono.
    addLocal(node, items) {
      for (const it of items) {
        if (it.anchor) continue;
        const known = it.url && this.find(it.url);
        if (known && (known === node || known.rank >= RANK.crumb)) { if (it.children.length && known !== this.home) this.addLocal(known, it.children); continue; }
        if (!it.url && !it.children.length) continue;
        const p = it.url && !it.outer && parse(it.url);
        if (p && p.lang && !this.speaks(p)) continue;
        const near = p && this.above(p);
        const n = this.add(near && near !== node && !this.isInside(node, near) ? near : node, it, RANK.path);
        if (n && it.children.length) this.addLocal(n, it.children);
      }
    }

    // Le pagine collocate per indirizzo scendono sotto la sezione più vicina,
    // se è stata scoperta dopo di loro.
    settle() {
      for (const n of [...this.nodes.values()]) {
        if (!n.url || n.outer || n.rank > RANK.path) continue;
        const near = this.above(parse(n.url));
        if (!near || near === n || near.id === n.parent) continue;
        if (n.rank < RANK.content || this.isInside(near, this.nodes.get(n.parent))) { if (this.move(n, near)) n.rank = RANK.path; }
      }
    }

    path(id) { const out = []; for (let n = this.nodes.get(id); n; n = this.nodes.get(n.parent)) out.unshift(n); return out; }

    tree() {
      const build = (n) => {
        const kids = n.kids.map((k) => this.nodes.get(k)).filter((k) => k.url || k.kids.length);
        if (n === this.home) kids.sort((a, b) => !!a.last - !!b.last);
        return { id: n.id, label: compactNodeLabel(n.label), fullLabel: n.label, url: n.url, outer: !!n.outer, read: n.read, children: kids.map(build).filter((k) => k.url || k.children.length) };
      };
      return build(this.home);
    }

    /* Cerca in tutte le pagine della mappa, non solo in quelle disegnate.
       Singolare e plurale si trovano a vicenda; le parole possono stare
       nel nome della pagina o in quello delle sezioni che la contengono. */
    search(query, limit = 9) {
      const q = words(query).filter((w, i, a) => a.length === 1 || !STOP.has(w));
      if (!q.length) return { ids: [], total: 0 };
      const root = (w) => (w.length > 4 ? w.replace(/[aeiou]$/, "") : w);
      const stem = q.map(root);
      const whole = strip(query).trim(), found = [];
      for (const n of this.nodes.values()) {
        if (!n.url || n === this.home) continue;
        const label = strip(n.label), ws = words(n.label);
        const slug = n.url ? strip(parse(n.url).segs.slice(-1)[0] || "") : "";
        let score = 0, context = null, all = true, own = 0;
        for (const s of stem) {
          if (ws.some((w) => w.startsWith(s))) { score += 10; own++; }
          else if (label.includes(s) || slug.includes(s)) { score += 5; own++; }
          else {
            if (context === null) context = this.path(n.id).slice(1, -1).map((x) => strip(x.label)).join(" ");
            if (context.includes(s)) score += 2; else { all = false; break; }
          }
        }
        if (!all || !own) continue;
        // «domanda pensione» indica prima di tutto «Domanda di pensione».
        const core = ws.filter((w) => !STOP.has(w)).map(root);
        if (label === whole) score += 60; else if (core.join(" ") === stem.join(" ")) score += 50; else if (label.startsWith(whole)) score += 25; else if (label.includes(whole)) score += 10;
        score += Math.min(n.rank, 6) - ws.length * 0.3 - (n.outer ? 3 : 0);
        found.push([score, n.id]);
      }
      found.sort((a, b) => b[0] - a[0]);
      return { ids: found.slice(0, limit).map((f) => f[1]), total: found.length };
    }

    toJSON() {
      return { v: 1, home: this.home.url, lang: this.lang, docLang: this.docLang, keys: [...this.keys].filter(([k, id]) => k !== id), nodes: [...this.nodes.values()] };
    }

    static fromJSON(o) {
      const m = new SiteMap(o);
      m.nodes = new Map(o.nodes.map((n) => [n.id, { ...n, kids: [...n.kids] }]));
      m.home = m.nodes.get("home");
      for (const n of m.nodes.values()) if (n.url) m.register(n, n.url);
      for (const n of m.nodes.values()) if (n.id.startsWith("dir:") && !m.paths.has(n.id.slice(4))) m.paths.set(n.id.slice(4), n.id);
      for (const [k, id] of o.keys) m.keys.set(k, id);
      return m;
    }
  }

  root.WebNodeMap = { SiteMap, RANK, parse, humanize, compactNodeLabel };
})(typeof window !== "undefined" ? window : this);
