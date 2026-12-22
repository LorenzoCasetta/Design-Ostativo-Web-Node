/* Web Node — sitemap e robots.txt.
   Trova la sitemap dichiarata dal sito e ne restituisce gli indirizzi; dal
   robots.txt ricava anche quali pagine il sito chiede di non leggere.
   Nessuna dipendenza dal DOM. */
(function (root) {
  "use strict";

  const LIMITS = { files: 8, urls: 3000 };

  function locs(xml) {
    const out = [], re = /<loc\b[^>]*>([\s\S]*?)<\/loc>/gi;
    let m;
    while ((m = re.exec(xml)) && out.length < 20000) {
      const v = m[1].replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").trim();
      if (/^https?:/i.test(v)) out.push(v);
    }
    return out;
  }

  function parseRobots(txt) {
    const sitemaps = [], rules = [];
    let mine = false, naming = false;
    for (const raw of String(txt || "").split(/\r?\n/)) {
      const m = /^\s*([\w-]+)\s*:\s*(.*?)\s*(#.*)?$/.exec(raw);
      if (!m) continue;
      const key = m[1].toLowerCase(), value = m[2];
      if (key === "sitemap") sitemaps.push(value);
      else if (key === "user-agent") { if (!naming) mine = false; naming = true; if (value === "*") mine = true; }
      else {
        naming = false;
        if (mine && value && (key === "disallow" || key === "allow")) {
          const re = new RegExp("^" + value.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\$(?!$)/g, "\\$"));
          rules.push({ allow: key === "allow", length: value.length, re });
        }
      }
    }
    function allowed(path) {
      let best = null;
      for (const r of rules) if (r.re.test(path) && (!best || r.length > best.length || (r.length === best.length && r.allow))) best = r;
      return !best || best.allow;
    }
    return { sitemaps, allowed };
  }

  /* fetchText: (url) => Promise<string|null>. keep: filtra gli indirizzi utili. */
  async function discover(origin, robots, fetchText, keep) {
    const declared = robots.sitemaps.filter((u) => u.startsWith(origin + "/"));
    const starts = declared.length ? declared : ["/sitemap.xml", "/sitemap_index.xml", "/wp-sitemap.xml"].map((p) => origin + p);
    const seen = new Set(), urls = [];
    let files = 0;
    for (const start of starts) {
      const queue = [start];
      while (queue.length && files < LIMITS.files && urls.length < LIMITS.urls) {
        const u = queue.shift();
        if (seen.has(u)) continue;
        seen.add(u);
        const xml = await fetchText(u);
        if (!xml || !/<(urlset|sitemapindex)[\s>]/i.test(xml)) continue;
        files++;
        const found = locs(xml);
        if (/<sitemapindex[\s>]/i.test(xml)) {
          const useful = found.filter((x) => x.startsWith(origin + "/") && !/(image|video|author|tag)[^/]*\.xml/i.test(x));
          // Prima le pagine, poi il resto (articoli, prodotti…).
          useful.sort((a, b) => /pag(e|ina|ine)/i.test(b) - /pag(e|ina|ine)/i.test(a));
          queue.unshift(...useful);
        } else {
          for (const x of found) { if (urls.length >= LIMITS.urls) break; if (keep(x)) urls.push(x); }
        }
      }
      if (!declared.length && urls.length) break;
    }
    return urls;
  }

  root.WebNodeSitemap = { discover, parseRobots, locs };
})(typeof window !== "undefined" ? window : this);
