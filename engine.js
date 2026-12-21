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
const TEMP=/(Lesser |Brilliant |Blessed |Minor )?(Wizard|Mana) Oil|Shadow Oil|Frost Oil|(Sharpened|Weighted) \+\d+/;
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
// aggregate one player over a list of raids
function agg(name,raids){
 const P={n:name,raids:0,pulls:0,kills:0,parse:[],hps:[],act:[],dmg:0,heal:0,deaths:0,early:0,killers:{},cons:{},gear:null,s:'',c:'',buffsByRaid:[]};
 for(const r of raids){const p=r.players[name];if(!p)continue;P.raids++;P.c=p.c;if(p.s&&p.s.includes('-'))P.s=p.s;else if(!P.s)P.s=p.s;
  for(const k of['pulls','kills','dmg','heal','deaths','early','kd'])P[k]=P[k]||0;for(const k of['pulls','kills','dmg','heal','deaths','early','kd'])P[k]+=p[k]||0;P.parse.push(...p.parse);P.hps.push(...p.hps);P.act.push(...p.act);
  for(const[k,v]of Object.entries(p.killers))P.killers[k]=(P.killers[k]||0)+v;for(const[k,v]of Object.entries(p.cons))P.cons[k]=(P.cons[k]||0)+v;
  if(p.gear)P.gear=p.gear;P.bp=P.bp||{};for(const[b,v]of Object.entries(p.bp||{}))(P.bp[b] ||= []).push(v);P.buffsByRaid.push({kills:p.kills,b:p.buffs});}
 if(!P.raids)return null;
 const allb={};P.buffsByRaid.forEach(x=>Object.assign(allb,x.b));P.buffs=allb;P.role=roleOf(P);
 const tk=P.buffsByRaid.reduce((s,x)=>s+x.kills,0);
 const frac=g=>tk?P.buffsByRaid.reduce((s,x)=>s+Math.min(x.kills,grp(x.b,g)),0)/tk:0;
 const lv=f=>f>=0.9?'y':f>0?'p':'n';
 const chk={};const miss=[];
 chk.flask=lv(frac('FLASK'));chk.food=lv(frac('FOOD'));
 let ef=0;for(const [alt,lab] of REQ[P.role]){const f=Math.max(...alt.map(frac));ef+=f/REQ[P.role].length;if(f<0.9)miss.push([lab,f])}
 chk.elixirs=tk?lv(ef):'x';
 const w=(P.gear||[]).find(g=>/Weapon|Main Hand|Two-Hand/.test(g[0]));
 chk.oil=P.role==='hunter'?'x':!P.gear?'x':(w&&TEMP.test(w[1])?'y':'n');
 const noE=P.gear?ENCH_SLOTS.filter(s=>{const g=P.gear.find(x=>x[0]===s);return g&&!g[1]}):[];
 if(P.gear&&w&&!w[1].replace(TEMP,'').trim())noE.push('Weapon');
 chk.enchants=!P.gear?'x':noE.length===0?'y':noE.length<=2?'p':'n';
 const combat=['manapot','rune','healpot','hs','ragepot','dpspot','stoneshield','tea'].reduce((s,k)=>s+(P.cons[k]||0),0);
 const perPull=P.pulls?combat/P.pulls:0;chk.potions=perPull>=0.4?'y':perPull>0?'p':'n';
 const bad=(P.early+P.kd)/P.raids;chk.deaths=bad<=1?'y':bad<=3?'p':'n';
 P.tk=tk;P.fr={};for(const g of Object.keys(G))P.fr[g]=frac(g);P.weapon=w?w[1]:null;P.combat=combat;
 P.chk=chk;P.missElix=miss;P.noEnch=noE;P.perPull=perPull;P.explo=P.cons.explosive||0;
 P.score=P.role==='healer'?avg(P.hps):avg(P.parse);P.active=avg(P.act);
 const topK=Object.entries(P.killers).sort((a,b)=>b[1]-a[1])[0];P.topKiller=topK;
 // issues (key,text)
 const iss=[];
 const cnt=f=>Math.round(f*tk);
 if(chk.flask!=='y')iss.push(['flask',chk.flask==='n'?'Use a flask before every boss (2 per raid night)':`Keep a flask up for every boss: active on ${cnt(frac('FLASK'))} of ${tk} kills`]);
 miss.forEach(([m,f])=>iss.push(['elix:'+m,f===0?'Bring a '+m:`Keep your ${m} up: active on ${cnt(f)} of ${tk} kills`]));
 if(chk.food!=='y')iss.push(['food',chk.food==='n'?'Eat buff food before each boss':`Refresh buff food: Well Fed on ${cnt(frac('FOOD'))} of ${tk} kills`]);
 if(chk.oil==='n')iss.push(['oil','Add a weapon oil or sharpening stone']);
 if(noE.length)iss.push(['ench','Enchant: '+noE.join(', ')+' (cheaper enchants are fine)']);
 if(chk.potions!=='y')iss.push(['pots',chk.potions==='n'?'Use potions, runes or a healthstone during boss fights':'Use potions or runes more often ('+perPull.toFixed(1)+' per pull now)']);
 if(chk.deaths!=='y')iss.push(['deaths',`Stay alive longer: ${P.early} early death${P.early===1?'':'s'} on wipes${P.kd?', '+P.kd+' on kills':''}${topK?'. Watch out for '+topK[0]:''}`]);
 if(['caster','melee','hunter','ret'].includes(P.role)&&P.active!=null&&P.active<88)iss.push(['active','Keep casting or attacking all fight (active '+R(P.active)+'%)']);
 if(P.role!=='tank'&&P.score!=null&&P.score<25&&P.kills>=2)iss.push(['parse','Raise your output: average parse '+R(P.score)+'. Check rotation and uptime']);
 P.issues=iss;
 const hard=['flask','food'].some(k=>chk[k]==='n')||chk.elixirs==='n'||(P.role!=='tank'&&P.score!=null&&P.score<25&&P.kills>=2);
 const soft=Object.entries(chk).some(([k,v])=>v==='p'||(v==='n'&&k!=='x'));
 P.status=hard?0:soft?1:2;
 return P;}
