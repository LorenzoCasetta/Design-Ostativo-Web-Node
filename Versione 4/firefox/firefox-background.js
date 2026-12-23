/* Web Node per Firefox — avvio e permessi.
   Si carica dopo background.js, che resta lo stesso di Chrome.
   Firefox toglie il permesso della scheda a ogni cambio di pagina: per ritrovare la
   mappa durante la navigazione serve il permesso sul sito aperto. Viene chiesto al
   primo clic sull'icona, per quel sito soltanto. */
FILES.unshift("firefox-fetch.js");

function site(url) {
  try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? "*://" + u.hostname + "/*" : null; } catch { return null; }
}

async function warn(tabId, text) {
  await chrome.action.setBadgeText({ tabId, text: text ? "!" : "" });
  await chrome.action.setTitle({ tabId, title: text || "Web Node" });
}

chrome.action.onClicked.addListener((tab) => {
  const origin = site(tab.url);
  // La richiesta deve partire subito dal clic, prima di ogni attesa.
  const asked = origin ? chrome.permissions.request({ origins: [origin] }).catch(() => false) : null;
  serial(tab.id, async () => {
    if (!asked) return warn(tab.id, "Web Node funziona sulle pagine web.");
    // Anche senza il permesso la mappa si apre, ma solo per questa pagina.
    await asked;
    const target = { tabId: tab.id };
    await chrome.scripting.executeScript({ target, files: FILES });
    const [{ result }] = await chrome.scripting.executeScript({ target, func: () => (window.__webNode?.host.isConnected ? window.__webNode.getState() : null) });
    if (!result) throw Error("finestra non creata");
    await session.set({ ["wn-state-" + tab.id]: result });
    await warn(tab.id, "");
  }).catch(() => warn(tab.id, "Firefox non permette a Web Node di aprirsi su questa pagina."));
});

/* Alcuni siti vietano le richieste avviate dalla pagina, e Firefox estende il divieto
   alle estensioni. In quel caso legge il background, solo pagine dello stesso sito
   da cui arriva la richiesta e sempre senza cookie. */
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.kind !== "wn-read" || !sender.tab) return;
  (async () => {
    const from = new URL(sender.url), url = new URL(msg.url);
    if (!/^https?:$/.test(url.protocol) || url.origin !== from.origin) return null;
    const r = await fetch(url.href, { credentials: "omit", signal: AbortSignal.timeout(9000), headers: { Accept: String(msg.accept || "*/*") } });
    if (new URL(r.url).origin !== from.origin || Number(r.headers.get("content-length")) > 4e6) return null;
    return { ok: r.ok, url: r.url, type: r.headers.get("content-type") || "", bytes: await r.arrayBuffer() };
  })().then(reply, () => reply(null));
  return true;
});
