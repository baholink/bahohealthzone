/* baho-login-guard.js — SITE ROOT. Add to quiz-reg.html ONLY, AFTER the main <script type="module"> block:
     <script type="module" src="/baho-login-guard.js"></script>
   It wraps the existing window.handleLogin():
   • correct code + approved + not expired + account already active on ANOTHER device
       → tells the person (device name + last seen) and asks:
         "Sign out that device and continue here?"
   • Yes → this device claims the session (the other device is logged out instantly by baho-session.js),
           then the normal login continues (welcome message, redirect…)
   • No  → nothing changes, nobody is logged out.
   Wrong code / blocked / pending / expired are left to your existing messages. */
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {getFirestore,doc,getDoc} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import "/baho-session.js";   // gives window.BahoSession.claim (its watcher stays off on quiz-reg.html)
const db=getFirestore(initializeApp({apiKey:"AIzaSyCwr5RzFCCModyytJ1I_5C31NX_qoqp4Vk",authDomain:"bahohealthzone-6b910.firebaseapp.com",projectId:"bahohealthzone-6b910",storageBucket:"bahohealthzone-6b910.appspot.com",messagingSenderId:"932152774042",appId:"1:932152774042:web:8b4bb34584d9b28dffbe23"},'baho-login-guard'));
const T={
  rw:{t:'Konti yawe ikoreshwa ku kindi gikoresho',now:'ubu',m:n=>`${n} min ishize`,h:n=>`${n} h ishize`,d:n=>`${n} iminsi ishize`,
      b:(dev,ago)=>`Ubu winjiye ku <b>${dev}</b> (iheruka kugaragara: <b>${ago}</b>). Konti imwe ikoreshwa ku gikoresho kimwe icyarimwe.`,
      q:'Ushaka gusohora iyo konti kuri icyo gikoresho ugakomereza hano?',yes:'Yego, sohora ahandi ukomeze hano',no:'Oya, reka',unknown:'igikoresho kitazwi'},
  en:{t:'Your account is active on another device',now:'just now',m:n=>`${n} min ago`,h:n=>`${n} h ago`,d:n=>`${n} days ago`,
      b:(dev,ago)=>`You are currently signed in on <b>${dev}</b> (last seen: <b>${ago}</b>). One account can be used on one device at a time.`,
      q:'Sign out of that device and continue here?',yes:'Yes, sign it out and continue here',no:'No, cancel',unknown:'another device'},
  fr:{t:'Votre compte est actif sur un autre appareil',now:'à l\'instant',m:n=>`il y a ${n} min`,h:n=>`il y a ${n} h`,d:n=>`il y a ${n} jours`,
      b:(dev,ago)=>`Vous êtes actuellement connecté sur <b>${dev}</b> (dernière activité : <b>${ago}</b>). Un compte ne peut être utilisé que sur un appareil à la fois.`,
      q:'Déconnecter cet appareil et continuer ici ?',yes:'Oui, le déconnecter et continuer ici',no:'Non, annuler',unknown:'un autre appareil'}};
const L=()=>T[localStorage.getItem('baho_lang')]||T.en;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function ago(ts){
  const t=L(),ms=ts&&ts.seconds?ts.seconds*1000:0;if(!ms)return '—';
  const m=Math.max(0,Math.round((Date.now()-ms)/60000));
  return m<1?t.now:m<60?t.m(m):m<1440?t.h(Math.round(m/60)):t.d(Math.round(m/1440));
}
const $=id=>document.getElementById(id);
const original=window.handleLogin;
if(typeof original==='function'){
  window.handleLogin=async function(){
    const email=($('loginEmail')?.value||'').trim().toLowerCase(),code=($('loginCode')?.value||'').trim();
    if(!email||!code)return original();
    let d=null;
    try{const s=await getDoc(doc(db,'quiz-profile',email));if(s.exists())d=s.data()}catch(e){return original()}
    const expired=d&&d.expiresAt&&new Date(d.expiresAt.toDate?d.expiresAt.toDate():d.expiresAt)<new Date();
    if(!d||d.accessCode!==code||d.status!=='approved'||expired)return original();      // your existing messages handle these
    const remote=d.activeSessionId,mine=localStorage.getItem('baho_session_id');
    if(remote&&remote!==mine){
      const t=L();
      const r=await Swal.fire({
        icon:'warning',title:t.t,
        html:`<div style="font-size:13.5px;line-height:1.65;text-align:left"><p style="margin:0 0 10px">${t.b(esc(d.activeSessionDevice||t.unknown),esc(ago(d.activeSessionAt)))}</p>
              <p style="margin:0;padding:10px 12px;background:rgba(245,158,11,.12);border-left:4px solid #f59e0b;border-radius:10px;font-weight:700">${t.q}</p></div>`,
        showCancelButton:true,confirmButtonText:`<i class="fas fa-right-from-bracket me-1"></i> ${t.yes}`,cancelButtonText:t.no,
        confirmButtonColor:'#0062ff',allowOutsideClick:false});
      if(!r.isConfirmed)return;                                                       // keep the other device signed in
    }
    try{await window.BahoSession?.claim(email)}catch(e){}                              // other device is signed out in real time
    return original();
  };
}
