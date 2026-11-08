/* baho-session.js — SITE ROOT. One account = one device at a time.
   How it works (a real-time "detector", no timers):
   • At login, the device calls BahoSession.claim(email) → writes a fresh random id into
     quiz-profile/{email}.activeSessionId and keeps the same id in localStorage.
   • Every page listens to that profile document. If the id in Firestore is NOT this device's id,
     another device logged in after you → this device is logged out immediately.
   • Old accounts (no id yet) are claimed by the first device that opens a page; any other
     device that was already "logged in" is signed out. It fails OPEN: if Firestore refuses the write,
     nobody is kicked.
   Include on every MEMBER page (not on quiz-reg.html):  <script type="module" src="/baho-session.js"></script> */
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {getFirestore,doc,onSnapshot,updateDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
const db=getFirestore(initializeApp({apiKey:"AIzaSyCwr5RzFCCModyytJ1I_5C31NX_qoqp4Vk",authDomain:"bahohealthzone-6b910.firebaseapp.com",projectId:"bahohealthzone-6b910",storageBucket:"bahohealthzone-6b910.appspot.com",messagingSenderId:"932152774042",appId:"1:932152774042:web:8b4bb34584d9b28dffbe23"},'baho-session'));
const LS_ID='baho_session_id',LS_CLAIM='baho_session_claiming';
const MSG={
  rw:{t:'Wasohotse kuri iki gikoresho',m:'Konti yawe yinjiwemo ku kindi gikoresho (device). Konti imwe ikoreshwa ku gikoresho kimwe icyarimwe. Niba atari wowe, hindura ijambo ry\'ibanga.',b:'Injira ukundi'},
  en:{t:'Signed out on this device',m:'Your account was signed in on another device. One account can be used on one device at a time. If this wasn\'t you, change your password.',b:'Sign in again'},
  fr:{t:'Déconnecté sur cet appareil',m:'Votre compte a été connecté sur un autre appareil. Un compte ne peut être utilisé que sur un appareil à la fois. Si ce n\'était pas vous, changez votre mot de passe.',b:'Se reconnecter'}};
const lang=()=>{const l=localStorage.getItem('baho_lang')||localStorage.getItem('preferredLang')||'en';return MSG[l]?l:'en'};
const rid=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2);
const mail=()=>(localStorage.getItem('userEmail')||'').trim().toLowerCase();
function device(){
  const u=navigator.userAgent;
  const os=/Android/.test(u)?'Android':/iPhone|iPad/.test(u)?'iOS':/Windows/.test(u)?'Windows':/Mac/.test(u)?'Mac':/Linux/.test(u)?'Linux':'Device';
  const br=/Edg/.test(u)?'Edge':/OPR|Opera/.test(u)?'Opera':/Chrome|CriOS/.test(u)?'Chrome':/Firefox/.test(u)?'Firefox':/Safari/.test(u)?'Safari':'Browser';
  return os+' · '+br;
}
let claiming=null;
async function claim(email){
  const e=(email||mail()).toLowerCase();if(!e)return null;
  const id=rid();localStorage.setItem(LS_ID,id);localStorage.setItem(LS_CLAIM,'1');
  try{await updateDoc(doc(db,'quiz-profile',e),{activeSessionId:id,activeSessionAt:serverTimestamp(),activeSessionDevice:device()})}
  catch(x){console.warn('[session] claim skipped:',x.code||x.message);localStorage.removeItem(LS_ID)}   // fail open
  localStorage.removeItem(LS_CLAIM);return id;
}
function kick(){
  const m=MSG[lang()];
  localStorage.removeItem('userEmail');localStorage.removeItem(LS_ID);localStorage.removeItem(LS_CLAIM);
  Object.keys(localStorage).filter(k=>k.startsWith('profileCache_')).forEach(k=>localStorage.removeItem(k));
  const go=()=>{location.href='/quiz-reg.html'};
  if(window.Swal)Swal.fire({icon:'warning',title:m.t,text:m.m,confirmButtonText:m.b,allowOutsideClick:false,allowEscapeKey:false}).then(go);
  else{alert(m.t+'\n\n'+m.m);go()}
}
function watch(){
  const e=mail();if(!e||/quiz-reg\.html$/.test(location.pathname))return;
  onSnapshot(doc(db,'quiz-profile',e),snap=>{
    if(!snap.exists()||snap.metadata.hasPendingWrites||localStorage.getItem(LS_CLAIM)==='1')return;
    const remote=snap.data().activeSessionId,mine=localStorage.getItem(LS_ID);
    if(!remote){if(!claiming)claiming=claim(e).finally(()=>{claiming=null});return}   // legacy account → this device claims it
    if(remote!==mine)kick();                                                        // someone else logged in after us
  },err=>console.warn('[session] watch error:',err.code||err.message));
}
window.BahoSession={claim,watch,device};
watch();
