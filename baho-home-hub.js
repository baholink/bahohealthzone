/* baho-home-hub.js — SITE ROOT, index.html gusa.
   Ibice byose bya Baho + Community + Baho AI. Ntisoma quiz-profile (amakuru bwite). */
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {getFirestore,collection,getDocs,query,orderBy,limit} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
const db=getFirestore(initializeApp({apiKey:"AIzaSyCwr5RzFCCModyytJ1I_5C31NX_qoqp4Vk",authDomain:"bahohealthzone-6b910.firebaseapp.com",projectId:"bahohealthzone-6b910",appId:"1:932152774042:web:8b4bb34584d9b28dffbe23"},'baho-hub'));
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const li=()=>({rw:0,en:1,fr:2}[localStorage.getItem('baho_lang')]??1);
const t=s=>s.split('|')[li()]||s.split('|')[0];

/* [izina ry'itsinda, ibara, [izina, paji, icon]] — paji nshya uyongere hano no muri pages.json */
const G=[
['Kwiga|Learn|Apprendre','#0062ff',[['Education Hub','education-hub.html','graduation-cap'],['Quiz Center','quiz-center.html','pen'],['CPD','cpd-dashboard.html','award'],['Videos','videos.html','circle-play'],['Library','library.html','book-open'],['Driving School','baho_driving_index.html','car'],['Amasomo|Driving lessons|Leçons de conduite','modules.html','road']]],
['Ubuzima|Health|Santé','#059669',[['Health Directory','health-hub.html','user-doctor'],['Medical Tools','tools.html','calculator'],['Care Plans','tools/ncp.html','notes-medical'],['Baho AI','bahoai.html','wand-magic-sparkles']]],
['Akazi na serivisi|Work and services|Travail et services','#d97706',[['Health Jobs','jobs.html','briefcase'],['Adolphe Connect','adolphe-conect.html','handshake'],['Baho Property','property.html','building'],['Business Record','business-record.html','chart-line'],['Baho Finance','baho-finance-index.html','coins'],['E-Services','eservices.html','cubes'],['Partner','apply-partner.html','user-tie']]],
['Amakuru n\'imyidagaduro|News and fun|Actualités et loisirs','#a855f7',[['Feed','feed.html','newspaper'],['Community','community.html','comments'],['Baho Films','baho-films.html','film'],['Team','team.html','users']]],
['Konti yawe|Your account|Votre compte','#64748b',[['Profile','profile.html','user'],['Notifications','notification.html','bell'],['Donate','donate.html','heart'],['FAQ','faq.html','circle-question'],['Contact','contact.html','envelope']]]];

document.head.insertAdjacentHTML('beforeend',`<style>
.bh{max-width:1240px;margin:0 auto;padding:28px 16px 4px}@media(min-width:768px){.bh{padding:32px 28px 4px}}
.bh h2{font-size:1.25rem;font-weight:900;margin:0 0 12px}.bh h3{font-size:.85rem;font-weight:800;margin:18px 0 8px;display:flex;gap:8px;align-items:center}
.bh h3:before{content:"";width:22px;height:6px;border-radius:3px;background:var(--c)}
.bh-ask{display:flex;gap:8px;flex-wrap:wrap}.bh-ask input{flex:1 1 220px;border:2px solid var(--border-soft);border-radius:14px;padding:13px 16px;background:var(--surface);color:var(--text-main);font:600 14px inherit}
.bh-ask button{border:0;border-radius:14px;padding:12px 20px;font-weight:800;color:#fff;background:#7c3aed;cursor:pointer}
.bh-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:8px}
.bh-a{display:flex;align-items:center;gap:10px;padding:12px;border-radius:14px;background:var(--surface);border:1px solid var(--border-soft);color:var(--text-main);font-weight:800;font-size:12.5px;line-height:1.25}
.bh-a i{color:var(--c);width:20px;text-align:center;font-size:16px}.bh-a:hover{border-color:var(--c);color:var(--text-main)}
.bh-com{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}
.bh-p{display:block;background:var(--surface);border:1px solid var(--border-soft);border-left:4px solid var(--c);border-radius:14px;padding:14px;color:var(--text-main);font-size:13px}
.bh-p small{display:block;color:var(--gray);font-weight:700;margin-top:6px}
.bh-cta{display:inline-block;margin-top:12px;padding:12px 22px;border-radius:14px;background:#047857;color:#fff;font-weight:800}.bh-cta:hover{color:#fff}
.bh :focus-visible{outline:3px solid #ffc107;outline-offset:2px}</style>`);

const sec=document.createElement('div');
(document.getElementById('cpdSection'))?.before(sec);
let posts=[],chans=[];

function draw(){
  sec.innerHTML=`<section class="bh"><h2>${t('Ukeneye iki uyu munsi?|What do you need today?|De quoi avez-vous besoin ?')}</h2>
  <div class="bh-ask"><input id="bhQ" aria-label="Search" placeholder="${t('Shakisha serivisi cyangwa ubaze ikibazo|Find a service or ask a question|Cherchez un service ou posez une question')}">
  <button id="bhAsk" data-ask-ai=""><i class="fas fa-wand-magic-sparkles"></i> ${t('Baza Baho AI|Ask Baho AI|Demander à Baho AI')}</button></div>
  ${G.map(([n,c,l])=>`<div class="bh-grp" style="--c:${c}"><h3>${esc(t(n))}</h3><div class="bh-g">${l.map(([x,u,i])=>`<a class="bh-a" href="${u}"><i class="fas fa-${i}"></i>${esc(t(x))}</a>`).join('')}</div></div>`).join('')}</section>
  <section class="bh" style="--c:#047857"><h2>Baho Community</h2><div class="bh-com" id="bhCom"></div>
  <a class="bh-cta" href="community.html">${t('Injira muri Community|Join the Community|Rejoindre la communauté')}</a></section>`;
  const q=$('bhQ');
  q.oninput=()=>{const v=q.value.trim().toLowerCase();$('bhAsk').dataset.askAi=q.value.trim();
    sec.querySelectorAll('.bh-grp').forEach(g=>{let n=0;g.querySelectorAll('.bh-a').forEach(a=>{const ok=!v||(a.textContent+a.getAttribute('href')).toLowerCase().includes(v);a.style.display=ok?'':'none';n+=ok});g.style.display=n?'':'none'})};
  q.onkeydown=e=>{if(e.key==='Enter')$('bhAsk').click()};
  community();
}
function community(){
  const box=$('bhCom');if(!box)return;
  const html=chans.map(c=>`<a class="bh-p" href="community.html"><b>📢 ${esc(c.name)}</b><div>${esc(String(c.description||'').slice(0,90))}</div><small>${(c.followers||[]).length} followers</small></a>`).join('')
   +posts.map(p=>`<a class="bh-p" href="post-details.html?id=${encodeURIComponent(p.id)}"><b>${esc(p.userName||'Baho Member')}</b><div>${esc(String(p.content||'').slice(0,140))}</div><small><i class="fas fa-heart"></i> ${Number(p.likes)||0}</small></a>`).join('');
  box.innerHTML=html||`<div class="bh-p">${t('Baza ikibazo cyangwa usangize abandi ubumenyi muri Community.|Ask a question or share what you know in the Community.|Posez une question ou partagez vos connaissances.')}</div>`;
}
const get=async(...q)=>{try{return(await getDocs(query(...q))).docs.map(d=>({id:d.id,...d.data()}))}catch(e){console.warn(e.message);return[]}};
draw();
Promise.all([get(collection(db,'posts'),orderBy('createdAt','desc'),limit(4)),get(collection(db,'channels'),limit(20))]).then(([p,c])=>{
  posts=p;chans=c.sort((a,b)=>(b.followers||[]).length-(a.followers||[]).length).slice(0,3);community()});
new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
