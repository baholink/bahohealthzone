/* baho-home-ncp.js — SITE ROOT, home page only (index.html).
   Adds, without editing index.html's code:
   • a "Nursing Care Plans" section (live from Firestore global_ncp) right after the CPD modules
   • a "Care plan" button on every CPD module card (asks Baho AI for the care plan of that course)
   • a sidebar link under Education Hub + an entry in the global search
   Include after the main script:  <script type="module" src="/baho-home-ncp.js"></script> */
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {getFirestore,collection,getDocs,query,limit} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
const db=getFirestore(initializeApp({apiKey:"AIzaSyCwr5RzFCCModyytJ1I_5C31NX_qoqp4Vk",authDomain:"bahohealthzone-6b910.firebaseapp.com",projectId:"bahohealthzone-6b910",storageBucket:"bahohealthzone-6b910.appspot.com",messagingSenderId:"932152774042",appId:"1:932152774042:web:8b4bb34584d9b28dffbe23"},'baho-ncp'));
const D={
 rw:{t:'Care Plan z\'Ubuforomo',s:'Abanyeshuri n\'abaforomo: shakisha care plan ijyanye n\'isomo cyangwa indwara — cyangwa ubaze Baho AI.',all:'Reba zose',ask:'Baza Baho AI care plan',empty:'Nta care plan zirahari ubu. Baho AI ishobora kugufasha.',open:'Fungura',by:'Na',cp:'Care plan',nav:'Care Plan z\'Ubuforomo'},
 en:{t:'Nursing Care Plans',s:'Students and nurses: find a care plan for your course or condition — or ask Baho AI.',all:'View all',ask:'Ask Baho AI for a care plan',empty:'No care plans yet. Baho AI can help you.',open:'Open',by:'By',cp:'Care plan',nav:'Nursing Care Plans'},
 fr:{t:'Plans de soins infirmiers',s:'Étudiants et infirmiers : trouvez un plan de soins pour votre cours ou pathologie — ou demandez à Baho AI.',all:'Voir tout',ask:'Demander un plan de soins à Baho AI',empty:'Aucun plan de soins pour l\'instant. Baho AI peut vous aider.',open:'Ouvrir',by:'Par',cp:'Plan de soins',nav:'Plans de soins infirmiers'}};
const L=()=>D[localStorage.getItem('baho_lang')]||D.en;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TOPICS=['Malaria','Hypertension','Diabetes','Pneumonia','Sepsis','Pre-eclampsia','Asthma','HIV'];

const css=document.createElement('style');css.textContent=`
.ncp-sec .ncp-grid{display:grid;grid-template-columns:1fr;gap:12px}@media(min-width:600px){.ncp-sec .ncp-grid{grid-template-columns:repeat(2,1fr)}}@media(min-width:1024px){.ncp-sec .ncp-grid{grid-template-columns:repeat(3,1fr)}}
.ncp-c{background:var(--surface);border:1px solid var(--border-soft);border-radius:18px;padding:15px 16px;box-shadow:var(--shadow);display:flex;flex-direction:column;gap:6px;color:var(--text-main);transition:.25s;text-decoration:none}
.ncp-c:hover{transform:translateY(-4px);box-shadow:var(--shadow-lg);border-color:rgba(219,39,119,.4);color:var(--text-main)}
.ncp-c .ic{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:rgba(219,39,119,.12);color:#db2777;font-size:17px}
.ncp-c h6{margin:4px 0 0;font-weight:900;font-size:14px;line-height:1.3}.ncp-c p{margin:0;font-size:12px;color:var(--gray);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:2.9em}
.ncp-c .mt{display:flex;justify-content:space-between;font-size:10.5px;color:var(--gray);font-weight:700;margin-top:auto;padding-top:8px;border-top:1px solid var(--border-soft)}
.ncp-chips{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}.ncp-chips a{background:var(--surface);border:1px solid var(--border-soft);border-radius:50px;padding:6px 14px;font-size:12px;font-weight:800;color:var(--text-main);text-decoration:none}.ncp-chips a:hover{background:#db2777;color:#fff;border-color:#db2777}
.ncp-ai{margin-top:14px;display:inline-flex;gap:8px;align-items:center;border:0;border-radius:50px;padding:11px 20px;font:900 12.5px inherit;color:#fff;background:linear-gradient(135deg,#db2777,#a855f7);cursor:pointer;box-shadow:0 8px 20px rgba(168,85,247,.35)}`;
document.head.appendChild(css);

function section(){
  if(document.getElementById('ncpSection'))return document.getElementById('ncpSection');
  const anchor=document.getElementById('cpdSection');if(!anchor)return null;
  const s=document.createElement('section');s.id='ncpSection';s.className='hub-section ncp-sec';anchor.after(s);return s;
}
async function render(){
  const s=section();if(!s)return;const t=L();
  s.innerHTML=`<div class="hub-section-head"><h2><span class="bar" style="background:#db2777"></span>${esc(t.t)}</h2><a href="tools/ncp.html" class="hub-section-link">${esc(t.all)} →</a></div>
  <p style="font-size:12.5px;color:var(--gray);margin:-6px 0 12px">${esc(t.s)}</p>
  <div class="ncp-chips">${TOPICS.map(x=>`<a href="tools/ncp.html?q=${encodeURIComponent(x)}">${esc(x)}</a>`).join('')}</div>
  <div class="ncp-grid" id="ncpGrid"><div class="ncp-c" style="opacity:.5;height:150px"></div><div class="ncp-c" style="opacity:.5;height:150px"></div><div class="ncp-c" style="opacity:.5;height:150px"></div></div>
  <button class="ncp-ai" data-ask-ai="nursing care plan"><i class="fas fa-wand-magic-sparkles"></i> ${esc(t.ask)}</button>`;
  let list=[];
  try{list=(await getDocs(query(collection(db,'global_ncp'),limit(60)))).docs.map(d=>({id:d.id,...d.data()}))
        .sort((a,b)=>((b.views||0)*2+(b.createdAt?.seconds||0)/1e6)-((a.views||0)*2+(a.createdAt?.seconds||0)/1e6)).slice(0,6)}catch(e){}
  $('ncpGrid').innerHTML=list.length?list.map(d=>`<a class="ncp-c" href="tools/ncp.html?id=${encodeURIComponent(d.id)}"><div class="ic"><i class="fas fa-notes-medical"></i></div><h6>${esc(d.title)}</h6><p>${esc(d.diag||d.sub||'')}</p><div class="mt"><span>${esc(t.by)} ${esc(d.authorName||'Baho')}</span><span><i class="fas fa-eye"></i> ${d.views||0}</span></div></a>`).join('')
    :`<div class="ncp-c" style="grid-column:1/-1;text-align:center;color:var(--gray)">${esc(t.empty)}</div>`;
}
const $=id=>document.getElementById(id);

/* "Care plan" button on every CPD module card → Baho AI finds the care plan for that course */
function decorateCpd(){
  document.querySelectorAll('.cpd-module-body').forEach(b=>{
    if(b.querySelector('.bai-ncp'))return;const ti=(b.querySelector('.cpd-module-title')||{}).textContent;if(!ti)return;
    let row=b.querySelector('.bai-row');if(!row){row=document.createElement('div');row.className='bai-row';b.appendChild(row)}
    const x=document.createElement('button');x.type='button';x.className='bai-mini pk bai-ncp';x.dataset.askAi='nursing care plan '+ti.trim();
    x.innerHTML='<i class="fas fa-notes-medical"></i> '+esc(L().cp);row.appendChild(x);
  });
}
/* sidebar link + search entry */
function extras(){
  const sub=$('subEdu');
  if(sub&&!sub.querySelector('.ncp-link')){const a=document.createElement('a');a.href='tools/ncp.html';a.className='list-group-item list-group-item-action ncp-link';
    a.innerHTML=`<i class="fas fa-notes-medical sub-ic" style="color:#db2777"></i> <span>${esc(L().nav)}</span>`;sub.appendChild(a)}
  try{if(typeof SITE_INDEX!=='undefined'&&!SITE_INDEX.some(x=>x.url==='tools/ncp.html'))
    SITE_INDEX.push({title:'Nursing Care Plans',desc:'Clinical Lab — care plans by members',url:'tools/ncp.html',icon:'fa-notes-medical',color:'#db2777',keywords:'ncp care plan nursing diagnosis interventions clinical lab ubuforomo plan de soins'})}catch(e){}
}
render();extras();decorateCpd();
let tm;new MutationObserver(()=>{clearTimeout(tm);tm=setTimeout(decorateCpd,300)}).observe(document.body,{childList:true,subtree:true});
