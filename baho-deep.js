// baho-deep.js (SITE ROOT) — ihuza bahoai.html na /api/ai
const history=[];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plain=h=>new DOMParser().parseFromString(h||'','text/html').body.textContent;
export async function askDeep(q,res,lang){
  try{
    const links=res.filter(r=>r.label!=='Partner'&&!r.quiz).slice(0,6).map(r=>({title:r.title,link:r.link,text:plain(r.snip)}));
    const r=await fetch('/api/ai',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({q,lang,links,history}),signal:AbortSignal.timeout(30000)});
    if(!r.ok)return null; // Baho AI isanzwe irakomeza
    const {answer}=await r.json();
    history.push({role:'user',content:q},{role:'assistant',content:answer});history.splice(0,history.length-6);
    const html=esc(answer).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/^#+\s*/gm,'');
    return{text:answer.slice(0,300),html:`<div class="ans"><span class="tag">Baho AI</span><br>${html}</div>`};
  }catch(e){return null}
}
