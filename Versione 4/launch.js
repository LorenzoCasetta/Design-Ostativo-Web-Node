/* Web Node — avvio dall'icona del browser. */
(async () => {
  const status = document.getElementById("status");
  const notice = setTimeout(() => { status.textContent = "Il sito sta impiegando più tempo del previsto. Attendi oppure aggiorna la pagina e riapri Web Node."; }, 8000);
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !/^https?:/.test(tab.url || "")) throw Error("Apri una pagina web.");
    const [{ documentId }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["collector.js", "sitemap.js", "hierarchy.js", "scanner.js", "engine.js", "ui.js", "content-ui.js"] });
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id, documentIds: [documentId] }, func: () => (window.__webNode?.host.isConnected ? window.__webNode.getState() : null) });
    if (!result) throw Error("Impossibile creare Web Node nella pagina.");
    await chrome.storage.session.set({ ["wn-state-" + tab.id]: result });
    window.close();
  } catch (e) { status.textContent = e.message; } finally { clearTimeout(notice); }
})();
