// baho-deep.js (SITE ROOT) — ihuza bahoai.html na /api/ai
const history=[];
const cleanContext=v=>({path:String(v?.path||'').slice(0,180),title:String(v?.title||'').slice(0,140),section:String(v?.section||'').slice(0,100)});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plain=h=>new DOMParser().parseFromString(h||'','text/html').body.textContent;
export async function askDeep(q,res,lang,pageContext={}){
  try{
    const links=res.filter(r=>r.label!=='Partner'&&!r.quiz).slice(0,6).map(r=>({title:r.title,link:r.link,text:plain(r.snip)}));
    const r=await fetch('/api/ai',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({q,lang,links,history:history.slice(-8),pageContext:cleanContext(pageContext)}),signal:AbortSignal.timeout(30000)});
    if(!r.ok)return null; // Baho AI isanzwe irakomeza
    const {answer}=await r.json();
    history.push({role:'user',content:String(q).slice(0,800)},{role:'assistant',content:String(answer).slice(0,1600)});history.splice(0,history.length-8);
    const html=esc(answer).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/^#+\s*/gm,'');
    return{text:answer.slice(0,300),html:`<div class="ans"><span class="tag">Baho AI</span><br>${html}</div>`};
  }catch(e){return null}
}
