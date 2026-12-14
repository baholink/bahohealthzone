/* baho-session.js (SITE ROOT): konti imwe = device imwe, trial y'iminsi 2, gufunga iyo iminsi ishize.
   Shyira kuri buri paji y'abanyamuryango: <script type="module" src="/baho-session.js"></script> */
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {getFirestore,doc,onSnapshot,updateDoc,serverTimestamp,Timestamp} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
const db=getFirestore(initializeApp({apiKey:"AIzaSyCwr5RzFCCModyytJ1I_5C31NX_qoqp4Vk",authDomain:"bahohealthzone-6b910.firebaseapp.com",projectId:"bahohealthzone-6b910",storageBucket:"bahohealthzone-6b910.appspot.com",messagingSenderId:"932152774042",appId:"1:932152774042:web:8b4bb34584d9b28dffbe23"},'baho-session'));
const LS_ID='baho_session_id',LS_CLAIM='baho_session_claiming',TRIAL_DAYS=2;
const PAID=['education-hub','quiz-center','library','baho_driving_index','baho-films'];   // paji zifunga iminsi ishize
const page=location.pathname.split('/').pop().replace(/\.html$/,'');                      // ikora na /quiz-reg na /quiz-reg.html
const MSG={
  rw:{t:'Wasohotse kuri iki gikoresho',m:'Konti yawe yinjiwemo ku kindi gikoresho (device). Konti imwe ikoreshwa ku gikoresho kimwe icyarimwe. Niba atari wowe, hindura access code yawe.',b:'Injira ukundi'},
  en:{t:'Signed out on this device',m:'Your account was signed in on another device. One account can be used on one device at a time. If this wasn\'t you, change your access code.',b:'Sign in again'},
  fr:{t:'Déconnecté sur cet appareil',m:'Votre compte a été connecté sur un autre appareil. Un compte ne peut être utilisé que sur un appareil à la fois. Si ce n\'était pas vous, changez votre code d\'accès.',b:'Se reconnecter'}};
const lang=()=>{const l=localStorage.getItem('baho_lang')||localStorage.getItem('preferredLang')||'en';return MSG[l]?l:'en'};
const rid=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2);
const mail=()=>(localStorage.getItem('userEmail')||'').trim().toLowerCase();
const ref=e=>doc(db,'quiz-profile',e);
const expired=d=>!!d.expiresAt&&new Date(d.expiresAt.toDate?d.expiresAt.toDate():d.expiresAt)<=new Date();
function device(){
  const u=navigator.userAgent;
  const os=/Android/.test(u)?'Android':/iPhone|iPad/.test(u)?'iOS':/Windows/.test(u)?'Windows':/Mac/.test(u)?'Mac':/Linux/.test(u)?'Linux':'Device';
  const br=/Edg/.test(u)?'Edge':/OPR|Opera/.test(u)?'Opera':/Chrome|CriOS/.test(u)?'Chrome':/Firefox/.test(u)?'Firefox':/Safari/.test(u)?'Safari':'Browser';
  return os+' · '+br;
}
async function claim(email){
  const e=(email||mail()).toLowerCase();if(!e)return null;
  const id=rid();localStorage.setItem(LS_ID,id);localStorage.setItem(LS_CLAIM,'1');
  try{await updateDoc(ref(e),{activeSessionId:id,activeSessionAt:serverTimestamp(),activeSessionDevice:device()})}
  catch(x){console.warn('[session] claim skipped:',x.code||x.message);localStorage.removeItem(LS_ID)}   // fail open
  localStorage.removeItem(LS_CLAIM);return id;
}
async function trial(email,d){
  const used=localStorage.getItem('baho_trial_used');
  if(d.status!=='pending'||d.trialUsed||d.expiresAt||d.donationCompleted||(used&&used!==email))return false;
  const patch={status:'approved',expiresAt:Timestamp.fromMillis(Date.now()+TRIAL_DAYS*864e5),isTrial:true,trialUsed:true,requirementSubmitted:true,donationCompleted:true};
  await updateDoc(ref(email),patch);localStorage.setItem('baho_trial_used',email);Object.assign(d,patch);return true;
}
async function endTrial(email,d){
  if(!d.isTrial||!expired(d))return;
  const patch={status:'pending',isTrial:false,requirementSubmitted:false,donationCompleted:false};
  Object.assign(d,patch);await updateDoc(ref(email),patch);
}
async function lock(e,d){
  if(!d||!expired(d)||(d.roles||[]).includes('admin'))return;
  try{await endTrial(e,d)}catch(x){console.warn('[session] trial end:',x.code||x.message)}
  if(PAID.includes(page))location.replace('/donate.html');
}
function kick(){
  const m=MSG[lang()];
  localStorage.removeItem('userEmail');localStorage.removeItem(LS_ID);localStorage.removeItem(LS_CLAIM);
  Object.keys(localStorage).filter(k=>k.startsWith('profileCache_')).forEach(k=>localStorage.removeItem(k));
  const go=()=>{location.href='/quiz-reg.html'};
  if(window.Swal)Swal.fire({icon:'warning',title:m.t,text:m.m,confirmButtonText:m.b,allowOutsideClick:false,allowEscapeKey:false}).then(go);
  else{alert(m.t+'\n\n'+m.m);go()}
}
let claiming=null,last=null;
function watch(){
  const e=mail();if(!e||page==='quiz-reg')return;
  onSnapshot(ref(e),snap=>{
    if(!snap.exists()||snap.metadata.hasPendingWrites||localStorage.getItem(LS_CLAIM)==='1')return;
    last=snap.data();
    const remote=last.activeSessionId,mine=localStorage.getItem(LS_ID);
    if(!remote){if(!claiming)claiming=claim(e).finally(()=>{claiming=null});}
    else if(remote!==mine)return kick();
    lock(e,last);
  },err=>console.warn('[session] watch error:',err.code||err.message));
  setInterval(()=>lock(e,last),60000);
}
window.BahoSession={claim,watch,device,trial,endTrial};
watch();
