/* Web Node — lettura di una pagina.
   Da un documento HTML (quello aperto o uno scaricato dallo stesso sito) ricava
   ciò che il sito dice della propria struttura: menu, briciole di pane,
   collegamenti del contenuto, piè di pagina. Non decide dove va ogni pagina:
   quello spetta a hierarchy.js. */
(function (root) {
  "use strict";

  const FILES = /\.(pdf|zip|rar|7z|docx?|xlsx?|pptx?|od[tsp]|rtf|csv|xml|json|rss|png|jpe?g|gif|svg|webp|avif|ico|mp[34]|m4a|mov|webm|wav|ics|vcf|exe|dmg|apk|p7m)$/i;
  const SKIP = new Set(["SCRIPT", "STYLE", "SVG", "TEMPLATE", "NOSCRIPT", "IMG", "PICTURE", "INPUT", "SELECT", "TEXTAREA", "IFRAME", "VIDEO", "AUDIO", "CANVAS", "LINK", "META"]);
  const LIST = "ul,ol,menu,[role=menubar],[role=tree]";
  const HIDDEN_TEXT = /(^|\s)(sr-only|visually-hidden|visuallyhidden|screen-reader-text|material-icons\S*|fa[srlb]?|icon\S*)(\s|$)/i;
  const FOOTER = "footer,[role=contentinfo],#footer,.footer";
  // Mai <html> o <body>: alcuni banner segnano con una classe l'intera pagina.
  const COOKIE = ":is([id*=cookie i],[class*=cookie i],[id*=consent i],[class*=consent i]):not(html,body)";
  const NOT_A_MENU = /breadcrumb|briciol|paginat|paginaz|social|share|condivid|lingu|language|lang-|skip|cookie|consent|table-of-contents|\btoc\b|carousel|slider|swiper/i;
  const MAIN_MENU = /\bmain|princip|primary|global|navbar|mega-?menu|site-?nav|topmenu/i;

  // Comandi dell'interfaccia: non sono nomi di pagine.
  const CONTROL = /^(menu|men[uù] principale|main menu|navigazione( principale)?|navigation|apri|chiudi|open|close|toggle.*|espandi|comprimi|indietro|back|avanti|next|prev(ious)?|precedente|successiv[ao]|((progetto|articolo|post|pagina|lavoro) )(successiv[ao]|precedente)|(next|previous) (project|post|page|article)|torna (a|al|alla|alle|ai|agli|su|indietro)\b.*|back to .*|submenu|sottomenu|cerca|search|esci|log ?out|sign ?out)$/i;
  // Testi che non dicono dove portano.
  const VAGUE = /^(leggi( di pi[uù]| tutto| ancora)?|scopri( di pi[uù])?|continua( a leggere)?|read more|learn more|more|di pi[uù]|qui|clicca qui|here|vai|vai alla pagina|dettagli[o]?|approfondisci|vedi( tutt[ieo])?|view( all)?|see( more| all)?|mostra( tutt[ieo])?|info|link|tutt[ieo]|image|immagine|foto|\W*|\d+)$/i;
  const LEAD = /^(esplora|approfondisci|scopri( di pi[uù] su)?|leggi( di pi[uù] su)?|vai (a|al|alla|alle|agli|ai)|apri il menu)\s+|^vai all['’]\s*/i;
  const TAIL = /\s*(\(?(si )?apre? (in|una) (una )?(nuova|altra) (finestra|scheda)\)?|\(?opens in (a )?new (window|tab)\)?|\((current|corrente|pagina corrente)\)|\bapri|\bchiudi)\s*$/i;

  function squeeze(s) { return String(s || "").replace(/\s+/g, " ").trim(); }

  function visibleText(el, all) {
    let out = "";
    for (const n of el.childNodes) {
      if (n.nodeType === 3) out += n.nodeValue;
      else if (n.nodeType === 1 && !SKIP.has(n.tagName.toUpperCase())) {
        if (!all && (n.getAttribute("aria-hidden") === "true" || HIDDEN_TEXT.test(n.getAttribute("class") || ""))) continue;
        const part = visibleText(n, all);
        // Numeri d'ordine e contatori accanto al nome («Gioielli 08»).
        if (!all && /^\s*\d{1,3}[.)]?\s*$/.test(part)) continue;
        out += " " + part + " ";
      }
    }
    return out;
  }

  function tidy(text) {
    let s = squeeze(text).replace(/^[\s>›»→•·|–—-]+|[\s>›»→•·|–—-]+$/g, "");
    s = s.replace(TAIL, "").replace(/^0\d[.)]?\s+|\s+0\d$/, "").trim();
    if (VAGUE.test(s)) return s;
    const bare = s.replace(LEAD, "");
    if (bare.length > 2 && bare !== s) s = bare.charAt(0).toUpperCase() + bare.slice(1);
    return s.slice(0, 200);
  }

  function labelOf(el) {
    for (const raw of [visibleText(el), visibleText(el, true), el.getAttribute("aria-label"), el.getAttribute("title"), el.querySelector("img[alt]")?.getAttribute("alt")]) {
      const s = tidy(raw);
      if (s && !VAGUE.test(s)) return s;
    }
    return "";
  }

  // «Leggi tutto» dentro una scheda: il nome giusto è il titolo della scheda.
  function labelFromCard(a) {
    const card = a.closest("li,article,[class*=card i],[class*=item i]");
    if (!card || card.querySelectorAll("a[href]").length > 4) return "";
    const h = card.querySelector("h1,h2,h3,h4,h5,h6,[role=heading]");
    return h ? labelOf(h) : "";
  }

  function domain(host) { return host.split(".").slice(-2).join("."); }
  function bareHost(host) { return host.replace(/^www\./, ""); }

  function read(doc, pageUrl) {
    const page = new URL(pageUrl);
    let base = page.href;
    try { base = new URL(doc.querySelector("base[href]")?.getAttribute("href") || "", page).href; } catch { /* base non valida */ }

    // Siti a documento unico: «#progetti/nome» non porta a un punto della pagina
    // ma a un'altra schermata. Si riconoscono perché le ancore non hanno un bersaglio.
    const routed = (() => {
      const loose = new Set(), pages = new Set();
      let fixed = 0;
      for (const a of doc.querySelectorAll("a[href]")) {
        const href = a.getAttribute("href").trim();
        if (href.startsWith("#")) {
          if (href.length < 2 || a.matches("[role=tab],[role=button],[aria-controls],[data-toggle],[data-bs-toggle]")) continue;
          let id = href.slice(1);
          try { id = decodeURIComponent(id); } catch { /* resta com'è */ }
          if (doc.getElementById(id) || doc.getElementsByName(id).length) fixed++; else loose.add(href);
        } else { try { const u = new URL(href, base); if (u.origin === page.origin) pages.add(u.pathname); } catch { /* indirizzo non valido */ } }
      }
      return loose.size >= 3 && loose.size > fixed && ([...loose].some((h) => h.includes("/")) || loose.size > pages.size);
    })();

    // Restituisce { url, outer } oppure null se il collegamento non è una pagina.
    function target(a, anchors) {
      const href = (a.getAttribute("href") || "").trim();
      if (!href || href === "#" || /^(javascript|mailto|tel|sms|data|blob):/i.test(href)) return null;
      let u;
      try { u = new URL(href, base); } catch { return null; }
      if (!/^https?:$/.test(u.protocol) || FILES.test(u.pathname)) return null;
      const outer = bareHost(u.hostname) !== bareHost(page.hostname) || u.port !== page.port;
      if (outer) return domain(u.hostname) === domain(page.hostname) ? { url: u.href, outer: true } : null;
      const same = u.pathname === page.pathname && u.search === page.search;
      if (/^#!?\/./.test(u.hash) || (routed && same && u.hash.length > 1 && !a.matches("[role=tab],[aria-controls]"))) return { url: u.href, route: true };
      if (u.hash) {
        if (same) {
          if (!anchors || u.hash.length < 2) return null;
          let id = u.hash.slice(1);
          try { id = decodeURIComponent(id); } catch { /* resta com'è */ }
          return doc.getElementById(id) ? { url: u.href, anchor: true } : null;
        }
        u.hash = "";
      }
      return { url: u.href };
    }

    // Componenti con shadow DOM aperto: si leggono come il resto della pagina.
    const roots = [doc];
    (function open(r) {
      for (const el of r.querySelectorAll("*")) {
        if (el.shadowRoot && !/^web-node/.test(el.id)) { roots.push(el.shadowRoot); open(el.shadowRoot); }
      }
    })(doc);
    const all = (sel) => roots.flatMap((r) => [...r.querySelectorAll(sel)]);

    /* --- Menu: da HTML annidato a voci { label, url, children } --- */

    function tokens(container) {
      const out = [];
      (function walk(el) {
        for (const c of el.children) {
          const tag = c.tagName.toUpperCase();
          if (SKIP.has(tag)) continue;
          if (c.matches(LIST)) out.push({ kind: "list", el: c });
          else if (tag === "A" && c.hasAttribute("href")) out.push({ kind: "link", el: c });
          else if (tag === "A" || tag === "BUTTON" || tag === "SUMMARY" || c.getAttribute("role") === "button") out.push({ kind: "toggle", el: c });
          else if (/^H[1-6]$/.test(tag)) {
            const a = c.querySelector("a[href]");
            out.push({ kind: "head", el: a || c });
          } else if (/(^|[\s_-])(menu|nav)-?_?item(\s|$)/i.test(c.getAttribute("class") || "") && c.querySelector("a[href]")) out.push({ kind: "item", el: c });
          else if (!c.children.length) { if (squeeze(c.textContent)) out.push({ kind: "text", el: c }); }
          else walk(c);
        }
      })(container);
      return out;
    }

    function entry(tok) {
      const el = tok.el, t = el.tagName.toUpperCase() === "A" ? target(el, true) : null;
      const label = labelOf(el);
      return { label: CONTROL.test(label) ? "" : label, url: t ? t.url : null, outer: !!t?.outer, anchor: !!t?.anchor, route: !!t?.route, children: [] };
    }

    function sequence(toks) {
      const out = [];
      let head = null;
      toks.forEach((tok, i) => {
        if (tok.kind === "list") (head ? head.children : out).push(...list(tok.el));
        else if (tok.kind === "item") { head = null; out.push(...item(tok.el)); }
        else if (tok.kind === "link") { const e = entry(tok); if (e.url) (head ? head.children : out).push(e); }
        else {
          if (tok.kind === "text" && toks[i + 1]?.kind !== "list") return;
          const e = entry(tok);
          if (e.label && e.label.length <= 80) { head = e; out.push(e); }
        }
      });
      return out.filter((e) => e.url || e.children.length);
    }

    function list(el) {
      const out = [];
      for (const c of el.children) {
        if (c.tagName.toUpperCase() === "LI" || /^(none|presentation|treeitem|menuitem|listitem)$/.test(c.getAttribute("role") || "")) out.push(...item(c));
        else out.push(...sequence(tokens({ children: [c] })));
      }
      return out;
    }

    function item(li) {
      const toks = tokens(li);
      const at = toks.findIndex((t, i) => t.kind !== "text" || toks[i + 1]);
      if (at < 0) return [];
      if (toks[at].kind === "list") return list(toks[at].el);
      if (toks[at].kind === "item") return sequence(toks);
      const e = entry(toks[at]);
      const rest = toks.slice(at + 1).filter((t) => t.kind === "list" || t.kind === "item" || t.kind === "link" || labelOf(t.el).toLowerCase() !== e.label.toLowerCase());
      e.children = sequence(rest);
      // «Tutti i servizi», «Panoramica»: è la pagina della voce che la contiene.
      if (!e.url) {
        const page = findOwnPage(e);
        if (page) e.url = page.url;
      }
      if (!e.label) return e.children;
      return e.url || e.children.length ? [e] : [];
    }

    function findOwnPage(e) {
      const same = (s) => s.toLowerCase() === e.label.toLowerCase();
      for (const c of e.children) {
        if (c.url && !c.outer && !c.children.length && (same(c.label) || /^(tutt[ie]|panoramica|overview|all)\b/i.test(c.label))) {
          e.children.splice(e.children.indexOf(c), 1);
          return c;
        }
      }
      return null;
    }

    function stats(items) {
      const urls = new Set();
      let depth = 0;
      (function walk(arr, d) { for (const i of arr) { if (i.url) urls.add(i.url); depth = Math.max(depth, d); walk(i.children, d + 1); } })(items, 1);
      return { count: urls.size, depth };
    }

    const names = (el) => {
      let s = "";
      for (let n = el, i = 0; n && n.getAttribute && i < 3; n = n.parentElement, i++) s += " " + (n.getAttribute("aria-label") || "") + " " + (n.id || "") + " " + (n.getAttribute("class") || "");
      return s;
    };
    const own = (el) => " " + (el.getAttribute("aria-label") || "") + " " + (el.id || "") + " " + (el.getAttribute("class") || "");

    const NAV = "nav,[role=navigation],[role=menubar]";
    const holders = all(NAV);
    // Menu fuori schermo: liste annidate senza <nav>, spesso le più complete.
    for (const u of all("ul,ol")) {
      if (u.parentElement?.closest("ul,ol") || u.closest(NAV)) continue;
      if (u.querySelector("li ul a[href],li ol a[href]") || /menu|nav|offcanvas|drawer|sidebar/i.test(names(u))) holders.push(u);
    }

    const menus = [], local = [], taken = [];
    function collect(el) {
      if (NOT_A_MENU.test(own(el)) || el.closest(COOKIE) || el.closest(FOOTER) || taken.some((t) => t.contains(el) && !t.matches("nav"))) return;
      const items = el.matches(LIST) ? list(el) : sequence(tokens(el));
      const s = stats(items);
      if (s.count < 2) return;
      taken.push(el);
      const inside = el.closest("main,[role=main],article,aside") && !el.closest("header,[role=banner]");
      const score = Math.min(s.count, 80) + (s.depth > 1 ? 25 : 0) + (MAIN_MENU.test(own(el)) ? 40 : 0) + (el.closest("header,[role=banner]") ? 20 : 0);
      (inside ? local : menus).push({ items, score, depth: s.depth });
    }
    holders.forEach(collect);
    // Siti senza marcatura dei menu: la testata, poi i blocchi che si chiamano «menu».
    for (const sel of ["header,[role=banner]", "[id*=menu i],[class*=menu i],[id*=navbar i],[class*=navbar i],[id=nav],[class~=nav]"]) if (!menus.length) all(sel).forEach(collect);
    menus.sort((a, b) => b.score - a.score);

    /* --- Briciole di pane --- */

    function crumbs() {
      for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
        try {
          const found = [];
          (function walk(o) {
            if (!o || typeof o !== "object") return;
            if (o["@type"] === "BreadcrumbList" && Array.isArray(o.itemListElement)) found.push(o.itemListElement);
            Object.values(o).forEach(walk);
          })(JSON.parse(s.textContent));
          if (found.length) {
            const chain = found[0].slice().sort((a, b) => (a.position || 0) - (b.position || 0)).map((e) => {
              const it = e.item, url = typeof it === "string" ? it : it?.["@id"] || it?.url;
              let u = null;
              try { u = url ? new URL(url, base) : null; } catch { /* voce senza indirizzo */ }
              return { label: tidy(e.name || it?.name), url: u && bareHost(u.hostname) === bareHost(page.hostname) ? u.href : null };
            }).filter((e) => e.label);
            if (chain.length > 1) return chain;
          }
        } catch { /* JSON non valido */ }
      }
      const box = all("[aria-label*=breadcrumb i],[aria-label*=briciol i],[class*=breadcrumb i],[id*=breadcrumb i],[class*=briciol i],[id*=briciol i],[itemtype*=BreadcrumbList]")
        .find((e) => { const n = e.querySelectorAll("a[href]").length; return n > 0 && n < 10; });
      if (!box) return [];
      taken.push(box);
      const cells = [...box.querySelectorAll("li")];
      return (cells.length ? cells : [...box.querySelectorAll("a[href]")]).map((c) => {
        const a = c.matches("a") ? c : c.querySelector("a[href]");
        const t = a && target(a);
        return { label: tidy(visibleText(a || c)).replace(/^[/\\]+\s*|\s*[/\\]+$/g, ""), url: t && !t.outer ? t.url : null };
      }).filter((e) => e.label);
    }
    const trail = crumbs();

    /* --- Collegamenti del contenuto e del piè di pagina --- */

    function flat(anchors, limit) {
      const seen = new Map();
      for (const a of anchors) {
        if (seen.size >= limit) break;
        const t = target(a);
        if (!t || t.outer) continue;
        let label = labelOf(a.querySelector("h1,h2,h3,h4,h5,h6,[role=heading]") || a) || labelFromCard(a);
        if (CONTROL.test(label)) label = "";
        const p = a.closest("p");
        const inline = !!p && squeeze(p.textContent).length > squeeze(a.textContent).length + 40;
        const known = seen.get(t.url);
        // Un nome dentro una frase («la tesi») vale meno di quello di un elenco.
        // Conta anche per l'ordine: vale la prima volta che compare fuori da una frase.
        if (known) {
          if (known.inline && !inline) { seen.delete(t.url); seen.set(t.url, { ...known, label: label || known.label, inline }); }
          else if (!known.label) known.label = label;
          continue;
        }
        seen.set(t.url, { url: t.url, label, inline, route: !!t.route });
      }
      return [...seen.values()];
    }

    const RELATED = ":is([class*=related i],[class*=correlat i],[id*=related i],[id*=correlat i]):not(html,body)";
    const body = roots.map((r) => r.querySelector("main,[role=main]")).find(Boolean) || doc.querySelector("#main,#content,#contenuto,.main-content") || doc.body || doc.documentElement;
    const foot = all(FOOTER).filter((f) => !f.parentElement?.closest(FOOTER) && !f.closest("article"));
    const outside = (a) => a.closest("header:not(article header),footer,nav,[role=navigation],[role=contentinfo]," + RELATED + "," + COOKIE) || taken.some((t) => t.contains(a)) || foot.some((f) => f.contains(a));
    const contentAnchors = [];
    for (const r of body.shadowRoot ? [body, body.shadowRoot] : [body, ...roots.slice(1)]) for (const a of r.querySelectorAll("a[href]")) if (!outside(a)) contentAnchors.push(a);
    const links = flat(contentAnchors, 400);
    const footer = flat(foot.flatMap((f) => [...f.querySelectorAll("a[href]")]).filter((a) => !a.closest(COOKIE)), 60);

    const meta = (sel, attr) => doc.querySelector(sel)?.getAttribute(attr) || "";
    let canonical = null;
    try { const c = new URL(meta("link[rel=canonical]", "href"), base); if (bareHost(c.hostname) === bareHost(page.hostname) && meta("link[rel=canonical]", "href")) canonical = c.href; } catch { /* assente */ }

    const homeLink = all("a[rel~=home],header a[href],[role=banner] a[href],[class*=logo i] a[href],a[class*=logo i][href]").map((a) => target(a)).filter((t) => t && !t.outer).map((t) => t.url);
    const titles = [...doc.querySelectorAll("h1")];
    const h1 = titles.find((h) => h.isConnected && doc === document && h.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) || titles[0];
    return {
      url: page.href, canonical,
      lang: (doc.documentElement.getAttribute("lang") || "").slice(0, 2).toLowerCase(),
      title: squeeze(doc.title), h1: h1 ? tidy(visibleText(h1)) : "",
      homeLinks: [...(trail[0]?.url ? [trail[0].url] : []), ...homeLink],
      menus: menus.map((m) => m.items), local: local.map((m) => m.items),
      crumbs: trail, links, footer, routed,
      size: menus.reduce((n, m) => n + stats(m.items).count, 0) + links.length
    };
  }

  root.WebNodeReader = { read, squeeze, tidy };
})(typeof window !== "undefined" ? window : this);
