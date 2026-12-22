/* Web Node — esplorazione del sito.
   Completa la mappa leggendo robots.txt, sitemap, home e pagine di sezione dello
   stesso sito. Le richieste partono dal browser verso il sito aperto e da nessun'altra
   parte; sono senza cookie, quindi le aree riservate non vengono lette. */
(function (root) {
  "use strict";

  const PAGES = 40, TOGETHER = 4, TIME = 15000, SIZE = 4e6;
  const RISKY = /(^|[\/?&=_-])(log-?(in|out)|sign-?(in|out|up)|accedi|esci|registrati|cart|carrello|checkout|delete|remove|unsubscribe|disiscriviti|wp-admin|download)([\/?&=_.-]|$)/i;

  async function get(url, types) {
    try {
      const r = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(9000), headers: { Accept: types } });
      if (!r.ok || new URL(r.url).origin !== location.origin) return null;
      if (Number(r.headers.get("content-length")) > SIZE) return null;
      const type = r.headers.get("content-type") || "", bytes = await r.arrayBuffer();
      if (bytes.byteLength > SIZE) return null;
      // Molti siti pubblici datati non sono in UTF-8.
      let charset = /charset=["']?([\w-]+)/i.exec(type)?.[1];
      if (!charset) charset = /<meta[^>]+charset=["']?([\w-]+)/i.exec(new TextDecoder("latin1").decode(bytes.slice(0, 2048)))?.[1];
      let text;
      try { text = new TextDecoder(charset || "utf-8").decode(bytes); } catch { text = new TextDecoder().decode(bytes); }
      return { url: r.url, type, text };
    } catch { return null; }
  }

  class Scanner {
    constructor(map, { onHome, onChange, alive }) {
      this.onHome = onHome;
      this.map = map;
      this.onChange = onChange;
      this.alive = alive;
      this.reading = new Set();
      this.robots = null;
      this.done = false;
    }

    async page(url) {
      const r = await get(url, "text/html");
      if (!r || !/html/i.test(r.type)) return null;
      const doc = new DOMParser().parseFromString(r.text, "text/html");
      return root.WebNodeReader.read(doc, r.url);
    }

    // Regole del robots.txt, lette una volta sola e prima di ogni altra pagina.
    rules() {
      this.asked ??= get(location.origin + "/robots.txt", "text/plain").then((r) => { this.robots = root.WebNodeSitemap.parseRobots(r?.text); });
      return this.asked;
    }

    readable(node) {
      if (!node?.url || node.outer || node.read || this.reading.has(node.id)) return false;
      const u = new URL(node.url);
      return u.origin === location.origin && !RISKY.test(u.pathname + u.search) && (!this.robots || this.robots.allowed(u.pathname + u.search));
    }

    // Legge una pagina e ne aggiunge i collegamenti alla mappa.
    async read(id) {
      await this.rules();
      const node = this.map.get(id);
      if (!this.readable(node)) return false;
      this.reading.add(id);
      const before = this.map.nodes.size;
      const page = await this.page(node.url);
      this.reading.delete(id);
      node.read = true;
      if (!page || !this.alive()) return false;
      // Un rinvio verso un'altra pagina non deve spostare questa.
      const landed = root.WebNodeMap.parse(page.url).key === root.WebNodeMap.parse(node.url).key;
      // Le applicazioni a pagina singola rispondono con una pagina vuota: non dice nulla.
      if (!landed || !page.size) return false;
      this.map.addPage(page);
      return this.map.nodes.size > before;
    }

    async run() {
      const start = Date.now(), origin = location.origin;
      const text = async (u) => (await get(u, "text/plain,application/xml,text/xml"))?.text || null;
      await this.rules();
      const keep = (u) => { const p = root.WebNodeMap.parse(u); return !!p && p.host === location.host.replace(/^www\./, "") && this.map.speaks(p) && !/\.(pdf|xml|jpe?g|png)$/i.test(u) && !/\/(tag|author|feed|page\/\d+)(\/|$)/i.test(u); };
      const urls = root.WebNodeSitemap.discover(origin, this.robots, text, keep);
      if (!this.map.home.read) {
        await this.read("home");
        if (!this.alive()) return;
        this.onHome();
      }
      this.onChange();
      // La sitemap arriva dopo i menu: i nomi e i posti dati dal sito hanno la precedenza.
      this.map.addSitemap(await urls);
      if (!this.alive()) return;
      this.onChange();

      let left = PAGES;
      for (const depth of [1, 2]) {
        const queue = [];
        for (const n of this.map.nodes.values()) if (this.map.path(n.id).length - 1 === depth && (depth === 1 || n.rank >= root.WebNodeMap.RANK.crumb) && this.readable(n)) queue.push(n);
        // Prima le pagine di cui non si conosce ancora nessun figlio.
        queue.sort((a, b) => b.rank - a.rank || a.kids.length - b.kids.length);
        const work = async () => {
          while (queue.length && left > 0 && this.alive() && Date.now() - start < TIME) { left--; await this.read(queue.shift().id); }
        };
        await Promise.all(Array.from({ length: TOGETHER }, work));
        if (!this.alive()) return;
        this.onChange();
      }
      this.done = true;
      this.onChange();
    }
  }

  root.WebNodeScanner = Scanner;
})(window);
