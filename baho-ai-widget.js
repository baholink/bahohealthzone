/* baho-ai-widget.js — SITE ROOT. Put on every page:  <script src="/baho-ai-widget.js" defer></script>
   • Opens Baho AI in a side drawer (no page change) from the floating button.
   • Any element with  data-ask-ai="text"  asks the AI that text:  <button data-ask-ai="malaria care plan">
   • Auto-adds a small "Ask AI" button to CPD module cards, blog cards and video cards.
   • JS API:  BahoAI.open()   BahoAI.ask('question')  */
(function(){
  if(window.BahoAI)return;
  const T={rw:{ask:'Baza AI',t:'Baho AI',full:'fungura yose',free:'Baho AI ni ubuntu muri Quiz'},en:{ask:'Ask AI',t:'Baho AI',full:'open full',free:'Baho AI is free to use in Quiz'},fr:{ask:'Demander à l\'IA',t:'Baho AI',full:'ouvrir',free:'Baho AI est gratuit dans Quiz'}};
  const APP_URL=String(window.BAHO_AI_APP_DOWNLOAD_URL||'https://www.appcreator24.com/app4283772-7fajbm').trim();
  const lang=()=>{const l=localStorage.getItem('baho_lang')||localStorage.getItem('preferredLang')||'en';return T[l]?l:'en'};
  const css=`.bai-dr{position:fixed;top:0;right:0;height:100%;width:min(430px,100%);z-index:2500;background:var(--surface,#fff);color:var(--text-main,#0f172a);border-left:1px solid var(--border-soft,#e2e8f0);box-shadow:-20px 0 50px rgba(0,0,0,.28);transform:translateX(105%);transition:transform .3s;display:flex;flex-direction:column}
.bai-dr.open{transform:none}.bai-h{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--border-soft,#e2e8f0);font-weight:800;font-family:inherit}
.bai-o{width:32px;height:32px;border-radius:11px;display:grid;place-items:center;color:#fff;background:conic-gradient(from 210deg,#0062ff,#a855f7,#14b8a6,#0062ff)}
.bai-h a{font-size:12px;font-weight:700;color:#0062ff;text-decoration:none}.bai-h button{margin-left:auto;border:0;background:rgba(127,127,127,.15);color:inherit;width:34px;height:34px;border-radius:10px;cursor:pointer}
.bai-promo{padding:8px 14px;background:rgba(16,185,129,.09);border-bottom:1px solid var(--border-soft,#e2e8f0);font:700 12px/1.4 inherit;color:var(--text-main,#0f172a)}.bai-promo a{margin-left:8px;color:#059669;text-decoration:underline}.bai-promo{padding:8px 14px;background:rgba(16,185,129,.09);border-bottom:1px solid var(--border-soft,#e2e8f0);font:700 12px/1.4 inherit;color:var(--text-main,#0f172a)}.bai-promo a{margin-left:8px;color:#059669;text-decoration:underline}.bai-dr iframe{flex:1;border:0;width:100%;background:transparent}
.bai-row{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.bai-mini{border:1.5px solid rgba(168,85,247,.5);background:rgba(168,85,247,.08);color:#a855f7;border-radius:50px;padding:4px 11px;font:800 11px inherit;cursor:pointer;display:inline-flex;gap:5px;align-items:center;transition:.2s}
.bai-mini:hover{background:#a855f7;color:#fff}.bai-mini.pk{border-color:rgba(219,39,119,.5);background:rgba(219,39,119,.08);color:#db2777}.bai-mini.pk:hover{background:#db2777;color:#fff}`;
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  const dr=document.createElement('aside');dr.className='bai-dr';
  dr.innerHTML=`<div class="bai-h"><span class="bai-o"><i class="fas fa-wand-magic-sparkles"></i></span><span>Baho AI</span><a href="/bahoai.html" target="_blank" rel="noopener" id="bai-full"></a><button type="button" aria-label="Close"><i class="fas fa-xmark"></i></button></div><div class="bai-promo" id="bai-promo"></div><iframe title="Baho AI" id="bai-fr"></iframe>`;
  const promo=dr.querySelector('#bai-promo');
  function renderPromo(){promo.textContent=T[lang()].free;if(APP_URL&&/^https:\/\//i.test(APP_URL)){const a=document.createElement('a');a.href=APP_URL;a.target='_blank';a.rel='noopener noreferrer';a.textContent=lang()==='rw'?'Kuramo App':lang()==='fr'?'Télécharger':'Download app';promo.appendChild(a)}}
  renderPromo();
  document.body.appendChild(dr);
  const fr=dr.querySelector('#bai-fr');let pending=null;
  const post=m=>fr.contentWindow.postMessage(m,location.origin);
  const pageContext=()=>({path:location.pathname,title:document.title,section:document.querySelector('main h1,h1,[data-page-title]')?.textContent?.trim()?.slice(0,100)||'',lang:lang()});
  function open(text){
    dr.classList.add('open');dr.querySelector('#bai-full').textContent=T[lang()].full+' ↗';
    if(!fr.dataset.ready&&!fr.dataset.loading){
      fr.dataset.loading='1';fr.onload=()=>{fr.dataset.ready='1';post({type:'baho-page-context',context:pageContext()});if(pending){post(pending);pending=null}};
      fr.src='/bahoai.html?embed=1&lang='+lang();
    }
    if(fr.dataset.ready)post({type:'baho-page-context',context:pageContext()});
    if(text){const m={type:'ask',text:String(text).slice(0,300)};fr.dataset.ready?post(m):(pending=m)}
  }
  dr.querySelector('button').onclick=()=>dr.classList.remove('open');
  document.addEventListener('keydown',e=>{if(e.key==='Escape')dr.classList.remove('open')});
  document.addEventListener('click',e=>{
    const a=e.target.closest('[data-ask-ai]');
    if(a){e.preventDefault();e.stopPropagation();open(a.dataset.askAi);return}
    const f=e.target.closest('.ai-float-btn');
    if(f&&!e.ctrlKey&&!e.metaKey){e.preventDefault();open()}
  },true);
  /* auto "Ask AI" buttons on cards that other scripts render later */
  const TARGETS=[['.cpd-module-body','.cpd-module-title'],['.blog-card-body','.blog-card-title'],['.vmc-body','.vmc-title']];
  function decorate(){
    TARGETS.forEach(([bodySel,titleSel])=>document.querySelectorAll(bodySel).forEach(b=>{
      if(b.querySelector('.bai-ask'))return;const t=(b.querySelector(titleSel)||{}).textContent;if(!t)return;
      let row=b.querySelector('.bai-row');if(!row){row=document.createElement('div');row.className='bai-row';b.appendChild(row)}
      const btn=document.createElement('button');btn.type='button';btn.className='bai-mini bai-ask';btn.dataset.askAi=t.trim();
      btn.innerHTML='<i class="fas fa-wand-magic-sparkles"></i> '+T[lang()].ask;row.prepend(btn);
    }));
  }
  let tm;new MutationObserver(()=>{clearTimeout(tm);tm=setTimeout(decorate,300)}).observe(document.body,{childList:true,subtree:true});
  decorate();
  window.BahoAI={open,ask:open};
})();
