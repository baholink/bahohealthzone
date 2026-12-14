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
  if(PAID.includes(page)||/^quiz\d*$/.test(page))location.replace('/donate.html');
}
function kick(){
  const m=MSG[lang()];
  localStorage.removeItem('userEmail');localStorage.removeItem(LS_ID);localStorage.removeItem(LS_CLAIM);
  Object.keys(localStorage).filter(k=>k.startsWith('profileCache_')).forEach(k=>localStorage.removeItem(k));
  const go=()=>{location.href='/quiz-reg.html'};
  if(window.Swal)Swal.fire({icon:'warning',title:m.t,text:m.m,confirmButtonText:m.b,allowOutsideClick:false,allowEscapeKey:false}).then(go);
  else{alert(m.t+'\n\n'+m.m);go()}
}
/* ---------- Akamenyetso ka free trial / ifatabuguzi ---------- */
function banner(d){
  let box=document.getElementById('bahoBanner');
  const end=d&&d.expiresAt?new Date(d.expiresAt.toDate?d.expiresAt.toDate():d.expiresAt):null;
  const ms=end?end-Date.now():0;
  const paid=d&&d.paymentPending&&d.paymentPendingAmount&&d.paymentSubmittedAt?.toDate&&Date.now()-d.paymentSubmittedAt.toDate()<2*864e5;
  const state=!end||paid||page==='donate'||(d.roles||[]).includes('admin')?null:ms<=0?'expired':d.isTrial?'trial':ms<=2*864e5?'soon':null;
  if(!state){box?.remove();return}
  const i={rw:0,en:1,fr:2}[localStorage.getItem('baho_lang')]??0, T=(a,b,c)=>[a,b,c][i];
  const h=Math.max(1,Math.ceil(ms/36e5));
  const time=h>24?T(`iminsi ${Math.ceil(h/24)}`,`${Math.ceil(h/24)} days`,`${Math.ceil(h/24)} jours`):T(`amasaha ${h}`,`${h} hours`,`${h} heures`);
  const title={trial:T(`Free trial: hasigaye ${time}`,`Free trial: ${time} left`,`Essai gratuit : encore ${time}`),
    soon:T(`Ifatabuguzi rirangira mu ${time}`,`Subscription ends in ${time}`,`Abonnement : fin dans ${time}`),
    expired:T('Ifatabuguzi ryawe ryararangiye','Your subscription has ended','Votre abonnement est terminé')}[state];
  const text={trial:T('Gura ifatabuguzi rirambuye udahagarara.','Get a full subscription and keep going.','Prenez un abonnement complet pour continuer.'),
    soon:T('Ongeraho iminsi mbere y’uko rirangira.','Add days before it ends.','Ajoutez des jours avant la fin.'),
    expired:T('Gura irindi kugira ngo serivisi zifunguke.','Buy a new one to unlock services.','Achetez-en un nouveau pour débloquer.')}[state];
  if(!box){box=document.createElement('div');box.id='bahoBanner';document.body.appendChild(box)}
  const key=state+new Date().toDateString(), color=state==='expired'?'#dc2626':state==='soon'?'#d97706':'#7c3aed';
  const base=`position:fixed;right:12px;bottom:90px;z-index:1050;color:#fff;background:${color};box-shadow:0 10px 28px rgba(0,0,0,.3);font-family:inherit;`;
  if(localStorage.getItem('baho_banner_hide')===key){
    box.style.cssText=base+'border-radius:50px;padding:10px 14px;font-weight:800;font-size:12px;cursor:pointer';
    box.textContent='⏳ '+(state==='expired'?'!':time);
    box.onclick=()=>{localStorage.removeItem('baho_banner_hide');banner(d)};
    return;
  }
  box.style.cssText=base+'border-radius:18px;padding:14px;width:min(290px,calc(100vw - 24px));cursor:pointer;text-align:left';
  box.innerHTML=`<button type="button" aria-label="Hide" style="position:absolute;top:6px;right:8px;border:0;background:none;color:#fff;font-size:20px;line-height:1">×</button>
    <div style="font-weight:900;font-size:13.5px;padding-right:22px">⏳ ${title}</div>
    <div style="font-size:12px;opacity:.92;margin:4px 0 10px">${text}</div>
    <a href="/donate.html" style="background:#ffc107;color:#0f172a;border-radius:50px;padding:7px 14px;font-weight:900;font-size:12px;text-decoration:none">${T('Gura ifatabuguzi','Subscribe','S’abonner')} →</a>
    <a href="/profile.html" style="color:#fff;font-size:12px;font-weight:700;margin-left:10px">Profile</a>`;
  box.onclick=e=>{if(!e.target.closest('a,button'))location.href='/donate.html'};
  box.querySelector('button').onclick=e=>{e.stopPropagation();localStorage.setItem('baho_banner_hide',key);banner(d)};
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
    banner(last);lock(e,last);
  },err=>console.warn('[session] watch error:',err.code||err.message));
  setInterval(()=>{if(last){banner(last);lock(e,last)}},60000);
}
window.BahoSession={claim,watch,device,trial,endTrial};
watch();
