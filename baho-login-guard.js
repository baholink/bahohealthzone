/* baho-login-guard.js (SITE ROOT) — muri quiz-reg.html GUSA, nyuma ya <script type="module"> nkuru.
   Device imwe (ikoresheje baho-session.js) + trial y'iminsi 2 + kwishyura no kubara iminsi. */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, doc, getDoc, updateDoc, addDoc, collection, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

import "/baho-session.js";

const app = initializeApp({
  apiKey:"AIzaSyCwr5RzFCCModyytJ1I_5C31NX_qoqp4Vk", authDomain:"bahohealthzone-6b910.firebaseapp.com",
  projectId:"bahohealthzone-6b910", storageBucket:"bahohealthzone-6b910.firebasestorage.app",
  messagingSenderId:"932152774042", appId:"1:932152774042:web:8b4bb34584d9b28dffbe23" }, 'baho-login-guard');
const db = getFirestore(app), ADMIN = "250780382909", TRIAL_DAYS = 2;
const $ = id => document.getElementById(id), ls = localStorage;
const norm = e => (e||'').trim().toLowerCase(), ref = e => doc(db,'quiz-profile',e);
const end = d => !d.expiresAt ? null : d.expiresAt.toDate ? d.expiresAt.toDate() : new Date(d.expiresAt);
const expired = d => end(d) && end(d) <= new Date();
const say = (icon,title,text) => window.Swal ? Swal.fire({icon,title,text}) : alert(title+'\n'+text);
const LANG = { rw:0, en:1, fr:2 }[ls.getItem('baho_lang')] ?? 0;
const T = (rw,en,fr) => [rw,en,fr][LANG];
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function ago(ts){
  if (!ts?.seconds) return '—';
  const m = Math.max(0, Math.round((Date.now()-ts.seconds*1000)/60000));
  if (m<1) return T('ubu','just now','à l’instant');
  if (m<60) return T(`${m} min ishize`,`${m} min ago`,`il y a ${m} min`);
  const h = Math.round(m/60);
  if (h<24) return T(`${h} h ishize`,`${h} h ago`,`il y a ${h} h`);
  const n = Math.round(h/24);
  return T(`${n} iminsi ishize`,`${n} days ago`,`il y a ${n} jours`);
}
const trial = (e,d) => window.BahoSession.trial(e,d), endTrial = (e,d) => window.BahoSession.endTrial(e,d);

/* ---------- Login: device imwe ---------- */
const otherDevice = d => d.activeSessionId && d.activeSessionId !== ls.getItem('baho_session_id');
const claim = async email => { try { await window.BahoSession?.claim(email); } catch(e) { console.warn(e); } };

const original = window.handleLogin;
if (typeof original === 'function') window.handleLogin = async () => {
  const email = norm($('loginEmail')?.value), code = ($('loginCode')?.value||'').trim();
  if (!email || !code) return original();
  let d;
  try { d = (await getDoc(ref(email))).data(); } catch(e) { return original(); }
  if (!d || d.accessCode !== code || d.status === 'blocked') return original();
  if (otherDevice(d)) {
    const dev = esc(d.activeSessionDevice || T('igikoresho kitazwi','another device','un autre appareil')), when = ago(d.activeSessionAt);
    const r = await Swal.fire({ icon:'warning',
      title: T('Konti yawe ikoreshwa ku kindi gikoresho','Your account is active on another device','Votre compte est actif sur un autre appareil'),
      html: T(`Winjiye ku <b>${dev}</b> (iheruka kugaragara: <b>${when}</b>).<br>Ushaka kuyisohora kuri icyo gikoresho ugakomereza hano?`,
              `You are signed in on <b>${dev}</b> (last seen: <b>${when}</b>).<br>Sign out of that device and continue here?`,
              `Vous êtes connecté sur <b>${dev}</b> (dernière activité : <b>${when}</b>).<br>Déconnecter cet appareil et continuer ici ?`),
      showCancelButton:true, allowOutsideClick:false, confirmButtonColor:'#0062ff',
      confirmButtonText: T('Yego, komeza hano','Yes, continue here','Oui, continuer ici'), cancelButtonText: T('Oya','No','Non') });
    if (!r.isConfirmed) return;
  }
  await claim(email);
  try { await trial(email, d); await endTrial(email, d); } catch(e) { console.warn(e); }
  return original();
};
