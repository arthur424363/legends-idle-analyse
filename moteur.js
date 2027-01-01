/* Estimation de la chasse d'un champion : dégâts, puis éliminations, XP et or par heure.
   Formules du wiki : stats par niveau, multiplicateurs de classe, ajustement, résistances, accélération.
   Simplifications : groupe de trois monstres (2,2 touchés en moyenne par une grande zone), sommets non comptés.
   Trajets et combats calés sur des compteurs réels du jeu. Sert à comparer des builds, pas à prédire un nombre exact. */
const SCALE=L=>1621**(((Math.min(L,1000)-1)/999)**1.08);
let STACK=6000;/* éliminations de Sion depuis son dernier retour à la Fontaine *//* Dernier état calculé : le calcul suivant, presque pareil, part de là au lieu de zéro. */
/* Combat et trajet réglés ensemble sur quinze chasses réelles, dont 12 h d’Irelia (coups critiques et sorts comptés par le jeu). Erreur moyenne : 7 %. */
let EA=.9,ES=.94,CHAUD=null,PERF=0,T3=2.2,TAL=1,HZ=null,WALK=5.9,BONUS=[1,1];const RMUL={C:.82,B:.91,A:1,S:1.1,SS:1.21,SSS:1.34,D:.73},SQ=new Set(["as","cr","ls","ov","mp","ms"]);
const lerp=(a,L)=>!a?0:L<=20?a[0]+(a[1]-a[0])*(L-1)/19:L<=100?a[1]+(a[2]-a[1])*(L-20)/80:L<=500?a[2]+(a[3]-a[2])*(L-100)/400:a[3];
/* Les effets qui s'accumulent sont comptés à leur valeur moyenne sur un monstre qui meurt en 1 à 3 secondes, pas à leur maximum. */
/* Passifs d'objets, dans l'unité du champion. on : à l'impact ; nth : toutes les N attaques ; sb : lame enchantée ; burn : brûlure par seconde ;
   aura : dégâts par seconde autour ; sp : coup sur compétence avec délai ; mob : une fois par monstre ; cl : taille autour. [fixe, {ratios}, type, ...] */
const IT={
"blade-of-the-ruined-king":{on:[0,{TC:.09},"p",.67]},"wits-end":{on:[60,{},"m"]},"guinsoos-rageblade":{on:[30,{},"m"],as:.32,rep:.33},"nashors-tooth":{on:[15,{P:.15},"m"]},"malady":{on:[13,{P:.1},"m"],shM:.2},
"madreds-bloodrazor":{on:[0,{TH:.04},"m"],cap:120},"reapers-toll":{on:[0,{TH:.007},"t",.7],as:.1},"terminus":{on:[30,{AB:.1,P:.1},"m"],pa:.12,pm:.12},"duskblade-of-draktharr":{amp:.03},
"kraken-slayer":{nth:[3,195,{},"p",1,.8]},"titanic-hydra":{on:[0,{H:.013},"p",.5],cl2:.035},"ravenous-hydra":{cl:.4},"profane-hydra":{cl:.4},"stridebreaker":{cl:.4},"runaans-hurricane":{bolt:.4},
"statikk-shiv":{nth:[6,75,{},"m",T3,1],sec:1},"ionic-spark":{nth:[4,104,{},"m",T3,1]},"stormrazor":{nth:[13,100,{},"m",1,1]},"rapid-firecannon":{nth:[13,40,{},"m",1,1]},"voltaic-cyclosword":{nth:[13,0,{TC:.08},"p",1,.75],le:5},
"trinity-force":{sb:[0,{A0:2},"p"]},"iceborn-gauntlet":{sb:[0,{A0:1.5},"p"],slow:1},"lich-bane":{sb:[0,{A0:.75,P:.45},"m"],as:.2},"essence-reaver":{sb:[35,{A0:.9},"p"]},"divine-sunderer":{sb:[0,{A0:1.8,TH:.05},"p"]},"dusk-and-dawn":{sb:[0,{A0:.75,P:.1},"m"],sbHit:1},"bloodsong":{sb:[0,{A0:1},"p"],amp:.05},
"ludens-companion":{sp:[12,310,{P:.15},"m"]},"liandrys-torment":{burn:[0,{TH:.02},"m"],cap:40,amp:.01},"blackfire-torch":{burn:[40,{P:.02},"m"]},"malignance":{ult:[180,{P:.15},"m"],ahR:20},"hellfire-hatchet":{sp:[10,0,{TC:.1},"p"]},
"night-harvester":{mob:[160,{P:.4},"m"]},"hextech-rocketbelt":{sp:[50,113,{P:.15},"m",T3]},"hextech-gunblade":{sp:[60,214,{P:.3},"m"]},"everfrost":{sp:[30,300,{P:.85},"m",1.7]},"galeforce":{sp:[30,250,{AB:.8},"p"]},"turbo-chemtank":{sp:[20,83,{H:.04},"m",T3]},"goredrinker":{sp:[15,0,{A0:1.75},"p",T3]},"rocketbelt":{sp:[50,113,{P:.15},"m",T3]},
"sunfire-aegis":{aura:[30,{HB:.027},"m"]},"hollow-radiance":{aura:[16,{HB:.0125},"m"]},"unending-despair":{aura:[0,{HB:.0075},"m"],heal:.019},"hollow":{},"black-hole-gauntlet":{sp:[30,160,{H:.125},"m",T3]},"thornmail":{hurt:[28,{R:.05},"m"]},
"horizon-focus":{amp:.06},"rabadons-deathcap":{apx:.3},"infinity-edge":{ie:1},"riftmaker":{cv:{ap:{HB:.02}},amp:.05},"void-staff":{},"shadowflame":{ampM:.08},"abyssal-mask":{ampM:.12},"bloodletters-curse":{shM:.14},"black-cleaver":{shA:.12},"seryldas-grudge":{amp:.05,slow:1},"lord-dominiks-regards":{amp:.02},"chempunk-chainsword":{ampP:.04},"hexoptics-c44":{ampA:.08},"spear-of-shojin":{ahQ:25,ampS:.1},"imperial-mandate":{amp:.01},"perplexity":{amp:.05},"evenshroud":{amp:.03},"abyssal":{},"morellonomicon":{mor:.15},"mortal-reminder":{bleed:.15},"detonation-orb":{ampS:.05},"actualizer":{ampS:.02},
"serylda":{},"rylais-crystal-scepter":{slow:1},"frozen-mallet":{slow:1},"navori-flickerblade":{nav:.15},"the-collector":{amp:.03},"axiom-arc":{arc:.04},"experimental-hexplate":{ahR:30,as:.05},"zekes-convergence":{ahR:15},"fiendhunter-bolts":{ahR:30,as:.03},
"muramana":{cv:{ad:{N:.02}}},"manamune":{cv:{ad:{N:.02}}},"seraphs-embrace":{cv:{ap:{NI:.02}}},"archangels-staff":{cv:{ap:{NI:.01}}},"overlords-bloodmail":{cv:{ad:{HB:.025}},adx:.03},"atmas-impaler":{cv:{ad:{H:.015}}},"steraks-gage":{cv:{ad:{A0:.5}}},"endless-hunger":{ahAD:.13},"sanguine-blade":{as:.3,le:4},"atmas-reckoning":{crHB:.0001},"demonic-embrace":{apx:.05},
"mejais-soulstealer":{f:{ap:103}},"rod-of-ages":{f:{hp:83,mn:300,ap:25}},"hubris":{f:{ad:22}},"yun-tal-wildarrows":{f:{cr:.2}},"heartsteel":{f:{hp:250}},"warmogs-armor":{hpi:.12},"spirit-of-the-ancient-golem":{hbx:.25,aura:[45,{},"t"]},"jaksho-the-protean":{resx:.3},"molten-stone-shield":{arx:.2},"fimbulwinter":{cv:{hp:{NI:.15}}},"winters-approach":{cv:{hp:{NI:.15}}},"rite-of-ruin":{f:{cr:.15}},"flesheater":{shF:5},
"dusk-claws":{on:[30,{R:.12},"t",.6]},"dead-mans-plate":{nth:[8,33,{A0:1},"p",1,1]},"umbral-glaive":{mob:[14,{E:.5},"t"]},"serpents-fang":{mob:[0,{A:.6},"p"]},"runic-sculptor":{sp:[8,150,{AB:.3,P:.24,HB:.009},"m"]},"sword-of-the-divine":{cdc:.25},"kinkou-jitte":{sp:[15,0,{TH:.08},"t"]},"deathfire-grasp":{sp:[90,0,{TH:.15},"m"]},"eclipse":{sp:[8,0,{TH:.1},"p"]},"berserkers-greaves":{},"immortal-path":{amp:.02},"armored-advance":{adx:-.1},"swiftmarch":{f:{af:14}},"ardent-censer":{as:.06,on:[4,{},"m"]},"staff-of-flowing-water":{f:{ap:8}},"dawncore":{f:{ap:20}},
"randuins-omen":{dr:.02},"plated-steelcaps":{dr:.08},"deaths-dance":{dr:.1},"knights-vow":{dr:.13},"spirit-visage":{hl:.25},"frozen-heart":{dr:.15},"adaptive-helm":{dr:.03},"force-of-nature":{f:{mr:50}},"bloodthirster":{sus:.1}};
/* Le Moissonneur n’accélère qu’au premier coup sur un monstre : il n’en reste presque rien une fois le camp mort. */
/* Effets relevés sur la fiche de chaque objet. Déplacement : oc = hors combat [vitesse, délai en s] ; af = après un coup ou une élimination [vitesse, %, durée en s]. */
for(const[k,v]of Object.entries({
"mobility-boots":{oc:[60,5]},"symbiotic-soles":{oc:[20,5]},"synchronized-souls":{oc:[45,5]},"youmuus-ghostblade":{oc:[20,3],f:{mp:.02}},"trailblazer":{oc:[20,2]},"zephyr":{af:[0,.25,6,5]},"crimson-lucidity":{af:[0,.1,4]},"cosmic-drive":{af:[20,0,4]},"opportunity":{af:[100,0,1.5]},
"bandlepipes":{af:[20,0,6],as:.2},"night-harvester":{af:[0,.4,.2]},"stormrazor":{af:[0,.2,1.5]},"mejais-soulstealer":{f:{ap:103,mp:.1}},"experimental-hexplate":{f:{mp:.03}},"force-of-nature":{f:{mr:50,mp:.04}},
"darksteel-talons":{on:[53,{RB:.25},"t",.5]},"ludens-echo":{sp:[12,138,{P:.05},"m",3]},"runecarver":{sp:[4,72,{AB:.13,P:.096,HB:.0036},"m"]},"sundered-sky":{mob:[0,{A:.6},"p"]},"sword-of-blossoming-dawn":{as:.14},"soul-shroud":{f:{ah:10}},"gluttonous-greaves":{f:{ov:.03}},
"prowlers-claw":{amp:.02},"hullbreaker":{amp:.01},"bastionbreaker":{amp:.01},"stormsurge":{amp:.01},"shield-of-molten-stone":{arx:.2}}))IT[k]={...IT[k],...v};
/* Plafonds et passifs relus sur les fiches, ramenés à l’unité du champion. cap : plafond d’un coup. en : charge gagnée par attaque, le reste vient de la marche.
   sv : réserve de survie [fixe, {ratios}, part comptée] ; hs : soins par seconde ; hh : soins par coup ; hk : soins par monstre tué. */
for(const[k,v]of Object.entries({
"blade-of-the-ruined-king":{cap:100},"kraken-slayer":{nth:[3,250,{},"p",1,.8]},"divine-sunderer":{sbCap:200,sbHeal:.7},"kinkou-jitte":{spCap:250},"eclipse":{sp:[7,0,{TH:.12},"p"],spCap:200,spR:.625,sv:[150,{AB:.4},.6]},"voltaic-cyclosword":{en:6,nthCap:200},"stormrazor":{en:6},"rapid-firecannon":{en:6},"statikk-shiv":{en:15},"dead-mans-plate":{en:1},
"ludens-echo":{sp:[12,75,{P:.05},"m",3]},"ionic-spark":{nth:[4,125,{},"m",2.2,1]},"sunfire-aegis":{aura:[36,{HB:.027},"m"]},"hollow-radiance":{aura:[19,{HB:.0125},"m"],boom:[30,{HB:.02},"m"]},"thornmail":{hurt:[20,{RB:.1},"m"]},"heartsteel":{f:{hp:400},fam:[70,{H:.06},"p"]},"hubris":{f:{ad:60}},"zazzaks-realmspike":{fam:[8,{P:.15,TH:.03},"m"]},
"muramana":{on:[0,{N:.012},"p"],mob:[0,{N:.04},"p"]},"cloak-of-starry-night":{mrx:.2,dr:.03},"the-collector":{amp:.04,gold:.01},
"ardent-censer":{as:0,on:null,heal6:{as:.25,on:17}},"staff-of-flowing-water":{f:{},heal6:{ap:33,ah:15}},"chemtech-putrifier":{heal5:.12},"dream-maker":{bubble:120},"moonstone-renewer":{hl:.3},"wordless-promise":{},
"bandlepipes":{as:0,cc:"as"},"evenshroud":{amp:0,cc:"amp"},"horizon-focus":{amp:0,far:1},
"steraks-gage":{sv:[0,{HB:.6},.5]},"maw-of-malmortius":{sv:[200,{AB:1.5},.25]},"immortal-shieldbow":{sv:[600,{},.5]},"seraphs-embrace":{sv:[0,{N:.18},.5]},"protoplasm-harness":{sv:[600,{RB:1.75,M:1.75},.5]},"guardian-angel":{sv:[0,{H:.2},.4]},"zhonyas-hourglass":{sv:[300,{},.4]},"kaenic-rookern":{sv:[0,{H:.15},.4]},"armored-advance":{sv:[0,{H:.1},.8]},"chainlaced-crushers":{sv:[0,{H:.1},.4]},"locket-of-the-iron-solari":{sv:[250,{},.2]},"gargoyle-stoneplate":{sv:[300,{HB:1},.15]},"redemption":{sv:[300,{},.4]},"bloodthirster":{sv:[270,{},.8]},"solstice-sleigh":{sv:[150,{},.4],af:[0,.1,2]},
"anathemas-chains":{dr:.04},"celestial-opposition":{dr:.05},"crown-of-the-shattered-queen":{dr:.04},"radiant-virtue":{rHP:.125},"goredrinker":{hs:[0,{A:.023,H:.004}]},"sundered-sky":{hk:[0,{A0:.9,H:.01}]},"sword-of-blossoming-dawn":{hh:[40,{AB:.1,P:.07}]},"dusk-and-dawn":{hs:[0,{P:.05,HB:.015}]},"athenes-unholy-grail":{hSpell:.15},"echoes-of-helia":{hSpell:.12},"hemomancers-helm":{hemo:1},"warmogs-armor":{warm:1},"spirit-of-the-ancient-golem":{hs:[60,{}]},"unending-despair":{heal:0,hs:[0,{HB:.04}]},"shurelyas-battlesong":{af:[0,.05,4]}
}))IT[k]={...IT[k],...v};
/* Mana qui s’accumule : 360 une fois l’objet rempli. */
const FLUX=new Set(["manamune","archangels-staff","winters-approach"]);
/* Œuvre d’Ornn : le passif vaut à peu près une fois et demie sa version normale. */
const UP=["on","nth","sb","sp","mob","burn","aura","fam","boom","ult","hurt","hs","hh","hk"],UPN=["amp","ampS","ampA","ampM","ampP","apx","adx","cl","cl2","bolt","shA","shM","dr","hbx","hpi","resx","arx","mrx","as","cdc","bleed","mor","heal5","bubble","hSpell","ahAD","nav","cap","sbCap","spCap","nthCap"],ORN={};
function ornn(id){if(ORN[id])return ORN[id];const p=IT[id];if(!p)return p;const o={...p};
  for(const k of UP)if(o[k]){const j=["nth","sp"].includes(k)?1:0;o[k]=o[k].map((x,i)=>i===j&&typeof x==="number"?x*1.5:i===j+1&&x&&typeof x==="object"?Object.fromEntries(Object.entries(x).map(([a,b])=>[a,b*1.5])):x)}
  for(const k of UPN)if(typeof o[k]==="number")o[k]*=k==="apx"?1.33:1.5;if(o.af)o.af=[o.af[0]*1.5,id==="night-harvester"?o.af[1]:o.af[1]*1.5,...o.af.slice(2)];if(o.cv)o.cv=Object.fromEntries(Object.entries(o.cv).map(([a,b])=>[a,Object.fromEntries(Object.entries(b).map(([c,d])=>[c,d*1.5]))]));return ORN[id]=o}
/* Racine de l’arbre : [déclencheur, sort, toutes les N fois, monstres touchés]. Les autres racines ont un effet propre. */
const RAC={ahri:["h","Q",1,1.7],"aurelion-sol":["A","",3,1.6],darius:["u","Q",1,1.9],ezreal:["u","Q",1,1.3],garen:["u","Q",1,1.7],katarina:["u","Q",1,1.9],locke:["u","Q",1,1],lulu:["u","Q",.5,1],lux:["u","Q",1,1.7],singed:["s",3,1,1.9],yasuo:["u","Q",3,1.7],yone:["A","",2,1],zeri:["A","",4,1.5]};
const APC=/^(ahri|aurelion-sol|lux|lulu|singed|galio|locke|braum|katarina)$/;
function rootFx(id,q){if(!q)return[];const c=RAC[id];if(c)return[{on:c[0],x:c[1],...(c[2]!==1?{every:c[2]}:{}),e:[{k:"dmg",v:{A:q.a,P:q.p},t:APC.test(id)||id==="yone"||id==="zeri"?"m":"p",n:c[3]}]}];
  return id==="braum"||id==="galio"?[{on:"u",x:"Q",e:[{k:"shield",v:{H:q.v}}]}]:id==="irelia"?[{cd:3,on:"u",x:"Q",e:[{k:"heal",v:{H:q.v}}]}]:id==="draven"?[{on:"x",e:[{k:"stat",s:"dA",v:q.v*.7}]}]:id==="sion"?[{on:"x",e:[{k:"stat",s:"dr",v:-q.v*.2}]}]:id==="kayn"?[{on:"u",x:"Q",every:2,e:[{k:"dmg",v:{A:q.v,P:q.v*.65},t:"p",n:1.7},{k:"heal",v:{MM:q.v}}]}]:id==="twitch"?[{on:"K",e:[{k:"dmg",v:{A:q.v*2,P:q.v*2},t:"p",n:1}]}]:[]}
/* Sommets décrits sans formule : le wiki ne donne que leur puissance, comptée ici comme une part d’attaque ou de puissance, au plus toutes les 4 s. */
const summitFx=(id,t)=>t[9]&&!t[7].length?[{cd:4,on:t[5]&&t[5]!=="P"?"h":"A",x:t[5],e:[{k:"dmg",v:APC.test(id)?{P:t[9]}:{A:t[9]},t:APC.test(id)?"m":"p",n:1.7}]}]:t[7];
/* Parties de talents que la lecture automatique ne comprend pas, écrites à la main d’après leur texte. */
const EXTRA={"kayn y10":[{on:"K",e:[{k:"next",x:"Q",T:4,p:.05},{k:"next",x:"W",T:4,p:.05}]}],"kayn y15":[{on:"u",x:"E",e:[{k:"next",x:"Q",T:9,p:.3}]}],"singed x8":[{on:"x",e:[{k:"stat",s:"dt",v:.12}]}],"yasuo x8":[{on:"C",every:3,e:[{k:"hit",p:.49,n:1}]}]};
/* Coût d’un talent selon son rang. Les sommets coûtent 40 puis 60 points. */
const tcost=(t,r)=>Array.isArray(t[2])?(r>=2?100:r?40:0):t[2]/t[1]*r;
const trank=(t,n)=>Array.isArray(t[2])?(n>=100?2:n>=40?1:0):Math.min(t[1],Math.floor(n/(t[2]/t[1])+1e-9));
/* Coup bonus réservé aux attaques, ou donné une seule fois par combat. */
for(const k of["serpents-fang","sundered-sky"])IT[k]={...IT[k],hand:1};IT["umbral-glaive"]={...IT["umbral-glaive"],once:1};
/* Champions : soin ou bouclier de leur kit (utile aux objets qui y réagissent), contrôle, immobilisation, et tir à 600 unités ou plus. */
const KITHS={darius:u=>u.Q,garen:u=>u.W,irelia:u=>u.Q,locke:u=>u.W,lulu:u=>u.E*.3,lux:u=>u.W*2,sion:u=>u.W,yone:u=>u.W,kayn:u=>u.E,yasuo:()=>.08};
const CCS={ahri:"E","aurelion-sol":"QR",braum:"QR",darius:"EW",draven:"E",galio:"WER",irelia:"ER",kayn:"W",locke:"QR",lulu:"QR",lux:"QE",singed:"WE",sion:"QER",twitch:"W",yasuo:"R",yone:"R",zeri:"W"},IMM={ahri:"E","aurelion-sol":"QR",braum:"R",darius:"E",draven:"E",galio:"WER",irelia:"E",lulu:"R",lux:"Q",singed:"E",sion:"QER",yasuo:"R",yone:"R"},FAR=/^(ahri|lux|ezreal|locke|zeri|lulu|twitch|draven)$/;
/* Environ deux tiers du temps entre deux camps ne dépendent pas de la vitesse : attente, repérage, fin et début de combat. Réglé sur neuf mesures réelles, dont un changement complet d’équipement d’Irelia. */
const QK=1.45,legs=ms=>LN?1:1-SV+SV*395/ms;
/* Secondes entre le lancement d’un sort et ses dégâts : charge, vol, explosion retardée, cumuls à poser. */
const LAG={ahri:{Q:1,E:.4,R:.5},"aurelion-sol":{Q:.7,R:.35},braum:{Q:.5,R:.5,P:1.5},darius:{Q:.75,P:2},draven:{E:.5,R:1},ezreal:{Q:.4,W:.6,R:1},galio:{Q:1,W:1.25,E:.4,R:2.75,P:.3},garen:{E:1.5,Q:.2},irelia:{Q:.1,W:.75,E:.5,R:.5},katarina:{Q:.5,W:1.25,E:.15,R:1.25,P:1.1},kayn:{Q:.3,W:.55,R:2.5},locke:{Q:1.2,E:.5,R:1},lulu:{Q:.4,E:.1},lux:{Q:.6,E:1.5,R:1,P:1},singed:{Q:1.5,W:.4},sion:{Q:1.7,W:3,E:.3,R:.5},twitch:{P:3,W:1.5,E:2.5},yasuo:{Q:.25,R:.5},yone:{Q:.25,W:.35,E:4,R:.75},zeri:{W:.5,R:.25}};
/* Fréquence réelle des sorts, comparée au délai de recharge : mesurée sur les compteurs du jeu. */
const CAD={"aurelion-sol":{Q:.7,W:.55},twitch:{Q:.8}};
/* Régénération du mana par seconde aux niveaux 1, 20 et 100. */
const MREG={zeri:[3,4.9,5.1],twitch:[3.6,5.3,5.4],sion:[4,5.4,5.6],singed:[3.8,5.1,5.2],lux:[4.5,6.4,6.6],lulu:[5.5,6.9,7.1],locke:[3.5,5.4,5.6],kayn:[5.8,8,8.2],irelia:[4,5.9,6.1],galio:[4.8,6.4,6.6],ezreal:[4.3,6.6,6.9],braum:[3.5,6.4,6.6],draven:[4,5.6,5.7],"aurelion-sol":[3,4.9,5.1],ahri:[4,5.9,6.1],darius:[3.3,4.1,4.2]};
/* Le même trajet moyen partout : réglé sur six mesures réelles dans trois zones. */
/* Sur une voie, la vague vient au champion : 3 s avant le départ de la suivante, puis sa marche. La vitesse du champion n’y change presque rien. */
let LANE=.6,LN=0,SV=.35;const zw=z=>z.lane?LANE:1;
/* Passifs qui ne se cumulent pas : un seul compte par groupe, les attributs restent. */
const SOLO={};[["stridebreaker","profane-hydra","ravenous-hydra","titanic-hydra"],["divine-sunderer","lich-bane","iceborn-gauntlet","trinity-force","essence-reaver","bloodsong","dusk-and-dawn"],["hollow-radiance","sunfire-aegis"],["perplexity","lord-dominiks-regards"],["manamune","muramana"],["archangels-staff","seraphs-embrace"],["winters-approach","fimbulwinter"]].forEach((g,i)=>g.forEach(k=>SOLO[k]=i+1));
/* Coups par utilisation et monstres touchés, quand ce n'est pas « un coup, un monstre ». */
const KIT0={
ahri:{h:{R:3,W:2.4},n:{Q:T3,R:T3}},"aurelion-sol":{n:{Q:T3,R:T3}},braum:{n:{R:1.7}},darius:{n:{Q:T3},own:"W"},draven:{n:{E:1.7,R:1.7},h:{R:2}},ezreal:{n:{R:T3},hit:"Q"},galio:{n:{Q:T3,W:T3,E:1.7,R:T3}},garen:{n:{E:T3},h:{E:7},own:"Q"},irelia:{n:{W:T3,E:1.7,R:T3},hit:"Q"},katarina:{h:{R:15},n:{R:T3},hit:"E"},locke:{n:{Q:1.7,E:1.7,R:T3}},lulu:{n:{Q:1.7}},lux:{n:{Q:1.6,E:T3,R:T3}},singed:{},sion:{n:{Q:T3,W:T3,E:1.7,R:1.7},m:{Q:1.25}},twitch:{n:{E:1.5}},yasuo:{n:{Q:1.5,R:1.7},hit:"Q"},yone:{n:{Q:1.5,W:T3,R:T3},hit:"Q"},zeri:{n:{W:1.3,R:T3}},kayn:{h:{Q:2},n:{Q:T3,W:1.7}}};
const kitOf=id=>{const k=KIT0[id]||{};if(!k.n)return k;return{...k,n:Object.fromEntries(Object.entries(k.n).map(([a,v])=>[a,1+(v-1)*(T3-1)/1.2]))}};
const RANK=[[1,20,50,145,315],[2,25,80,230,325],[3,45,85,240,400],[6,155,390]];

function itemReal(i){const d=GAME.stats[i.itemId]||{s:{}};if(i.stats)return{id:i.itemId,s:Object.fromEntries(Object.entries({ad:i.stats.ad,ap:i.stats.ap,af:i.stats.adaptiveForce,hp:i.stats.hp,mn:i.stats.mana,ar:i.stats.armor,mr:i.stats.mr,as:i.stats.attackSpeed,cr:i.stats.critChance,cd:i.stats.critDamage,ah:i.stats.abilityHaste,le:i.stats.lethality,pa:i.stats.armorPenPct,pf:i.stats.magicPen,pm:i.stats.magicPenPct,ls:i.stats.lifeSteal,ov:i.stats.omnivamp,mp:i.stats.moveSpeedPct,ms:i.stats.moveSpeed}).filter(x=>x[1])),band:i.band||d.band};
  const q=RMUL[i.q]||1,rf=1+({0:0,1:.02,2:.04,3:.07,4:.1,5:.14,6:.18,7:.23,8:.29,9:.36}[i.refine||0]??.36),m=q*rf;
  return{id:i.itemId,s:Object.fromEntries(Object.entries(d.s).map(([k,v])=>[k,k==="pa"||k==="pm"?v*q:SQ.has(k)?v*Math.sqrt(m):v*m])),band:d.band}}

/* Combinaison : gratuite, active quand ses deux talents sont au dernier rang. COMBO sert à en mesurer une seule. */
let COMBO=null;
const talOf=(C,k)=>C.paths["xyz".indexOf(k[0])].talents[+k.slice(1)-1],comboOn=(C,pts,c)=>c[1].every(k=>(pts[k]||0)>=talOf(C,k)[1]);
/* Ce que vaut l’effet d’une combinaison à lui seul, sur un arbre donné. */
function comboGain(id,L,items,pts,c){try{COMBO=c;const a=simulate(id,L,items,pts);COMBO=[];const b=simulate(id,L,items,pts);return{gain:a.xph/b.xph-1,ehp:a.ehp/b.ehp-1}}finally{COMBO=null}}
/* pts : { x1:6, y3:2, root:4 … }. Renvoie dégâts par seconde, résistance et soins. */
function simulate(id,L,items,pts){
  const C=GAME.champs[id],K=kitOf(id),ranged=lerp(C.base.rg,L)>300,mu=C.mult,adj=L<=10?mu[3]+(mu[4]-mu[3])*(L-1)/9:L<=20?mu[4]+(mu[5]-mu[4])*(L-10)/10:L<45?mu[5]+(mu[6]-mu[5])*(L-20)/25:mu[6];
  const z=HZ||GAME.zones.filter(z=>z.min<=Math.max(L,30)&&z.max>=Math.min(L,500)&&!/lane/.test(z.id)).at(-1)||GAME.zones.find(z=>z.id==="blue-krugs"),f01=Math.max(0,Math.min(1,(L-z.min)/(z.max-z.min)));
  const ML=Math.max(z.min,Math.min(z.max,L)),gap=Math.max(0,ML-L),SR=HZ?SCALE(ML)/SCALE(L):1,down=HZ?1/1.05**gap:1,at01=(a,b)=>a+(b-a)*f01;
  /* Le camp : un gros monstre et des petits. Une famille sur vingt compte une élite, quatre fois plus résistante. */
  LN=z.lane?1:0;const cp=(z.m||[]).map(m=>({hp:at01(m[1],m[2])*SR,d:at01(m[3],m[4])*SR,ar:m[5],mr:m[6],n:m[7],rt:m[8],mg:m[9],pc:m[10]})),nM=cp.reduce((n,m)=>n+m.n,0)||1,low=cp.length?cp[cp.length-1].hp:0,HT=cp.reduce((n,m)=>n+m.n*m.hp,0)+(z.lane?0:.15*low),BIG=cp.length?z.lane?cp.filter(m=>m.n<1).reduce((n,m)=>n+m.n*m.hp,0)+(1-cp.filter(m=>m.n<1).reduce((n,m)=>n+m.n,0))*Math.max(...cp.filter(m=>m.n>1).map(m=>m.hp)):cp[0].hp:0,wA=k=>cp.reduce((n,m)=>n+m.n*m.hp*m[k],0)/Math.max(1,cp.reduce((n,m)=>n+m.n*m.hp,0));
  const TH=cp.length?HT/nM:z.mob[0],TF=cp.length?(TH+cp.reduce((n,m)=>n+m.n*m.hp*m.hp,0)/cp.reduce((n,m)=>n+m.n*m.hp,0))/2:TH,TA=cp.length?wA("ar"):z.mob[2],TM=cp.length?wA("mr"):z.mob[3],bo=z.b&&{hp:at01(z.b[1],z.b[2])*SR,d:at01(z.b[3],z.b[4])*SR,ar:z.b[5],mr:z.b[6],rt:z.b[8],mg:z.b[9]};
  const B={hp:lerp(C.base.hp,L),ad:lerp(C.base.ad,L),mn:lerp(C.base.mn,L),ar:lerp(C.base.ar,L),mr:lerp(C.base.mr,L),as:C.base.as[0],as1:lerp(C.base.as,L)/C.base.as[0]-1};
  const I={},P=[],add=(k,v)=>{I[k]=(I[k]||0)+v};
  const solo={};
  for(const it of items){for(const k in it.s)add(k,it.s[k]);if(FLUX.has(it.id)&&!solo.flux){solo.flux=1;add("mn",360)}const p=it.o?ornn(it.id):IT[it.id],g=SOLO[it.id],twice=g&&solo[g];if(g)solo[g]=1;if(p&&!twice){P.push(p);for(const k in p.f||{})add(k,p.f[k]*(ranged&&it.id==="hubris"?.67:1))}
    const next=[1,20,50,100,150,200,250,300,350,400,450,500].find(b=>b>it.band)||999;if(L>next)for(const k of["ad","ap","hp"])if(it.s[k])add(k,-it.s[k]*(1-1/(1+.12*(L-next)/50)))}
  /* Hors tireurs et champions à critique, seul un quart du critique des objets compte. */
  const crK=/^(draven|ezreal|twitch|zeri|yasuo|yone)$/.test(id)?1:.25;I.cr=(I.cr||0)*crK;
  /* Sans barre de mana, le mana des objets ne sert à rien. */
  if(!C.base.mn)I.mn=0;
  const lv=L>18?1:Math.max(.1,(L-1)/17),fam=z.fam||3,ID=new Set(items.map(i=>i.id)),form=id==='kayn'&&L>=95?'xyz'.split('').map(c=>[c,Object.keys(pts).reduce((n,k)=>k[0]===c?n+pts[k]:n,0)]).sort((a,b)=>b[1]-a[1])[0][0]:'';
  const SM=new Map(),S=k=>{let v=SM.get(k);if(v===undefined){v=0;for(const p of P)v+=p[k]||0;SM.set(k,v)}return v},HM=new Map(),has=k=>{let v=HM.get(k);if(v===undefined)HM.set(k,v=P.some(p=>p[k]));return v};
  if((I.ap||0)>(I.ad||0)||/^(ahri|aurelion-sol|lux|lulu|singed|galio|locke|braum)$/.test(id))add("ap",I.af||0);else add("ad",.6*(I.af||0));
  /* Seuls les objets qui frappent ont besoin d’être relus à chaque tour. */
  const PX=P.filter(p=>p.fam||p.boom||p.bubble||p.nth||p.sb||p.cl||p.cl2||p.aura||p.burn||p.sp||p.mob||p.ult||p.hurt),PO=P.filter(p=>p.on||p.heal6&&p.heal6.on),PH=P.filter(p=>p.heal6||p.cc),PC=P.filter(p=>p.cv).map(p=>[p,Object.keys(p.cv)]);
  /* talents : effets permanents et déclenchés */
  const st={},cx={},dx={},ahx={},conv=[],trig=[],magic={},critx={},own={},asd=[];let cover=0,total=0,z12=0,y12=0,slow=has("slow")||/^(ahri|aurelion-sol|braum|darius|ezreal|lux|singed|twitch|sion|irelia|galio)$/.test(id);
  const A=(k,v)=>{st[k]=(st[k]||0)+v},cnd=[];
  const feed=(k,fx,w)=>{
    for(const f of fx){if(f.on==="n"){(own[k]??=[]).push(f.v*w);continue}
      if(f.on!=="x"){trig.push({f,w});if(f.e.some(e=>e.k==="cc"))slow=true;continue}
      for(const e of f.e)if(e.k==="conv")conv.push([e.to,e.v,w]);else if(e.k==="magic")magic[e.x]="m";else if(e.k==="phys")magic[e.x]="p";else if(e.k==="critx")critx[e.x]=(critx[e.x]||0)+e.p*w;else if(e.k==="asd")asd.push([e.p*w,e.max*w]);else cnd.push([e,f.if,w])}};
  for(const k in pts){if(k==="root"){feed(k,rootFx(id,C.root),pts.root/10);continue}const p="xyz".indexOf(k[0]),t=C.paths[p]?.talents[+k.slice(1)-1];if(!t||!pts[k]||!t[7])continue;const w=Math.min(1,tcost(t,pts[k])/tcost(t,t[1]));total+=t[7].length+t[8];cover+=t[7].length;
    feed(k,+k.slice(1)>14?summitFx(id,t):t[7],w);const ex=EXTRA[id+" "+k];if(ex)feed(k,ex,w);if(k==="z12"&&id==="aurelion-sol")z12=w;if(k==="y12"&&id==="kayn")y12=w}
  const cbo=n=>id==="twitch"&&(C.combos||[]).some(c=>c[0]===n&&(COMBO?COMBO===c:comboOn(C,pts,c)));const TWC=id==="twitch"?["Mèche de spores","Transfusion","Rail de chasse","Éclat d'acier"].map(cbo):[];
  for(const c of C.combos||[])if(COMBO?COMBO===c:comboOn(C,pts,c))feed("",c[2].filter(f=>f.on!=="n"),1);
  let shieldUp=0,uses={},DPS=0,kills=.3,atk=1,out={},hsr=0,stars=0,ONE=0,PST=3,pot=0,mRaw=0,qK=.5,on0=0,room=1,lag=0;const W0=CHAUD&&CHAUD.id===id&&CHAUD.L===L&&CHAUD.z===z?CHAUD:null;if(W0)({uses,DPS,ONE,kills,atk,hsr,stars,qK,on0,room,lag}=W0);const LG=LAG[id]||{},lagOf=k=>LG[k]??.25;
  const prob=c=>{if(!c)return 1;switch(c[0]){case"cc":return slow?.45:.15;case"slow":return slow?.65:.15;case"elite":return .12;case"low":return Math.min(1,c[1]/100);case"high":return 1-c[1]/100;case"shield":return shieldUp;case"used":return Math.min(1,(uses[c[1]]||.08)*c[2]);case"near":return ranged?.6:.9;case"mark":return .5;case"dot":return .7;case"myhigh":return .75;case"mylow":return .2;default:return .5}};
  const rank=k=>{const i=k==="R"?3:C.order.indexOf(k);return RANK[i].filter(x=>x<=L).length};
  /* Durée d’un camp : tout le groupe à la fois, ou le gros monstre seul si c’est plus long. */
  const camp=()=>Math.max(HT/Math.max(150,(DPS||2000)*EA),BIG/Math.max(80,(ONE||900)*ES));
  /* point fixe : les délais dépendent des coups, qui dépendent des délais */
  for(let it=0,calm=0;it<40;it++){
    const was=DPS;
    /* Durée du combat contre une famille et du trajet suivant : c’est ce qui dit combien de temps un cumul reste actif. */
    const F=Math.max(1.5,Math.min(60,camp())),tf=WALK*zw(z)*legs((lerp(C.base.ms,L)+(I.ms||0))*(1+(I.mp||0))),held=d=>Math.max(0,Math.min(1,(d+1.5-tf)/3)),ramp=(t,d)=>held(d)+(1-held(d))*(F<=t?F/(2*t):1-t/(2*F)),full=(t,d)=>held(d)+(1-held(d))*Math.max(0,1-t/F);
    const on5=(k,d)=>Math.min(1,(uses[k]||0)*d),cc=[...(CCS[id]||"")].reduce((n,k)=>n+(uses[k]||0),0),imm=[...(IMM[id]||"")].reduce((n,k)=>n+(uses[k]||0),0),hUp=t=>Math.min(1,hsr*t);
    const q={...st},bf={},D={},CX={},AH={},nx={};let shA=[],shM=[],exec=0;
    for(const[e,c,w]of cnd){const v=e.v*w*prob(c);if(e.s==="d")D[e.x]=(D[e.x]||0)+v;else if(e.s==="cx")CX[e.x]=(CX[e.x]||0)+v;else if(e.s==="ah"&&e.x)AH[e.x]=(AH[e.x]||0)+v;else q[e.s]=(q[e.s]||0)+v}
    const crit0=Math.min(1,(I.cr||0)+(q.cr||0)),hitsS=Object.entries(uses).reduce((s,[k,u])=>s+u*((K.h||{})[k]||1)*((K.n||{})[k]||1),0)||.3,allUse=Object.values(uses).reduce((a,b)=>a+b,0)||.3;
    const ev=(f)=>{let r;switch(f.on){case"A":r=atk+stars;break;case"AS":r=atk+stars+hitsS;break;case"S":r=hitsS;break;case"U":r=allUse;break;case"u":r=uses[f.x]||0;break;case"h":r=(uses[f.x]||0)*((K.h||{})[f.x]||1)*((K.n||{})[f.x]||1);break;case"C":r=atk*crit0;break;case"K":r=kills;break;case"kx":r=kills*.35;break;case"ks":r=kills*.6;break;case"ka":r=kills*.35;break;case"T":r=1.3;break;case"B":r=out.shieldRate||.05;break;case"H":r=.5;break;case"D":r=2;break;case"O":r=1;break;case"s":r=1/f.x;break;default:r=0}
      if(f.every)r/=f.every;if(f.if)r*=prob(f.if);if(f.per)r=Math.min(r,T3/f.per);if(f.cd)r=r>0?1/(f.cd+1/r):0;return r};
    const dmg=[],hitE=[],cdr={};let shRate=0,procs=0,extraAtk=0,healV={},heals=[];
    for(const{f,w}of trig){const r=ev(f);if(!r)continue;for(const e0 of f.e){const e=e0.n>1?{...e0,n:1+(e0.n-1)*(T3-1)/1.2}:e0,R=r*/* un effet qui dure s’arrête avec le combat */(e.r>1?Math.max(1,Math.min(e.r,F/.6)):1)*(e.k==="burn"?Math.min(1,F/(e.T||3)):1)*(f.on[0].toLowerCase()==="k"&&(e.k==="dmg"||e.k==="burn"||e.k==="hit")?.45:1);switch(e.k){
      case"dmg":dmg.push([e.v,e.t,R*(e.n||1)*w,"S",(/[uh]/.test(f.on)?lagOf(f.x):.2)+(e.r>1?Math.max(0,Math.min(e.r,F/.6)-1)*.3:0),f,e.n||1]);break;case"burn":dmg.push([e.v,e.t,Math.min(R*(e.n||1),T3/e.T)*w,"dot",(/[uh]/.test(f.on)?lagOf(f.x):.2)+Math.min(F,e.T)/2,f,e.n||1]);break;case"hit":hitE.push(R*e.p*(e.n||1)*w);break;case"proc":procs+=R*(e.n||1);break;
      case"buff":{const up=e.T>1e5?e.st*.95:Math.min(e.st,R*e.T),v=e.v*w*up;if(e.s==="d")D[e.x]=(D[e.x]||0)+v;else if(e.s==="ah"&&e.x)AH[e.x]=(AH[e.x]||0)+v;else q[e.s]=(q[e.s]||0)+v;break}
      case"stat":q[e.s]=(q[e.s]||0)+e.v*w*.5;break;case"next":nx[e.x]=(nx[e.x]||0)+e.p*w*Math.min(1,R/Math.max(.05,e.x==="A"?atk:uses[e.x]||.05));break;
      case"cdr":for(const x of e.x==="*"?["Q","W","E"]:[e.x])(cdr[x]??=[0,0])[e.pct?1:0]+=R*e.v*w;break;case"shield":shRate+=r;healV.s=1;heals.push([e.v,r*w]);break;case"heal":heals.push([e.v,r*w]);break;case"atk":extraAtk+=r*w;break;
      case"shred":{const up=Math.min(e.st,r*e.T/1.5);if(e.a)shA.push(1-Math.min(.6,e.a*w*up));if(e.m)shM.push(1-Math.min(.6,e.m*w*up));break}case"exec":exec=Math.max(exec,e.p*w);break}}}
    for(const p of PH){if(p.heal6){const h=hUp(6);q.as=(q.as||0)+(p.heal6.as||0)*h;q.ah=(q.ah||0)+(p.heal6.ah||0)*h}if(p.cc==="as")q.as=(q.as||0)+(ranged?.2:.3)*Math.min(1,cc*(ranged?4:8))}
    const fAp=S("apF")+PH.reduce((n,p)=>n+(p.heal6&&p.heal6.ap||0),0)*hUp(6);
    /* stats */
    const hi=(I.hp||0)*(1+S("hpi")),H0=(B.hp+hi)*(1+(q.hp||0)),MN0=B.mn+(I.mn||0),MN=MN0*(1+(q.mn||0));let H=H0+S("hbx")*(H0-B.hp);
    /* Sion : chaque élimination ajoute des PV jusqu’au retour à la Fontaine. Vérifié sur une capture : 325 600 PV à l’écran, 329 700 calculés. */
    const kHP=id==="sion"&&rank("W")?STACK*(4+11*(z.lane?.03:1/fam+.01)):0;H+=kHP;H+=H*S("rHP")*on5("R",9);if(id==="lulu")H+=(C.spells.R?425:0)*on5("R",7);
    let ar=(B.ar+(I.ar||0)*(1+S("resx")))*(1+(q.ar||0)+S("arx")),mr=(B.mr+(I.mr||0)*(1+S("resx")))*(1+(q.mr||0)+S("mrx")),ad=(B.ad+(I.ad||0))*(1+(q.ad||0)+S("adx")),ap=((I.ap||0)+fAp)*(1+(q.ap||0)+S("apx"));
    if(id==="garen"&&rank("W")){ar+=27;mr+=27}if(id==="braum"&&rank("W")){const u=on5("W",3),b=15+5*rank("W");ar+=u*(b+.36*(I.ar||0));mr+=u*(b+.36*(I.mr||0))}if(id==="singed"&&rank("R")){const u=on5("R",25),b=30*rank("R")-5;ar+=u*b;mr+=u*b}
    if(P.some(p=>p.hemo)&&(I.ls||0)+(I.ov||0)+(q.ls||0)+(q.ov||0)>=.3)H+=500;
    const V=()=>({A:ad,AB:Math.max(0,ad-B.ad),A0:B.ad,P:ap,H,HB:Math.max(0,H-B.hp),MM:H*.3,R:ar,RB:Math.max(0,ar-B.ar),M:Math.max(0,mr-B.mr*.0),N:MN,NI:I.mn||0,S:H*.12,L:H*.02,E:(I.le||0)+S("le"),TH:TF,TM:TF*.45,TC:TF*.55});
    const ev2=(v,s)=>{let t=0;for(const k in v)t+=v[k]*(s[k]||0);return t};
    let s=V();for(const[p,ks]of PC)for(const to of ks){/* L’Armure sanguine ignore les PV que Sion gagne en chasse : 5 888 d’attaque relevés en jeu avec 156 k PV. */const x=ev2(p.cv[to],p.cv.ad&&p.cv.ad.HB&&kHP?{...s,HB:Math.max(0,s.HB-kHP)}:s);if(to==="ad")ad+=x;else if(to==="ap")ap+=x*(1+S("apx"));else H+=x}
    s=V();let dA=0,dP=0;for(const[to,v,w]of conv){const x=ev2(v,s)*w;if(to==="ad")dA+=x;else dP+=x}ad+=dA;ap+=dP;
    let cr=(I.cr||0)+(q.cr||0)+(id==="twitch"?(own.x3?.[0]||0)*Math.max(0,Math.min(1,(PST-2)/4)):0)+crK*Math.min(.3,S("crHB")*(H-B.hp)),cd=2+(I.cd||0)+(q.cd||0)+(I.cr||0)*S("cdc");if(id==="yasuo"||id==="yone"){cr*=2;cd-=.1;if(cr>1)ad+=50*(cr-1)}if(has("ie")&&cr>1)cd+=2*Math.min(1,(id==="yasuo"||id==="yone"?0:cr-1));cr=Math.min(1,cr);
    const bas=B.as1+(I.as||0)+(q.as||0)+S("as")+(id==="ezreal"?.5*ramp(5/Math.max(.2,hitsS),6):id==="irelia"?4*(.1+.15*lv)*ramp(4/Math.max(.2,allUse),6):id==="locke"&&rank("W")?(.4+.3*lv)*on5("W",5):id==="zeri"?.3*on5("R",5):id==="twitch"?(own.x9?.[0]||0)*on5("W",3):0);let as=B.as*(1+bas);
    const qr=k=>C.spells[k]?.as?.[Math.max(0,rank(k)-1)]||0;if(id==="twitch")as+=B.as*qr("Q")*Math.min(1,(uses.Q||0)*(6+(own.x4?.[0]||0)));if(id==="draven")as+=B.as*qr("W")*.7;if(id==="lulu")as+=B.as*qr("W")*.2;if(id==="galio")as+=B.as*.2;
    if(id==="zeri"){if(as>1.5){ad+=(as-1.5)*40;as=1.5}}else if(as>2)as=2+(as-2)/2;
    if(id==="twitch")ad+=(C.spells.R.ad[Math.max(0,rank("R")-1)]||0)*Math.min(1,(uses.R||0)*6);if(id==="darius")ad+=60*full(5/Math.max(.5,atk+hitsS/T3),5);if(id==="singed")ap+=(rank("R")?30*rank("R")-5:0)*on5("R",25);
    s=V();
    /* résistances et amplifications */
    if(id==="sion")shA.push(1-.25*on5("E",4)/T3);if(id==="aurelion-sol")exec=Math.max(exec,25/TH);if(id==="locke")exec=Math.max(exec,.11*on5("R",5));
    const mit=(res,sh,flat,pct,fl2)=>{let r=res*sh-flat;if(r>0)r*=1-Math.min(.8,pct);const ex=Math.max(0,fl2-Math.max(0,r));r=Math.max(r>0?0:r,r-fl2);return(r>=0?100/(100+r):2-100/(100-r))*(1+.0015*ex)};
    const RA=mit(TA,shA.reduce((a,b)=>a*b,1)*(1-S("shA")),S("shF"),1-(1-(I.pa||0))*(1-(q.pa||0))*(1-S("pa"))*(1-(id==="darius"&&rank("E")?.15+.05*rank("E"):id==="twitch"?(own.x12?.[0]||0)*on5("R",6):0)),(I.le||0)+(q.le||0)+S("le")+y12*1.2*s.AB/100),RM=mit(TM,shM.reduce((a,b)=>a*b,1)*(1-S("shM")),S("shF"),1-(1-(I.pm||0))*(1-(q.pm||0))*(1-S("pm")),I.pf||0);
    let all=down*(1+(q.dd||0))*(1+S("amp"))*(1+exec)*(1+S("heal5")*hUp(5))*(1+PH.reduce((n,p)=>n+(p.cc==="amp"?.07:0),0)*Math.min(1,imm*5))*(1+S("far")*(FAR.test(id)?.07:.01));for(const[p,m]of asd)all*=1+Math.min(m,p*bas);
    const ty=(t)=>{if(t==="a")t=ap>s.AB?"m":"p";return t==="p"?RA*(1+S("ampP")):t==="m"?RM*(1+S("ampM")):1};
    const cS=mu[0]*adj*(1+(q.dS||0))*(1+S("ampS")),cA=mu[1]*adj,cI=mu[2]*adj*(1+(q.dI||0));
    /* Dégâts perdus quand un coup dépasse les PV qui restent au monstre : un coup qui vaut deux fois ses PV n’en utilise que la moitié. */
    const eff=v=>{const y=v*all/TH;return y<2?1/(1+y/2):1/y};
    out={};let late=0,solo1=0;const hitK={};const put=(k,v,d,n=1)=>{out[k]=(out[k]||0)+v*all;solo1+=n?v*all/n:0;late+=v*all*(d??(k==="attaques"||k==="objets"?.2:lagOf(k)))};let sum=0;
    /* sorts */
    const nu={};let tot=0;mRaw=id==="singed"?13:0;let busy=0,shieldRate=shRate;
    for(const k of"QWER"){const sp=C.spells[k],rk=rank(k);if(!sp||!rk)continue;const g=i=>(a,j=rk-1)=>a?a[Math.min(j,a.length-1)]:0,at=g();
      let h=(I.ah||0)+(q.ah||0)+(z12?Math.min(4.8,MN/400*.3)*z12:0)+(AH[k]||0)+(k==="R"?S("ahR"):S("ahQ"))+S("ahAD")*s.AB,c=sp.cd?at(sp.cd):1;if((id==="yasuo"||id==="yone")&&k==="Q"){c=Math.max(1.33,c*(1-Math.min(.67,bas*.6)));h=0}if(id==="yone"&&k==="W"){c=Math.max(6,c*(1-Math.min(.57,bas*.6)));h=0}if(id==="yasuo"&&k==="E"){c=Math.max(.6,(11-rk)/(fam*.6));h=0}if(id==="aurelion-sol"&&k==="W")c+=3*(1+h/100);if(id==="singed"&&k==="Q")c=1;
      c=Math.max(.4,c*(1+(CX[k]||0))/(1+h/100));const cc=cdr[k]||[0,0];let speed=1+cc[0]+cc[1]*c*.5;if(k!=="R"&&has("nav"))speed+=atk*.15*c*.5;if(k==="R")speed+=kills*S("arc")*c*.5;if(id==="ezreal")speed+=1.5*(uses.Q||0);if(id==="locke"&&k==="E")speed+=Math.min(1,kills*.5)*c/10;if(id==="zeri"&&k==="E")speed+=atk*(.5+cr);if(id==="katarina")speed+=kills*1.65+(k==="E"?(uses.Q||0)+(uses.W||0):0)*c*.8;if(id==="darius"&&k==="W")speed+=kills*c*.2;if(id==="twitch"&&k==="Q")speed+=atk*cr*(own.x6?.[0]||0);
      /* Les délais courent aussi pendant la marche : un sort est souvent prêt au début du combat. */
      let u=Math.min(speed*(F+lag+tf)/(c*F),speed/c+1/F);/* Irelia garde son Q pour achever un monstre ou dépenser une marque du E ou du R. */if(id==="irelia"&&k==="Q")u=.25/c+.5/F+kills*Math.min(.75,qK)+(uses.E||0)*1.4+(uses.R||0)*T3;
      const ct=id==="irelia"&&k==="W"?.75:(sp.cast||0)*((id==="yasuo"||id==="yone"||id==="zeri")&&/[QW]/.test(k)?1-Math.min(.5,bas*.45):1);u=Math.min(u,1/Math.max(.55,ct+.35));if(id==="kayn"&&k==="R")u*=.15;if(k==="R")u=Math.min(u,.5/F+.02);if(id==="yasuo"&&k==="R")u=Math.min(u,(uses.Q||0)/3);u*=id==="irelia"&&k==="W"?.75:.88;if(sp.mana){mRaw+=u*sp.mana[Math.min(rk-1,sp.mana.length-1)];}if(CAD[id]&&CAD[id][k])u*=CAD[id][k];u*=room;tot+=u/Math.max(.05,room)*Math.max(.5,ct);nu[k]=u;busy+=u*(ct+(id==="garen"&&k==="E"?3:0)+(id==="katarina"&&k==="R"?2.5:0));
      if(sp.g.some(x=>x.t==="s"))shieldRate+=u;
      sp.g.forEach((G,gi)=>{if(G.t==="s")return;if(id==="ezreal"&&k==="R"&&gi===0)return;if(id==="locke"&&k==="Q"&&(gi===1||gi===2))return;if(id==="draven"&&k==="Q")return;if(id==="zeri"&&k==="Q")return;
        const r={};for(const x in G.r)r[x]=at(G.r[x]);let v=at(G.b)+ev2(r,s),t=G.t,hits=((K.h||{})[k]||1),n=((K.n||{})[k]||1)*((K.m||{})[k]||1);if(magic[k]&&t!=="t")t=magic[k];
        if(id==="garen"&&k==="E")hits+=Math.floor(bas/.25);if(id==="twitch"&&k==="E"&&gi>0)hits*=PST;if(id==="lulu"&&k==="Q"&&gi===1)n=1.3;if(z.lane){if(id==="sion"&&k==="Q")v*=.48;if(id==="lulu"&&k==="Q")v*=.7;if(id==="irelia"&&k==="Q")v+=50+187*lv}if(id==="singed"&&k==="Q")n=1.9;if(id==="darius"&&k==="R")v*=2;if(id==="ezreal"&&k==="W")n=1;if(id==="ahri"&&k==="W")v*=1.2;if(id==="yasuo"&&k==="E")v*=1+ramp(4/Math.max(.3,u),5);
        let cm=1;const px=(critx[k]||0)+(critx["*"]||0);if((id==="yasuo"||id==="yone")&&k==="Q")cm=1+cr*(cd-1)*.85;else if(id==="garen"&&k==="E")cm=1+cr*(cd-1)*Math.max(.3,px);else if(px)cm=1+cr*(cd-1)*px;
        const one=v*hits*cm*cS*(1+(D[k]||0))*(1+(nx[k]||0)),w=ty(t)+(G.dup?RM:0);hitK[k]=(hitK[k]||0)+one*w*all;put(k,one*w*u*n*eff(one*w),undefined,n)})}
    uses=nu;
    /* Une compétence à la fois, avec une demi-seconde au moins entre deux. */
    room=Math.min(1,.95/Math.max(.01,tot));
    /* Mana : la régénération et 5 % du mana max par élimination. Le manque est comblé par de grandes potions (200 de mana, 12 d’or), retirées de l’or/h. */
    if(C.base.mn&&mRaw){const get=lerp(MREG[id]||[4,5.9,6.1],Math.min(L,100))*(F+tf)+.05*MN*fam+(id==="ezreal"?(nu.W||0)*55*F:0);pot=Math.max(0,mRaw*F-get)/(F+tf)*18}
    /* passifs de champion */
    stars=id==="aurelion-sol"?1.3*(1+(nu.W?Math.min(.85,3*nu.W):0)):0;
    const PV=(a,b)=>(a+(b/1.0998-a)*lv);
    if(id==="aurelion-sol"){const wu=nu.W?Math.min(.85,3*nu.W):0;put("P",(PV(12,131)+5*rank("W")+.25*ap)*.571*2.3*(1+wu*1.8)*cS*RM,undefined,2.3)}
    if(id==="braum")put("P",PV(26,215)*atk*.32*cS*RM);if(id==="darius")put("P",(PV(3.3,8.2)+.063*s.AB)*2.5*5/1.25*1.5*ramp(5/Math.max(.5,atk+hitsS/T3),0)*(z.lane?.4:1)*cS*RA,undefined,1.5);
    if(id==="galio")put("P",(PV(15,126)+ad+.4*ap+.6*Math.max(0,mr-B.mr))*Math.min(atk,.2+.6*(nu.Q||0)+.6*(nu.E||0))*1.8*cS*RM,undefined,1.8);
    if(id==="katarina")put("P",((L<20?68+237*(L-1)/19:L<45?275+(L-20)*12:612)+ap+.6*s.AB)*((nu.Q||0)+(nu.W||0))*.85*T3*cS*RM,undefined,T3);
    if(id==="lux")put("P",(PV(30,219)+.35*ap)*Math.min(atk,(nu.Q||0)*1.6+(nu.E||0)*T3+(nu.R||0)*T3)*cS*RM);
    if(id==="twitch")put("P",(PV(1,5.48)+.03*ap)*PST*.75*T3*.8*mu[0]*adj*(1+(q.dt||0)),undefined,T3*.8);
    /* attaques */
    let a=as*Math.max(.35,1-busy)*(ranged?.92:.85)*(id==="singed"?.35:id==="aurelion-sol"?.55:1)+extraAtk*.5;atk=a;const crA=1+cr*(cd-1),amA=(1+(q.dA||0))*(1+(nx.A||0))*(1+S("ampA"));
    let av=ad,at0=magic.A||"p";if(id==="zeri"){const G=C.spells.Q.g[0],rk=rank("Q")-1;av=G.b[rk]+G.r.A[rk]*ad;const batt=a*.1+Math.min(1,tf*515/4000)/F;a=Math.max(.2,a-batt);atk=a;put("P",(75+85*lv+1.1*ap+Math.min(300,(.01+.1*lv)*TH))*batt*cS*RM);
      const eu=Math.min(1,(nu.E||0)*5),er=Math.max(0,rank("E")-1);put("E",eu*a*cA*(av*(.8+.05*er)*(T3-1)*.6*crA*RA+(22+2*er+.2*ap)*crA*RM),undefined,3);put("R",on5("R",5)*a*.4*ad*(1+cr*.4)*(T3-1)*cA*RA,undefined,0)}
    if(id==="draven"){const G=C.spells.Q.g[0],rk=Math.max(0,rank("Q")-1);av+=(G.b[rk]+G.r.AB[rk]*s.AB)*.8*(1+(D.Q||0))}
    let auto=av*crA*a*cA*amA*ty(at0);if(id==="yone")auto=av*crA*a*cA*amA*(.75*RA+.25*RM);const ef=eff(auto/Math.max(.1,a)+(on0*cI));auto*=ef;put("attaques",auto);
    if(id==="twitch"&&nu.R)put("attaques",auto*Math.min(1,nu.R*6)*.6,undefined,0);
    let extra=0;if(id==="irelia")extra=PV(10,67)+.2*s.AB;if(id==="locke")extra=(PV(5,44)+.1*ap)*1.4;if(id==="lulu")extra=3*(PV(5,43)+.05*ap);const fe=id==="irelia"?full(4/Math.max(.2,allUse),6):1;if(extra)put("P",extra*fe*(a+(id==="irelia"?(nu.Q||0)+S("bolt")*(T3-1)*a/.4:0))*cS*RM);
    if(id==="yone"){let g=(out.attaques||0)+(out.Q||0)+(out.W||0)+(out.R||0);out.E=(out.E||0)+g*Math.min(1,(nu.E||0)*5)*(.225+.025*rank("E"))*.4}
    if(id==="kayn"&&form==="y"){const g=(out.attaques||0)+(out.Q||0)+(out.W||0)+(out.R||0);out.P=(out.P||0)+g*(.2+.2*lv)*Math.min(1,3/F)*RM/RA}
    /* objets et talents à l'impact */
    let on=0;for(const p of PO)if(p.heal6&&p.heal6.on)on+=p.heal6.on*hUp(6)*RM;for(const p of PO)if(p.on){let v=p.on[0]+ev2(p.on[1],s);if(p.cap)v=Math.min(v,p.cap);on+=v*(ranged&&p.on[3]?p.on[3]:1)*ty(p.on[2])}
    on0=on;const kh=K.hit?(nu[K.hit]||0)*1:0,rep=1+S("rep"),bolts=S("bolt")*(T3-1),n1=a*rep+kh+(has("sbHit")?Math.min(a,allUse,.6):0);
    put("objets",on*eff(on*cI+ad*cA*RA)*n1*cI);if(has("sec")||bolts)put("objets",on*eff(on*cI+ad*cA*RA)*((has("sec")?a/6*1.2:0)+(bolts?a*(T3-1):0))*cI,undefined,0);if(id==="twitch")put("objets",on*a*on5("R",6)*.6*(T3-1)*cI,undefined,0);if(id==="katarina"&&nu.R)put("objets",on*15*T3*(.2+.05*rank("R"))*nu.R*cI,undefined,T3);if(bolts)put("objets",ad*S("bolt")*(T3-1)*a*crA*cI*RA,undefined,0);
    /* Part des monstres que le Q d’Irelia peut achever : elle suit les dégâts du Q et des effets à l’impact, calée sur des compteurs réels. */
    if(id==="irelia"&&nu.Q)qK=(qK+QK*((out.Q||0)/nu.Q+(on*cI+(PV(10,67)+.2*s.AB)*full(4/Math.max(.2,allUse),6)*cS*RM)*all)/TH)/2;
    const hit=hitE.reduce((x,y)=>x+y,0);put("talents",on*hit*TAL*cI);
    const capv=(v,c)=>c?Math.min(c,v):v;for(const p of PX){if(p.fam)put("objets",(p.fam[0]+ev2(p.fam[1],s))/Math.max(F,10)*ty(p.fam[2])*cI);if(p.boom)put("objets",(p.boom[0]+ev2(p.boom[1],s))*kills*(T3-1)*ty(p.boom[2])*cI,undefined,0);if(p.bubble)put("objets",p.bubble*Math.min(hsr,1/8)*RM*cI);
      if(p.nth)put("objets",capv(p.nth[1]+ev2(p.nth[2],s),p.nthCap)*(p.en?(p.en>1?a*p.en/100:0)+Math.min(1,tf*515/2400)/F:a*rep/p.nth[0])*p.nth[4]*(ranged?p.nth[5]:1)*ty(p.nth[3])*cI,undefined,p.nth[4]);if(p.sb)put("objets",capv(p.sb[0]+ev2(p.sb[1],s),p.sbCap&&p.sbCap+1.0*s.A0)*Math.min(a+kh,Object.values(nu).reduce((x,y)=>x+y,0),.6)*ty(p.sb[2])*cI);
      if(p.cl)put("objets",ad*p.cl*(ranged?.5:1)*1.2*(a+kh)*cI*RA,undefined,0);if(p.cl2)put("objets",H*p.cl2*(ranged?.5:1)*1*(a+kh)*cI*RA,undefined,0);if(p.aura)put("objets",(p.aura[0]+ev2(p.aura[1],s))*T3*.85*ty(p.aura[2])*cI,undefined,T3);
      if(p.burn){let v=p.burn[0]+ev2(p.burn[1],s);if(p.cap)v=Math.min(v,p.cap);put("objets",v*Math.min(T3,(hitsS+procs+(id==="aurelion-sol"?1:0))*3)*(1+(q.dt||0))*ty(p.burn[2])*cI,undefined,T3)}
      if(p.sp)put("objets",capv((p.sp[1]+ev2(p.sp[2],s))*(ranged&&p.spR||1),p.spCap)*(p.sp[4]||1)/(p.sp[0]*(1+(q.ci||0))+1.5)*ty(p.sp[3])*cI,undefined,p.sp[4]||1);if(p.mob)put("objets",(p.mob[0]+ev2(p.mob[1],s))*(p.once?1/F:Math.min(Math.max(kills,.2),p.hand?a+kh:9))*ty(p.mob[2])*cI);if(p.ult)put("objets",(p.ult[0]+ev2(p.ult[1],s))*(nu.R||0)*T3*ty(p.ult[2])*cI,undefined,T3);if(p.hurt)put("objets",(p.hurt[0]+ev2(p.hurt[1],s))*1.3*ty(p.hurt[2])*cI)}
    if(has("bleed"))put("objets",auto*cr*S("bleed"));if(has("mor"))out.objets=(out.objets||0)+S("mor")*[..."QWER"].reduce((x,k)=>x+(C.spells[k].g.some(G=>G.t==="m")?out[k]||0:0),0);
    /* dégâts propres des talents */
    for(const[v,t,r,k,d,f,m=1]of dmg){const o=ev2(v,s)*TAL*cS*(k==="dot"?1+(q.dt||0):1)*ty(t);if(f.on==="h"||f.on==="u")hitK[f.x]=(hitK[f.x]||0)+o*all*(f.every?1/f.every:1);put("talents",o*r*eff(o),d,m)}
    if(id==="twitch"){const o=k=>own[k]?.[0]||0,tox=ap+.3*B.ad,ea=ad*crA*cA*amA*RA,e=nu.E||0,six=Math.max(0,Math.min(1,(PST-2)/4)),ru=on5("R",6);
      put("talents",auto*(o("x1")/3+o("x8")*six)+o("x2")*ad*PST*e*1.5*mu[0]*adj*RA+o("x5")*ad*a/3*1.3*mu[0]*adj*RA+o("x11")*ad*e*six*1.7*1.5*mu[0]*adj*RA+o("x14")*ad*(nu.R||0)*2*mu[0]*adj*RA+o("x15")*ad*a/3*ru*1.6*mu[0]*adj*RA+o("x16")*auto*ru*.33*1.6+(TWC[2]?.35*ad*a/3*ru*mu[0]*adj*RA*T3:0)+(TWC[3]?.25*ad*e*ru*T3*mu[0]*adj*RA:0),1.2,1.5);
      const m=mu[0]*adj*RM,yE=o("y1")*PST*e*1.5+o("y6")*e*2*1.5+o("y11")*e*1.7;put("talents",(yE*(1+o("y7")*.5+o("y8")*.7+o("y9")*.3)*(1+o("y16")*.6)*(1+o("y13")*.2)+o("y3")*a*six+o("y4")*(nu.W||0)*T3+o("y5")*(nu.W||0)*Math.max(.5,PST*.6)*T3+o("y14")*(nu.W||0)*1.7+o("y15")*e*six*3*.4*T3+(TWC[0]?.4*o("y5")*Math.min(e,nu.W||0)*PST*.6*T3:0))*tox*m,1.8,T3*.8)}
    sum=0;for(const k in out)sum+=out[k];lag=sum?late/sum:0;DPS=it<3&&!W0?sum:(DPS+sum)/2;ONE=it<3&&!W0?solo1:(ONE+solo1)/2;if(id==="twitch")PST=(PST+Math.max(.5,Math.min(6,.6*F*(atk*(1+bolts+on5("R",6)*(T3-1))+(nu.W||0)*3*T3)/Math.max(1.5,nM*.6))))/2;kills=Math.min(1.6*nM/3,nM/(camp()+.7));out.shieldRate=shieldRate;hsr=(KITHS[id]?KITHS[id](nu)||0:id==="ahri"?kills/9:0)+shRate+heals.reduce((n,h)=>n+h[1],0);shieldUp=Math.min(.8,shieldRate*2.5);
    /* On s’arrête quand le résultat ne bouge plus, pas après un nombre fixe de tours. */
    calm=Math.abs(sum/Math.max(1,was)-1)<.0015?calm+1:0;
    if(calm>1&&it>(W0?3:5)||it===39){
      CHAUD={id,L,z,uses,DPS,ONE,kills,atk,hsr,stars,qK,on0,room,lag};delete out.shieldRate;const kdr=id==="garen"?(.21+.04*rank("W"))*on5("W",4):id==="braum"?(.3+.05*rank("E"))*.7*on5("E",3.5):id==="galio"?(.2+.05*rank("W"))*.7*on5("W",3.25):id==="irelia"?(.4+.3*lv)*.8*on5("W",.75):0,dr=(1+(q.dr||0))*(1-Math.min(.5,S("dr")))*(1-kdr),ls=(I.ls||0)+(q.ls||0),ov=(I.ov||0)+(q.ov||0);let hs=0;for(const[v,r]of heals)hs+=ev2(v,s)*r;
      /* Soins par seconde de combat : vol de vie, talents, passif du champion, objets. */
      const sorts=[..."QWER"].reduce((n,k)=>n+(out[k]||0),0),miss=.35*H,reg=lerp({"yone":[1.5,2.5,2.2],"yasuo":[1.3,2.4,2.2],"garen":[1.6,2.3,2.1]}[id]||[1.2,2,1.8],Math.min(L,100));
      let kh2=reg;if(id==="garen")kh2+=H*(.015+.086*lv)/5;if(id==="ahri")kh2+=(PV(35,104)+.2*ap)*kills/9;if(id==="irelia")kh2+=(nu.Q||0)*(.08+.01*rank("Q"))*ad;if(id==="darius")kh2+=(nu.Q||0)*.17*Math.min(3,T3)*miss;if(id==="locke")kh2+=(nu.W||0)*(100+.6*ap);if(id==="kayn"){kh2+=((80+10*rank("E"))+.45*s.AB)/(F+tf);if(form==="x")kh2+=.25*sorts*.4}
      if(TWC[1])kh2+=.02*H*(nu.E||0);if(id==="yasuo")kh2+=(125+475*lv)*.08;for(const k of"QWER"){const g=C.spells[k]&&C.spells[k].g.find(x=>x.t==="s"),rk=rank(k);if(g&&rk){const a1={};for(const x in g.r)a1[x]=g.r[x][Math.min(rk-1,g.r[x].length-1)];kh2+=((g.b?g.b[Math.min(rk-1,g.b.length-1)]:0)+ev2(a1,s))*(nu[k]||0)}}
      for(const p of P){if(p.hs)kh2+=p.hs[0]+ev2(p.hs[1],s);if(p.hh)kh2+=(p.hh[0]+ev2(p.hh[1],s))*a;if(p.hk)kh2+=(p.hk[0]+ev2(p.hk[1],s))*kills;if(p.hSpell)kh2+=p.hSpell*sorts*.4;if(p.hemo)kh2+=.1*sum*.4;if(p.warm&&H-B.hp>2000)kh2+=.03*H*Math.max(0,tf-3)/(F+tf);if(p.sbHeal)kh2+=p.sbHeal*(p.sb[0]+ev2(p.sb[1],s))*Math.min(a+kh,.6)*RA*cI*.4}
      const heal=(.4*(ls*((out.attaques||0)+(K.hit?out.Q||0:0))+ov*sum)+hs*mu[2]+kh2)*(1+(q.hl||0)+S("hl"));
      /* Résistance : PV, réserves de secours et huit secondes de soins, puis armure, résistance magique et réductions. */
      const sv=P.reduce((n,p)=>n+(p.sv?(p.sv[0]+ev2(p.sv[1],s))*p.sv[2]:0),0)+(id==="galio"&&rank("W")?(.05+.03*rank("W"))*H*.4:0),/* Pour Sion, la résistance est jugée sans ces PV : c’est au début de la chasse qu’il est fragile. */own0=Math.max(1,H-kHP)/H,life=own0*(H+sv+8*Math.min(heal,.12*H));
      /* Trajet propre au champion : vol d’Aurelion Sol, traversée de Kayn, camouflage de Twitch, potion de Singed. */
      const cyc=F+tf,Pm=P.slice(),bt=items.find(i=>i.id&&isBoots(i.id));/* La vitesse des bottes compte double après 3 s hors combat. */if(bt&&bt.s.ms)Pm.push({oc:[bt.s.ms,3]});const dash=(p,d,k)=>Pm.push({af:[0,p*Math.min(1,(nu[k]||0)*F),d]});if(id==="aurelion-sol"&&rank("E"))dash(.7+.15*rank("E"),8,"E");if(id==="kayn"&&rank("E"))dash(form==="y"?.7:.4,1.5,"E");if(id==="singed"&&rank("R"))Pm.push({af:[(30*rank("R")-5)*on5("R",25),0,99]});if(id==="twitch"&&rank("Q"))dash(.1,5,"Q");
      /* Draven : l’Adulation, gagnée par élimination et par hache, devient de l’or à chaque élite. */
      const gx=1+S("gold")+(id==="draven"?.0585/fam*25/18+2/18*(1+a*F/fam*.7):0);
      /* Coup le plus fort sur un seul monstre, en part de ses PV : à partir de 1, il one-shot. */
      hitK.A=av*crA*cA*amA*ty(at0)*all+on*cI*all;let shot=0,shotK="";for(const k in hitK)if((k==="A"||nu[k]>.02)&&hitK[k]/TH>shot){shot=hitK[k]/TH;shotK=k}
      /* Survie : dégâts du camp pendant le combat, puis du boss, comparés aux PV, aux réserves et aux soins. De loin, un champion en prend moins. */
      const cut=(res)=>100/(100+Math.max(0,res))*Math.max(.25,dr),kite=ranged?.6:1,/* 2,2 : écart mesuré entre les dégâts subis par Irelia et ce calcul */inC=2.2*cp.reduce((n,m)=>n+m.n*m.rt*(m.n>1?.5:.85)*(m.d+m.pc*H*.6)*cut(m.mg?mr:ar),0)*kite,bossK=bo?(mit(bo.ar,shA.reduce((a,b)=>a*b,1)*(1-S("shA")),S("shF"),1-(1-(I.pa||0))*(1-(q.pa||0))*(1-S("pa")),(I.le||0)+S("le"))/RA+mit(bo.mr,shM.reduce((a,b)=>a*b,1)*(1-S("shM")),S("shF"),1-(1-(I.pm||0))*(1-(q.pm||0))*(1-S("pm")),I.pf||0)/RM)/2:1;
      const Tb=bo?bo.hp/Math.max(50,solo1*bossK*.8):0,inB=bo?bo.d*bo.rt*1.5*cut(bo.mg?mr:ar)*kite:0,T=camp(),lossC=Math.max(0,inC-heal)*T,lossB=Math.max(0,inB-heal)*Tb,soinH=Math.max(0,lossC+(bo?fam/(z.per||490)*lossB:0)-reg*tf)/(T+tf)*3600/230,/* Une potion de soin rend 121 PV (273 à l’écran au niveau 132), au plus toutes les 2 s : elle se boit seule, donc la survie ne pousse vers la résistance que si même ça ne suffit pas. */safe=own0*(H+sv)/Math.max(1,1.4*Math.max(0,lossB-60*Tb)+2.5*Math.max(0,lossC-60*T));
      return{shot,shotK,safe,lossB:lossB/(own0*(H+sv)),lossC:lossC/(own0*(H+sv)),Tb,soinH,dps:sum,ehp:life*(1+(ar+mr)/200)/Math.max(.25,dr),heal,pot,parts:out,uses:nu,stats:{ad,ap,hp:H,as,cr,cd,ar,mr},cover:total?cover/total:1,...hunt(id,L,z,T,Tb,(lerp(C.base.ms,L)+(I.ms||0))*(1+(I.mp||0)+(q.ms||0)),Pm,a+kh,gx,lag,pot+soinH)}}
  }
}
/* Une chasse alterne trajets et combats. WALK est le trajet moyen entre deux familles de monstres, à 395 de vitesse,
   calé sur des compteurs réels du jeu. Au-dessus de la zone, chaque niveau retire 5 % des gains. Un boss vient environ toutes les 490 éliminations. */
/* Vitesse moyenne pendant un trajet : certains bonus ne durent que quelques secondes, d’autres attendent la fin du combat. */
function travel(ms,P,hits,k=1){
  const tf=WALK*k*legs(ms);let flat=0,pct=0;for(const p of P||[]){if(p.oc)flat+=p.oc[0]*Math.max(0,1-p.oc[1]/tf);if(p.af){const u=Math.min(1,p.af[2]/tf)*(p.af[3]?Math.min(1,hits/p.af[3]):1);flat+=p.af[0]*u;pct+=p.af[1]*u}}
  return(ms+flat)*(1+pct);
}
function hunt(id,L,z,T,Tb,ms0,P,rate,gx=1,lag=0,pot=0){
  const ms=travel(ms0,P,(rate||0)*T,zw(z)),fam=z.fam||3,wc=WALK*zw(z)*legs(ms),pb=z.b?fam/(z.per||490):0,walk=wc*(1+pb)/fam,fight=(Math.max(1,T)+lag+pb*Tb)/fam,quick=(walk+fight)*fam,wait=z.nf?(z.re+T)/(.6*z.nf):0,/* Une famille met plus de 30 s à renaître : trop rapide, le champion trouve des clairières vides. Un circuit passe par une partie des familles, comptée à 60 %. */kph=3600*fam/((quick**6+wait**6)**(1/6)),p=z.pay&&z.pay[id],f=Math.max(0,Math.min(1,(L-z.min)/(z.max-z.min))),at=i=>p?p[0][i]+(p[1][i]-p[0][i])*f:0,keep=Math.max(.1,1-.05*Math.max(0,L-z.max));
  return{kph,xph:kph*(at(0)+at(2)*pb/fam)*keep*BONUS[0],gph:kph*(at(1)*gx+at(3)*pb/fam)*keep*BONUS[1]-pot*12,walk,fight,ms,lph:kph/((z.loot[0]+z.loot[1])/2)};
}
function inZone(z,f){const a=HZ,b=T3;HZ=z;if(z)T3=b*(z.fam>4?1.4:1);try{return f()}finally{HZ=a;T3=b}}
const jungle=L=>GAME.zones.filter(z=>z.fam&&z.open<=L);
/* Zones ouvertes, de la plus rentable à la moins rentable. */
function zoneRank(id,L,items,pts){return jungle(L).map(z=>({z,r:inZone(z,()=>simulate(id,L,items,pts))})).sort((a,b)=>b.r.xph-a.r.xph)}
/* Cale le trajet et les bonus du compte sur les chiffres du panneau de chasse. */
function calibrate(id,L,items,pts,z,real){
  const w=WALK,b=BONUS;WALK=5.9;BONUS=[1,1];const r=inZone(z,()=>simulate(id,L,items,pts));let walk=5.9;
  if(real.kph>0)walk=Math.max(1,Math.min(60,(3600/real.kph-r.fight)*(z.fam||3)/legs(r.ms)/zw(z)));
  const k=real.kph>0?real.kph:r.kph,out={walk,bx:real.xph>0?real.xph/(r.xph/r.kph*k):1,bg:real.gph>0?real.gph/(r.gph/r.kph*k):1,guess:r.kph};WALK=w;BONUS=b;return out;
}
/* Production : l’XP/h et l’or/h comptent autant, et les deux suivent les éliminations par heure. */
const prod=r=>Math.sqrt(Math.max(1,r.xph)*Math.max(1,r.gph)),score=r=>r.xph?prod(r):r.dps;
/* Répartit n points dans un chemin, dans l'ordre conseillé, avec les choix ch = [talent de la 4e rangée, posture, talent de la 7e rangée, sommet]. */
function spend(C,p,n,ch){
  const T=C.paths[p].talents,k="xyz"[p],o={},order=[1,2,3,4,5,ch[0],ch[1],11,13-ch[0],ch[2],25-ch[2],14,ch[3]||17];
  for(const i of order){const t=T[i-1],r=trank(t,n);if(r>0)o[k+i]=r;n-=tcost(t,r);if(r<t[1])break}
  return o;
}
const spent=(C,pts)=>Object.entries(pts).reduce((n,[k,v])=>n+(k==="root"?v:tcost(talOf(C,k),v)),0);
/* Un arbre est valable si chaque rangée a assez de points en dessous d’elle dans son chemin, avec une seule posture et un seul sommet par chemin. */
function legal(C,pts){
  for(const p of[0,1,2]){const T=C.paths[p].talents,k="xyz"[p],u=[];for(let i=1;i<=17;i++)if(pts[k+i]>0)u.push(i);if(!u.length)continue;
    if(u.filter(i=>i>7&&i<11).length>1||u.filter(i=>i>14).length>1)return false;
    for(const i of u){const g=T[i-1][3];if(g&&u.reduce((n,j)=>n+(T[j-1][3]<g?tcost(T[j-1],pts[k+j]):0),0)<g)return false}}
  return true;
}
const ideal=(C,p)=>C.paths[p].gear.map(id=>itemReal({itemId:id,q:"A",refine:0}));
/* Meilleurs choix de talents d'un chemin, à un niveau donné. */
function bestTree(id,p,L,items){
  const C=GAME.champs[id],n=L;let best=null;const all=[];
  for(const a of[6,7])for(const b of n>51?[8,9,10]:[8])for(const c of n>111?[12,13]:[12]){const pts=spend(C,p,n,[a,b,c]),r=simulate(id,L,items,pts),s=score(r);all.push({ch:[a,b,c],s,r,pts});if(!best||s>best.s)best=all.at(-1)}
  return{...best,all};
}
/* Améliore un arbre : retire un talent, replace ses points là où ils rapportent le plus, et recommence tant que ça progresse. */
function polish(id,L,items,pts,can,val,rounds=3){
  const C=GAME.champs[id];let best=pts,bs=val(best);const keys=["root"];for(const p of"xyz")for(let i=1;i<=17;i++)if(can(p+i))keys.push(p+i);
  const fill=(o)=>{for(let g=0;g<8;g++){const left=L-spent(C,o);if(left<1)break;let m=null;const now=val(o);
      for(const k of keys){const have=o[k]||0,t=k==="root"?null:talOf(C,k),max=k==="root"?10:t[1];if(have>=max)continue;const cap=k==="root"?left+have:left+tcost(t,have),to=k==="root"?Math.min(10,cap):trank(t,cap);if(to<=have)continue;const q={...o,[k]:to};if(!legal(C,q))continue;const c=spent(C,q)-spent(C,o),v=val(q),d=(v/now-1)/c;if(v>=now&&(!m||d>m.d))m={d,q}}
      if(!m)break;o=m.q}return o};
  best=fill(best);bs=val(best);
  for(let n=0;n<rounds;n++){let moved=false;
    for(const k of Object.keys(best)){const q={...best};delete q[k];if(!legal(C,q))continue;const f=fill(q),v=val(f);if(v>bs*1.0008){best=f;bs=v;moved=true}}
    if(!moved)break}
  return best;
}
/* Meilleur arbre : tous les partages de points entre deux chemins, avec leurs combinaisons, puis réglage fin. */
function bestMix(id,L,items,can=()=>true,fine=false,val){
  const C=GAME.champs[id],n=L;val=val||(p=>prod(simulate(id,L,items,p)));let all=[];const seen=new Set(),strip=o=>{for(const k in o)if(!can(k))delete o[k];for(let g=0;g<20&&!legal(C,o);g++){const k=Object.keys(o).sort((a,b)=>+b.slice(1)-+a.slice(1))[0];if(!k)break;delete o[k]}return o};
  const go=o=>{o=strip(o);const key=Object.entries(o).sort().join();if(seen.has(key))return;seen.add(key);all.push([val(o),o])};
  const steps=[12,24,36,66,87,111,161,200,300].filter(x=>x<n);
  for(let p=0;p<3;p++){go(spend(C,p,n,[6,8,12]));for(let q=0;q<3;q++)if(q!==p)for(const a of steps){const x=spend(C,p,a,[6,8,12]),y=spend(C,q,n-spent(C,x),[6,8,12]),o={...x,...y},l=n-spent(C,o);if(l>5)Object.assign(o,spend(C,3-p-q,l,[6,8,12]));go(o)}}
  all.sort((a,b)=>b[0]-a[0]);
  /* choix de rangée des meilleurs partages */
  for(const[,o]of all.slice(0,fine?4:2)){let cur=o,cs=val(o);for(const p of"xyz")for(const[grp]of[[[6,7]],[[8,9,10]],[[12,13]],[[15,16,17]]]){const have=grp.filter(i=>cur[p+i]);if(have.length!==1)continue;for(const j of grp)if(j!==have[0]&&can(p+j)){const q={...cur};q[p+j]=q[p+have[0]];delete q[p+have[0]];if(!legal(C,q))continue;const v=val(q);if(v>cs){cs=v;cur=q;break}}}go(cur);all.push([cs,cur])}
  /* combinaisons accessibles */
  all.sort((a,b)=>b[0]-a[0]);const top=all[0][1];
  for(const c of(C.combos||[])){if(!c[2].length||!c[1].every(can))continue;const o={};for(const k of c[1]){const T=C.paths["xyz".indexOf(k[0])].talents,i=+k.slice(1),g=T[i-1][3];let u=0;for(let j=1;j<i&&u<g;j++){if(j>7&&j<11&&i>10&&o[k[0]+8])continue;if(j===9||j===10||T[j-1][3]>u)continue;const w=Math.min(T[j-1][1],Math.ceil((g-u)/tcost(T[j-1],1)));o[k[0]+j]=Math.max(o[k[0]+j]||0,w);u+=tcost(T[j-1],o[k[0]+j])}o[k]=T[i-1][1]}
    const l=n-spent(C,o);if(l<0||!legal(C,o))continue;for(let p=0;p<3;p++){const q={...o};for(let i=1,left=l;i<=17&&left>0;i++){const k="xyz"[p]+i,t=C.paths[p].talents[i-1];if(q[k]||i===7&&0||i===9||i===10||i>15)continue;const w=trank(t,left);if(w<1)continue;const z={...q,[k]:w};if(!legal(C,z))continue;q[k]=w;left-=tcost(t,w)}go(q)}}
  all.sort((a,b)=>b[0]-a[0]);let pts=all[0][1];if(fine){let b=null;for(const[,o]of all.slice(0,2)){const f=polish(id,L,items,o,can,val),v=val(f);if(!b||v>b.v)b={v,f}}pts=b.f}
  const cnt=[0,1,2].map(p=>Object.entries(pts).reduce((s,[k,v])=>k[0]==="xyz"[p]&&k!=="root"?s+tcost(talOf(C,k),v):s,0));
  return{p:cnt.indexOf(Math.max(...cnt)),pts,r:simulate(id,L,items,pts),combos:(C.combos||[]).filter(c=>comboOn(C,pts,c))};
}
/* ---------- construction du meilleur build, depuis zéro ---------- */
function buildPool(L){return Object.keys(GAME.stats).filter(k=>{const d=GAME.stats[k];return GAME.items[k]&&(d.leg||d.boots)&&d.band<=Math.max(L,1)&&(d.boots||d.band>0)})}
/* perf : 0 = objet courant, lettre B +5 ; 1 = objet A +10 avec l’œuvre d’Ornn. */
const buildItem=(k,L,perf=PERF)=>({...itemReal({itemId:k,q:perf?"A":"B",refine:perf?10:5}),band:L,...(perf&&!FLUX.has(k)?{o:1}:{})});
/* Gemmes à pleine efficacité : une par objet B, deux différentes par objet A. L’attaque et la défense n’acceptent pas les mêmes. */
const GEM={a:{ad:6,ap:11,cr:.05,cd:.075,as:.06},d:{hp:80,ar:10.5,mr:10.5},b:{as:.02,ah:1.5,ms:6}},GEMN={ad:"dégâts d’attaque",ap:"puissance",cr:"critique",cd:"dégâts critiques",as:"vitesse d’attaque",hp:"PV",ar:"armure",mr:"résistance magique",ah:"accélération",ms:"vitesse de déplacement"};
const gemKind=k=>isBoots(k)?"b":(s=>s.ad||s.ap||s.af||s.as||s.cr||s.le?"a":"d")((GAME.stats[k]||{s:{}}).s);
function gemItem(ids,pick,perf){const s={};for(const k of ids){const g=gemKind(k);for(const q of pick[g].slice(0,perf?2:1))s[q]=(s[q]||0)+GEM[g][q]}return{id:"",s,band:9999}}
function bestGems(ids,val,perf){const pick={a:["ad","as"],d:["hp","ar"],b:["ms","ah"]};for(let n=0;n<2;n++)for(const g of["a","d","b"]){if(!ids.some(k=>gemKind(k)===g))continue;const o=Object.keys(GEM[g]).map(q=>[q,val(gemItem(ids,{...pick,[g]:[q,q]},0))]).sort((a,b)=>b[1]-a[1]);pick[g]=[o[0][0],o[1][0]]}return pick}
/* Production, réduite si le champion ne survit pas : safe compte les dégâts du camp et du boss, avec une marge. */
const worth=(r,need)=>prod(r)*(r.safe<need?(Math.max(.05,r.safe/need))**1.5:1);
/* Styles : un build a un style quand au moins STYN de ses objets, hors bottes, sont de ce type. */
const STYLES={ad:"Dégâts d’attaque",cr:"Critique",as:"Vitesse d’attaque et impact",ap:"Puissance magique",hp:"PV et résistance"},STYN=4;
const inStyle=(k,y)=>{const d=GAME.stats[k];if(!d||d.boots)return false;const s=d.s,af=s.af&&!s.ad&&!s.ap;if(af&&!s.as&&!s.cr)return y==="ad"||y==="ap";return y===(s.cr&&(s.ad||s.as||s.ap)?"cr":s.ap&&!s.ad?"ap":s.as?"as":s.ad||s.le?"ad":s.ap?"ap":"hp")};
const styleOf=ids=>Object.keys(STYLES).find(y=>ids.filter(k=>inStyle(k,y)).length>=STYN)||"";
/* Recherche sans aucun build de départ : on remplit case par case, on échange, on refait l’arbre, puis on secoue le résultat pour sortir des impasses. */
function* bestBuild(id,L,{need=1,can=()=>true,perf=PERF,shakes=3,salt=0,starts=null,sty=""}={}){
  const C=GAME.champs[id],pool=buildPool(L),it=Object.fromEntries(pool.map(k=>[k,buildItem(k,L,perf)])),boots=pool.filter(isBoots);let gear=pool.filter(k=>!isBoots(k)),short=false,gem=null,seed=id.length*7919+L*104729+1+salt*15485863;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const mk=b=>gem?[...b.map(k=>it[k]),gemItem(b,gem,perf)]:b.map(k=>it[k]),sim=(b,p)=>simulate(id,L,mk(b),p),val=(b,p)=>worth(sim(b,p),need),nG=b=>b.filter(k=>!isBoots(k)).length,top6=Math.min(6,gear.length),/* avec un style imposé, un build doit toujours pouvoir atteindre STYN objets de ce style */okS=b=>!sty||b.filter(k=>inStyle(k,sty)).length+Math.max(0,top6-nG(b))>=STYN;
  const tree=(b,fine)=>{const m=mk(b);return bestMix(id,L,m,can,fine,p=>worth(simulate(id,L,m,p),need)).pts};
  const climb=function*(b,pts,rounds){
    let cur=val(b,pts);
    while(nG(b)<top6){let m=null;for(const k of gear){if(b.includes(k)||!okS([...b,k]))continue;const v=val([...b,k],pts);if(!m||v>m.v)m={k,v}}b=[...b,m.k];cur=m.v;yield}
    if(!b.some(isBoots)&&boots.length){let m=null;for(const k of boots){const v=val([...b,k],pts);if(!m||v>m.v)m={k,v}}b=[...b,m.k];cur=m.v}
    if(!short){const g=gear.map(k=>{let m=0;for(let i=0;i<b.length;i+=2)if(!isBoots(b[i])){const n=b.slice();n[i]=k;m=Math.max(m,val(n,pts))}return[k,m]}).sort((x,y)=>y[1]-x[1]);gear=g.slice(0,70).map(x=>x[0]);if(sty)for(const x of g.filter(x=>inStyle(x[0],sty)).slice(0,20))if(!gear.includes(x[0]))gear.push(x[0]);for(const k of b)if(!isBoots(k)&&!gear.includes(k))gear.push(k);short=true;yield}
    for(let n=0;n<rounds;n++){let moved=false;const t=tree(b,false),v=val(b,t);if(v>cur*1.0005){pts=t;cur=v;moved=true}yield;
      for(let i=0;i<b.length;i++){let m=null;for(const k of isBoots(b[i])?boots:gear){if(b.includes(k))continue;const q=b.slice();q[i]=k;if(!okS(q))continue;const w=val(q,pts);if(w>cur*1.0005&&(!m||w>m.w))m={q,w}}if(m){b=m.q;cur=m.w;moved=true}yield}
      if(!moved)break}
    return{b,pts,v:cur}};
  let top=null;
  /* Builds déjà calculés pour des niveaux voisins : on garde le meilleur à ce niveau et on l’ajuste. */
  if(starts&&starts.length){let s0=null;for(const s of starts){const b=s.i.filter(k=>it[k]);if(!b.length)continue;gem=s.g||null;const t={};for(const k in s.t)if(can(k))t[k]=s.t[k];const p=legal(C,t)&&spent(C,t)<=L?polish(id,L,mk(b),t,can,q=>val(b,q),0):tree(b,false),v=val(b,p);if(!s0||v>s0.v)s0={b,pts:p,v,gem};yield}
    if(s0){gem=s0.gem;const f=tree(s0.b,true),v=val(s0.b,f);if(v>s0.v)s0.pts=f;yield;const x=yield*climb(s0.b,s0.pts,2);gem=bestGems(x.b,g=>worth(simulate(id,L,[...x.b.map(k=>it[k]),g],x.pts),need),perf);return{ids:x.b,pts:x.pts,gem,items:mk(x.b),r:sim(x.b,x.pts),combos:(C.combos||[]).filter(c=>comboOn(C,x.pts,c))}}}
  /* un départ par chemin : l’arbre donne une direction, les objets sont choisis ensuite, tous */
  for(const p of[0,1,2]){short=false;gear=pool.filter(k=>!isBoots(k));const t=spend(C,p,L,[6,8,12]);for(const k in t)if(!can(k))delete t[k];while(!legal(C,t)){const k=Object.keys(t).sort((a,b)=>+b.slice(1)-+a.slice(1))[0];delete t[k]}const x=yield*climb([],t,5);x.gear=gear;if(!top||x.v>top.v)top=x;yield}
  gear=top.gear;const g0=bestGems(top.b,g=>worth(simulate(id,L,[...top.b.map(k=>it[k]),g],top.pts),need),perf);gem=g0;top.v=val(top.b,top.pts);
  for(let n=0;n<shakes;n++){const b=top.b.slice();for(let j=0;j<2;j++){const i=Math.floor(rnd()*b.length);if(isBoots(b[i]))continue;const f=gear.filter(k=>!b.includes(k));const o=b[i];b[i]=f[Math.floor(rnd()*Math.min(25,f.length))]||o;if(!okS(b))b[i]=o}const x=yield*climb(b,top.pts,4);if(x.v>top.v*1.0002)top=x;yield}
  { const f=tree(top.b,true),v=val(top.b,f);if(v>top.v){top.pts=f;top.v=v}yield;const x=yield*climb(top.b,top.pts,2);if(x.v>top.v)top=x;gem=bestGems(top.b,g=>worth(simulate(id,L,[...top.b.map(k=>it[k]),g],top.pts),need),perf) }
  return{ids:top.b,pts:top.pts,gem,items:mk(top.b),r:sim(top.b,top.pts),combos:(C.combos||[]).filter(c=>comboOn(C,top.pts,c))};
}
/* Compare des équipements donnés à conditions égales : même niveau, même zone, même qualité, meilleur arbre pour chacun. */
function* rateBuilds(q){
  const z=GAME.zones.find(x=>x.id===q.zone),C=GAME.champs[q.id],a=[HZ,T3,WALK,BONUS,PERF],out=[];
  for(const e of q.list){[HZ,T3,WALK,BONUS,PERF]=[z,2.2*(z&&z.fam>4?1.4:1),q.walk,[1,1],q.perf?1:0];
    try{const ids=e.i.filter(k=>GAME.stats[k]&&GAME.stats[k].band<=q.L),base=ids.map(k=>buildItem(k,q.L,PERF));
      if(ids.length<e.i.length){out.push(null);continue}
      const w=(m,p)=>worth(simulate(q.id,q.L,m,p),1);let pts=e.t&&legal(C,e.t)&&spent(C,e.t)<=q.L?polish(q.id,q.L,base,e.t,()=>true,p=>w(base,p),1):bestMix(q.id,q.L,base,()=>true,true,p=>w(base,p)).pts;
      const gem=bestGems(ids,g=>w([...base,g],pts),PERF),m=[...base,gemItem(ids,gem,PERF)],r=simulate(q.id,q.L,m,pts);out.push({kph:r.kph,prod:worth(r,1),safe:r.safe,pts})
    }finally{[HZ,T3,WALK,BONUS,PERF]=a}
    yield}
  return{list:out};
}
/* Demande complète de la page. need : marge de survie exigée. now : équipement actuel, seulement pour afficher l’écart. */
function* searchBuild(q){
  if(q.list)return yield*rateBuilds(q);
  const z=GAME.zones.find(x=>x.id===q.zone),C=GAME.champs[q.id],a=[HZ,T3,WALK,BONUS,PERF],st0=STACK;HZ=z;T3=2.2*(z&&z.fam>4?1.4:1);WALK=q.walk;BONUS=[1,1];PERF=q.perf?1:0;
  try{
    const b=yield*bestBuild(q.id,q.L,{need:q.need||1,perf:PERF,starts:q.starts}),R=b.r,out={ids:b.ids,pts:b.pts,gem:b.gem,combos:b.combos.map(c=>c[0]),pool:buildPool(q.L).length,r:{kph:R.kph,xph:R.xph,gph:R.gph,walk:R.walk,fight:R.fight,pot:R.pot,soinH:R.soinH,shot:R.shot,shotK:R.shotK,safe:R.safe,lossB:R.lossB,lossC:R.lossC,Tb:R.Tb,fam:(z&&z.fam)||3,stats:R.stats}};
    out.why=b.ids.map((id,i)=>{const w=simulate(q.id,q.L,b.items.filter((_,j)=>j!==i),b.pts);const it=b.items[i],st=[];
      /* Pourquoi cet objet : on retire chaque attribut, puis le passif, et on mesure la perte. */
      for(const k in it.s){if(!STATF[k])continue;const s={...it.s};delete s[k];const g=prod(R)/prod(simulate(q.id,q.L,b.items.map((x,j)=>j===i?{...x,s}:x),b.pts))-1;if(g>.002)st.push([k,+g.toFixed(4)])}
      const bare=prod(R)/prod(simulate(q.id,q.L,b.items.map((x,j)=>j===i?{...x,id:""}:x),b.pts))-1;return[id,prod(R)/prod(w)-1,R.safe/Math.max(.01,w.safe)-1,st.sort((a,b)=>b[1]-a[1]).slice(0,3),isBoots(id)?0:bare]});yield;
    const g=[];for(const c of CASES)for(const w of[.6,1,1.4]){WALK=q.walk*w;STACK=st0*(w<1?.3:w>1?3:1);g.push(withCase(c,()=>simulate(q.id,q.L,b.items,b.pts).kph))}WALK=q.walk;STACK=st0;out.min=Math.min(...g);out.max=Math.max(...g);
    if(q.worn){const n=simulate(q.id,q.L,q.worn,q.pts);out.now={kph:n.kph,xph:n.xph,safe:n.safe}}
    return out;
  }finally{[HZ,T3,WALK,BONUS,PERF]=a;STACK=st0}
}
const runAll=g=>{let x;do x=g.next();while(!x.done);return x.value};
/* Le résultat dépend d'hypothèses : on le recalcule avec des groupes plus ou moins grands et des talents plus ou moins forts.
   Un chemin n'est annoncé meilleur que s'il gagne dans la plupart des cas. */
const CASES=[[2.2,1],[2.2,.6],[1.5,1],[1.5,.6],[3,1]];
function withCase(c,f){const a=T3,b=TAL;[T3,TAL]=[c[0]*(HZ&&HZ.fam>4?1.4:1),c[1]];try{return f()}finally{T3=a;TAL=b}}
function comparePaths(id,L,itemsFor){
  const C=GAME.champs[id],R=C.paths.map(()=>({rel:0,rd:0,wins:0,ch:{},dps:0,ehp:0}));
  CASES.forEach((c,ci)=>withCase(c,()=>{const b=C.paths.map((_,p)=>bestTree(id,p,L,itemsFor(p))),m=Math.max(...b.map(x=>x.s)),md=Math.max(...b.map(x=>x.r.dps));
    b.forEach((x,p)=>{R[p].rel+=x.s/m/CASES.length;R[p].rd+=x.r.dps/md/CASES.length;if(x.s===m)R[p].wins++;for(const y of x.all){const k=y.ch.join();R[p].ch[k]=(R[p].ch[k]||0)+y.s/x.s/CASES.length}if(!ci){R[p].dps=x.r.dps;R[p].r=x.r;R[p].ehp=x.r.ehp;R[p].parts=x.r.parts}})}));
  const top=Math.max(...R.map(r=>r.rel));R.forEach(r=>{r.rel/=top;r.pick=Object.entries(r.ch).sort((a,b)=>b[1]-a[1])[0][0].split(",").map(Number)});
  const o=R.map((_,i)=>i).sort((a,b)=>R[b].rel-R[a].rel);
  return{paths:R,best:o[0],second:o[1],sure:R[o[0]].wins===CASES.length&&R[o[1]].rd<.75?2:R[o[0]].wins>=4&&R[o[1]].rd<.9?1:0};
}
/* Meilleur emplacement pour un objet : dégâts gagnés dans tous les scénarios, et variation de résistance. */
const isBoots=id=>!!(GAME.stats[id]&&GAME.stats[id].boots);
function bestSwap(id,L,worn,pts,item){
  const cs=[CASES[0],CASES[1],CASES[2]];let best=null;
  const slots=worn.map((_,i)=>i).filter(i=>isBoots(worn[i].id)===isBoots(item.id)&&(worn[i].id===item.id||!worn.some(w=>w.id===item.id)));if(worn.length<7&&!isBoots(item.id)&&!worn.some(w=>w.id===item.id))slots.push(-1);
  const base=cs.map(c=>withCase(c,()=>simulate(id,L,worn,pts)));
  for(const i of slots){const n=worn.slice();if(i<0)n.push(item);else n[i]=item;const r=cs.map(c=>withCase(c,()=>simulate(id,L,n,pts))),g=r.map((x,k)=>x.xph/base[k].xph-1),gain=g.reduce((a,b)=>a+b,0)/3,dg=r.reduce((a,x,k)=>a+x.dps/base[k].dps-1,0)/3;
    if(!best||gain>best.gain)best={i,gain,dg,all:Math.min(...g)>0,ehp:r[0].ehp/base[0].ehp-1,ms:i<0?0:(item.s.mp||0)-(worn[i].s.mp||0)}}
  return best;
}

/* Meilleurs objets parmi tous les légendaires et toutes les bottes, en lettre B +5. */
function findItems(id,L,worn,pts,skip){
  const base=simulate(id,L,worn,pts),o=[];
  for(const k in GAME.stats){const d=GAME.stats[k];if(d.band<20||d.band>L||worn.some(w=>w.id===k)||skip.has(k)||!GAME.items[k]||!(d.boots||d.leg))continue;
    const it=itemReal({itemId:k,q:"B",refine:5});let m=null;worn.forEach((w,i)=>{if(isBoots(w.id)!==isBoots(k))return;const n=worn.slice();n[i]=it;const g=simulate(id,L,n,pts).xph/base.xph-1;if(!m||g>m)m=g});if(m>.01)o.push([k,m])}
  return o.sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k])=>({raw:{itemId:k,q:"B",refine:5},s:bestSwap(id,L,worn,pts,itemReal({itemId:k,q:"B",refine:5}))})).filter(x=>x.s&&x.s.gain>.01&&x.s.all).sort((a,b)=>b.s.gain-a.s.gain).slice(0,4);
}

/* Passif de chaque champion, tel que le calcul le compte. */
const PASSIF={ahri:"Se soigne toutes les neuf éliminations.","aurelion-sol":"Les étoiles blessent en continu, comptent comme des attaques pour les talents et achèvent les monstres presque morts. Le vol du E raccourcit les trajets.",braum:"Le 4e coup étourdit et blesse, puis chaque coup fait plus mal. Le Z (W) et le E le protègent.",darius:"Saignement jusqu’à cinq cumuls, attaque bonus une fois au maximum, armure ignorée grâce au E.",draven:"L’Adulation gagnée par élimination et par hache devient de l’or à chaque élite.",ezreal:"Chaque sort qui touche accélère ses attaques, et chaque A (Q) qui touche fait revenir tous ses sorts plus vite.",galio:"Le coup chargé touche tout le groupe et revient plus vite quand ses sorts touchent.",garen:"Régénère une part de ses PV max en continu. Ses éliminations lui donnent de l’armure et de la résistance magique.",irelia:"Chaque sort qui touche accélère ses attaques. Au 4e, attaques et A (Q) font des dégâts magiques en plus. Le A (Q) revient sur une élimination ou une marque.",katarina:"Ramasser une dague taillade le groupe, et chaque élimination fait revenir ses sorts plus vite. Son R applique une partie des effets de ses objets.",kayn:"À partir du niveau 95, sa forme est devinée d’après le chemin où il a le plus de points : Rhaast se soigne, l’Assassin fait des dégâts magiques en plus au début du combat.",locke:"Ses attaques font des dégâts magiques en plus, surtout sur un monstre affaibli. Le Z (W) accélère ses attaques.",lulu:"Pix tire trois rayons à chaque attaque.",lux:"Ses sorts illuminent les monstres, et l’attaque suivante déclenche la lumière.",singed:"Son R lui donne puissance, défenses et vitesse. Le gain de vitesse près des monstres n’est pas compté : il n’agit qu’en combat.",sion:"Le Z (W) ajoute des PV à chaque élimination : 6 000 éliminations depuis son dernier retour à la Fontaine sont supposées. Sa résistance est jugée sans ces PV, comme en début de chasse. Le mort-vivant n’est pas compté : la chasse s’arrête juste après.",twitch:"Le poison se cumule et blesse chaque seconde. Pendant le R, ses tirs et ses effets d’objets traversent la file.",yasuo:"Son critique est doublé et le surplus devient de l’attaque. Le Flux le protège.",yone:"Son critique est doublé et le surplus devient de l’attaque. Une attaque sur deux est en partie magique, et le E rend une partie des dégâts.",zeri:"Marcher et tirer chargent une décharge magique. Au-delà de 1,5 attaque par seconde, la vitesse devient de l’attaque."};
/* Ce qui grandit au fil d’une longue chasse. */
const MONTE={sion:"les PV gagnés avec le Z (W), sans limite tant qu’il ne revient pas à la Fontaine",garen:"l’armure et la résistance magique du Z (W), jusqu’à 150 éliminations",draven:"l’Adulation, qui donne de l’or et achève les monstres avec le R",locke:"le seuil d’exécution du R, à chaque élite scellée"},MONTEI={"mejais-soulstealer":"puissance à chaque série de 4 éliminations","heartsteel":"PV sur les chefs de groupe","hubris":"attaque sur les élites et les boss","yun-tal-wildarrows":"critique à chaque attaque","rod-of-ages":"PV, mana et puissance pendant 10 minutes","manamune":"mana puis attaque","archangels-staff":"mana puis puissance","winters-approach":"mana puis PV"};
/* Objets dont le passif ne change rien de mesurable pendant une chasse ordinaire. */
const SANS={"boots-of-swiftness":"réduit seulement les ralentissements","ionian-boots-of-lucidity":"sans effet dans ce jeu","phantom-dancer":"permet seulement de traverser les monstres","twin-shadows":"ralentit seulement","rylais-crystal-scepter":"ralentit seulement","frozen-mallet":"ralentit seulement","force-of-entropy":"prolonge seulement les contrôles","banshees-veil":"ne sert que contre les boss et sur les voies","edge-of-night":"ne sert que contre les boss et sur les voies","mercurial-scimitar":"ne sert que contre les étourdissements","mikaels-blessing":"ne sert que contre les étourdissements","innervating-locket":"se vide entre deux camps","cryptbloom":"soigne seulement après une élite ou un boss","diadem-of-songs":"ne soigne que contre une élite ou un boss","spectral-cutlass":"ramène seulement en arrière","bounty-of-worlds":"se transforme en un autre objet","void-staff":"seulement si la résistance magique du monstre tombe à zéro","wordless-promise":"renforce à peine un soin toutes les 10 s"};
/* ---------- explications : on retire chaque élément et on mesure ce que ça change ---------- */
const STATF={ad:"l’attaque",ap:"la puissance",af:"la force adaptative",hp:"les PV",as:"la vitesse d’attaque",cr:"le critique",cd:"les dégâts critiques",ah:"l’accélération",ar:"l’armure",mr:"la résistance magique",le:"la létalité",pa:"la pénétration d’armure",pm:"la pénétration magique",pf:"la pénétration magique",mn:"le mana",ms:"la vitesse de déplacement",mp:"la vitesse de déplacement"};
const PARTF={attaques:"ses attaques",objets:"les effets de ses objets",talents:"les talents de l’arbre",P:"son passif",Q:"son A (Q)",W:"son Z (W)",E:"son E",R:"son ultime (R)"};
/* Effet spécial d'un objet, en mots simples. */
function effectText(id){
  const p=IT[id];if(!p)return"";const o=[];
  if(p.on)o.push("chaque coup fait des dégâts en plus");if(p.nth)o.push(`une attaque sur ${p.nth[0]} fait des dégâts en plus`);if(p.sb)o.push("le coup qui suit un sort est renforcé");if(p.burn)o.push("ses sorts brûlent les monstres");
  if(p.hbx)o.push("tous ses PV en plus de la base augmentent de 25 %");if(p.aura)o.push(p.hbx?"ceux qui le frappent perdent des PV":"il blesse en continu les monstres autour de lui");if(p.sp)o.push("il déclenche une explosion à intervalles réguliers");if(p.mob)o.push("il frappe fort chaque nouveau monstre");if(p.cl||p.cl2)o.push("ses coups touchent aussi les monstres voisins");if(p.bolt)o.push("ses attaques touchent deux monstres de plus");
  if(p.ie)o.push("ses critiques font plus mal, et ce qui dépasse 100 % de critique devient des dégâts");if(p.apx)o.push("toute sa puissance augmente");if(p.shA||p.shM||p.shF)o.push("il réduit la défense des monstres");if(p.nav)o.push("chaque attaque réduit l’attente de ses sorts");if(p.ampS)o.push("ses sorts font plus de dégâts");if(p.ampM)o.push("ses dégâts magiques augmentent");if(p.ampA)o.push("ses attaques font plus de dégâts");if(p.amp>.02)o.push("tous ses dégâts augmentent");
  if(p.cv){const to=Object.keys(p.cv)[0],f=Object.keys(p.cv[to])[0];o.push(`une partie ${({HB:"des PV",H:"des PV",N:"du mana",NI:"du mana",A0:"de l’attaque de base"})[f]||"d’une stat"} devient ${({ad:"de l’attaque",ap:"de la puissance",hp:"des PV"})[to]}`)}
  if(p.sv)o.push("il protège quand les PV baissent ou quand un coup arrive");if(p.hs||p.hh||p.hk||p.hSpell||p.hemo||p.warm||p.hl)o.push("il soigne");if(p.heal5||p.heal6||p.bubble)o.push("il se déclenche quand le champion se soigne ou reçoit un bouclier");if(p.cc)o.push("il se déclenche quand le champion ralentit ou immobilise");if(p.fam)o.push("il frappe fort le chef de chaque groupe");if(p.far)o.push("ses sorts lancés de loin font plus mal");if(p.oc||p.af)o.push("il fait marcher plus vite entre les combats");if(p.rHP)o.push("ses PV augmentent après l’ultime");if(p.ampP)o.push("ses dégâts physiques augmentent");if(p.hurt)o.push("il renvoie des dégâts à ceux qui le frappent");if(p.arc)o.push("chaque élimination rapproche l’ultime");if(p.crHB)o.push("ses PV donnent du critique");if(p.as&&p.le)o.push("il frappe plus vite face à un seul monstre");if(p.gold)o.push("il achève les monstres presque morts");if(p.mrx)o.push("sa résistance magique augmente");
  if(p.hpi)o.push("ses PV augmentent encore");if(p.f)o.push("il gagne des stats pendant la chasse");if(p.rep)o.push("les effets à l’impact se répètent");if(p.ult||p.ahR)o.push("son ultime est renforcé ou revient plus vite");if(p.bleed)o.push("ses critiques font saigner");if(p.ahQ)o.push("ses sorts de base reviennent plus vite");if(p.dr)o.push("il encaisse mieux");if(p.mor)o.push("ses sorts magiques laissent un poison");if(p.ahAD)o.push("plus il a d’attaque, plus ses sorts reviennent vite");if(p.cdc)o.push("ses dégâts critiques augmentent");if(p.resx||p.arx)o.push("ses résistances augmentent");
  if(!o.length&&p.amp)o.push("il agit surtout contre les élites et les boss, ou quand ses PV sont hauts");
  return o.slice(0,2).join(" et ");
}
const KEYS={ad:["A","AB"],ap:["P"],hp:["H","HB"],ar:["R"],mr:["M"],mn:["N"]};
/* Ce qui utilise une stat chez ce champion : sorts et talents pris. */
function usedBy(id,stat,pts){
  const C=GAME.champs[id],ks=KEYS[stat==="af"?(C.mult&&/^(ahri|aurelion-sol|lux|lulu|singed|galio|locke|braum)$/.test(id)?"ap":"ad"):stat];if(!ks)return{sp:[],ta:[]};
  const has=v=>v&&ks.some(k=>v[k]);
  return{sp:Object.keys(C.spells).filter(k=>C.spells[k].g.some(g=>has(g.r))),ta:Object.keys(pts).filter(k=>k!=="root"&&C.paths["xyz".indexOf(k[0])]?.talents[+k.slice(1)-1]?.[7]?.some(f=>f.e&&f.e.some(e=>has(e.v)))).map(k=>C.paths["xyz".indexOf(k[0])].talents[+k.slice(1)-1][0])};
}
function whyItem(id,L,worn,pts,i,base){
  const sim=w=>simulate(id,L,w,pts),rep=x=>worn.map((w,j)=>j===i?x:w),it=worn[i];base=base||sim(worn);
  const out=sim(worn.filter((_,j)=>j!==i)),bare=sim(rep({...it,id:""})),st=[];
  for(const k in it.s)if(STATF[k]){const s={...it.s};delete s[k];const g=base.xph/sim(rep({...it,s})).xph-1;if(g>.002)st.push([k,g])}
  st.sort((a,b)=>b[1]-a[1]);
  return{gain:base.xph/out.xph-1,dg:base.dps/out.dps-1,ehp:base.ehp/out.ehp-1,effect:base.xph/bare.xph-1,stats:st.slice(0,2)};
}
/* Gain pour une même « quantité » de chaque stat, à peu près ce que donne un objet légendaire. */
const PACK={ad:45,ap:80,hp:400,as:.35,cr:.25,ah:20,ar:45,le:15,pa:.3,pm:.3,ms:50};
function statValue(id,L,worn,pts,base){
  return Object.entries(PACK).map(([k,v])=>({k,v,gain:simulate(id,L,[...worn,{id:"",s:{[k]:v},band:L}],pts).xph/base.xph-1})).sort((a,b)=>b.gain-a.gain);
}
function whyTalents(id,L,worn,pts,base){
  const C=GAME.champs[id],o=[];
  for(const k in pts){if(k==="root"||!pts[k])continue;const p="xyz".indexOf(k[0]),i=+k.slice(1),t=C.paths[p]?.talents[i-1];if(!t||i>14)continue;const q={...pts};delete q[k];const r=simulate(id,L,worn,q);
    const e={k,p,i,name:t[0],gain:base.xph/r.xph-1,ehp:base.ehp/r.ehp-1,fx:t[7],alt:[]};
    const grp=i>=8&&i<=10?[8,9,10]:i===6||i===7?[6,7]:null;
    if(grp)for(const j of grp)if(j!==i&&!pts[k[0]+j]){const z=simulate(id,L,worn,{...q,[k[0]+j]:pts[k]});e.alt.push([C.paths[p].talents[j-1][0],z.xph/base.xph-1])}
    o.push(e)}
  return o.sort((a,b)=>a.p-b.p||a.i-b.i);
}
/* Ce que fait un talent, en quelques mots, à partir de ses effets chiffrés. */
const TW={x1:"la 3e attaque d’affilée fait plus mal",x2:"E plus fort pour chaque cumul de poison",x3:"plus de critique contre les cibles très empoisonnées",x4:"le bonus de vitesse du A (Q) dure plus longtemps",x5:"le 3e tir d’affilée envoie une flèche en plus",x6:"chaque critique fait revenir le A (Q) plus vite",x7:"plus de portée pendant l’ultime",x8:"plus de dégâts aux cibles très empoisonnées",x9:"attaques plus rapides contre les cibles dans le nuage",x11:"après un E, l’attaque suivante entaille les monstres derrière",x12:"l’ultime ignore une partie de l’armure",x13:"l’ultime perd moins de dégâts par monstre traversé",x14:"l’ultime projette des éclats",y1:"E plus fort grâce à la toxine",y2:"le poison dure plus longtemps",y3:"attaques renforcées contre les cibles très empoisonnées",y4:"Z (W) plus fort sur les monstres empoisonnés",y5:"le Z (W) fait exploser le poison déjà posé",y6:"E plus fort quand il touche plusieurs monstres empoisonnés",y7:"le E peut faire un coup renforcé",y8:"E plus fort sur plusieurs cibles",y9:"E plus fort sur les monstres affaiblis",y11:"le E relie les monstres et les blesse",y12:"le E le soigne",y13:"le E ignore de la résistance magique",y14:"le Z (W) lance une fiole en plus"};
function talentText(fx,own){
  if(own)return own;
  const key=k=>({Q:"A (Q)",W:"Z (W)",E:"E",R:"R"})[k]||k,o=[];
  const S={ad:"plus d’attaque",ap:"plus de puissance",hp:"plus de PV",ar:"plus d’armure",mr:"plus de résistance magique",as:"attaques plus rapides",cr:"plus de critique",cd:"critiques plus forts",ah:"sorts plus fréquents",dd:"plus de dégâts",dA:"attaques plus fortes",dS:"sorts plus forts",dI:"effets d’objets plus forts",dt:"brûlures plus fortes",dr:"moins de dégâts subis",ls:"vol de vie",ov:"vol de vie",pa:"ignore de l’armure",pm:"ignore de la résistance magique",mn:"plus de mana",ms:"déplacement plus rapide",ci:"effets d’objets plus fréquents"};
  const W={A:"à chaque attaque",AS:"à chaque coup",S:"quand un sort touche",U:"à chaque sort",C:"sur un critique",K:"à chaque élimination",kx:"en éliminant",ks:"en éliminant avec un sort",ka:"en éliminant avec une attaque",T:"quand il est touché",B:"en gagnant un bouclier",H:"en se soignant",D:"quand il brûle un monstre",O:"quand un objet blesse"};
  for(const f of fx||[]){if(f.on==="n"){o.push("effet propre à ce champion");continue}
    const w=f.on==="x"?"":f.on==="s"?"en continu":f.on==="u"||f.on==="h"?`avec le ${key(f.x)}`:W[f.on]||"";
    for(const e of f.e){let t="";const src=e.v&&typeof e.v==="object"?Object.keys(e.v)[0]:"";const from=({A:"l’attaque",AB:"l’attaque",P:"la puissance",H:"les PV",HB:"les PV",R:"l’armure",M:"la résistance magique",N:"le mana",TH:"les PV du monstre",TM:"les PV du monstre",S:"le bouclier"})[src];
      if(e.k==="dmg"||e.k==="burn")t=(e.k==="burn"?"brûlure":"dégâts en plus")+(e.n>1?" de zone":"")+(from?`, selon ${from}`:"");else if(e.k==="hit")t="déclenche encore les effets à l’impact des objets";else if(e.k==="proc")t="déclenche les objets qui réagissent aux sorts";
      else if(e.k==="stat"||e.k==="buff")t=e.s==="d"?`${key(e.x)} plus fort`:e.s==="cx"?`${key(e.x)} plus fréquent`:e.s==="ah"&&e.x?`${key(e.x)} plus fréquent`:S[e.s]||"";else if(e.k==="next")t=e.x==="A"?"la prochaine attaque est renforcée":`le prochain ${key(e.x)} est renforcé`;else if(e.k==="cdr")t=e.x==="*"?"ses sorts reviennent plus vite":`le ${key(e.x)} revient plus vite`;
      else if(e.k==="shield")t="bouclier";else if(e.k==="heal")t="soin";else if(e.k==="shred")t="réduit la défense du monstre";else if(e.k==="conv")t=`transforme ${from} en ${e.to==="ad"?"attaque":"puissance"}`;else if(e.k==="critx")t=`${e.x==="*"?"ses sorts peuvent":"le "+key(e.x)+" peut"} faire un critique`;else if(e.k==="magic")t="ces dégâts deviennent magiques";else if(e.k==="atk")t="une attaque immédiate";else if(e.k==="exec")t="achève les monstres affaiblis";else if(e.k==="asd")t="la vitesse d’attaque augmente les dégâts";else if(e.k==="cc")t="regroupe ou ralentit les monstres";
      if(t)o.push(t+(w?" "+w:""))}}
  return[...new Set(o)].slice(0,3).join(" ; ");
}

/* Même classement, quand un calage est déjà actif. */
function zoneRank2(id,L,items,pts){const a=HZ,b=T3;try{return jungle(L).map(z=>{HZ=z;T3=2.2*(z.fam>4?1.4:1);return{z,r:simulate(id,L,items,pts)}}).sort((x,y)=>y.r.xph-x.r.xph)}finally{HZ=a;T3=b}}
