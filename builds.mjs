// Construit d'avance le meilleur build de chaque champion, depuis zéro. Lancé par GitHub Actions quand les données ou le moteur changent.
// Usage : node builds.mjs <part> <parts>   écrit builds-<part>.json    |    node builds.mjs fusion <dossier>   écrit builds.json
import { readFile, writeFile, readdir } from "node:fs/promises";
import vm from "node:vm";
import { createHash } from "node:crypto";
const src = await readFile(new URL("./moteur.js", import.meta.url), "utf8").then(t => t.replace(/\r/g, "")), raw = JSON.parse(await readFile(new URL("./data.json", import.meta.url), "utf8"));
// La clé ne dépend que de ce qui change un résultat.
export const key = createHash("sha256").update(src).update(JSON.stringify(["styles", raw.items, raw.stats, raw.champs, raw.zones])).digest("hex").slice(0, 16);
const LV = [30, 45, 60, 80, 100, 120, 140, 160, 185, 220, 260, 300, 350, 400, 450, 500];
const [a, b] = process.argv.slice(2);
if (a === "cle") { const old = await readFile(new URL("./builds.json", import.meta.url), "utf8").then(JSON.parse).catch(() => ({})); console.log(old.key === key ? "a-jour" : "a-refaire"); }
else if (a === "fusion") {
  const out = {}; let pire = 0; for (const f of (await readdir(b, { recursive: true })).filter(f => /builds-\d+\.json$/.test(f))) { const x = JSON.parse(await readFile(b + "/" + f, "utf8")); if (x.key !== key) throw Error("part périmée " + f); Object.assign(out, x.b); pire = Math.max(pire, x.pire); }
  const want = Object.keys(raw.champs).length * LV.length * 2; if (Object.keys(out).length !== want) throw Error(`${Object.keys(out).length} builds au lieu de ${want}`);
  // Styles en écriture courte : numéros d’objets, puis talents.
  const o = []; for (const k in out) { const s = out[k].s; if (!s || Object.keys(s).length < (+k.split("|")[1] < 60 ? 4 : 5)) throw Error("styles manquants " + k); for (const y in s) s[y] = s[y].i.map(i => o.includes(i) ? o.indexOf(i) : o.push(i) - 1).join(".") + "|" + Object.entries(s[y].t).map(([t, v]) => t + "." + v).join(","); }
  await writeFile(new URL("./builds.json", import.meta.url), JSON.stringify({ key, pire, o, b: out })); console.log(want, "builds réunis");
} else {
  const x = { performance, console }; vm.createContext(x); x.RAW = JSON.stringify(raw);
  vm.runInContext("var GAME=JSON.parse(RAW);" + src + ";this.A={bestBuild,bestMix,buildItem,simulate,runAll,inZone,jungle,isBoots,legal,spent,prod,worth,STYLES,STYN,styleOf,inStyle,buildPool};this.perf=p=>{PERF=p}", x);
  const { A } = x, G = x.GAME, jobs = []; for (const id of Object.keys(G.champs)) for (const L of LV) for (const p of [0, 1]) if (!process.env.SEUL || process.env.SEUL === `${id}|${L}|${p}`) jobs.push([id, L, p]);
  const mine = jobs.filter((_, i) => i % +b === +a), out = {}, t0 = Date.now(); let worst = 0;
  for (const [id, L, p] of mine) {
    x.perf(p); const C = G.champs[id], open = A.jungle(L);
    // Zone : essai rapide d'un build moyen partout, puis vraie recherche dans la meilleure.
    const quick = C.paths[0].gear.filter(k => G.stats[k] && G.stats[k].band <= L).map(k => A.buildItem(k, L, p));
    const cand = open.map(z => [z, A.inZone(z, () => A.prod(A.bestMix(id, L, quick).r))]).sort((u, v) => v[1] - u[1]);
    // Les deux meilleures zones de l’essai rapide sont vraiment cherchées si elles sont proches.
    let z = null, r = null; for (const [q, v] of cand.slice(0, 2)) { if (z && v < cand[0][1] * .7) break; const n = A.inZone(q, () => A.runAll(A.bestBuild(id, L, { perf: p, shakes: 8 }))); if (!r || A.prod(n.r) > A.prod(r.r)) { r = n; z = q; } }
    // Le meilleur build de chaque style, dans la même zone. S’il bat le build libre, il prend sa place.
    const s = {}; for (const y in A.STYLES) { if (A.buildPool(L).filter(i => A.inStyle(i, y)).length < A.STYN) continue; const n = A.inZone(z, () => A.runAll(A.bestBuild(id, L, { perf: p, shakes: 1, sty: y }))); if (A.styleOf(n.ids) === "" || n.ids.length !== 7 || !A.legal(C, n.pts) || A.spent(C, n.pts) > L) throw Error(`${id} ${L} ${p} : style ${y}`); s[y] = { i: n.ids, t: n.pts }; if (A.worth(n.r, 1) > A.worth(r.r, 1)) r = n; }
    const err = []; if (new Set(r.ids).size !== r.ids.length) err.push("doublon"); if (r.ids.length !== 7 || r.ids.filter(A.isBoots).length !== 1) err.push("emplacements"); if (!A.legal(C, r.pts) || A.spent(C, r.pts) > L) err.push("arbre"); if (r.ids.some(k => G.stats[k].band > L)) err.push("palier"); if (!(r.r.kph > 0)) err.push("résultat");
    if (err.length) throw Error(`${id} ${L} ${p} : ${err}`);
    out[`${id}|${L}|${p}`] = { z: z.id, i: r.ids, t: r.pts, g: r.gem, k: Math.round(r.r.kph), s };
    console.log(id, L, p ? "parfait" : "courant", z.id, Math.round(r.r.kph), "élim/h", r.ids.map(k => G.items[k]).join(", "), Math.round((Date.now() - t0) / 1000) + "s");
  }
  // Contrôle : une recherche avec d'autres secousses ne doit pas trouver nettement mieux.
  for (const [id, L, p] of mine.filter((_, i) => i % 12 === 5)) { x.perf(p); const o = out[`${id}|${L}|${p}`], z = G.zones.find(q => q.id === o.z), r = A.inZone(z, () => A.runAll(A.bestBuild(id, L, { perf: p, shakes: 24, salt: 1 }))), g = r.r.kph / o.k - 1; worst = Math.max(worst, g); console.log("CONTROLE", id, L, p, (g * 100).toFixed(1) + " %"); if (g > .002) out[`${id}|${L}|${p}`] = { ...o, z: z.id, i: r.ids, t: r.pts, g: r.gem, k: Math.round(r.r.kph) }; }
  console.log("PIRE ECART", (worst * 100).toFixed(1) + " %"); await writeFile(`builds-${a}.json`, JSON.stringify({ key, pire: +worst.toFixed(4), b: out }));
}
