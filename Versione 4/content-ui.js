/* Web Node — la finestra dentro la pagina.
   Tiene insieme le parti: legge la pagina aperta, recupera la mappa della scheda
   o ne avvia una nuova, la mostra e la aggiorna mentre si naviga. */
(() => {
  "use strict";
  const { SiteMap, parse } = window.WebNodeMap;
  if (window.__webNode?.host.isConnected) { window.__webNode.focus(); return; }
  window.__webNode?.destroy();
  // Finestre lasciate da versioni precedenti dell'estensione.
  window.__webNode41?.destroy?.();
  document.getElementById("web-node-41")?.remove();
  document.getElementById("web-node")?.remove();

  const initial = window.__webNodeRestore;
  delete window.__webNodeRestore;

  const host = document.createElement("div");
  host.id = "web-node";
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = WebNodeUI.css;
  const shell = document.createElement("div");
  shell.id = "shell";
  shell.innerHTML = WebNodeUI.html;
  shadow.append(style, shell);
  document.documentElement.append(host);
  const $ = (id) => shadow.getElementById(id);

  let mode = "floating", side = "right", closed = false;
  let rect = { x: 24, y: 24, w: Math.min(580, innerWidth - 48), h: Math.min(580, innerHeight - 48) };
  if (initial?.rect) rect = { ...initial.rect };
  const abort = new AbortController(), signal = abort.signal;
  let map = null, engine = null, scanner = null, here = "home", lastUrl = "", timer = 0, stateTimer = 0, mapTimer = 0;

  /* --- Memoria della scheda --- */

  async function send(msg) { try { return await chrome.runtime.sendMessage(msg); } catch { return null; } }
  function state() { return { mode, side, rect: { ...rect } }; }
  function sendState() { return send({ kind: "wn-state", state: closed ? null : state() }); }
  function saveState() { clearTimeout(stateTimer); stateTimer = setTimeout(sendState, 120); }
  function sendMap() { clearTimeout(mapTimer); return map ? send({ kind: "wn-map", origin: location.origin, map: map.toJSON(), here, done: !!scanner?.done }) : null; }
  function saveMap() { clearTimeout(mapTimer); mapTimer = setTimeout(sendMap, 400); }

  /* --- Finestra e divisione della pagina --- */

  let saved = [], splitStyle = null;
  function override(el, key, value) {
    saved.push({ el, key, value: el.style.getPropertyValue(key), priority: el.style.getPropertyPriority(key) });
    el.style.setProperty(key, value, "important");
  }
  function restoreSite() {
    if (!saved.length) return;
    const scroll = document.body.scrollTop;
    for (const x of saved) x.value ? x.el.style.setProperty(x.key, x.value, x.priority) : x.el.style.removeProperty(x.key);
    saved = [];
    splitStyle?.remove(); splitStyle = null;
    window.scrollTo(0, scroll);
  }

  function fit() {
    if (mode === "split") {
      host.style.cssText = "left:" + (side === "left" ? "12px" : "calc(50% + 12px)") + ";top:12px;width:calc(50% - 24px);height:calc(100% - 24px);";
      document.body?.style.setProperty("left", side === "left" ? "50%" : "0", "important");
    } else {
      rect.w = Math.max(280, Math.min(rect.w, innerWidth)); rect.h = Math.max(280, Math.min(rect.h, innerHeight));
      rect.x = Math.max(0, Math.min(rect.x, innerWidth - rect.w)); rect.y = Math.max(0, Math.min(rect.y, innerHeight - rect.h));
      host.style.cssText = "left:" + rect.x + "px;top:" + rect.y + "px;width:" + rect.w + "px;height:" + rect.h + "px;";
    }
    shell.style.width = shell.style.height = "100%";
    shell.classList.toggle("split", mode === "split");
    const arrow = $("switchside");
    arrow.hidden = mode !== "split";
    arrow.style.transform = side === "left" ? "rotate(180deg)" : "";
    arrow.title = "Sposta Web Node a " + (side === "left" ? "destra" : "sinistra");
    arrow.setAttribute("aria-label", arrow.title);
  }

  function setMode(next, nextSide = side) {
    showPrompt(false);
    side = nextSide;
    if (next === "split" && mode !== "split") {
      const body = document.body;
      if (!body) return;
      const b = shell.getBoundingClientRect(), scroll = scrollY;
      rect = { x: b.x, y: b.y, w: b.width, h: b.height };
      // Un blocco contenitore trasformato tiene gli elementi fissi nella metà del sito.
      override(document.documentElement, "overflow", "hidden");
      for (const [key, value] of Object.entries({ position: "fixed", top: "0", left: side === "left" ? "50%" : "0", width: "50%", height: "100%", margin: "0", "min-width": "0", "max-width": "50%", overflow: "auto", transform: "translateZ(0)", "box-sizing": "border-box" })) override(body, key, value);
      splitStyle = document.createElement("style");
      splitStyle.textContent = "body > * { max-width:100% !important; box-sizing:border-box; }";
      document.head.append(splitStyle);
      body.scrollTop = scroll;
    } else if (next === "floating" && mode === "split") restoreSite();
    mode = next;
    fit();
    sendState();
  }

  function showPrompt(value) { $("closeprompt").hidden = !value; }

  function close(notify = true) {
    if (closed) return;
    closed = true;
    restoreSite();
    abort.abort(); engine?.stop(); resize.disconnect();
    clearInterval(timer); clearTimeout(stateTimer); clearTimeout(mapTimer);
    host.remove();
    if (notify) sendState();
    delete window.__webNode;
  }

  /* --- Mappa --- */

  function progress() { engine?.progress((scanner && !scanner.done ? "leggo il sito · " : "") + map.size + (map.size === 1 ? " pagina" : " pagine")); }
  function refresh() { if (closed) return; map.settle(); engine.update(map.tree(), here); progress(); saveMap(); }

  // La pagina aperta entra nella mappa e diventa il punto «sei qui».
  function visit() {
    const page = WebNodeReader.read(document, location.href);
    lastUrl = location.href;
    here = map.addPage(page, { fromId: here, visited: true }).id;
    return page;
  }

  function navigate({ url, outer }, aside) {
    if (!/^https?:/.test(url)) return;
    if (outer || aside) { window.open(url, "_blank", "noopener"); return; }
    if (parse(url).key === parse(location.href).key && !new URL(url).hash) return;
    showPrompt(false);
    // La mappa arriva alla pagina successiva prima della pagina stessa.
    Promise.race([Promise.all([sendState(), sendMap()]), new Promise((r) => setTimeout(r, 500))]).then(() => location.assign(url));
  }

  async function explore(id) { if (scanner && await scanner.read(id)) refresh(); else if (!closed) engine.update(map.tree(), here); }

  async function start() {
    const memory = await send({ kind: "wn-get", origin: location.origin });
    if (closed) return;
    const page = WebNodeReader.read(document, location.href);
    const lang = parse(location.href).lang;
    let known = null;
    try { if (memory?.map && memory.map.lang === lang) known = SiteMap.fromJSON(memory.map); } catch { /* mappa di un'altra versione: si rifà */ }
    map = known || new SiteMap({ home: SiteMap.homeOf(page), lang, docLang: page.lang });
    here = known ? memory.here : "home";
    visit();
    shadow.querySelector(".vaddr").textContent = location.hostname;
    engine = WebNode.boot({
      root: shadow, tree: map.tree(), here,
      find: (q) => map.search(q), onNavigate: navigate, onExplore: explore,
      onClose: () => close(), onOpenSplit: () => setMode(mode === "split" ? "floating" : "split")
    });
    scanner = new WebNodeScanner(map, { onHome: visit, onChange: refresh, alive: () => !closed });
    if (known && memory.done) scanner.done = true;
    else scanner.run().catch((e) => { scanner.done = true; if (!closed) progress(); console.warn("Web Node: lettura del sito interrotta", e); });
    progress(); saveMap();
    // Menu e contenuti che il sito aggiunge dopo il caricamento.
    for (const ms of [1500, 4000]) setTimeout(reread, ms);
  }

  let measured = 0;
  function reread() {
    if (closed || !map) return;
    const n = document.querySelectorAll("a[href]").length;
    if (location.href === lastUrl && n === measured) return;
    measured = n;
    visit(); refresh();
  }

  /* --- Comandi della finestra --- */

  $("closeyes").onclick = () => close();
  $("closeno").onclick = () => showPrompt(false);
  $("switchside").onclick = () => setMode("split", side === "right" ? "left" : "right");
  const bar = shadow.querySelector(".vbar");
  let drag = null;
  bar.addEventListener("pointerdown", (e) => {
    if (mode !== "floating" || e.target.closest("button")) return;
    drag = { x: e.clientX, y: e.clientY, b: shell.getBoundingClientRect() };
    bar.setPointerCapture(e.pointerId);
  });
  bar.addEventListener("pointermove", (e) => {
    if (!drag) return;
    rect = { x: drag.b.x + e.clientX - drag.x, y: drag.b.y + e.clientY - drag.y, w: drag.b.width, h: drag.b.height };
    fit();
  });
  bar.addEventListener("pointerup", () => { drag = null; sendState(); });
  bar.addEventListener("pointercancel", () => { drag = null; });
  // Le scorciatoie da tastiera del sito non devono scattare mentre si scrive qui.
  // Lo stesso vale per clic e rotella: agiscono sulla mappa, non sulla pagina sotto.
  // I movimenti del puntatore passano, perché alcuni siti disegnano un proprio cursore.
  for (const type of ["keydown", "keypress", "keyup", "click", "dblclick", "auxclick", "contextmenu", "mousedown", "mouseup", "pointerdown", "pointerup", "touchstart", "touchmove", "touchend"]) host.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
  host.addEventListener("wheel", (e) => { e.stopPropagation(); e.preventDefault(); }, { passive: false });

  // Banner e finestre modali del sito si riprendono il cursore quando esce da loro:
  // con un banner dei cookie aperto non si potrebbe scrivere nella ricerca. Il sito
  // non viene quindi avvisato quando il cursore entra in Web Node.
  for (const type of ["focus", "focusin", "blur", "focusout"]) {
    window.addEventListener(type, (e) => {
      if (!(e.target instanceof Element)) return;
      const inside = e.target === host, arriving = e.relatedTarget === host && !!e.target.closest?.("dialog,[role=dialog],[role=alertdialog],[aria-modal=true],[class*=modal i],[class*=cookie i],[class*=consent i]");
      if (!inside && !arriving) return;
      e.stopImmediatePropagation();
      if (type === "focusin") engine?.focus(e.composedPath()[0]);
      if (type === "focusout" && inside) engine?.blur();
    }, { capture: true, signal });
  }

  const resize = new ResizeObserver(() => {
    if (closed || mode !== "floating" || drag) return;
    const b = shell.getBoundingClientRect();
    rect = { x: b.x, y: b.y, w: b.width, h: b.height };
    host.style.width = b.width + "px"; host.style.height = b.height + "px";
    saveState();
  });
  resize.observe(shell);

  document.addEventListener("pointerdown", (e) => {
    if (closed || mode === "split" || e.composedPath().includes(host)) return;
    if (!$("closeprompt").hidden) close(); else showPrompt(true);
  }, { capture: true, signal });
  window.addEventListener("resize", fit, { signal });
  // Con «indietro» il browser può riproporre la pagina com'era, finestra compresa:
  // la ricerca si svuota quando si lascia la pagina, così non ricompare.
  window.addEventListener("pagehide", () => engine?.clear(), { signal });

  window.__webNode = { host, getState: state, focus: () => showPrompt(false), setMode, close, destroy: () => close(false) };
  try {
    fit();
    if (initial?.mode === "split") setMode("split", initial.side);
    start().catch((e) => { console.warn("Web Node", e); $("vpath").textContent = "non riesco a leggere questa pagina"; });
    // Siti che cambiano pagina senza ricaricarla, o che rimuovono la finestra.
    timer = setInterval(() => {
      if (!host.isConnected) document.documentElement.append(host);
      if (map && location.href !== lastUrl) { lastUrl = location.href; showPrompt(false); for (const ms of [250, 1200]) setTimeout(() => { if (!closed) { visit(); refresh(); } }, ms); }
    }, 500);
  } catch (e) { close(false); throw e; }
})();
