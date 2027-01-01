// Convertit les effets écrits du wiki en nombres utilisables par le calcul de dégâts.
// Seules les valeurs sont gardées, pas les textes.
const N = s => +s.replace(/\s/g, "").replace(",", ".");
const Q = "(\\d+(?: \\d{3})*(?:,\\d+)?)";                 // nombre français
const X = "(?:du |le |de |l[’']|avec |la |les )*([QWER])";
const SRC = [[/^PV max de la cible|^PV max du monstre|^PV du monstre/, "TH"], [/^PV manquants de la cible/, "TM"], [/^PV actuels de la cible/, "TC"], [/^PV manquants/, "MM"], [/^PV bonus/, "HB"], [/^PV max/, "H"], [/^AD bonus/, "AB"], [/^AD de base/, "A0"], [/^AD/, "A"], [/^AP/, "P"], [/^[Aa]rmure bonus/, "R"], [/^[Aa]rmure/, "R"], [/^[Rr]ésistance magique|^RM/, "M"], [/^mana max/, "N"], [/^bouclier|^ton bouclier/, "S"], [/^soin/, "L"], [/^létalité/i, "E"]];
export function value(s) {
  const v = {}; let ok = false;
  for (const m of s.matchAll(new RegExp(Q + " % (?:de l[’']|des |d[’']|du |de la |de ton |de )?([A-Za-zÀ-ÿ][^+;,]*)", "g"))) {
    const k = SRC.find(([r]) => r.test(m[2].trim())); if (k) { v[k[1]] = (v[k[1]] ?? 0) + N(m[1]) / 100; ok = true; }
  }
  return ok ? v : null;
}
// Nombre moyen de monstres touchés dans un groupe de trois.
function area(s) {
  let m;
  if ((m = s.match(/(?:aux|sur les|à|sur) (\d+) (autres )?monstres/))) return Math.min(+m[1], m[2] ? 1.2 : 2.2);
  if (/au monstre le plus proche/.test(s)) return 1;
  if ((m = s.match(/jusqu[’']à ([\d,]+) cases/))) { const r = N(m[1]); return r <= 1.3 ? 1.3 : r <= 1.9 ? 1.6 : r <= 2.5 ? 1.9 : 2.2; }
  if (/éventail|ligne|trajet|en croix|cône|anneau|transversale/.test(s)) return 1.7;
  return 1;
}
const TYPE = { physiques: "p", magiques: "m", bruts: "t", adaptatifs: "a" };
const COND = [[/ralentie, immobilisée/, () => ["cc"]], [/ralentie/, () => ["slow"]], [/immobilisée|étourdie/, () => ["cc"]], [/élite ou un boss|boss/, () => ["elite"]], [new RegExp(`cible a moins de ${Q} % de ses PV`), m => ["low", N(m[1])]], [new RegExp(`cible a plus de ${Q} % de ses PV`), m => ["high", N(m[1])]], [/tu as un bouclier/, () => ["shield"]], [new RegExp(`utilisé ${X} au cours des ${Q}`), m => ["used", m[1], N(m[2])]], [/cases au plus/, () => ["near"]], [/marqu/, () => ["mark"]], [/dégâts sur la durée/, () => ["dot"]], [new RegExp(`tu as plus de ${Q} % de tes PV`), () => ["myhigh"]], [new RegExp(`tu as moins de ${Q} % de tes PV`), () => ["mylow"]]];
const cond = s => { if (!s) return undefined; for (const [r, f] of COND) { const m = s.match(r); if (m) return f(m); } return ["other"]; };
const STAT = [[/^Dégâts d[’']attaque/, "ad"], [/^Puissance(?! du)/, "ap"], [/^PV max/, "hp"], [/^Armure/, "ar"], [/^Résistance magique/, "mr"], [/^Mana max/, "mn"], [/^Vitesse d[’']attaque/, "as"], [/^Chances? de coup critique/, "cr"], [/^Dégâts critiques/, "cd"], [/^Accélération de compétence/, "ah"], [new RegExp(`^Accélération ${X}`), "ah"], [new RegExp(`^Délai de récupération ${X}`), "cx"], [/^Délai de récupération des effets d[’']objets/, "ci"], [new RegExp(`^Dégâts (?:du|avec(?: le)?) ([QWER])\\b`), "d"], [/^Dégâts des attaques de base/, "dA"], [/^Dégâts avec effets d[’']objets/, "dI"], [/^Dégâts (?:avec |des )(?:des |les )?compétences/, "dS"], [/^Dégâts sur la durée/, "dt"], [/^(?:Tous les dégâts|Dégâts infligés)(?! sur la durée)/, "dd"], [/^Dégâts subis/, "dr"], [/^Pénétration d[’']armure/, "pa"], [/^Pénétration magique/, "pm"], [/^Vol de vie/, "ls"], [/^Omnivampirisme/, "ov"], [/^Létalité/, "le"], [/^Vitesse de déplacement/, "ms"], [/^Ténacité/, "tn"], [/^Portée d[’']attaque/, "rg"], [/^Soins reçus/, "hl"], [/^Régénération/, "rg"]];
function stat(s) {
  for (const [r, k] of STAT) {
    const m = s.match(r); if (!m) continue;
    const v = s.slice(m[0].length).match(new RegExp(`^ ([+−-])\\s*${Q}( %)?`)); if (!v) return null;
    return { k: "stat", s: k, x: m[1], v: (v[1] === "+" ? 1 : -1) * N(v[2]) / (v[3] ? 100 : 1), flat: v[3] ? undefined : 1 };
  }
  return null;
}
function effect(s) {
  s = s.trim().replace(/^le tout |^tout cela /, ""); let m;
  const times = +(s.match(/, (\d+) fois(?: \(|$|,)/)?.[1] ?? 1);
  if ((m = s.match(/^brûle ?: (?:inflige )?(.+?) en dégâts (\S+) (?:en|sur|pendant) ([\d,]+) s(.*)/)) || (m = s.match(/^(?:fait saigner|saigne) ?: (?:inflige )?(.+?) en dégâts (\S+) (?:en|sur|pendant) ([\d,]+) s(.*)/))) { const v = value(m[1]); return v && { k: "burn", v, t: TYPE[m[2]], T: N(m[3]), n: area(m[4]) }; }
  if ((m = s.match(/^inflige (.+?) en dégâts (physiques|magiques|bruts|adaptatifs)(.*)/))) { const v = value(m[1]); return v && { k: "dmg", v, t: TYPE[m[2]], n: area(m[3]), r: times > 1 ? times : undefined }; }
  if ((m = s.match(new RegExp(`^applique ${Q} % des effets à l[’']impact des objets(.*)`)))) return { k: "hit", p: N(m[1]) / 100, n: area(m[2]), r: times > 1 ? times : undefined };
  if (/^compte comme une compétence qui touche/.test(s)) return { k: "proc", n: area(s) };
  if ((m = s.match(new RegExp(`^les prochains dégâts (?:des (attaques de base)|du ([QWER])) dans les ${Q} s sont augmentés de ${Q} %`)))) return { k: "next", x: m[2] ?? "A", T: N(m[3]), p: N(m[4]) / 100 };
  if ((m = s.match(new RegExp(`^le délai de récupération (?:restant )?du ([QWER]) baisse de ${Q} (s|%)`))) || (m = s.match(new RegExp(`^le délai de récupération des (compétences) baisse de ${Q} (s|%)`)))) return { k: "cdr", x: m[1] === "compétences" ? "*" : m[1], v: N(m[2]) / (m[3] === "%" ? 100 : 1), pct: m[3] === "%" ? 1 : undefined };
  if ((m = s.match(/^donne un bouclier de (.+?)(?: pendant|$)/))) return { k: "shield", v: value(m[1]) ?? {} };
  if ((m = s.match(/^soigne (.+)/))) return { k: "heal", v: value(m[1]) ?? {} };
  if (/^la prochaine attaque de base part aussitôt/.test(s)) return { k: "atk" };
  if ((m = s.match(new RegExp(`^(?:réduit|retire) (?:l[’'](Armure)(?: et la (Résistance magique))?|la (Résistance magique)) de ${Q} %(?: pendant ${Q} s)?(?:, jusqu[’']à (\\d+) cumuls)?`)))) return { k: "shred", a: m[1] ? N(m[4]) / 100 : 0, m: m[2] || m[3] ? N(m[4]) / 100 : 0, T: m[5] ? N(m[5]) : 5, st: +(m[6] ?? 1) };
  if ((m = s.match(new RegExp(`^retire ${Q} % (?:d[’']|de l[’'])[Aa]rmure( et de (?:la )?[Rr]ésistance magique)?(?: pendant ${Q} s)?(?:, jusqu[’']à (\\d+) cumuls)?`)))) return { k: "shred", a: N(m[1]) / 100, m: m[2] ? N(m[1]) / 100 : 0, T: m[3] ? N(m[3]) : 5, st: +(m[4] ?? 1) };
  if ((m = s.match(new RegExp(`^la cible subit ${Q} % (?:de dégâts en plus|de tes dégâts en plus)[^,]*?(?:pendant ${Q} s)?(?:, jusqu[’']à (\\d+) cumuls)?`)))) return { k: "buff", s: "dd", v: N(m[1]) / 100, T: m[2] ? N(m[2]) : 5, st: +(m[3] ?? 1) };
  if ((m = s.match(new RegExp(`^exécute la cible en dessous de ${Q} %`)))) return { k: "exec", p: N(m[1]) / 100 };
  if (/^(attire|ralentit|projette|immobilise|étourdit|enracine|repousse|gèle)/.test(s)) return { k: "cc" };
  if (/^(rend|laisse une marque|consomme|coûte|aucun dégât|purge|dissipe|provoque|réinitialise)/.test(s)) return { k: "nil" };
  const st = stat(s);
  if (st) {
    const T = s.match(new RegExp(`pendant ${Q} s`)), K = s.match(/jusqu[’']à (\d+) cumuls/), end = /fin de la chasse/.test(s);
    return T || K || end ? { ...st, k: "buff", T: end ? 1e6 : T ? N(T[1]) : 5, st: +(K?.[1] ?? 1) } : st;
  }
  return null;
}
const TRIG = [[/^Quand une attaque ou une compétence touche/, "AS"], [/^Quand une attaque de base touche/, "A"], [/^Quand (?:tu utilises une compétence|une compétence est utilisée)/, "U"], [/^Quand une compétence touche/, "S"], [/^(?:Quand|En) (?:tu utilises|utilisant) (?:le |l[’'])?([QWER])\b/, "u"], [/^Quand (?:le |la )?([QWER]) touche/, "h"], [/^Quand tu infliges un coup critique/, "C"], [/^En tuant (?:un monstre )?avec (?:le )?([QWER])\b/, "kx"], [/^En tuant (?:un monstre )?avec des compétences/, "ks"], [/^En tuant (?:un monstre )?avec des attaques/, "ka"], [/^En tuant (?:un monstre|une élite|un boss)/, "K"], [/^Quand tu subis un coup/, "T"], [/^Quand tu gagnes un bouclier/, "B"], [/^Quand tu te soignes/, "H"], [/^Quand tes dégâts sur la durée/, "D"], [/^Quand tu lances (?:le |l[’'])([QWER])\b/, "u"], [/^Quand l[’']effet d[’']un objet/, "O"], [new RegExp(`^Toutes les ${Q} s de combat`), "s"]];
export function talent(paragraphs) {
  const out = []; let miss = 0;
  for (let s of paragraphs) {
    s = s.replace(/\.$/, "").trim(); let m; const o = {};
    if ((m = s.match(new RegExp(`\\. Délai de récupération(?: :| de) ${Q} s`)))) { o.cd = N(m[1]); s = s.replace(m[0], ""); }
    if ((m = s.match(new RegExp(`\\. Sur le même monstre, une fois toutes les ${Q} s`)))) { o.per = N(m[1]); s = s.replace(m[0], ""); }
    const tr = TRIG.find(([r]) => r.test(s)), i = s.indexOf(" : ");
    if (tr && i > 0) {
      const head = s.slice(0, i), h = head.match(tr[0]); o.on = tr[1]; if (h[1]) o.x = tr[1] === "s" ? N(h[1]) : h[1];
      if ((m = head.match(/une fois toutes les (\d+)\)/))) o.every = +m[1];
      if ((m = head.match(/, si (.+)$/))) o.if = cond(m[1]);
      const body = s.slice(i + 3).split(/ ; /), e = body.map(effect); miss += e.filter(x => !x).length;
      // « le tout autour de la cible » : la zone finale vaut pour toute la phrase.
      if (/(?:le tout|tout cela|, tout) (?:autour|dans|aux|à|sur|en|ce qui)/.test(s)) { const n = area(s.slice(s.search(/le tout|tout cela|, tout /))); for (const x of e) if (x && (x.k === "dmg" || x.k === "hit" || x.k === "burn" || x.k === "proc")) x.n = n; }
      o.e = e.filter(x => x && x.k !== "nil"); if (o.e.length) out.push(o); continue;
    }
    if ((m = s.match(new RegExp(`^Tous les dégâts sur la durée[^:]*: (?:\\+${Q} % de dégâts)?(?: et )?(?:${Q} % plus rapide)?`)))) { out.push({ on: "x", e: [{ k: "stat", s: "dt", v: (1 + (m[1] ? N(m[1]) / 100 : 0)) * (1 + (m[2] ? N(m[2]) / 100 : 0)) - 1 }] }); continue; }
    if ((m = s.match(new RegExp(`^Gagne de l[’'](AD|AP) à hauteur de (.+)`)))) { const v = value(m[2]); if (v) { out.push({ on: "x", e: [{ k: "conv", to: m[1] === "AD" ? "ad" : "ap", v }] }); continue; } }
    if ((m = s.match(new RegExp(`^(?:Pour chaque|Chaque tranche de) ${Q} (?:d[’']|de )(Armure|armure|mana max|[Rr]ésistance magique|PV bonus|PV max),? (?:gagne|donne) \\+${Q} d[’'](AD|AP)`)))) { const k = SRC.find(([r]) => r.test(m[2]))[1]; out.push({ on: "x", e: [{ k: "conv", to: m[4] === "AD" ? "ad" : "ap", v: { [k]: N(m[3]) / N(m[1]) }, }] }); continue; }
    if ((m = s.match(new RegExp(`^Pour chaque 100 % de Vitesse d[’']attaque, gagne \\+${Q} % de Dégâts infligés(?:, jusqu[’']à ${Q} %)?`)))) { out.push({ on: "x", e: [{ k: "asd", p: N(m[1]) / 100, max: m[2] ? N(m[2]) / 100 : 1 }] }); continue; }
    if ((m = s.match(/^Les dégâts (?:du ([QWER])|des attaques de base) deviennent (?:magiques|physiques)/))) { if (/physiques/.test(s)) { out.push({ on: "x", e: [{ k: "phys", x: m[1] ?? "A" }] }); continue; } out.push({ on: "x", e: [{ k: "magic", x: m[1] ?? "A" }] }); continue; }
    if ((m = s.match(new RegExp(`^(?:Le ([QWER])|([QWER])|Les compétences) peu(?:t|vent) (?:infliger|faire) un coup critique, avec ${Q} % du bonus`)))) { m[2] = m[3] ? (m[1] ??= m[2] ?? "*", m[3]) : m[2]; out.push({ on: "x", e: [{ k: "critx", x: m[1], p: N(m[2]) / 100 }] }); continue; }
    if ((m = s.match(new RegExp(`^Le ([QWER]) lance (\\d+) projectiles? de plus en éventail, chacun avec ${Q} % des dégâts`)))) { out.push({ on: "x", e: [{ k: "stat", s: "d", x: m[1], v: +m[2] * N(m[3]) / 100 * .5 }] }); continue; }
    const st = stat(s);
    if (st) { const c = s.match(/, si (.+)$/), o2 = { on: "x", e: [st] }; if (c) o2.if = cond(c[1]); out.push(o2); continue; }
    // Forme propre à un champion : on garde le nombre, le moteur sait quoi en faire.
    if ((m = s.match(new RegExp(`${Q} (%|s)(?: de l[’']AD)?(?: \\+ ${Q} % de l[’']AP)?$`)))) { out.push({ on: "n", v: N(m[1]) / (m[2] === "%" ? 100 : 1), w: m[3] ? N(m[3]) / 100 : undefined }); continue; }
    miss++;
  }
  return { fx: out, miss };
}
// Combinaison : même langage qu'un talent, mais plusieurs phrases dans un seul paragraphe.
export function combo(s) {
  const parts = s.replace(/En éliminant avec/g, "En tuant avec").split(/\. (?=[A-ZÀÉ])(?!Délai de récupération(?: :| de \d)|Sur le même monstre)/);
  const r = talent(parts), n = s.match(/jusqu['’]à (\d+) cumuls/);
  // « 2 % pendant 3 s, jusqu'à 4 cumuls » : les cumuls ne sont pas toujours dits dans la même proposition.
  if (n) for (const f of r.fx) for (const e of f.e ?? []) if (e.k === "buff" && e.st === 1) e.st = +n[1];
  return r;
}
// Échelle des nombres affichés, selon le niveau (page « Attributs par niveau »).
export const scale = L => 1621 ** (((Math.min(L, 1000) - 1) / 999) ** 1.08);

/* ---------- fiches ---------- */
const lines = h => { const i = h.indexOf("<article"); return h.slice(i, h.indexOf("</article>")).replace(/<\/(?:p|tr|h\d|li|div)>/g, "\n").replace(/<\/t[dh]>/g, "|").replace(/<[^>]+>/g, "").replace(/&#39;|&#x27;/g, "'").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/[ \t\u00a0\u202f]+/g, " ").split("\n").map(s => s.trim()).filter(Boolean); };
const big = s => { const m = s.match(/([\d ]+(?:,\d+)?)\s*(k|M)?/); return m ? N(m[1]) * (m[2] === "k" ? 1e3 : m[2] === "M" ? 1e6 : 1) : 0; };
const cells = l => l.split("|").map(s => s.trim());
export function champion(h, treeHtml) {
  const L = lines(h), at = L.findIndex(l => /^Attribut\|Niveau 1\|/.test(l)), head = cells(L[at]).map(s => +(s.match(/\d+/)?.[0] ?? 0)), base = {};
  for (let i = at + 1; i < at + 14; i++) {
    const c = cells(L[i]), k = { "PV": "hp", "Dégâts d'attaque": "ad", "Mana": "mn", "Armure": "ar", "Résistance magique": "mr", "Vitesse d'attaque": "as", "Portée": "rg", "Vitesse de déplacement": "ms" }[c[0].replace("’", "'")];
    if (k) base[k] = [1, 20, 100, 500].map(n => big(c[head.indexOf(n)]) / (k === "hp" || k === "ad" ? scale(n) : 1)).map(v => +v.toFixed(3));
  }
  const spells = {};
  for (const k of "QWER") {
    const s = L.findIndex((l, i) => l.startsWith(k + " · ") && /^Déblocage/.test(L[i + 1] ?? "")), e = L.findIndex((l, i) => i > s && /^Interactions/.test(l)); if (s < 0) continue;
    const part = L.slice(s, e), t = part.findIndex(l => l.startsWith("Tableau complet par rang")), sp = { cast: big(part.find(l => /^Incantation *[\d]/.test(l)) ?? "0"), g: [] }; let g = null;
    for (const l of t < 0 ? [] : part.slice(t + 1)) {
      const c = cells(l), v = c.slice(1).filter(Boolean);
      if (/^Délai/.test(c[0])) sp.cd = v.map(big);
      else if (/^Coût/.test(c[0])) sp.mana = v.map(big);
      else if (!v.length) { g = { l: c[0].slice(0, 60), t: /physiques/.test(c[0]) ? "p" : /magiques/.test(c[0]) ? "m" : /bruts/.test(c[0]) ? "t" : /^Bouclier/.test(c[0]) ? "s" : "o", b: null, r: {} }; if (/même valeur à nouveau en dégâts magiques/.test(c[0])) g.dup = 1; if (g.t !== "o") sp.g.push(g); }
      else if (c[0] === "Base" && g) g.b = v.map(big);
      else if (c[0].startsWith("+ ") && g) { const q = SRC.find(([r]) => r.test(c[0].slice(2).replace(/^des |^de l[’']/, "").replace("PV max.", "PV max"))); if (q) g.r[q[1]] = v.map(x => big(x) / 100); }
      else if (/^Vitesse d['’]attaque en plus/.test(c[0])) sp.as = v.map(x => big(x) / 100);
      else if (/^Dégâts d['’]attaque en plus/.test(c[0])) sp.ad = v.map(big);
      else if (/^Puissance en plus/.test(c[0])) sp.ap = v.map(big);
    }
    spells[k] = sp;
  }
  const o = [...treeHtml.replace(/<[^>]+>/g, "").matchAll(/\b([QWE]) au niveau ([123])\b/g)].slice(0, 3).sort((a, b) => a[2] - b[2]).map(m => m[1]).join("");
  return { base, spells, order: o.length === 3 ? o : "QWE" };
}
// Multiplicateurs de classe et ajustement par champion (page « Dégâts »).
export function classes(h) {
  const out = {};
  for (const l of lines(h)) { const c = cells(l); if (c.length >= 8 && /^[\d,]+$/.test(c[1]) && /^[A-ZÉ]/.test(c[0]) && !out[c[0]]) out[c[0]] = c.slice(1, 8).map(big); }
  return out;
}
const ATT = { "Dégâts d'attaque": "ad", "Puissance": "ap", "Force adaptative": "af", "PV": "hp", "Mana": "mn", "Armure": "ar", "Résistance magique": "mr", "Vitesse d'attaque": "as", "Chance de coup critique": "cr", "Dégâts critiques": "cd", "Dégâts des coups critiques": "cd", "Accélération de compétence": "ah", "Létalité": "le", "Pénétration d'armure": "pa", "Pénétration magique": "pf", "Vol de vie": "ls", "Omnivampirisme": "ov", "Vitesse de déplacement": "ms" };
// Attributs de tous les objets en lettre A, dans l'unité du champion.
export function itemStats(h, unknown = new Set()) {
  const out = {}, titles = [...h.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/g)].map(m => [m.index, m[1].replace(/<[^>]+>/g, "").trim()]);
  for (const m of h.matchAll(/<tr id="item-[\w-]+">([\s\S]*?)<\/tr>/g)) {
    const id = m[1].match(/\/static\/itens\/([\w-]+)\.png/)?.[1], band = +(m[1].match(/data-v="(\d+)">\d+<\/td>\s*$/)?.[1] ?? m[1].match(/data-v="(\d+)"(?![\s\S]*data-v=)/)?.[1] ?? 0); if (!id) continue;
    const s = {}, title = titles.filter(t => t[0] < m.index).at(-1)?.[1] ?? "";
    for (const a of m[1].matchAll(/<span class="at">([\s\S]*?)<\/span>/g)) {
      const t = a[1].replace(/<[^>]+>/g, "").replace(/&#39;|’/g, "'").replace(/[\s\u00a0\u202f]+/g, " ").trim(), q = t.match(/^(.*?) ([\d ]+(?:,\d+)?)( %)?$/); if (!q) continue;
      let k = ATT[q[1]]; if (!k) { unknown.add(q[1]); continue; } let v = N(q[2]);
      if (q[3]) { v /= 100; if (k === "pf") k = "pm"; if (k === "ms") k = "mp"; }
      if ("ad ap af hp".split(" ").includes(k)) v /= scale(band || 1);
      s[k] = +v.toFixed(4);
    }
    if (Object.keys(s).length) out[id] = { s, band, boots: /^Bottes/.test(title) ? 1 : undefined, leg: /^Légendaires/.test(title) ? 1 : undefined };
  }
  return out;
}
export function monsters(h, min, max) {
  const L = lines(h), i = L.findIndex(l => /^Monstre\|Niveau\|PV\|/.test(l)), r = [];
  for (let j = i + 1; j < i + 10 && cells(L[j] ?? "").length > 5; j++) { const c = cells(L[j]); if (/élite|canonnier|Super/i.test(c[0])) continue; const v = c[2].split("–").map(big); r.push([v[0] / scale(min), (v[1] ?? v[0]) / scale(max), big(c[4]), big(c[5])]); }
  r.sort((a, b) => a[0] - b[0]); const w = r.map((_, k) => k === 0 && r.length > 1 ? 2 : 1), W = w.reduce((a, b) => a + b, 0);
  return [0, 1, 2, 3].map(k => +(r.reduce((a, x, n) => a + x[k] * w[n], 0) / W).toFixed(1));
}

/* Composition d'un camp et boss de la zone, dans l'unité du champion : [nom, PV début, PV fin, dégâts début, dégâts fin, armure, RM, nombre, attaques par seconde, magique, part des PV actuels ajoutée à chaque coup]. */
const RATE = { "Raptor écarlate": .67, "Raptor": 1, "Gromp": .43, "Krug ancien": .61, "Krug moyen": .61, "Mini-krug": .61, "Grand loup sombre": .63, "Loup sombre": .63, "Brambleback rouge": .49, "Braisillon": .63, "Sentinelle bleue": .49, "Petite sentinelle": .63, "Dragon": .5, "Dragon ancestral": .5, "Baron Nashor": .63, "Héraut de la Faille": .4 };
export function fauna(h, min, max, fam) {
  const L = lines(h), tabs = L.map((l, i) => /^Monstre\|Niveau\|PV\|/.test(l) ? i : -1).filter(i => i >= 0), read = at => { const r = []; for (let j = at + 1; j < at + 12 && cells(L[j] ?? "").length > 5; j++) { const c = cells(L[j]); if (/élite/i.test(c[0])) continue;
    const hp = c[2].split("–").map(big), d = c[3].split("–").map(big), n = c[0].replace(/ \(petit\)/, ""), a = scale(min), b = scale(max);
    r.push([c[0], +(hp[0] / a).toFixed(1), +((hp[1] ?? hp[0]) / b).toFixed(1), +(d[0] / a).toFixed(2), +((d[1] ?? d[0]) / b).toFixed(2), big(c[4]), big(c[5]), 1, RATE[n] ?? .6, /Gromp|Dragon|Larve/.test(n) ? 1 : 0, n === "Gromp" ? .05 : n === "Krug ancien" ? .03 : 0]); } return r; };
  const m = tabs.length ? read(tabs[0]).sort((a, b) => b[1] - a[1]) : [], boss = tabs[1] ? read(tabs[1])[0] : null;
  /* Voies : trois sbires de mêlée et trois lanceurs, un siège une vague sur trois ; sur les Voies du haut, un siège et un capitaine toutes les six vagues. */
  if (!fam) { const cap = m.some(x => /Capitaine/.test(x[0])); for (const x of m) x[7] = /mêlée|lanceur/.test(x[0]) ? 3 : cap ? .1667 : .3333; }
  if (fam && m.length > 1) { if (m.length === 2) m[1][7] = fam - 1; else { m[2][7] = fam - 2; } }
  const per = +(L.join(" ").match(/un boss toutes les ([\d ]+) éliminations/)?.[1] ?? "490").replace(/ /g, "");
  /* Nombre de familles dans la forêt et temps avant qu’une famille abattue renaisse. */
  const t = L.join(" "); return { m, b: boss, per, nf: +(t.match(/La forêt compte (\d+) familles/)?.[1] ?? 0), re: +(t.match(/renaît (\d+) s plus tard/)?.[1] ?? 0) };
}
/* Racine de l'arbre : parts d'attaque et de puissance au dernier niveau, ou valeur simple. */
export function root(h) {
  const l = lines(h), i = l.findIndex(x => /10 niveaux, 10 points/.test(x)); if (i < 0) return null;
  const t = l.slice(i - 1, i + 4).join(" "), q = t.match(/([\d,]+) % de l'AD \+ ([\d,]+) % de l'AP/), v = t.match(/(?:Au maximum|PV max|AP)\s*: ([\d,]+) %/);
  return { t: t.replace(/\|/g, " ").slice(0, 400), a: q ? N(q[1]) / 100 : 0, p: q ? N(q[2]) / 100 : 0, v: v ? N(v[1]) / 100 : 0 };
}
export const summit = ps => { const m = ps.join(" ").match(/Puissance du sommet\s*: ([\d,]+) %/); return m ? N(m[1]) / 100 : 0; };
