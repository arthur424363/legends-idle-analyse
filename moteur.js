/* Estimation de la chasse d'un champion : dégâts, puis éliminations, XP et or par heure.
   Formules du wiki : stats par niveau, multiplicateurs de classe, ajustement, résistances, accélération.
   Simplifications : groupe de trois monstres (2,2 touchés en moyenne par une grande zone), mana et déplacements ignorés,
   sommets non comptés, passifs d'objets rares ignorés. Sert à comparer des builds, pas à prédire un nombre exact. */
const SCALE=L=>1621**(((Math.min(L,1000)-1)/999)**1.08);
let T3=2.2,TAL=1,HZ=null,WALK=12,BONUS=[1,1];const RMUL={C:.82,B:.91,A:1,S:1.1,SS:1.21,SSS:1.34,D:.73},SQ=new Set(["as","cr","ls","ov","mp","ms"]);
const lerp=(a,L)=>!a?0:L<=20?a[0]+(a[1]-a[0])*(L-1)/19:L<=100?a[1]+(a[2]-a[1])*(L-20)/80:L<=500?a[2]+(a[3]-a[2])*(L-100)/400:a[3];
/* Les effets qui s'accumulent sont comptés à leur valeur moyenne sur un monstre qui meurt en 1 à 3 secondes, pas à leur maximum. */
/* Passifs d'objets, dans l'unité du champion. on : à l'impact ; nth : toutes les N attaques ; sb : lame enchantée ; burn : brûlure par seconde ;
   aura : dégâts par seconde autour ; sp : coup sur compétence avec délai ; mob : une fois par monstre ; cl : taille autour. [fixe, {ratios}, type, ...] */
const IT={
"blade-of-the-ruined-king":{on:[0,{TC:.09},"p",.67]},"wits-end":{on:[60,{},"m"]},"guinsoos-rageblade":{on:[30,{},"m"],as:.32,rep:.33},"nashors-tooth":{on:[15,{P:.15},"m"]},"malady":{on:[13,{P:.1},"m"],shM:.1},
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
/* Effets relevés sur la fiche de chaque objet. Déplacement : oc = hors combat [vitesse, délai en s] ; af = après un coup ou une élimination [vitesse, %, durée en s]. */
for(const[k,v]of Object.entries({
"mobility-boots":{oc:[60,5]},"symbiotic-soles":{oc:[20,5]},"synchronized-souls":{oc:[45,5]},"youmuus-ghostblade":{oc:[20,3],f:{mp:.02}},"trailblazer":{oc:[20,2]},"zephyr":{af:[0,.25,6,5]},"crimson-lucidity":{af:[0,.1,4]},"cosmic-drive":{af:[20,0,4]},"opportunity":{af:[100,0,1.5]},
"bandlepipes":{af:[20,0,6],as:.2},"night-harvester":{af:[0,.4,1.5]},"stormrazor":{af:[0,.2,1.5]},"mejais-soulstealer":{f:{ap:103,mp:.1}},"experimental-hexplate":{f:{mp:.03}},"force-of-nature":{f:{mr:50,mp:.04}},
"darksteel-talons":{on:[53,{RB:.25},"t",.5]},"ludens-echo":{sp:[12,138,{P:.05},"m",3]},"runecarver":{sp:[4,72,{AB:.13,P:.096,HB:.0036},"m"]},"sundered-sky":{mob:[0,{A:.6},"p"]},"sword-of-blossoming-dawn":{as:.14},"soul-shroud":{f:{ah:10}},"gluttonous-greaves":{f:{ov:.03}},
"prowlers-claw":{amp:.02},"hullbreaker":{amp:.01},"bastionbreaker":{amp:.01},"stormsurge":{amp:.01},"shield-of-molten-stone":{arx:.2}}))IT[k]={...IT[k],...v};
/* Passifs qui ne se cumulent pas : un seul compte par groupe, les attributs restent. */
const SOLO={};[["stridebreaker","profane-hydra","ravenous-hydra","titanic-hydra"],["divine-sunderer","lich-bane","iceborn-gauntlet","trinity-force","essence-reaver","bloodsong","dusk-and-dawn"],["hollow-radiance","sunfire-aegis"],["perplexity","lord-dominiks-regards"],["manamune","muramana"],["archangels-staff","seraphs-embrace"],["winters-approach","fimbulwinter"]].forEach((g,i)=>g.forEach(k=>SOLO[k]=i+1));
/* Coups par utilisation et monstres touchés, quand ce n'est pas « un coup, un monstre ». */
const KIT0={
ahri:{h:{R:3,W:2.4},n:{Q:T3,R:T3}},"aurelion-sol":{n:{Q:T3,R:T3}},braum:{n:{R:1.7}},darius:{n:{Q:T3},own:"W"},draven:{n:{E:1.7,R:1.7},h:{R:2}},ezreal:{n:{R:T3},hit:"Q"},galio:{n:{Q:T3,W:T3,E:1.7,R:T3}},garen:{n:{E:T3},h:{E:7},own:"Q"},irelia:{n:{W:T3,E:1.7,R:T3},hit:"Q"},katarina:{h:{R:15},n:{R:T3},hit:"E"},locke:{n:{Q:1.7,E:1.7,R:T3}},lulu:{n:{Q:1.7}},lux:{n:{Q:1.6,E:T3,R:T3}},singed:{},sion:{n:{Q:T3,W:T3,E:1.7,R:1.7},m:{Q:1.25}},twitch:{n:{E:1.5}},yasuo:{n:{Q:1.5,R:1.7},hit:"Q"},yone:{n:{Q:1.5,W:T3,R:T3},hit:"Q"},zeri:{n:{W:1.3,R:T3}}};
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
  const ML=Math.max(z.min,Math.min(z.max,L)),gap=Math.max(0,ML-L),TH=(z.mob[0]+(z.mob[1]-z.mob[0])*f01)*(HZ?SCALE(ML)/SCALE(L):1)*1.05,TA=z.mob[2],TM=z.mob[3],down=HZ?1/1.05**gap:1;
  const B={hp:lerp(C.base.hp,L),ad:lerp(C.base.ad,L),mn:lerp(C.base.mn,L),ar:lerp(C.base.ar,L),mr:lerp(C.base.mr,L),as:C.base.as[0],as1:lerp(C.base.as,L)/C.base.as[0]-1};
  const I={},P=[],add=(k,v)=>{I[k]=(I[k]||0)+v};
  const solo={};
  for(const it of items){for(const k in it.s)add(k,it.s[k]);const p=IT[it.id],g=SOLO[it.id],twice=g&&solo[g];if(g)solo[g]=1;if(p&&!twice){P.push(p);for(const k in p.f||{})add(k,p.f[k])}
    const next=[1,20,50,100,150,200,250,300,350,400,450,500].find(b=>b>it.band)||999;if(L>next)for(const k of["ad","ap","hp"])if(it.s[k])add(k,-it.s[k]*(1-1/(1+.12*(L-next)/50)))}
  /* Hors tireurs et champions à critique, seul un quart du critique des objets compte. */
  const crK=/^(draven|ezreal|twitch|zeri|yasuo|yone)$/.test(id)?1:.25;I.cr=(I.cr||0)*crK;
  const S=k=>P.reduce((s,p)=>s+(p[k]||0),0),has=k=>P.some(p=>p[k]);
  if((I.ap||0)>(I.ad||0)||/^(ahri|aurelion-sol|lux|lulu|singed|galio|locke|braum)$/.test(id))add("ap",I.af||0);else add("ad",.6*(I.af||0));
  /* talents : effets permanents et déclenchés */
  const st={},cx={},dx={},ahx={},conv=[],trig=[],magic={},critx={},own={},asd=[];let cover=0,total=0,slow=has("slow")||/^(ahri|aurelion-sol|braum|darius|ezreal|lux|singed|twitch|sion|irelia|galio)$/.test(id);
  const A=(k,v)=>{st[k]=(st[k]||0)+v},cnd=[];
  const feed=(k,fx,w)=>{
    for(const f of fx){if(f.on==="n"){(own[k]??=[]).push(f.v*w);continue}
      if(f.on!=="x"){trig.push({f,w});if(f.e.some(e=>e.k==="cc"))slow=true;continue}
      for(const e of f.e)if(e.k==="conv")conv.push([e.to,e.v,w]);else if(e.k==="magic")magic[e.x]="m";else if(e.k==="phys")magic[e.x]="p";else if(e.k==="critx")critx[e.x]=(critx[e.x]||0)+e.p*w;else if(e.k==="asd")asd.push([e.p*w,e.max*w]);else cnd.push([e,f.if,w])}};
  for(const k in pts){if(k==="root")continue;const p="xyz".indexOf(k[0]),t=C.paths[p]?.talents[+k.slice(1)-1];if(!t||!pts[k]||!t[7])continue;const w=Math.min(1,pts[k]/t[1]);total+=t[7].length+t[8];cover+=t[7].length;
    if(+k.slice(1)>14)continue;
    feed(k,t[7],w)}
  for(const c of C.combos||[])if(COMBO?COMBO===c:comboOn(C,pts,c))feed("",c[2].filter(f=>f.on!=="n"),1);
  let shieldUp=0,uses={},DPS=0,kills=.3,atk=1,out={};
  const prob=c=>{if(!c)return 1;switch(c[0]){case"cc":return slow?.45:.15;case"slow":return slow?.65:.15;case"elite":return .12;case"low":return Math.min(1,c[1]/100);case"high":return 1-c[1]/100;case"shield":return shieldUp;case"used":return Math.min(1,(uses[c[1]]||.08)*c[2]);case"near":return ranged?.6:.9;case"mark":return .5;case"dot":return .7;case"myhigh":return .75;case"mylow":return .2;default:return .5}};
  const rank=k=>{const i=k==="R"?3:C.order.indexOf(k);return RANK[i].filter(x=>x<=L).length};
  /* point fixe : les délais dépendent des coups, qui dépendent des délais */
  for(let it=0;it<9;it++){
    const q={...st},bf={},D={},CX={},AH={},nx={};let shA=[],shM=[],exec=0;
    for(const[e,c,w]of cnd){const v=e.v*w*prob(c);if(e.s==="d")D[e.x]=(D[e.x]||0)+v;else if(e.s==="cx")CX[e.x]=(CX[e.x]||0)+v;else if(e.s==="ah"&&e.x)AH[e.x]=(AH[e.x]||0)+v;else q[e.s]=(q[e.s]||0)+v}
    const crit0=Math.min(1,(I.cr||0)+(q.cr||0)),hitsS=Object.entries(uses).reduce((s,[k,u])=>s+u*((K.h||{})[k]||1)*((K.n||{})[k]||1),0)||.3,allUse=Object.values(uses).reduce((a,b)=>a+b,0)||.3;
    const ev=(f)=>{let r;switch(f.on){case"A":r=atk;break;case"AS":r=atk+hitsS;break;case"S":r=hitsS;break;case"U":r=allUse;break;case"u":r=uses[f.x]||0;break;case"h":r=(uses[f.x]||0)*((K.h||{})[f.x]||1)*((K.n||{})[f.x]||1);break;case"C":r=atk*crit0;break;case"K":r=kills;break;case"kx":r=kills*.35;break;case"ks":r=kills*.6;break;case"ka":r=kills*.35;break;case"T":r=1.3;break;case"B":r=out.shieldRate||.05;break;case"H":r=.5;break;case"D":r=2;break;case"O":r=1;break;case"s":r=1/f.x;break;default:r=0}
      if(f.every)r/=f.every;if(f.if)r*=prob(f.if);if(f.per)r=Math.min(r,T3/f.per);if(f.cd)r=r>0?1/(f.cd+1/r):0;return r};
    const dmg=[],hitE=[],cdr={};let shRate=0,procs=0,extraAtk=0,healV={},heals=[];
    for(const{f,w}of trig){const r=ev(f);if(!r)continue;for(const e0 of f.e){const e=e0.n>1?{...e0,n:1+(e0.n-1)*(T3-1)/1.2}:e0,R=r*(e.r||1)*(f.on[0].toLowerCase()==="k"&&(e.k==="dmg"||e.k==="burn"||e.k==="hit")?.45:1);switch(e.k){
      case"dmg":dmg.push([e.v,e.t,R*(e.n||1)*w,"S",f]);break;case"burn":dmg.push([e.v,e.t,Math.min(R*(e.n||1),T3/e.T)*w,"dot",f]);break;case"hit":hitE.push(R*e.p*(e.n||1)*w);break;case"proc":procs+=R*(e.n||1);break;
      case"buff":{const up=e.T>1e5?e.st*.85:Math.min(e.st,R*e.T),v=e.v*w*up;if(e.s==="d")D[e.x]=(D[e.x]||0)+v;else if(e.s==="ah"&&e.x)AH[e.x]=(AH[e.x]||0)+v;else q[e.s]=(q[e.s]||0)+v;break}
      case"stat":q[e.s]=(q[e.s]||0)+e.v*w*.5;break;case"next":nx[e.x]=(nx[e.x]||0)+e.p*w*Math.min(1,R/Math.max(.05,e.x==="A"?atk:uses[e.x]||.05));break;
      case"cdr":for(const x of e.x==="*"?["Q","W","E"]:[e.x])(cdr[x]??=[0,0])[e.pct?1:0]+=R*e.v*w;break;case"shield":shRate+=r;healV.s=1;heals.push([e.v,r*w]);break;case"heal":heals.push([e.v,r*w]);break;case"atk":extraAtk+=r*w;break;
      case"shred":{const up=Math.min(e.st,r*e.T/1.5);if(e.a)shA.push(1-Math.min(.6,e.a*w*up));if(e.m)shM.push(1-Math.min(.6,e.m*w*up));break}case"exec":exec=Math.max(exec,e.p*w);break}}}
    /* stats */
    const hi=(I.hp||0)*(1+S("hpi")),H0=(B.hp+hi)*(1+(q.hp||0)),MN0=B.mn+(I.mn||0),MN=MN0*(1+(q.mn||0));let H=H0+S("hbx")*(H0-B.hp);
    let ar=(B.ar+(I.ar||0)*(1+S("resx")))*(1+(q.ar||0)+S("arx")),mr=(B.mr+(I.mr||0)*(1+S("resx")))*(1+(q.mr||0)),ad=(B.ad+(I.ad||0))*(1+(q.ad||0)+S("adx")),ap=(I.ap||0)*(1+(q.ap||0)+S("apx"));
    const V=()=>({A:ad,AB:Math.max(0,ad-B.ad),A0:B.ad,P:ap,H,HB:Math.max(0,H-B.hp),MM:H*.3,R:ar,RB:Math.max(0,ar-B.ar),M:Math.max(0,mr-B.mr*.0),N:MN,NI:I.mn||0,S:H*.12,L:H*.02,E:(I.le||0)+S("le"),TH,TM:TH*.45,TC:TH*.55});
    const ev2=(v,s)=>{let t=0;for(const k in v)t+=v[k]*(s[k]||0);return t};
    let s=V();for(const p of P)for(const to in p.cv||{}){const x=ev2(p.cv[to],s);if(to==="ad")ad+=x;else if(to==="ap")ap+=x*(1+S("apx"));else H+=x}
    s=V();let dA=0,dP=0;for(const[to,v,w]of conv){const x=ev2(v,s)*w;if(to==="ad")dA+=x;else dP+=x}ad+=dA;ap+=dP;
    let cr=(I.cr||0)+(q.cr||0)+crK*Math.min(.3,S("crHB")*(H-B.hp)),cd=2+(I.cd||0)+(q.cd||0)+(I.cr||0)*S("cdc");if(id==="yasuo"||id==="yone"){cr*=2;cd-=.1;if(cr>1)ad+=50*(cr-1)}if(has("ie")&&cr>1)cd+=2*Math.min(1,(id==="yasuo"||id==="yone"?0:cr-1));cr=Math.min(1,cr);
    const bas=B.as1+(I.as||0)+(q.as||0)+S("as")+ (id==="ezreal"?.4:id==="irelia"?.35:0);let as=B.as*(1+bas);
    const qr=k=>C.spells[k]?.as?.[Math.max(0,rank(k)-1)]||0;if(id==="twitch")as+=B.as*qr("Q")*Math.min(1,(uses.Q||0)*(6+(own.x4?.[0]||0)));if(id==="draven")as+=B.as*qr("W")*.7;if(id==="lulu")as+=B.as*qr("W")*.2;if(id==="galio")as+=B.as*.2;
    if(id==="zeri"){if(as>1.5){ad+=(as-1.5)*40;as=1.5}}else if(as>2)as=2+(as-2)/2;
    if(id==="twitch")ad+=(C.spells.R.ad[Math.max(0,rank("R")-1)]||0)*Math.min(1,(uses.R||0)*6);if(id==="darius")ad+=60;if(id==="singed")ap+=(C.spells.R.ap?.[Math.max(0,rank("R")-1)]||0)*.3;
    s=V();
    /* résistances et amplifications */
    const mit=(res,sh,flat,pct,fl2)=>{let r=res*sh-flat;if(r>0)r*=1-Math.min(.8,pct);const ex=Math.max(0,fl2-Math.max(0,r));r=Math.max(r>0?0:r,r-fl2);return(r>=0?100/(100+r):2-100/(100-r))*(1+.0015*ex)};
    const RA=mit(TA,shA.reduce((a,b)=>a*b,1)*(1-S("shA")),S("shF"),1-(1-(I.pa||0))*(1-(q.pa||0))*(1-S("pa")),(I.le||0)+(q.le||0)+S("le")),RM=mit(TM,shM.reduce((a,b)=>a*b,1)*(1-S("shM")),S("shF"),1-(1-(I.pm||0))*(1-(q.pm||0))*(1-S("pm")),I.pf||0);
    let all=down*(1+(q.dd||0))*(1+S("amp"))*(1+exec);for(const[p,m]of asd)all*=1+Math.min(m,p*bas);
    const ty=(t)=>{if(t==="a")t=ap>s.AB?"m":"p";return t==="p"?RA*(1+S("ampP")):t==="m"?RM*(1+S("ampM")):1};
    const cS=mu[0]*adj*(1+(q.dS||0))*(1+S("ampS")),cA=mu[1]*adj,cI=mu[2]*adj*(1+(q.dI||0));
    out={};const put=(k,v)=>{out[k]=(out[k]||0)+v*all};let sum=0;
    /* sorts */
    const nu={};let busy=0,shieldRate=shRate;
    for(const k of"QWER"){const sp=C.spells[k],rk=rank(k);if(!sp||!rk)continue;const g=i=>(a,j=rk-1)=>a?a[Math.min(j,a.length-1)]:0,at=g();
      let h=(I.ah||0)+(q.ah||0)+(AH[k]||0)+(k==="R"?S("ahR"):S("ahQ"))+S("ahAD")*s.AB,c=sp.cd?at(sp.cd):1;if(id==="yasuo"&&k==="Q"||id==="yone"&&k==="Q")c=Math.max(1.33,c/(1+bas*.6));if(id==="yasuo"&&k==="E")c=1.4;if(id==="singed"&&k==="Q")c=1;
      c=Math.max(.4,c*(1+(CX[k]||0))/(1+h/100));const cc=cdr[k]||[0,0];let speed=1+cc[0]+cc[1]*c*.5;if(k!=="R"&&has("nav"))speed+=atk*.15*c*.5;if(k==="R")speed+=kills*S("arc")*c*.5;if(id==="irelia"&&k==="Q")speed+=kills*c;if(id==="katarina")speed+=kills*1.5+(k==="E"?(uses.Q||0)+(uses.W||0):0)*c*.8;if(id==="darius"&&k==="W")speed+=kills*c*.2;if(id==="twitch"&&k==="Q")speed+=atk*cr*(own.x6?.[0]||0);
      let u=speed/c;u=Math.min(u,1/Math.max(.55,(sp.cast||0)+.35));if(k==="R")u=Math.min(u,.12);if(id==="yasuo"&&k==="R")u=Math.min(u,(uses.Q||0)/3);u*=id==="irelia"&&k==="W"?.45:.88;nu[k]=u;busy+=u*((sp.cast||0)+(id==="garen"&&k==="E"?3:0)+(id==="katarina"&&k==="R"?2.5:0));
      if(sp.g.some(x=>x.t==="s"))shieldRate+=u;
      sp.g.forEach((G,gi)=>{if(G.t==="s")return;if(id==="ezreal"&&k==="R"&&gi===0)return;if(id==="locke"&&k==="Q"&&(gi===1||gi===2))return;if(id==="draven"&&k==="Q")return;if(id==="zeri"&&k==="Q")return;
        const r={};for(const x in G.r)r[x]=at(G.r[x]);let v=at(G.b)+ev2(r,s),t=G.t,hits=((K.h||{})[k]||1),n=((K.n||{})[k]||1)*((K.m||{})[k]||1);if(magic[k]&&t!=="t")t=magic[k];
        if(id==="garen"&&k==="E")hits+=Math.floor(bas/.25);if(id==="twitch"&&k==="E"&&gi>0)hits*=5.5;if(id==="lulu"&&k==="Q"&&gi===1)n=1.3;if(id==="singed"&&k==="Q")n=1.9;if(id==="darius"&&k==="R")v*=2;if(id==="ezreal"&&k==="W")n=1;
        let cm=1;const px=(critx[k]||0)+(critx["*"]||0);if((id==="yasuo"||id==="yone")&&k==="Q")cm=1+cr*(cd-1)*.85;else if(id==="garen"&&k==="E")cm=1+cr*(cd-1)*Math.max(.3,px);else if(px)cm=1+cr*(cd-1)*px;
        const val=v*u*hits*n*cm*cS*(1+(D[k]||0))*(1+(nx[k]||0));put(k,val*ty(t));if(G.dup)put(k,val*RM)})}
    uses=nu;
    /* passifs de champion */
    const lv=L>18?1:Math.max(.1,(L-1)/17),PV=(a,b)=>(a+(b/1.0998-a)*lv);
    if(id==="aurelion-sol"){const wu=nu.W?Math.min(.85,3*nu.W):0;put("P",(PV(12,131)+5*rank("W")+.25*ap)*.571*2.3*(1+wu*1.8)*cS*RM)}
    if(id==="braum")put("P",PV(26,215)*atk*.32*cS*RM);if(id==="darius")put("P",(PV(3.3,8.2)+.063*s.AB)*2.5*5/1.25*1.5*.75*cS*RA);
    if(id==="galio")put("P",(PV(15,126)+ad+.4*ap+.6*Math.max(0,mr-B.mr))*Math.min(atk,.2+.6*(nu.Q||0)+.6*(nu.E||0))*1.8*cS*RM);
    if(id==="katarina")put("P",((L<20?68+237*(L-1)/19:L<45?275+(L-20)*12:612)+ap+.6*s.AB)*((nu.Q||0)+(nu.W||0))*.85*T3*cS*RM);
    if(id==="lux")put("P",(PV(30,219)+.35*ap)*Math.min(atk,(nu.Q||0)*1.6+(nu.E||0)*T3+(nu.R||0)*T3)*cS*RM);
    if(id==="twitch")put("P",(PV(1,5.48)+.03*ap)*5*1.6*mu[0]*adj*(1+(q.dt||0)));
    /* attaques */
    let a=as*Math.max(.35,1-busy)*(ranged?.92:.85)*(id==="singed"?.35:id==="aurelion-sol"?.55:1)+extraAtk*.5;atk=a;const crA=1+cr*(cd-1),amA=(1+(q.dA||0))*(1+(nx.A||0))*(1+S("ampA"));
    let av=ad,at0=magic.A||"p";if(id==="zeri"){const G=C.spells.Q.g[0],rk=rank("Q")-1;av=G.b[rk]+G.r.A[rk]*ad;put("P",(160+1.1*ap+Math.min(300,.11*TH))*.22*cS*RM)}
    if(id==="draven"){const G=C.spells.Q.g[0],rk=Math.max(0,rank("Q")-1);av+=(G.b[rk]+G.r.AB[rk]*s.AB)*.8*(1+(D.Q||0))}
    let auto=av*crA*a*cA*amA*ty(at0);if(id==="yone")auto=av*crA*a*cA*amA*(.75*RA+.25*RM);put("attaques",auto);
    if(id==="twitch"&&nu.R)put("attaques",auto*Math.min(1,nu.R*6)*.6);
    let extra=0;if(id==="irelia")extra=(PV(10,67)+.2*s.AB)*.9;if(id==="locke")extra=(PV(5,44)+.1*ap)*1.4;if(id==="lulu")extra=3*(PV(5,43)+.05*ap);if(extra)put("P",extra*a*cS*RM);
    /* objets et talents à l'impact */
    let on=0;for(const p of P)if(p.on){let v=p.on[0]+ev2(p.on[1],s);if(p.cap)v=Math.min(v,p.cap);on+=v*(ranged&&p.on[3]?p.on[3]:1)*ty(p.on[2])}
    const kh=K.hit?(nu[K.hit]||0)*(id==="yasuo"||id==="yone"?1:1):0,rep=1+S("rep"),bolts=S("bolt")*(T3-1),n1=a*rep+kh+(has("sbHit")?Math.min(a,allUse,.6):0);
    put("objets",on*(n1+(has("sec")?a/6*1.2:0)+(bolts?a*(T3-1):0))*cI);if(bolts)put("objets",ad*S("bolt")*(T3-1)*a*crA*cI*RA);
    const hit=hitE.reduce((x,y)=>x+y,0);put("talents",on*hit*TAL*cI);
    for(const p of P){if(p.nth)put("objets",(p.nth[1]+ev2(p.nth[2],s))*a*rep/p.nth[0]*p.nth[4]*(ranged?p.nth[5]:1)*ty(p.nth[3])*cI);if(p.sb)put("objets",(p.sb[0]+ev2(p.sb[1],s))*Math.min(a+kh,Object.values(nu).reduce((x,y)=>x+y,0),.6)*ty(p.sb[2])*cI);
      if(p.cl)put("objets",ad*p.cl*(ranged?.5:1)*1.2*(a+kh)*cI*RA);if(p.cl2)put("objets",H*p.cl2*(ranged?.5:1)*1*(a+kh)*cI*RA);if(p.aura)put("objets",(p.aura[0]+ev2(p.aura[1],s))*T3*.85*ty(p.aura[2])*cI);
      if(p.burn){let v=p.burn[0]+ev2(p.burn[1],s);if(p.cap)v=Math.min(v,p.cap);put("objets",v*Math.min(T3,(hitsS+procs+(id==="aurelion-sol"?1:0))*3)*(1+(q.dt||0))*ty(p.burn[2])*cI)}
      if(p.sp)put("objets",(p.sp[1]+ev2(p.sp[2],s))*(p.sp[4]||1)/(p.sp[0]*(1+(q.ci||0))+1.5)*ty(p.sp[3])*cI);if(p.mob)put("objets",(p.mob[0]+ev2(p.mob[1],s))*Math.max(kills,.2)*ty(p.mob[2])*cI);if(p.ult)put("objets",(p.ult[0]+ev2(p.ult[1],s))*(nu.R||0)*T3*ty(p.ult[2])*cI);if(p.hurt)put("objets",(p.hurt[0]+ev2(p.hurt[1],s))*1.3*ty(p.hurt[2])*cI)}
    if(has("bleed"))put("objets",auto*cr*S("bleed"));if(has("mor"))out.objets=(out.objets||0)+S("mor")*[..."QWER"].reduce((x,k)=>x+(C.spells[k].g.some(G=>G.t==="m")?out[k]||0:0),0);
    /* dégâts propres des talents */
    for(const[v,t,r,k]of dmg)put("talents",ev2(v,s)*r*TAL*cS*(k==="dot"?1+(q.dt||0):1)*ty(t));
    if(id==="twitch"){const o=k=>own[k]?.[0]||0,tox=ap+.3*B.ad,ea=ad*crA*cA*amA*RA,e=nu.E||0;
      put("talents",auto*(o("x1")/3+o("x8")*.6)+o("x2")*ad*5.5*e*1.5*mu[0]*adj*RA+o("x5")*ad*a/3*1.3*mu[0]*adj*RA+o("x11")*ad*e*1.7*1.5*mu[0]*adj*RA);
      const m=mu[0]*adj*RM;put("talents",(o("y1")*5.5*e*1.5+o("y3")*a*.6+o("y4")*(nu.W||0)*T3+o("y5")*(nu.W||0)*3*T3+o("y6")*e*2*1.5+o("y11")*e*1.7+o("y14")*(nu.W||0)*1.7)*tox*m*(1+o("y7")*.5+o("y8")*.7+o("y9")*.3))}
    sum=0;for(const k in out)sum+=out[k];DPS=it<3?sum:(DPS+sum)/2;kills=Math.min(1.6,1/(TH/Math.max(1,DPS)+.7));out.shieldRate=shieldRate;shieldUp=Math.min(.8,shieldRate*2.5);
    if(it===8){delete out.shieldRate;const dr=(1+(q.dr||0))*(1-Math.min(.5,S("dr"))),ls=(I.ls||0)+(q.ls||0),ov=(I.ov||0)+(q.ov||0);let hs=0;for(const[v,r]of heals)hs+=ev2(v,s)*r;
      const heal=(.4*(ls*(out.attaques||0)+ov*sum)*TH/TH+hs*mu[2]+H*S("heal"))*(1+(q.hl||0)+S("hl"));
      return{dps:sum,ehp:H*(1+(ar+mr)/200)/Math.max(.25,dr),heal,parts:out,stats:{ad,ap,hp:H,as,cr,cd,ar,mr},cover:total?cover/total:1,...hunt(id,L,z,sum,TH,(lerp(C.base.ms,L)+(I.ms||0))*(1+(I.mp||0)+(q.ms||0)),P,a+kh)}}
  }
}
/* Une chasse alterne trajets et combats. WALK est le trajet moyen entre deux familles de monstres, à 395 de vitesse,
   calé sur deux mesures réelles. Au-dessus de la zone, chaque niveau retire 5 % des gains. Un boss vient environ toutes les 490 éliminations. */
/* Vitesse moyenne pendant un trajet : certains bonus ne durent que quelques secondes, d’autres attendent la fin du combat. */
function travel(ms,P,hits){
  const tf=WALK*395/ms;let flat=0,pct=0;for(const p of P||[]){if(p.oc)flat+=p.oc[0]*Math.max(0,1-p.oc[1]/tf);if(p.af){const u=Math.min(1,p.af[2]/tf)*(p.af[3]?Math.min(1,hits/p.af[3]):1);flat+=p.af[0]*u;pct+=p.af[1]*u}}
  return(ms+flat)*(1+pct);
}
function hunt(id,L,z,dps,TH,ms0,P,rate){
  const ms=travel(ms0,P,(rate||0)*TH/Math.max(1,dps)*(z.fam||3)),fam=z.fam||3,walk=WALK*395/ms/fam,fight=TH/Math.max(1,dps),kph=3600/(walk+fight),p=z.pay&&z.pay[id],f=Math.max(0,Math.min(1,(L-z.min)/(z.max-z.min))),at=i=>p?p[0][i]+(p[1][i]-p[0][i])*f:0,keep=Math.max(.1,1-.05*Math.max(0,L-z.max)),nb=z.boss||1;
  return{kph,xph:kph*(at(0)+at(2)*nb/490)*keep*BONUS[0],gph:kph*(at(1)+at(3)*nb/490)*keep*BONUS[1],walk,fight,ms,lph:kph/((z.loot[0]+z.loot[1])/2)};
}
function inZone(z,f){const a=HZ,b=T3;HZ=z;if(z)T3=b*(z.fam>4?1.4:1);try{return f()}finally{HZ=a;T3=b}}
const jungle=L=>GAME.zones.filter(z=>z.fam&&z.open<=L);
/* Zones ouvertes, de la plus rentable à la moins rentable. */
function zoneRank(id,L,items,pts){return jungle(L).map(z=>({z,r:inZone(z,()=>simulate(id,L,items,pts))})).sort((a,b)=>b.r.xph-a.r.xph)}
/* Cale le trajet et les bonus du compte sur les chiffres du panneau de chasse. */
function calibrate(id,L,items,pts,z,real){
  const w=WALK,b=BONUS;WALK=12;BONUS=[1,1];const r=inZone(z,()=>simulate(id,L,items,pts));let walk=12;
  if(real.kph>0)walk=Math.max(2,Math.min(60,(3600/real.kph-r.fight)*(z.fam||3)*r.ms/395));
  const k=real.kph>0?real.kph:r.kph,out={walk,bx:real.xph>0?real.xph/(r.xph/r.kph*k):1,bg:real.gph>0?real.gph/(r.gph/r.kph*k):1,guess:r.kph};WALK=w;BONUS=b;return out;
}
const score=r=>r.xph||r.dps;
/* Répartit n points dans un chemin, dans l'ordre conseillé, avec les choix ch = [talent de la 4e rangée, posture, talent de la 7e rangée]. */
function spend(C,p,n,ch){
  const T=C.paths[p].talents,k="xyz"[p],o={},order=[1,2,3,4,5,ch[0],ch[1],11,13-ch[0],ch[2],25-ch[2],14];
  for(const i of order){const t=T[i-1],c=t[2]/t[1],r=Math.min(t[1],Math.floor(n/c+1e-9));if(r>0)o[k+i]=r;n-=r*c;if(r<t[1])break}
  return o;
}
const ideal=(C,p)=>C.paths[p].gear.map(id=>itemReal({itemId:id,q:"A",refine:0}));
/* Meilleurs choix de talents d'un chemin, à un niveau donné. */
function bestTree(id,p,L,items){
  const C=GAME.champs[id],n=Math.min(L,200);let best=null;const all=[];
  for(const a of[6,7])for(const b of n>51?[8,9,10]:[8])for(const c of n>111?[12,13]:[12]){const pts=spend(C,p,n,[a,b,c]),r=simulate(id,L,items,pts),s=score(r);all.push({ch:[a,b,c],s,r,pts});if(!best||s>best.s)best=all.at(-1)}
  return{...best,all};
}
/* Meilleur arbre en acceptant de piocher dans un autre chemin pour activer une ou deux combinaisons. can(k) : talent accessible. */
function bestMix(id,L,items,can=()=>true){
  const C=GAME.champs[id],n=Math.min(L,200),cs=(C.combos||[]).filter(c=>c[2].length&&!c[3]&&c[1].every(can)),sets=[[]],seen=new Set();let best=null;
  cs.forEach((c,i)=>{sets.push([c]);for(let j=i+1;j<cs.length;j++)sets.push([c,cs[j]])});
  const cost=t=>t[2]/t[1];
  for(let p=0;p<3;p++)for(const set of sets){
    const need=[...new Set(set.flatMap(c=>c[1]))],o={};let left=n,ok=true;
    for(const q of[0,1,2]){if(q===p)continue;const k="xyz"[q],T=C.paths[q].talents;let used=0;
      for(const i of need.filter(x=>x[0]===k).map(x=>+x.slice(1)).sort((a,b)=>a-b)){const t=T[i-1];
        for(let j=1;j<i&&used<t[3];j++){const f=T[j-1];if(!can(k+j)||f[3]>used||(j>7&&j<11))continue;const r=Math.min(f[1]-(o[k+j]||0),Math.ceil((t[3]-used)/cost(f)-1e-9));if(r>0){o[k+j]=(o[k+j]||0)+r;used+=r*cost(f);left-=r*cost(f)}}
        if(used<t[3]){ok=false;break}const add=t[1]-(o[k+i]||0);o[k+i]=t[1];used+=add*cost(t);left-=add*cost(t)}}
    if(!ok||left<0||(set.length&&left<n/2))continue;
    const T=C.paths[p].talents,k="xyz"[p];
    for(const a of[6,7])for(const b of n>51?[8,9,10]:[8])for(const c of n>111?[12,13]:[12]){
      const pts={...o};let l=left,used=0;
      for(const i of[1,2,3,4,5,a,b,11,13-a,c,25-c,14]){const t=T[i-1];if(!can(k+i)||t[3]>used)continue;const r=Math.min(t[1],Math.floor(l/cost(t)+1e-9));if(r>0){pts[k+i]=r;l-=r*cost(t);used+=r*cost(t)}}
      const key=Object.entries(pts).sort().join();if(seen.has(key)||!set.every(c=>comboOn(C,pts,c)))continue;seen.add(key);
      const r=simulate(id,L,items,pts);if(!best||r.xph>best.r.xph)best={p,pts,r,combos:C.combos.filter(c=>comboOn(C,pts,c))}}}
  return best;
}
/* Recherche du meilleur build, sans partir d’un ensemble conseillé : tous les légendaires et toutes les bottes du niveau, six objets et une paire de bottes, sans doublon.
   floor : résistance minimale. seeds : équipements de départ. À utiliser avec next() pour ne pas bloquer la page. */
function buildPool(L){return Object.keys(GAME.stats).filter(k=>{const d=GAME.stats[k];return GAME.items[k]&&(d.leg||d.boots)&&d.band<=Math.max(L,1)&&(d.boots||d.band>0)})}
const buildItem=(k,L)=>({...itemReal({itemId:k,q:"B",refine:5}),band:L});
function* bestBuild(id,L,{floor=0,seeds=[],can}={}){
  let pool=buildPool(L);const it=Object.fromEntries(pool.map(k=>[k,buildItem(k,L)])),boots=pool.filter(isBoots);let gear=pool.filter(k=>!isBoots(k)),short=false;
  const val=(b,pts)=>{const r=simulate(id,L,b.map(k=>it[k]),pts);return{r,s:r.xph*(floor&&r.ehp<floor?(r.ehp/floor)**3:1)}};
  const C=GAME.champs[id];let top=null;
  /* départs : vide, les deux chemins les plus prometteurs, puis les équipements donnés */
  const starts=[-1,...[0,1,2].map(p=>[p,bestTree(id,p,L,[]).s]).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]),...seeds.map((_,i)=>i+3)];
  for(const p of starts){
    let b=p>=3?seeds[p-3].filter(k=>it[k]):[],pts=p<0?{}:p<3?bestTree(id,p,L,[]).pts:bestMix(id,L,b.map(k=>it[k]),can).pts;if(can)pts=Object.fromEntries(Object.entries(pts).filter(([k])=>can(k)));b=[...b.filter(k=>!isBoots(k)).slice(0,6),...b.filter(isBoots).slice(0,1)];
    let cur=val(b,pts);yield;
    /* remplissage glouton, puis échanges un par un */
    while(b.filter(k=>!isBoots(k)).length<Math.min(6,gear.length)){let m=null;for(const k of gear){if(b.includes(k))continue;const v=val([...b,k],pts);if(!m||v.s>m.v.s)m={k,v}}b.push(m.k);cur=m.v;yield}
    if(!b.some(isBoots)&&boots.length){let m=null;for(const k of boots){const v=val([...b,k],pts);if(!m||v.s>m.v.s)m={k,v}}b.push(m.k);cur=m.v}
    /* seuls les objets qui apportent quelque chose à ce champion restent en course */
    if(!short){const g=gear.map(k=>{let m=0;for(let i=0;i<b.length;i++)if(!isBoots(b[i])&&i%2===0){const n=b.slice();n[i]=k;m=Math.max(m,val(n,pts).s)}return[k,m]}).sort((x,y)=>y[1]-x[1]);gear=g.slice(0,60).map(x=>x[0]);for(const k of[...b,...seeds.flat()])if(it[k]&&!isBoots(k)&&!gear.includes(k))gear.push(k);short=true;yield}
    for(let round=0;round<6;round++){
      const x=bestMix(id,L,b.map(k=>it[k]),can);let moved=false;const vx=val(b,x.pts);if(vx.s>cur.s*1.0005){pts=x.pts;cur=vx;moved=true}yield;
      for(let i=0;i<b.length;i++){let m=null;for(const k of isBoots(b[i])?boots:gear){if(b.includes(k))continue;const n=b.slice();n[i]=k;const v=val(n,pts);if(v.s>cur.s*1.0005&&(!m||v.s>m.v.s))m={n,v}}if(m){b=m.n;cur=m.v;moved=true}yield}
      if(!moved)break}
    if(!top||cur.s>top.s)top={ids:b,pts,s:cur.s,r:cur.r,p};
  }
  top.combos=(C.combos||[]).filter(c=>comboOn(C,top.pts,c));top.items=top.ids.map(k=>it[k]);return top;
}
/* Demande complète de la page : meilleur build, comparaison avec l’état actuel et ordre des achats. Tourne en arrière-plan. */
function* searchBuild(q){
  const z=GAME.zones.find(x=>x.id===q.zone),C=GAME.champs[q.id],a=[HZ,T3,WALK,BONUS];HZ=z;T3=2.2*(z&&z.fam>4?1.4:1);WALK=q.walk;BONUS=[1,1];
  try{
    const can=q.blocked?k=>!q.blocked.includes(k):undefined,naked=simulate(q.id,q.L,[],{}),now=q.worn&&simulate(q.id,q.L,q.worn,q.pts),ref=now||naked;
    const b=yield*bestBuild(q.id,q.L,{floor:q.farm?0:now?now.ehp:naked.ehp*1.6,seeds:q.worn?[q.worn.map(i=>i.id)]:[],can}),out={ids:b.ids,pts:b.pts,combos:b.combos.map(c=>c[0]),r:{kph:b.r.kph,xph:b.r.xph,gph:b.r.gph,ehp:b.r.ehp,walk:b.r.walk,fight:b.r.fight},pool:buildPool(q.L).length,ehp0:naked.ehp};
    const why=simulate(q.id,q.L,b.items,b.pts);out.why=b.items.map((it,i)=>{const w=simulate(q.id,q.L,b.items.filter((_,j)=>j!==i),b.pts);return[it.id,why.xph/w.xph-1,why.ehp/w.ehp-1]});
    if(now){
      const tree=bestMix(q.id,q.L,q.worn,can);out.tree=tree.r.xph/now.xph-1;out.gain=b.r.xph/now.xph-1;out.ehp=b.r.ehp/now.ehp-1;
      const g=[];for(const c of CASES)for(const w of[.6,1,1.4]){WALK=q.walk*w;g.push(withCase(c,()=>simulate(q.id,q.L,b.items,b.pts).xph/simulate(q.id,q.L,q.worn,q.pts).xph-1))}WALK=q.walk;out.min=Math.min(...g);out.max=Math.max(...g);yield;
      /* ordre : à chaque étape, l’échange qui rapporte le plus, avec l’arbre du build final */
      let cur=q.worn.slice(),last=simulate(q.id,q.L,cur,b.pts).xph;out.order=[];let left=b.ids.filter(k=>!cur.some(i=>i.id===k));
      while(left.length){let m=null;for(const k of left)for(let i=0;i<cur.length||(i===cur.length&&cur.length<7);i++){if(cur[i]&&(b.ids.includes(cur[i].id)||isBoots(cur[i].id)!==isBoots(k)))continue;const n=cur.slice();n[i]=buildItem(k,q.L);const x=simulate(q.id,q.L,n,b.pts).xph;if(!m||x>m.x)m={k,n,x,old:cur[i]&&cur[i].id}}if(!m)break;out.order.push([m.k,m.old||"",m.x/last-1]);last=m.x;cur=m.n;left=left.filter(k=>k!==m.k)}
    }
    return out;
  }finally{[HZ,T3,WALK,BONUS]=a}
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
  if(p.hpi)o.push("ses PV augmentent encore");if(p.f)o.push("il gagne des stats pendant la chasse");if(p.rep)o.push("les effets à l’impact se répètent");if(p.ult||p.ahR)o.push("son ultime est renforcé ou revient plus vite");if(p.bleed)o.push("ses critiques font saigner");if(p.ahQ)o.push("ses sorts de base reviennent plus vite");if(p.dr)o.push("il encaisse mieux");if(p.mor)o.push("ses sorts magiques laissent un poison");if(p.ahAD)o.push("plus il a d’attaque, plus ses sorts reviennent vite");if(p.cdc)o.push("ses dégâts critiques augmentent");if(p.resx||p.arx)o.push("ses résistances augmentent");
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
