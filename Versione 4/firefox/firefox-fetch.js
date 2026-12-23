/* Web Node per Firefox — letture del sito.
   Prova dalla pagina; se il sito lo vieta, chiede la stessa lettura al background. */
(() => {
  "use strict";
  if (globalThis.__webNodeFetch) return;
  const direct = window.fetch.bind(window);
  globalThis.__webNodeFetch = true;
  globalThis.fetch = async (url, options = {}) => {
    try { return await direct(url, options); } catch (error) {
      if (options.signal?.aborted) throw error;
      const r = await chrome.runtime.sendMessage({ kind: "wn-read", url: String(url), accept: options.headers?.Accept });
      if (!r) throw error;
      return { ok: r.ok, url: r.url, headers: new Headers({ "content-type": r.type }), arrayBuffer: async () => r.bytes };
    }
  };
})();
