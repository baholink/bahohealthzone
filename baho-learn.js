/* baho-learn.js — put in SITE ROOT (next to index.html & bahoai.html)
   Saves text that Google Translate produced (e.g. FR→EN) into `baho_ai_translations`,
   so Baho AI can answer later questions in that language straight away.
   Usage on any page:  <script type="module" src="/baho-learn.js"></script>
     BahoLearn.watch(() => [{key:'qb:quiz1_3:q', el:domElement, original:'source text'}], 'fr'); */
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {getFirestore,doc,writeBatch,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
const db=getFirestore(initializeApp({apiKey:"AIzaSyCwr5RzFCCModyytJ1I_5C31NX_qoqp4Vk",authDomain:"bahohealthzone-6b910.firebaseapp.com",projectId:"bahohealthzone-6b910",storageBucket:"bahohealthzone-6b910.appspot.com",messagingSenderId:"932152774042",appId:"1:932152774042:web:8b4bb34584d9b28dffbe23"},'baho-learn'));
const norm=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim();
let seen=new Set();try{seen=new Set(JSON.parse(localStorage.getItem('baho_tr_seen')||'[]'))}catch(e){}
const curLang=()=>{const m=document.cookie.match(/googtrans=\/[^/]*\/([a-z-]+)/i);return(m&&m[1])||''};
window.BahoLearn={
  watch(getItems,src='auto'){
    let t;
    const run=async()=>{
      const l=curLang();
      if(!l||l===src||!localStorage.getItem('userEmail'))return; // only signed-in members teach the AI
      const b=writeBatch(db);let n=0;
      getItems().forEach(({key,el,original})=>{
        const text=(el&&el.textContent||'').replace(/\s+/g,' ').trim();
        if(!text||!original||norm(text)===norm(original))return;
        const id=key.replace(/[\/\s]/g,'_')+'__'+l,sig=id+':'+text.length;
        if(seen.has(sig)||n>=400)return;seen.add(sig);n++;
        b.set(doc(db,'baho_ai_translations',id),{key,lang:l,srcLang:src,original:String(original).slice(0,1500),text:text.slice(0,1500),updatedAt:serverTimestamp()},{merge:true});
      });
      if(n){try{await b.commit();localStorage.setItem('baho_tr_seen',JSON.stringify([...seen].slice(-800)))}catch(e){console.warn('learn skipped',e.message)}}
    };
    new MutationObserver(()=>{clearTimeout(t);t=setTimeout(run,3000)}).observe(document.body,{subtree:true,childList:true,characterData:true});
    setTimeout(run,4000);
  }
};
