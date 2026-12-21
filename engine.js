const MON={Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11};
const pd=s=>{const m=s.split(' ');return new Date(+m[3],MON[m[1]],+m[2])};
const wkStart=d=>{const x=new Date(d);x.setDate(x.getDate()-((x.getDay()+4)%7));return x};
const key=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const fmt=d=>d.toLocaleDateString('en-GB',{day:'numeric',month:'short'});
const avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const R=n=>n==null?'–':Math.round(n);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const G={FLASK:/Supreme Power|Distilled Wisdom|Flask of|Titans|Chromatic|Petrification/,AGI:/Mongoose|Greater Agility|Elixir of Agility|Cunning/,STR:/Greater Strength|Juju Power|^Strength$|Giants|Grizzly/,AP:/Firewater|Juju Might/,SP:/Arcane Elixir/,SCHOOL:/Shadow Power|Fire Power|Firepower|Frost Power|Nature Power|Holy Power/,HEAL:/Cleric/,MANA:/Mageblood|Wicked Regen/,TANK:/Phalanx|Greater Armor|Greater Defense|Fortitude/,FOOD:/Well Fed/};
const GN={AGI:'agility elixir (Mongoose)',STR:'strength elixir (Giants / Juju Power)',AP:'attack power (Firewater / Juju Might)',SP:'Greater Arcane Elixir',SCHOOL:'school elixir (Shadow / Fire / Frost / Nature Power)',HEAL:"Greater Cleric's Elixir",MANA:'Mageblood elixir',TANK:'armor or health elixir (Phalanx / Greater Defense)'};
const CASTER=/^(Mage|Warlock)|Priest-Shadow|Shaman-Elemental|Druid-Balance/;
const TEMP=/(Wizard|Mana|Shadow|Frost) Oil|Sharpened \+\d+|Weighted \+\d+|Elemental Sharpening|Consecrated Sharpening/;
const ENCH_SLOTS=['Back','Chest','Wrist','Hands','Legs','Feet'];

function roleOf(p){ if(p.heal>p.dmg) return 'healer';
 const def=(p.gear||[]).filter(g=>/Defense \+/.test(g[1])).length;
 const bk=Object.keys(p.buffs).join('|');
 if(/Protection|Guardian/.test(p.s)||def>=2||(/Titans/.test(bk)&&G.TANK.test(bk)&&/Warrior|Druid|Paladin/.test(p.c))) return 'tank';
 if(CASTER.test(p.s)||(p.c==='Priest')||(p.c==='Shaman'&&/Supreme Power|Arcane Elixir/.test(Object.keys(p.buffs).join('|'))&&!/Mongoose/.test(Object.keys(p.buffs).join('|')))) return 'caster';
 if(p.c==='Hunter') return 'hunter';
 if(/Paladin-Retribution/.test(p.s)||p.c==='Paladin') return 'ret';
 return 'melee'; }
const REQ={caster:[[['SP'],'Greater Arcane Elixir'],[['SCHOOL'],'school elixir (Shadow / Fire / Frost / Nature Power)']],healer:[[['HEAL','MANA'],"healer elixir (Greater Cleric's or Mageblood)"]],tank:[[['TANK'],'armor or health elixir (Phalanx / Greater Defense)'],[['STR','AGI'],'strength or agility elixir']],hunter:[[['AGI'],'agility elixir (Mongoose)']],melee:[[['AGI'],'agility elixir (Mongoose)'],[['STR','AP'],'strength or attack power elixir (Giants / Firewater)']],ret:[[['STR','AGI','AP','SP'],'strength, agility or spell power elixir']]};
const ROLE={caster:'Caster DPS',healer:'Healer',tank:'Tank',hunter:'Hunter',melee:'Melee DPS',ret:'Retribution'};

function grp(buffs,g){let n=0;for(const[k,v]of Object.entries(buffs))if(G[g].test(k))n=Math.max(n,v);return n}
// aggregate one player over a list of raids, scoring every check fight by fight
const COMBAT=['manapot','rune','healpot','hs','ragepot','dpspot','stoneshield','tea'];
const POTN={manapot:'mana potion',rune:'rune',healpot:'health potion',hs:'healthstone',ragepot:'rage potion',dpspot:'damage potion',stoneshield:'Greater Stoneshield',tea:'tea'};
function agg(name,raids){
 const P={n:name,raids:0,pulls:0,kills:0,parse:[],hps:[],act:[],dmg:0,heal:0,killers:{},s:'',c:'',bp:{},F:[]};
 for(const r of raids){const p=r.players[name];if(!p)continue;P.raids++;P.c=p.c;if(p.s&&p.s.includes('-'))P.s=p.s;else if(!P.s)P.s=p.s;
  P.dmg+=p.dmg||0;P.heal+=p.heal||0;P.parse.push(...p.parse);P.hps.push(...p.hps);P.act.push(...p.act);
  for(const[k,v]of Object.entries(p.killers||{}))P.killers[k]=(P.killers[k]||0)+v;
  for(const[b,v]of Object.entries(p.bp||{}))(P.bp[b] ||= []).push(v);
  for(const f of r.fights||[]){const x=p.pf&&p.pf[f[0]];if(!x)continue;
   P.F.push({code:r.code,d:r.d,date:r.date,zone:r.zone,pid:p.id,fid:f[0],boss:f[1],kill:!!f[2],pct:f[3],dur:f[4],b:x[0]||{},pots:x[1]||{},death:x[2]||null,w:x[3]||null,e:x[4]||null});}}
 if(!P.raids)return null;
 const K=P.F.filter(f=>f.kill);P.pulls=P.F.length;P.kills=K.length;const tk=K.length;P.tk=tk;
 const has=(f,g)=>Object.entries(f.b).some(([k,v])=>G[g].test(k)&&v>=50);
 P.buffs={};K.forEach(f=>Object.keys(f.b).forEach(k=>P.buffs[k]=(P.buffs[k]||0)+1));
 const lastG=[...K].reverse().find(f=>f.e);P.gear=lastG?Object.entries(lastG.e).map(([sl,sp])=>[sl,sp.join(' ')]):null;
 P.role=roleOf(P);
 const frac=g=>tk?K.filter(f=>has(f,g)).length/tk:0;P.fr={};for(const g of Object.keys(G))P.fr[g]=frac(g);
 const lv=f=>f>=0.9?'y':f>0?'p':'n';
 const chk={};const miss=[];
 chk.flask=tk?lv(P.fr.FLASK):'x';chk.food=tk?lv(P.fr.FOOD):'x';
 let ef=0;for(const [alt,lab] of REQ[P.role]){const f=tk?K.filter(fr=>alt.some(g=>has(fr,g))).length/tk:0;ef+=f/REQ[P.role].length;if(f<0.9)miss.push([lab,f])}
 chk.elixirs=tk?lv(ef):'x';
 // oil: every kill where gear was recorded
 const KG=K.filter(f=>f.w);P.oilFights=KG.map(f=>({f,oil:f.w.find(s=>TEMP.test(s))||null}));
 const oilF=KG.length?P.oilFights.filter(x=>x.oil).length/KG.length:0;P.oilFrac=oilF;
 chk.oil=P.role==='hunter'||!KG.length?'x':lv(oilF);
 // enchants: per kill fight; result from the most recent fight
 const missing=f=>{if(!f.e)return null;const m=ENCH_SLOTS.filter(sl=>f.e[sl]&&!f.e[sl].length);if(f.w&&!f.w.filter(s=>!TEMP.test(s)).length)m.push('Weapon');return m};
 P.enchFights=K.filter(f=>f.e).map(f=>({f,m:missing(f)}));
 const noE=P.enchFights.length?P.enchFights[P.enchFights.length-1].m:[];
 chk.enchants=!P.enchFights.length?'x':noE.length===0?'y':noE.length<=2?'p':'n';
 // potions: every pull
 const potN=f=>COMBAT.reduce((s,k)=>s+(f.pots[k]||0),0);const combat=P.F.reduce((s,f)=>s+potN(f),0);P.potN=potN;
 const perPull=P.pulls?combat/P.pulls:0;chk.potions=P.pulls?(perPull>=0.4?'y':perPull>0?'p':'n'):'x';
 // deaths: early (first 3 down on a wipe) and deaths on kills
 P.early=P.F.filter(f=>!f.kill&&f.death&&f.death[2]<3).length;P.kd=K.filter(f=>f.death).length;P.deaths=P.F.filter(f=>f.death).length;
 const bad=(P.early+P.kd)/P.raids;chk.deaths=bad<=1?'y':bad<=3?'p':'n';
 P.weapon=KG.length?KG[KG.length-1].w.join(', '):null;P.combat=combat;
 P.chk=chk;P.missElix=miss;P.noEnch=noE;P.perPull=perPull;
 P.score=P.role==='healer'?avg(P.hps):avg(P.parse);P.active=avg(P.act);
 const topK=Object.entries(P.killers).sort((a,b)=>b[1]-a[1])[0];P.topKiller=topK;
 const iss=[];const cnt=f=>Math.round(f*tk);
 if(chk.flask==='n'||chk.flask==='p')iss.push(['flask',chk.flask==='n'?'Use a flask before every boss (2 per raid night)':`Keep a flask up for every boss: active on ${cnt(P.fr.FLASK)} of ${tk} kills`]);
 miss.forEach(([m,f])=>iss.push(['elix:'+m,f===0?'Bring a '+m:`Keep your ${m} up: active on ${cnt(f)} of ${tk} kills`]));
 if(chk.food==='n'||chk.food==='p')iss.push(['food',chk.food==='n'?'Eat buff food before each boss':`Refresh buff food: Well Fed on ${cnt(P.fr.FOOD)} of ${tk} kills`]);
 if(chk.oil==='n'||chk.oil==='p')iss.push(['oil',chk.oil==='n'?'Add a weapon oil or sharpening stone':`Reapply your weapon oil or stone: on ${P.oilFights.filter(x=>x.oil).length} of ${KG.length} kills`]);
 if(noE.length)iss.push(['ench','Enchant: '+noE.join(', ')+' (cheaper enchants are fine)']);
 if(chk.potions==='n'||chk.potions==='p')iss.push(['pots',chk.potions==='n'?'Use potions, runes or a healthstone during boss fights':'Use potions or runes more often ('+perPull.toFixed(1)+' per pull now)']);
 if(chk.deaths!=='y')iss.push(['deaths',`Stay alive longer: ${P.early} early death${P.early===1?'':'s'} on wipes${P.kd?', '+P.kd+' on kills':''}${topK?'. Watch out for '+topK[0]:''}`]);
 if(['caster','melee','hunter','ret'].includes(P.role)&&P.active!=null&&P.active<88)iss.push(['active','Keep casting or attacking all fight (active '+R(P.active)+'%)']);
 if(P.role!=='tank'&&P.score!=null&&P.score<25&&P.kills>=2)iss.push(['parse','Raise your output: average parse '+R(P.score)+'. Check rotation and uptime']);
 P.issues=iss;
 const hard=['flask','food'].some(k=>chk[k]==='n')||chk.elixirs==='n'||(P.role!=='tank'&&P.score!=null&&P.score<25&&P.kills>=2);
 const soft=Object.values(chk).some(v=>v==='p'||v==='n');
 P.status=hard?0:soft?1:2;
 return P;}
