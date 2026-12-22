/* Web Node — service worker.
   Conserva per ogni scheda lo stato della finestra e la mappa del sito, e riapre
   Web Node dopo un cambio di pagina. Tutto resta nella memoria di sessione del
   browser e viene cancellato alla chiusura della finestra o della scheda. */
const FILES = ["collector.js", "sitemap.js", "hierarchy.js", "scanner.js", "engine.js", "ui.js", "content-ui.js"];
const session = chrome.storage.session;
const queues = new Map();

// Una operazione per volta su ogni scheda.
function serial(id, work) {
  const task = (queues.get(id) || Promise.resolve()).catch(() => {}).then(work);
  queues.set(id, task);
  task.finally(() => { if (queues.get(id) === task) queues.delete(id); }).catch(() => {});
  return task;
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const id = sender.tab?.id;
  if (id === undefined || !/^wn-(state|map|get)$/.test(msg?.kind)) return;
  serial(id, async () => {
    if (msg.kind === "wn-get") {
      const saved = (await session.get("wn-map-" + id))["wn-map-" + id];
      return saved && saved.origin === msg.origin ? saved : null;
    }
    if (msg.kind === "wn-map") await session.set({ ["wn-map-" + id]: { origin: msg.origin, map: msg.map, here: msg.here, done: msg.done } });
    else if (msg.state) await session.set({ ["wn-state-" + id]: msg.state });
    else await session.remove(["wn-state-" + id, "wn-map-" + id]);
    return { ok: true };
  }).then(reply, () => reply(null));
  return true;
});

async function restore(id) {
  const key = "wn-state-" + id, state = (await session.get(key))[key];
  if (!state) return;
  const [{ result: mounted, documentId }] = await chrome.scripting.executeScript({ target: { tabId: id }, func: () => !!window.__webNode?.host.isConnected });
  if (mounted) return;
  const target = { tabId: id, documentIds: [documentId] };
  await chrome.scripting.executeScript({ target, func: (s) => { window.__webNodeRestore = s; }, args: [state] });
  await chrome.scripting.executeScript({ target, files: FILES });
}

chrome.tabs.onUpdated.addListener((id, info) => {
  if (info.status !== "loading" && info.status !== "complete") return;
  // Pagine in caricamento, rinvii e permessi non ancora concessi non cancellano
  // la sessione: si riprova al prossimo aggiornamento della scheda.
  serial(id, () => restore(id)).catch(() => {});
});
chrome.tabs.onRemoved.addListener((id) => {
  serial(id, () => session.remove(["wn-state-" + id, "wn-map-" + id])).catch(() => {});
});
