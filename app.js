// ---------- data setup ----------
RAIDS.forEach(r=>{r.d=pd(r.date);r.wk=key(wkStart(r.d))});
RAIDS.sort((a,b)=>a.d-b.d);
const WEEKS=[...new Set(RAIDS.map(r=>r.wk))].sort();
const CLASS={Warrior:'#C69B6D',Paladin:'#F48CBA',Hunter:'#AAD372',Rogue:'#FFF468',Priest:'#FFFFFF',Shaman:'#0070DD',Mage:'#3FC7EB',Warlock:'#8788EE',Druid:'#FF7C0A'};
const STATUS=['Focus areas','Almost there','Raid ready'];
const RULES=[['flask','Flask'],['elixirs','Elixirs'],['food','Food'],['oil','Oil / stone'],['enchants','Enchants'],['potions','Potions'],['deaths','Survival']];
const ICON={flask:'&#9879;',elixirs:'&#9883;',food:'&#9832;',oil:'&#9876;',enchants:'&#10022;',potions:'&#9764;',deaths:'&#9760;'};
const pcol=v=>v==null?'#7a7060':v>=100?'#e5cc80':v>=99?'#e268a8':v>=95?'#ff8000':v>=75?'#a335ee':v>=50?'#0070ff':v>=25?'#1eff00':'#9d9d9d';
const mmss=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const roleGroup=r=>r==='healer'?'healer':r==='tank'?'tank':'dps';
const shortDay=d=>d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});
const wkLabel=w=>{const i=WEEKS.indexOf(w);const s=new Date(w+'T12:00'),e=new Date(s);e.setDate(e.getDate()+6);return`Week ${i+1} · ${fmt(s)}–${fmt(e)}`};

// ---------- state (kept in the URL so links can be shared) ----------
const S={v:'overview',w:WEEKS[WEEKS.length-1],n:'',r:'',g:'',p:'',b:'',q:'',ptab:'boss',rule:''};
function readHash(){const h=new URLSearchParams(location.hash.slice(1));for(const k of['v','w','n','r','g','p','b'])if(h.has(k))S[k]=h.get(k);if(S.w!=='season'&&!WEEKS.includes(S.w))S.w=WEEKS[WEEKS.length-1]}
function writeHash(){const h=new URLSearchParams();for(const k of['v','w','n','r','g','p','b'])if(S[k])h.set(k,S[k]);history.replaceState(null,'','#'+h.toString())}
function go(o){Object.assign(S,o);writeHash();render();window.scrollTo({top:0})}

// ---------- scope helpers ----------
const raidsFor=(w,n)=>RAIDS.filter(r=>(w==='season'||r.wk===w)&&(!n||r.date===n));
const scopeRaids=()=>raidsFor(S.w,S.n);
const prevWeek=()=>{if(S.w==='season')return null;const i=WEEKS.indexOf(S.w);return i>0?WEEKS[i-1]:null};
const cache={};
function player(name,raids,k){const kk=name+'|'+k;if(!(kk in cache))cache[kk]=agg(name,raids);return cache[kk]}
const scopeKey=()=>S.w+'|'+S.n;
const pw=(name,w)=>player(name,raidsFor(w,''),w+'|');
function roster(raids,k){return[...new Set(raids.flatMap(r=>Object.keys(r.players)))].map(n=>player(n,raids,k)).filter(Boolean)}
const ROST=(window.ROSTER||[]);
const isMember=n=>!ROST.length||ROST.some(r=>r.endsWith('…')?n.startsWith(r.slice(0,-1)):n===r);
const keep=p=>(!S.r||roleGroup(p.role)===S.r)&&(!S.g||(S.g==='m')===isMember(p.n));
const scopePlayers=()=>roster(scopeRaids(),scopeKey()).filter(keep);
const weeksUpTo=()=>S.w==='season'?WEEKS:WEEKS.slice(0,WEEKS.indexOf(S.w)+1);
function recurring(name,key){const ws=weeksUpTo().slice(-4);return ws.filter(w=>{const p=pw(name,w);return p&&p.issues.some(i=>i[0]===key)}).length}
const avgv=a=>a&&a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const R0=v=>v==null?'–':Math.round(v);
function delta(a,b,inv,suf=''){if(a==null||b==null)return'';const d=Math.round(a-b);if(!d)return`<span class="d eq">±0${suf}</span>`;const good=inv?d<0:d>0;return`<span class="d ${good?'up':'dn'}">${d>0?'+':''}${d}${suf}</span>`}
const nameHtml=p=>`<span class="nm" style="color:${CLASS[p.c]||'#fff'}">${esc(p.n)}</span>${isMember(p.n)?'':'<span class="gtag">Guest</span>'}`;
const pq=v=>`<span class="pq" style="color:${pcol(v)}">${R0(v)}</span>`;
const dots=p=>`<span class="dots">${RULES.map(([k,l])=>`<i class="${p.chk[k]}" title="${l}"></i>`).join('')}</span>`;
function bossTable(raids){const b={};raids.forEach(r=>Object.entries(r.bosses).forEach(([n,x])=>{const o=(b[n] ||= {n,zone:r.zone,size:r.size,pulls:0,kills:0,best:100,fast:null,groups:0});o.groups++;o.pulls+=x.pulls;o.kills+=x.kills;o.best=Math.min(o.best,x.best);if(x.killDur)o.fast=o.fast?Math.min(o.fast,x.killDur):x.killDur}));return b}
const killedBefore=(n,w)=>RAIDS.some(r=>r.wk<w&&r.bosses[n]&&r.bosses[n].kills);
function compliance(players,k){const ps=players.filter(p=>p.chk[k]!=='x');return ps.length?{met:ps.filter(p=>p.chk[k]==='y').length,n:ps.length,pct:ps.filter(p=>p.chk[k]==='y').length/ps.length*100}:null}

// ---------- filters ----------
const fWeek=document.getElementById('fWeek'),fNight=document.getElementById('fNight'),fRole=document.getElementById('fRole'),fWho=document.getElementById('fWho');
function fillFilters(){
 fWeek.innerHTML=[...WEEKS].reverse().map(w=>`<option value="${w}">Week ${WEEKS.indexOf(w)+1} · ${fmt(new Date(w+'T12:00'))}</option>`).join('')+'<option value="season">Whole season</option>';fWeek.value=S.w;
 const dates=[...new Set(raidsFor(S.w,'').map(r=>r.date))];
 fNight.innerHTML='<option value="">All nights</option>'+dates.map(d=>{const rs=RAIDS.filter(r=>r.date===d);return`<option value="${d}">${shortDay(rs[0].d)} · ${esc(rs[0].zone)}${rs.length>1?` (${rs.length} groups)`:''}</option>`}).join('');
 if(!dates.includes(S.n))S.n='';fNight.value=S.n;fRole.value=S.r;fWho.value=S.g;
 document.getElementById('scopeLabel').textContent=(S.w==='season'?'Whole season':wkLabel(S.w))+(S.n?' · '+shortDay(pd(S.n)):'');
}
fWeek.onchange=()=>go({w:fWeek.value,n:''});fNight.onchange=()=>go({n:fNight.value});fRole.onchange=()=>go({r:fRole.value});fWho.onchange=()=>go({g:fWho.value});
document.querySelectorAll('#tabs a').forEach(a=>a.onclick=()=>go({v:a.dataset.v,p:'',b:''}));
const main=document.getElementById('main');

// ---------- overview ----------
function overview(){
 const raids=scopeRaids(),players=scopePlayers(),pw_=prevWeek();
 const prevRaids=pw_?raidsFor(pw_,''):null,prevPlayers=pw_?roster(prevRaids,pw_+'|').filter(keep):null;
 const kills=rs=>rs.reduce((s,r)=>s+Object.values(r.bosses).reduce((a,b)=>a+b.kills,0),0);
 const wpn=rs=>{const n=new Set(rs.map(r=>r.date)).size;return n?rs.reduce((s,r)=>s+Object.values(r.bosses).reduce((a,b)=>a+b.pulls-b.kills,0),0)/n:null};
 const parse=ps=>avgv(ps.filter(p=>p.score!=null&&p.role!=='tank').map(p=>p.score));
 const ready=ps=>{const all=ps.flatMap(p=>['flask','elixirs','food','potions'].map(k=>p.chk[k]).filter(v=>v!=='x'));return all.length?all.filter(v=>v==='y').length/all.length*100:null};
 const bt=bossTable(raids);const firsts=Object.values(bt).filter(b=>b.kills&&!killedBefore(b.n,raids[0].wk)&&(b.pulls>b.kills||RAIDS.some(r=>r.wk<raids[0].wk&&r.bosses[b.n])));
 // goals
 const goals=[];const G={flask:['Flask up for every boss','Flasks last 2 hours, so 2 per raid night covers everything. Guild crafters sell at material cost.'],elixirs:['Bring your role\'s elixirs','Each raider\'s profile lists exactly which ones they are missing.'],food:['Eat buff food before each pull','A stack of 20 lasts a full raid night.'],potions:['Use potions and runes in boss fights','Mana, health and damage potions all count.'],enchants:['Fill empty enchant slots','Cheaper enchants count. Head and shoulder are not checked.'],oil:['Add a weapon oil or stone','Wizard or mana oil for casters, a sharpening or weight stone for melee.']};
 Object.keys(G).forEach(k=>{const c=compliance(players,k);if(!c||c.pct>=80)return;const pc=prevPlayers&&compliance(prevPlayers,k);goals.push({w:100-c.pct,ic:ICON[k],t:G[k][0],d:`${c.met} of ${c.n} raiders did this. ${G[k][1]}`,rec:pc&&pc.pct<80})});
 const killers={};raids.forEach(r=>Object.entries(r.killers).forEach(([k,v])=>{if(k!=='Melee')killers[k]=(killers[k]||0)+v}));const tk=Object.entries(killers).sort((a,b)=>b[1]-a[1])[0];
 if(tk)goals.push({w:tk[1]/2,ic:ICON.deaths,t:`Avoid ${tk[0]}`,d:`It caused ${tk[1]} deaths. Know where to stand before the pull.`});
 goals.sort((a,b)=>b.w-a.w);
 // highlights
 const dps=players.filter(p=>p.score!=null&&p.role!=='tank').sort((a,b)=>b.score-a.score).slice(0,3);
 const imp=pw_?players.map(p=>{const q=pw(p.n,pw_);return q&&q.score!=null&&p.score!=null?[p,p.score-q.score]:null}).filter(Boolean).sort((a,b)=>b[1]-a[1]).slice(0,3):[];
 const readyList=players.filter(p=>p.status===2);
 const pk=kills(raids),ppk=prevRaids&&kills(prevRaids);
 main.innerHTML=`
 <div class="grid g4" style="margin-top:14px">
  <div class="kpi"><b>${pk}</b><span>Bosses slain</span><div>${delta(pk,ppk)}</div></div>
  <div class="kpi"><b>${R0(wpn(raids))}</b><span>Wipes per night</span><div>${delta(wpn(raids),prevRaids&&wpn(prevRaids),true)}</div></div>
  <div class="kpi"><b>${R0(parse(players))}</b><span>Average parse</span><div>${delta(parse(players),prevPlayers&&parse(prevPlayers))}</div></div>
  <div class="kpi"><b>${R0(ready(players))}%</b><span>Raid preparation</span><div>${delta(ready(players),prevPlayers&&ready(prevPlayers),false,' pts')}</div></div>
 </div>
 <div class="grid g2">
  <section class="frame"><h3>Raid goals</h3>${goals.slice(0,4).map(g=>`<div class="goal"><div class="ic">${g.ic}</div><div><b>${esc(g.t)}</b>${g.rec?'<span class="tag">2 weeks in a row</span>':''}<p>${esc(g.d)}</p></div></div>`).join('')||'<p class="mute">Everyone met every preparation rule. Well done.</p>'}</section>
  <section class="frame"><h3>Progress</h3>${Object.values(bt).filter(b=>!b.kills).map(b=>`<div class="goal"><div class="ic" style="color:var(--red)">&#9876;</div><div><b>${esc(b.n)}</b><p>Best attempt ${b.best.toFixed(1)}% health left · ${b.pulls} pulls</p></div></div>`).join('')}
  ${firsts.map(b=>`<div class="goal"><div class="ic">&#9733;</div><div><b>${esc(b.n)}</b><span class="tag" style="color:var(--gold);border-color:var(--edge)">first kill</span><p>Down in ${mmss(b.fast)} after ${b.pulls-b.kills} wipes</p></div></div>`).join('')}
  <p class="small mute" style="margin:8px 0 0">${Object.values(bt).filter(b=>b.kills).length} of ${Object.keys(bt).length} bosses killed. <a class="back" style="margin:0" onclick="go({v:'bosses'})">See all bosses</a></p></section>
 </div>
 <div class="grid g3">
  <section class="frame"><h3>Top parses</h3>${dps.map((p,i)=>`<div class="spot" onclick="go({v:'raiders',p:'${esc(p.n)}'})"><span>${['&#9813;','&#9814;','&#9815;'][i]} ${nameHtml(p)}</span>${pq(p.score)}</div>`).join('')||'<p class="mute">No parses yet.</p>'}</section>
  <section class="frame"><h3>Most improved</h3>${imp.map(([p,d])=>`<div class="spot" onclick="go({v:'raiders',p:'${esc(p.n)}'})"><span>${nameHtml(p)}</span><span class="d up">${d>0?'+':''}${Math.round(d)}</span></div>`).join('')||'<p class="mute small">Shows once there is a previous week to compare.</p>'}</section>
  <section class="frame"><h3>Raid ready</h3>${readyList.length?readyList.map(p=>`<div class="spot" onclick="go({v:'raiders',p:'${esc(p.n)}'})"><span>${nameHtml(p)}</span><span class="st s2">Raid ready</span></div>`).join(''):'<p class="mute small">Nobody met every rule yet. Check your profile for your next steps.</p>'}</section>
 </div>`;
}

// ---------- sortable tables ----------
const SORT={};
function sortRows(id,rows,cols,def){const st=SORT[id]||(SORT[id]={...def});const c=cols.find(c=>c.k===st.k)||cols[0];
 return rows.sort((a,b)=>{const x=c.v(a),y=c.v(b);if(x==null||y==null)return(x==null)-(y==null);return(typeof x==='string'?x.localeCompare(y):x-y)*st.d||a.n.localeCompare(b.n)})}
function hdr(id,cols){const st=SORT[id];return cols.map(c=>`<span class="sh ${c.cls||''}" role="button" tabindex="0" data-sid="${id}" data-sk="${c.k}" data-d0="${c.d0||-1}" title="Sort by ${c.l}">${c.l}<i class="ar">${st&&st.k===c.k?(st.d>0?'&#9650;':'&#9660;'):'&#8597;'}</i></span>`).join('')}
function bindSort(rerender){main.querySelectorAll('[data-sk]').forEach(e=>{const f=()=>{const st=SORT[e.dataset.sid];if(st.k===e.dataset.sk)st.d=-st.d;else{st.k=e.dataset.sk;st.d=+e.dataset.d0}rerender()};e.onclick=f;e.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();f()}}})}

// ---------- why each result ----------
const GUIDE='https://www.wowhead.com/forever/guide/consumables-elixirs-stacking-overview-guide';
const guideLink=`<a href="${GUIDE}" target="_blank" rel="noopener">Wowhead consumables guide</a>`;
const seen=(p,g)=>{const b=Object.keys(p.buffs).filter(x=>G[g].test(x));return b.length?b.map(esc).join(', '):'none'};
const of=(p,f)=>`${Math.round(f*p.tk)} of ${p.tk} boss kill${p.tk===1?'':'s'}`;
const FIXOIL={caster:'Brilliant Wizard Oil',healer:'Brilliant Mana Oil',tank:'a Dense Sharpening Stone or Dense Weightstone',melee:'a Dense or Elemental Sharpening Stone, or a Dense Weightstone for maces',ret:'a Dense Weightstone or Sharpening Stone (Brilliant Wizard Oil for spell-power builds)'};
const FIXFLASK={caster:'Flask of Supreme Power',healer:'Flask of Distilled Wisdom',tank:'Flask of the Titans',hunter:'Flask of the Titans (or Distilled Wisdom for mana)',melee:'Flask of the Titans',ret:'Flask of the Titans or Supreme Power'};
function why(p,k){
 const nk=p.tk===0?'No boss kills in this period, so this was not checked.':null;
 if(k==='flask')return{saw:nk||`A flask was active on ${of(p,p.fr.FLASK)}. Flasks seen: ${seen(p,'FLASK')}.`,rule:'A flask on every boss kill (90% of kills or more counts as done). A flask lasts 2 hours, so plan on 2 per raid night.',fix:`Use ${FIXFLASK[p.role]}. Guild crafters sell flasks at material cost. See the ${guideLink}.`};
 if(k==='elixirs'){const rows=REQ[p.role].map(([alt,lab])=>{const f=Math.max(...alt.map(g=>p.fr[g]));return`<li>${esc(lab)}: active on ${of(p,f)} (seen: ${alt.map(g=>seen(p,g)).filter(x=>x!=='none').join(', ')||'none'})</li>`}).join('');
  return{saw:nk||`<ul>${rows}</ul>`,rule:`Elixirs that match your role (${ROLE[p.role]}), kept up on every boss kill. Elixirs of the same type don't stack, so one of each type listed.`,fix:`Bring the elixirs listed above. The ${guideLink} shows which ones stack.`}}
 if(k==='food')return{saw:nk||`Well Fed was active on ${of(p,p.fr.FOOD)}.`,rule:'A Well Fed buff on every boss kill.',fix:'Eat buff food before each boss and refresh it after wipes. A stack of 20 covers a full night. Casters: Runn Tum Tuber Surprise or Nightfin Soup; melee and tanks: Smoked Desert Dumplings or Grilled Squid; healers: Nightfin Soup.'};
 if(k==='oil'){if(p.chk.oil==='x')return{saw:p.role==='hunter'?'Not checked for hunters.':'No gear data in these logs.',rule:'A weapon oil or stone on your main weapon.',fix:'–'};
  const n=p.oilFights.filter(x=>x.oil).length;return{saw:`A weapon oil or stone was on your main weapon in ${n} of ${p.oilFights.length} boss kills. Each kill is listed below with exactly what Warcraft Logs recorded on the weapon.`,rule:'A temporary weapon oil or sharpening stone on your main weapon in every boss kill (90% or more counts as done). Not checked for hunters.',fix:`Apply ${FIXOIL[p.role]||'a weapon oil or stone'} before the first boss; it lasts 30 minutes, so reapply about every second boss. See the ${guideLink}.`}}
 if(k==='enchants'){if(p.chk.enchants==='x')return{saw:'No gear data in these logs.',rule:'An enchant on every enchantable slot.',fix:'–'};
  return{saw:p.noEnch.length?`In your most recent boss kill, no enchant was found on: ${p.noEnch.join(', ')}.`:'In your most recent boss kill, back, chest, wrist, hands, legs, feet and weapon were all enchanted.',rule:'Enchants on back, chest, wrist, hands, legs, feet and weapon. Cheaper enchants count. Head and shoulder are not checked. The result uses your most recent kill, so new gear is judged once you enchant it.',fix:'Ask a guild enchanter; bring the materials or pay material cost. Any enchant counts, so start with the cheap ones.'}}
 if(k==='potions')return{saw:`${p.combat} potion${p.combat===1?'':'s'}, runes or healthstones used over ${p.pulls} boss pull${p.pulls===1?'':'s'} (${p.perPull.toFixed(1)} per pull).`,rule:'Use potions, runes, healthstones or tea during boss fights, wipes included: 0.4 per pull or more counts as done.',fix:'Mana potions and Dark or Demonic Runes for casters and healers, health potions and healthstones for everyone, and a damage potion on kill attempts.'};
 if(k==='deaths'){const tk=Object.entries(p.killers).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([a,b])=>`${esc(a)} (${b})`).join(', ');
  return{saw:`${p.early} early death${p.early===1?'':'s'} on wipes and ${p.kd} on kills across ${p.raids} raid${p.raids===1?'':'s'}. Most deaths came from: ${tk||'nothing'}.`,rule:'Early means among the first 3 to die on a wipe. Up to 1 early death or death on a kill per raid counts as done, up to 3 as partly done. Dying late on a wipe is normal and not counted.',fix:'Open the Survival tab to see what killed you, then check that ability in the log (link below) to see where to stand or when to use a defensive.'}}
 return{saw:'',rule:'',fix:''};
}

// ---------- fight-by-fight proof ----------
const WCL=(f,type)=>`https://forever.warcraftlogs.com/reports/${f.code}#fight=${f.fid}&source=${f.pid}&type=${type}`;
const fname=f=>`${f.d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})} · ${esc(f.boss)}${f.kill?'':` <span class="mute">(wipe ${f.pct<1?f.pct.toFixed(1):Math.round(f.pct)}%)</span>`}`;
const mk=ok=>ok==null?'<span class="mute">–</span>':ok?'<b class="ok">&#10003;</b>':'<b class="no">&#10007;</b>';
function ptable(rows,type){if(!rows.length)return'<span class="mute">No fights to show.</span>';return`<div class="ft">${rows.map(([f,ok,txt])=>`<div class="fr"><span>${mk(ok)}</span><span>${fname(f)}<div class="small mute">${txt}</div></span><a href="${WCL(f,type)}" target="_blank" rel="noopener" class="small">Log</a></div>`).join('')}</div>`}
const bnames=(f,g)=>{const b=Object.entries(f.b).filter(([k])=>G[g].test(k));return b.length?b.map(([k,v])=>`${esc(k)} ${v}%`).join(', '):'none'};
function proof(p,k){const K=p.F.filter(f=>f.kill);const has=(f,g)=>Object.entries(f.b).some(([x,v])=>G[g].test(x)&&v>=50);
 if(k==='flask')return ptable(K.map(f=>[f,has(f,'FLASK'),'Flask: '+bnames(f,'FLASK')]),'auras');
 if(k==='food')return ptable(K.map(f=>[f,has(f,'FOOD'),'Well Fed: '+(has(f,'FOOD')?'yes':'no')]),'auras');
 if(k==='elixirs')return ptable(K.map(f=>{const parts=REQ[p.role].map(([alt,lab])=>{const ok=alt.some(g=>has(f,g));return`${ok?'&#10003;':'&#10007;'} ${esc(lab.split(' (')[0])}: ${alt.map(g=>bnames(f,g)).filter(x=>x!=='none').join(', ')||'none'}`});return[f,REQ[p.role].every(([alt])=>alt.some(g=>has(f,g))),parts.join('<br>')]}),'auras');
 if(k==='oil')return ptable(p.oilFights.map(({f,oil})=>[f,!!oil,'Weapon: '+(f.w.length?f.w.map(esc).join(' + '):'no enchant')+(oil?'':' (no oil or stone)')]),'summary');
 if(k==='enchants')return ptable(p.enchFights.map(({f,m})=>[f,!m.length,m.length?'Missing: '+m.join(', '):'All checked slots enchanted']),'summary');
 if(k==='potions')return ptable(p.F.map(f=>{const n=p.potN(f);const used=Object.entries(f.pots).filter(([x])=>COMBAT.includes(x)).map(([x,v])=>`${v}× ${POTN[x]}`).join(', ');return[f,n>0,used||'none used']}),'casts');
 if(k==='deaths'){const D=p.F.filter(f=>f.death);return D.length?ptable(D.map(f=>{const early=!f.kill&&f.death[2]<3;return[f,!(early||f.kill),`Died ${['1st','2nd','3rd'][f.death[2]]||(f.death[2]+1)+'th'} at ${f.death[1]} to ${esc(f.death[0])}${f.kill?' (on a kill: counts)':early?' (early: counts)':' (late in the wipe: not counted)'}`]}),'deaths'):'<span class="mute">No deaths in this period.</span>'}
 return'';}

function logLinks(name){const rs=scopeRaids().filter(r=>r.players[name]);return rs.length?`<p class="small mute" style="margin-top:12px">Open the full logs: ${rs.map(r=>`<a href="https://forever.warcraftlogs.com/reports/${r.code}" target="_blank" rel="noopener">${shortDay(r.d)} · ${esc(r.zone)}</a>`).join(' &middot; ')}</p>`:''}

// ---------- raiders ----------
function raiders(){
 if(S.p)return profile(S.p);
 const pw_=prevWeek();
 const prevScore=p=>{if(!pw_)return null;const q=pw(p.n,pw_);return q?q.score:null};
 const done=p=>RULES.filter(([k])=>p.chk[k]==='y').length;
 const cols=[{k:'name',l:'Raider',v:p=>p.n,d0:1},{k:'status',l:'Status',v:p=>p.status,d0:1},{k:'parse',l:'Parse',v:p=>p.score},{k:'chg',l:'Change',v:p=>{const v=prevScore(p);return v==null||p.score==null?null:p.score-v},cls:'chg'},{k:'prep',l:'Preparation',v:done,cls:'dots'},{k:'dth',l:'Early deaths',v:p=>p.early+p.kd,cls:'dth'}];
 const ps=sortRows('raiders',scopePlayers(),cols,{k:'status',d:1});
 main.innerHTML=`<div class="seg" style="align-items:center"><input type="search" id="q" placeholder="Find a raider" value="${esc(S.q)}" style="flex:1;min-width:160px"></div>
  <div class="legend"><span><i class="y"></i>Done</span><span><i class="p"></i>Partly</span><span><i class="n"></i>Next step</span><span><i class="x"></i>Not checked</span><span>Squares: ${RULES.map(r=>r[1]).join(', ')}. Tap a column name to sort.</span></div>
  <section class="frame" style="padding:4px 8px"><div class="row h">${hdr('raiders',cols)}</div>
  ${ps.map(p=>{const pv=prevScore(p);return`<div class="row" data-n="${esc(p.n)}"><div>${nameHtml(p)}<div class="rl">${ROLE[p.role]} · ${p.raids} raid${p.raids>1?'s':''}</div></div><span><span class="st s${p.status}">${STATUS[p.status]}</span></span><span>${pq(p.score)}</span><span class="chg">${delta(p.score,pv)}</span>${dots(p)}<span class="dth">${p.early+p.kd}</span></div>`}).join('')||'<div class="empty">No raiders match.</div>'}</section>`;
 const q=document.getElementById('q');q.oninput=()=>{S.q=q.value;main.querySelectorAll('.row[data-n]').forEach(r=>r.style.display=r.dataset.n.toLowerCase().includes(q.value.toLowerCase())?'':'none')};if(S.q)q.oninput();
 main.querySelectorAll('.row[data-n]').forEach(r=>r.onclick=()=>go({p:r.dataset.n}));
 bindSort(raiders);
}
function profile(name){
 const p=player(name,scopeRaids(),scopeKey());
 if(!p){main.innerHTML=`<a class="back" onclick="go({p:''})">&larr; All raiders</a><div class="empty">${esc(name)} did not raid in this period. Pick another week above.</div>`;return}
 const pw_=prevWeek(),q=pw_?pw(name,pw_):null;
 const allWeeks=WEEKS.map(w=>[w,pw(name,w)]);
 const tabs=[['boss','Per boss'],['prep','Preparation'],['deaths','Survival'],['history','Week by week']];
 let body='';
 if(S.ptab==='boss'){
  const rows=Object.entries(p.bp||{}).map(([b,v])=>({n:b,now:avgv(v),prev:q&&q.bp&&q.bp[b]?avgv(q.bp[b]):null,hist:WEEKS.map(w=>{const x=pw(name,w);return x&&x.bp&&x.bp[b]?Math.round(avgv(x.bp[b])):null})}));
  const cols=[{k:'name',l:'Boss',v:r=>r.n,d0:1},{k:'parse',l:'Parse',v:r=>r.now},{k:'chg',l:'Change',v:r=>r.prev==null?null:r.now-r.prev}];
  sortRows('pboss',rows,cols,{k:'parse',d:-1});
  body=rows.length?`<p class="small mute">${p.role==='healer'?'Healing':'Damage'} parse on each boss kill in this period${q?', with the change from the previous week':''}. Older weeks are shown as small numbers. Parse is your percentile against everyone of your spec on Warcraft Logs: 50 means you beat half of them.</p><div class="pb h">${hdr('pboss',cols)}</div>`+rows.map(r=>`<div class="pb"><div><div>${esc(r.n)}</div><div class="small mute">${r.hist.map((h,i)=>h==null?'':`W${i+1}: <span style="color:${pcol(h)}">${h}</span>`).filter(Boolean).join(' &middot; ')}</div></div><span style="text-align:right">${pq(r.now)}</span><span>${delta(r.now,r.prev)}</span></div>`).join('')+logLinks(name):'<p class="mute">No boss kills with a parse in this period.</p>';
 }
 if(S.ptab==='prep'){
  body=(p.issues.length?`<h3>Next steps</h3>`+p.issues.map(([k,t])=>{const c=recurring(name,k);return`<div class="next"><b>Next step:</b> ${esc(t)}${c>=2?`<span class="tag">${c} weeks in a row</span>`:''}</div>`}).join(''):'<div class="next">Fully prepared. Keep it up.</div>')+
   `<h3 style="margin-top:14px">Why each result</h3><p class="small mute">Tap a rule to see what the logs showed, what the guild rule is, and how to meet it.</p>`+
   RULES.map(([k,l])=>{const w=why(p,k);return`<details class="why"${p.chk[k]==='n'||p.chk[k]==='p'?'':''}><summary><span>${ICON[k]} ${l}</span><span class="st ${p.chk[k]==='y'?'s2':p.chk[k]==='p'?'s1':p.chk[k]==='n'?'s0':''}">${{y:'Done',p:'Partly',n:'Next step',x:'Not checked'}[p.chk[k]]}</span></summary><dl><dt>What the logs showed</dt><dd>${w.saw}</dd><dt>The guild rule</dt><dd>${w.rule}</dd><dt>How to meet it</dt><dd>${w.fix}</dd><dt>Fight by fight (proof)</dt><dd>${proof(p,k)}</dd></dl></details>`}).join('')+logLinks(name);
 }
 if(S.ptab==='deaths'){
  const ks=Object.entries(p.killers).sort((a,b)=>b[1]-a[1]);const mx=ks[0]?ks[0][1]:1;
  body=`<div class="grid g3" style="margin-bottom:10px"><div class="stat"><b>${p.early}</b><span>Early deaths on wipes</span></div><div class="stat"><b>${p.kd}</b><span>Deaths on kills</span></div><div class="stat"><b>${p.deaths}</b><span>Total deaths</span></div></div><p class="small mute">Early means among the first 3 to die on a wipe. Dying at the end of a wipe is normal and not counted against you.</p>`+ks.map(([k,v])=>`<div class="lst" style="grid-template-columns:minmax(0,170px) minmax(0,1fr) 30px"><span class="nm">${esc(k)}</span><div class="bar"><i style="width:${v/mx*100}%;background:#b5553f"></i></div><span>${v}</span></div>`).join('');
 }
 if(S.ptab==='history'){
  const cols=`grid-template-columns:90px repeat(${WEEKS.length},minmax(0,1fr))`;
  body=`<div class="hist" style="${cols}"><span></span>${WEEKS.map((w,i)=>`<span class="c cz" style="font-size:12px">W${i+1}</span>`).join('')}<span>Parse</span>${allWeeks.map(([w,x])=>`<span class="c">${x?pq(x.score):'·'}</span>`).join('')}<span>Status</span>${allWeeks.map(([w,x])=>`<span class="c">${x?`<span class="st s${x.status}" style="font-size:10px;padding:1px 4px">${['Focus','Almost','Ready'][x.status]}</span>`:'·'}</span>`).join('')}${RULES.map(([k,l])=>`<span>${l}</span>`+allWeeks.map(([w,x])=>`<i class="${x?x.chk[k]:''}" style="${x?'':'background:#16120c'}"></i>`).join('')).join('')}</div>`;
 }
 main.innerHTML=`<a class="back" onclick="go({p:''})">&larr; All raiders</a>
 <section class="frame"><div class="ph"><div><h2 style="color:${CLASS[p.c]||'#fff'}">${esc(p.n)}</h2><div class="mute small">${esc(p.c)}${p.s&&p.s.includes('-')?' · '+esc(p.s.split('-')[1]):''} · ${ROLE[p.role]} · ${p.raids} raid${p.raids>1?'s':''}, ${p.kills} boss kills</div></div><span class="st s${p.status}" style="font-size:14px">${STATUS[p.status]}</span></div>
 <div class="grid g4" style="margin-top:12px"><div class="stat"><b style="color:${pcol(p.score)}">${R0(p.score)}</b><span>Average parse ${q?delta(p.score,q.score):''}</span></div><div class="stat"><b>${p.role==='healer'?p.kills:R0(p.active)+'%'}</b><span>${p.role==='healer'?'Boss kills':'Active time'}</span></div><div class="stat"><b>${p.early+p.kd}</b><span>Early deaths</span></div><div class="stat"><b>${RULES.filter(([k])=>p.chk[k]==='y').length}/${RULES.filter(([k])=>p.chk[k]!=='x').length}</b><span>Preparation done</span></div></div>
 <div class="seg">${tabs.map(([k,l])=>`<button class="btn ${S.ptab===k?'on':''}" data-t="${k}">${l}</button>`).join('')}</div>${body}</section>`;
 main.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{S.ptab=b.dataset.t;profile(name)});
 bindSort(()=>profile(name));
}

// ---------- bosses ----------
function bosses(){
 if(S.b)return bossDetail(S.b);
 const raids=scopeRaids(),bt=bossTable(raids);const zones=[...new Set(Object.values(bt).map(b=>b.zone))];
 main.innerHTML=zones.map(z=>{const list=Object.values(bt).filter(b=>b.zone===z);return`<h2>${esc(z)} <span class="mute small" style="font-family:Inter">${list[0].size}-player</span></h2><div class="grid g3">${list.map(b=>{const first=b.kills&&!killedBefore(b.n,raids[0].wk)&&(b.pulls>b.kills||RAIDS.some(r=>r.wk<raids[0].wk&&r.bosses[b.n]));return`<div class="boss ${!b.kills?'w':first?'f':''}" data-b="${esc(b.n)}"><b>${esc(b.n)}</b><p>${b.kills?`${first?'First kill · ':'Killed · '}${mmss(b.fast)}`:`Best ${b.best.toFixed(1)}% left`} · ${b.pulls} pull${b.pulls>1?'s':''}${b.size<=10&&b.groups>1?` · ${b.groups} groups`:''}</p></div>`}).join('')}</div>`}).join('')||'<div class="empty">No bosses in this period.</div>';
 main.querySelectorAll('[data-b]').forEach(e=>e.onclick=()=>go({b:e.dataset.b}));
}
function bossDetail(n){
 const raids=scopeRaids();const players=scopePlayers();
 const pw_=prevWeek();
 const hist=WEEKS.map(w=>{let f=null,pulls=0,kills=0,best=100;RAIDS.filter(r=>r.wk===w&&r.bosses[n]).forEach(r=>{const b=r.bosses[n];pulls+=b.pulls;kills+=b.kills;best=Math.min(best,b.best);if(b.killDur)f=f?Math.min(f,b.killDur):b.killDur});return{w,f,pulls,kills,best}});
 const rows=players.filter(p=>p.bp&&p.bp[n]).map(p=>{const q=pw_?pw(p.n,pw_):null;return{n:p.n,p,v:avgv(p.bp[n]),pv:q&&q.bp&&q.bp[n]?avgv(q.bp[n]):null}});
 const cols=[{k:'name',l:'Raider',v:r=>r.n,d0:1},{k:'parse',l:'Parse',v:r=>r.v,cls:'span2'},{k:'chg',l:'Change',v:r=>r.pv==null?null:r.v-r.pv}];
 sortRows('boss',rows,cols,{k:'parse',d:-1});
 const tried=hist.filter(h=>h.pulls);const maxF=Math.max(...tried.map(h=>h.f||0),1);
 main.innerHTML=`<a class="back" onclick="go({b:''})">&larr; All bosses</a><section class="frame"><h2>${esc(n)}</h2>
 <h3 style="margin-top:10px">Week by week</h3>${tried.map(h=>`<div class="lst" style="grid-template-columns:70px minmax(0,1fr) 120px"><span class="cz">W${WEEKS.indexOf(h.w)+1}</span><div class="bar"><i style="width:${h.f?h.f/maxF*100:100}%;background:${h.f?'#4f9a5c':'#b5553f'}"></i></div><span class="small">${h.f?`${mmss(h.f)} · ${h.pulls-h.kills} wipes`:`Best ${h.best.toFixed(1)}% · ${h.pulls} wipes`}</span></div>`).join('')}
 <p class="small mute">Bar length is the fastest kill time that week (shorter is faster). Red means no kill yet.</p>
 <h3 style="margin-top:14px">Parses on this boss</h3><p class="small mute">Use the role menu above to compare only DPS, healers or tanks.</p>
 ${rows.length?`<div class="lst h">${hdr('boss',cols)}</div>`:''}${rows.map(({p,v,pv})=>`<div class="lst"><span class="nm" style="cursor:pointer" onclick="go({v:'raiders',p:'${esc(p.n)}',b:''})">${nameHtml(p)}</span><div class="bar"><i style="width:${v}%;background:${pcol(v)}"></i></div>${pq(v)}<span>${delta(v,pv)}</span></div>`).join('')||'<p class="mute">No parses for this boss in this period.</p>'}</section>`;
 bindSort(()=>bossDetail(n));
}

// ---------- preparation ----------
function prep(){
 const players=scopePlayers(),pw_=prevWeek();const prevPlayers=pw_?roster(raidsFor(pw_,''),pw_+'|').filter(keep):null;
 main.innerHTML=`<p class="mute small" style="margin-top:14px">How many raiders met each guild rule. Tap a rule to see who has a next step.</p>`+RULES.map(([k,l])=>{const c=compliance(players,k);if(!c)return'';const pc=prevPlayers&&compliance(prevPlayers,k);const need=players.filter(p=>p.chk[k]==='n'||p.chk[k]==='p');
  return`<section class="frame" style="padding:10px 14px"><div class="lst" style="grid-template-columns:130px minmax(0,1fr) 90px;cursor:pointer" data-k="${k}"><span>${ICON[k]} ${l}</span><div class="bar"><i style="width:${c.pct}%;background:${c.pct>=80?'#4f9a5c':c.pct>=50?'#c9a04a':'#b5553f'}"></i></div><span><b>${Math.round(c.pct)}%</b> ${pc?delta(c.pct,pc.pct,false,' pts'):''}</span></div>
  ${S.rule===k?`<div style="margin-top:6px">${need.length?need.map(p=>`<span class="chip" style="cursor:pointer" onclick="go({v:'raiders',p:'${esc(p.n)}'})">${nameHtml(p)} <span class="mute">${p.chk[k]==='p'?'partly':'next step'}</span></span>`).join(''):'<span class="mute small">Everyone met this one.</span>'}</div>`:''}</section>`}).join('');
 main.querySelectorAll('[data-k]').forEach(e=>e.onclick=()=>{S.rule=S.rule===e.dataset.k?'':e.dataset.k;prep()});
}

// ---------- about ----------
function about(){main.innerHTML=`<section class="frame"><h3>How it works</h3><ul class="small" style="line-height:1.7">
<li><b>Parse</b> is your Warcraft Logs percentile on each boss kill: how your damage (or healing) compares with other players of your spec. Colours follow item quality: grey, green, blue, purple, orange.</li>
<li><b>Flask:</b> active on every boss kill. Flasks last 2 hours, so 2 per raid night.</li>
<li><b>Elixirs:</b> one per stat that matters for your role, following the Wowhead stacking guide. Your profile lists exactly which ones.</li>
<li><b>Food:</b> Well Fed on every boss kill.</li>
<li><b>Oil / stone:</b> a weapon oil or sharpening or weight stone on your main weapon. Not checked for hunters.</li>
<li><b>Enchants:</b> back, chest, wrist, hands, legs, feet and weapon. Cheaper enchants count.</li>
<li><b>Potions:</b> potions, runes, healthstones or tea used during boss fights.</li>
<li><b>Survival:</b> being among the first 3 to die on a wipe, or dying on a kill. Dying at the end of a wipe is not counted.</li>
<li><b>Raid ready</b> means every rule was met. <b>Almost there</b> means one or two small things to fix. <b>Focus areas</b> means a flask, food, elixirs or output needs attention first.</li>
<li><b>Guest</b> means the raider is not on the Veterans guild roster. Use the Raiders menu at the top to show guild members only, guests only, or everyone; the averages and goals follow that choice.</li>
<li><b>Weeks</b> run from the Wednesday reset to the next Tuesday. 10-player groups from the same week count together.</li>
</ul></section>`}

// ---------- render ----------
function render(){fillFilters();document.querySelectorAll('#tabs a').forEach(a=>a.classList.toggle('on',a.dataset.v===S.v));(({overview,raiders,bosses,prep,about})[S.v]||overview)()}
window.addEventListener('hashchange',()=>{readHash();render()});
readHash();render();
