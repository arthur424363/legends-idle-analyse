// Lit les pages publiques du wiki officiel et écrit data.json (champions, arbres, objets, zones).
// Les icônes viennent de Data Dragon, le catalogue public de Riot Games.
// Usage : node maj-donnees.mjs   (Node 20 ou plus, aucune dépendance)
import { readFile, writeFile } from "node:fs/promises";
import { fauna, root, summit, combo, talent, champion, classes, itemStats, monsters } from "./effets.mjs";

const WIKI = "https://wiki.legendsidle.lol/fr";
const OUT = new URL("./data.json", import.meta.url);
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function page(path) {
  for (let n = 1; ; n++) {
    try {
      const r = await fetch(WIKI + path, { signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw Error("HTTP " + r.status);
      return await r.text();
    } catch (e) {
      if (n === 3) throw Error(`${path} : ${e.message}`);
      await sleep(1500 * n);
    }
  }
}
// Trois pages à la fois au maximum, pour ne pas charger le wiki.
async function pages(paths) {
  const out = {}, todo = [...paths];
  await Promise.all([1, 2, 3].map(async () => { for (let p; (p = todo.shift()); ) { out[p] = await page(p); await sleep(150); } }));
  return out;
}
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const text = h => h.replace(/<[^>]+>/g, "").replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, x, d, n) => x ? String.fromCodePoint(parseInt(x, 16)) : d ? String.fromCodePoint(+d) : ENT[n] ?? m).replace(/[\s\u00a0\u202f]+/g, " ").trim();
const num = s => +s.replace(/[^\d,]/g, "").replace(",", ".");
const need = (ok, msg) => { if (!ok) throw Error("Le wiki a changé de forme : " + msg); };
const slugs = (h, dir) => [...new Set([...h.matchAll(new RegExp(`href="/fr/${dir}/([\\w-]+)"`, "g"))].map(m => m[1]))];

const base = await pages(["/itens", "/arvores", "/zonas"]);

// Objets : l'image porte l'identifiant utilisé par le jeu.
const items = {}, bySlug = {};
for (const m of base["/itens"].matchAll(/<tr id="item-([\w-]+)"[\s\S]*?\/static\/itens\/([\w-]+)\.png[\s\S]*?<a [^>]*>([\s\S]*?)<\/a>/g)) { items[m[2]] = text(m[3]); bySlug[m[1]] = m[2]; }
need(Object.keys(items).length > 150, "liste des objets");

const ids = slugs(base["/arvores"], "arvores"), zoneSlugs = slugs(base["/zonas"], "zonas");
need(ids.length >= 19, "liste des champions"); need(zoneSlugs.length >= 18, "liste des zones");
const all = await pages(["/formulas/dano", ...ids.map(i => "/arvores/" + i), ...ids.map(i => "/campeoes/" + i), ...zoneSlugs.map(z => "/zonas/" + z)]);

const champs = {}, mult = classes(all["/formulas/dano"]), stats = itemStats(base["/itens"]); let read = 0, missed = 0;
need(Object.keys(stats).length > 150, "attributs des objets"); need(Object.values(stats).filter(s => s.boots).length > 8, "bottes");
for (const id of ids) {
  const h = all["/arvores/" + id], paths = [];
  for (const k of ["x", "y", "z"]) {
    const start = h.search(new RegExp(`<tr id="${k}1"`)); need(start > 0, `arbre de ${id}`);
    const h2 = h.lastIndexOf("<h2", start), endH2 = h.indexOf("<h2", start), sec = h.slice(h2, endH2 < 0 ? undefined : endH2);
    const set = sec.match(/Un ensemble qui se marie\s*:([\s\S]*?)<\/p>/);
    const talents = []; let gate = 0;
    for (const m of sec.matchAll(/<tr><th class="grupo"[^>]*>([\s\S]*?)<\/th><\/tr>|<tr id="[xyz](\d+)">([\s\S]*?)<\/tr>/g)) {
      if (m[1] !== undefined) { gate = +(text(m[1]).match(/avec (\d+) points/)?.[1] ?? 0); continue; }
      const small = text(m[3].match(/<small>([\s\S]*?)<\/small>/)[1]), lv = +small.match(/(\d+) niveaux/)[1], pts = small.match(/(\d+) et (\d+) points/) ;
      const ex = m[3].match(/class="facanha"[^>]*>([\s\S]*?)<\/p>/);
      talents[+m[2] - 1] = [text(m[3].match(/<b>([\s\S]*?)<\/b>/)[1]), lv, pts ? [+pts[1], +pts[2]] : +small.match(/(\d+) points/)[1], gate, ex ? text(ex[1]).replace(/^Exploit\s*:\s*/, "") : "", small.match(/^(Passif|[QWER])\b/)?.[1].replace("Passif", "P") ?? "", slugsIn(m[3])];
      // Effets chiffrés du talent, pour le calcul de dégâts.
      const fx = talent([...m[3].matchAll(/<p>([\s\S]*?)<\/p>/g)].map(p => text(p[1])).filter(t => !/Puissance du sommet/.test(t))); talents[+m[2] - 1].push(fx.fx, fx.miss); { const p = summit([...m[3].matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map(p => text(p[1]))); if (p) talents[+m[2] - 1].push(p); } read += fx.fx.length; missed += fx.miss;
    }
    need(talents.length === 17 && !talents.includes(undefined), `talents de ${id}`);
    const gear = set ? slugsIn(set[1]) : []; need(gear.length >= 3, `objets conseillés de ${id}`);
    paths.push({ name: text(sec.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)[1]), gear, talents });
  }
  champs[id] = { name: text(h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]).replace(/^Arbre (de |d['’])/, ""), paths, ...champion(all["/campeoes/" + id], h) };
  champs[id].root = root(h); need(champs[id].root, `racine de ${id}`);
  // Combinaisons : gratuites, actives quand leurs deux talents sont au dernier niveau.
  const ci = h.indexOf('id="combinacoes"'), cu = ci < 0 ? "" : h.slice(ci, h.indexOf("</ul>", ci));
  champs[id].combos = [...cu.matchAll(/<li id="[\w-]+"><strong[^>]*>([\s\S]*?)<\/strong> \(([\s\S]*?)\)\s*:\s*([\s\S]*?)<\/li>/g)].map(m => {
    const c = combo(text(m[3])); return [text(m[1]), [...m[2].matchAll(/#([xyz]\d+)/g)].map(x => x[1]), c.fx, c.miss];
  }).filter(c => c[1].length === 2);
  champs[id].mult = mult[champs[id].name]; need(champs[id].mult && champs[id].base.hp && champs[id].spells.R, `fiche de ${id}`);
}
function slugsIn(h) { return slugs(h, "itens").map(s => bySlug[s]).filter(Boolean); }

need(Object.values(champs).reduce((s, c) => s + c.combos.length, 0) >= ids.length * 3, "combinaisons");
const zones = [], pace = {};
for (const z of zoneSlugs) {
  const row = base["/zonas"].match(new RegExp(`<tr id="${z}">([\\s\\S]*?)</tr>`))?.[1]; need(row, "zone " + z);
  const c = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => text(m[1])), lv = c[2].match(/(\d+)\D+(\d+)/), h = all["/zonas/" + z];
  const id = h.match(/junk-([a-z-]+)-\d/)?.[1]; need(id && !zones.some(q => q.id === id), "identifiant de la zone " + z);
  // Éliminations par famille de monstres (0 sur les voies), puis XP et or d'une élimination moyenne au début et à la fin de la zone.
  const fam = +(text(h).match(/Une famille rapporte (\d+) éliminations/)?.[1] ?? 0), pay = {}, tab = h.slice(h.lastIndexOf("Rythme</th>"));
  for (const m of tab.matchAll(/href="\/fr\/campeoes\/([\w-]+)"[\s\S]*?<\/tr>/g)) { const v = [...m[0].matchAll(/<td class="n">([^<]+)<\/td>/g)].map(x => num(text(x[1]))); if (v.length >= 5) (pay[m[1]] ??= []).push(v.slice(1, 5)); }
  need(Object.values(pay).filter(p => p.length === 2).length >= ids.length, "gains de la zone " + z);
  const zone = { id, name: c[0], fam, pay, min: +lv[1], max: +lv[2], open: num(c[3]), mob: monsters(h, +lv[1], +lv[2]), ...fauna(h, +lv[1], +lv[2], fam), loot: c[5].match(/\d+/g).map(Number).slice(-2) };
  if (!fam) { zone.lane = 1; zone.fam = +zone.m.reduce((n, m) => n + m[7], 0).toFixed(3); need(zone.fam > 6 && zone.fam < 7, "vagues de " + z); }
  need(!fam || (zone.nf > 5 && zone.re > 10), "renaissance de la zone " + z);
  zones.push(zone);
  // Rythme : plus il est bas, plus le champion élimine vite (le jeu compense l'XP et l'or).
  const t = h.slice(h.lastIndexOf("Rythme</th>"));
  for (const m of t.matchAll(/href="\/fr\/campeoes\/([\w-]+)"[\s\S]*?<td class="n">([\d,]+)<\/td>/g)) (pace[m[1]] ??= []).push([zone.min, 1 / num(m[2])]);
}
const phase = m => m < 50 ? "early" : m < 240 ? "mid" : "late";
for (const p of ["early", "mid", "late"]) {
  const avg = Object.fromEntries(ids.map(i => { const a = (pace[i] ?? []).filter(x => phase(x[0]) === p).map(x => x[1]); return [i, a.reduce((s, x) => s + x, 0) / a.length]; }));
  const max = Math.max(...Object.values(avg)); need(isFinite(max), "rythme des champions");
  for (const i of ids) (champs[i].speed ??= {})[p] = Math.round(avg[i] / max * 100);
}

const old = await readFile(OUT, "utf8").then(JSON.parse).catch(() => null);

// Icônes : on cherche chaque objet dans la version actuelle de League of Legends, puis dans d'anciennes versions.
const DD = "https://ddragon.leagueoflegends.com/", dd = async p => (await fetch(DD + p, { signal: AbortSignal.timeout(30000) })).json();
const slug = s => s.normalize("NFKD").replace(/[\u0300-\u036f'’.]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
let icons = old?.icons ?? {};
try {
  const versions = [(await dd("api/versions.json"))[0], "14.10.1", "13.10.1", "11.10.1", "10.10.1"];
  const [list, ...sets] = await Promise.all([dd(`cdn/${versions[0]}/data/en_US/champion.json`), ...versions.map(v => dd(`cdn/${v}/data/en_US/item.json`))]);
  const found = {};
  sets.forEach((s, i) => Object.entries(s.data).sort((a, b) => a[0] - b[0]).forEach(([id, x]) => { const k = slug(x.name.replace(/<[^>]+>/g, "")); if (items[k]) found[k] ??= `${versions[i]}/img/item/${id}`; }));
  for (const c of Object.values(list.data)) if (champs[slug(c.name)]) found["@" + slug(c.name)] = `${versions[0]}/img/champion/${c.id}`;
  icons = found;
} catch (e) { console.warn("Icônes non mises à jour :", e.message); }
const data = { items, stats, champs, zones, icons };
const same = old && JSON.stringify({ items: old.items, stats: old.stats, champs: old.champs, zones: old.zones, icons: old.icons }) === JSON.stringify(data);
const json = JSON.stringify({ checked: new Date().toISOString(), changed: same ? old.changed : new Date().toISOString(), source: WIKI, ...data });
await writeFile(OUT, json);
// La page contient aussi une copie, pour marcher hors ligne après téléchargement.
const PAGE = new URL("./index.html", import.meta.url), html = await readFile(PAGE, "utf8");
const ready = await readFile(new URL("./builds.json", import.meta.url), "utf8").catch(() => "{}");
const next = html.replace(/(<script type="application\/json" id="tout">)[\s\S]*?(<\/script>)/, (_, a, b) => a + ready.replace(/</g, "\\u003c") + b).replace(/(<script type="application\/json" id="game">)[\s\S]*?(<\/script>)/, (_, a, b) => a + json.replace(/</g, "\\u003c") + b);
need(next.includes('"champs"'), "page index.html"); await writeFile(PAGE, next);
console.log(`${ids.length} champions, ${zones.length} zones, ${Object.keys(items).length} objets, ${Math.round(read / (read + missed) * 100)} % des effets lus – ${same ? "rien de nouveau" : "données mises à jour"}`);
