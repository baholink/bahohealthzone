/* baho-profile.js (SITE ROOT): ikarita "Konti yanjye" kuri profile.html (nyiri konti gusa). */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, doc, onSnapshot, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import "/baho-session.js";

const db = getFirestore(initializeApp({
  apiKey:"AIzaSyCwr5RzFCCModyytJ1I_5C31NX_qoqp4Vk", authDomain:"bahohealthzone-6b910.firebaseapp.com",
  projectId:"bahohealthzone-6b910", storageBucket:"bahohealthzone-6b910.appspot.com",
  messagingSenderId:"932152774042", appId:"1:932152774042:web:8b4bb34584d9b28dffbe23" }, 'baho-profile'));

const L = { rw:0, en:1, fr:2 }[localStorage.getItem('baho_lang')] ?? 0;
const T = (rw,en,fr) => [rw,en,fr][L];
const esc = s => String(s??'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toDate = v => !v ? null : v.toDate ? v.toDate() : new Date(v);
const day = v => { const d = toDate(v); return d && !isNaN(d) ? d.toLocaleDateString('en-GB') : '—'; };
const email = (localStorage.getItem('userEmail')||'').trim().toLowerCase();

const q = new URLSearchParams(location.search);
const viewed = (q.get('id') || q.get('email') || '').trim().toLowerCase(), short = q.get('u');
let shown = false;

function render(d){
  const anchor = document.getElementById('progressSection');
  if (!anchor) return;
  let box = document.getElementById('bahoAccount');
  if (!box) { box = document.createElement('div'); box.id = 'bahoAccount'; anchor.before(box); }
  const old = document.getElementById('accountInfoSection'); if (old) old.style.display = 'none';

  const end = toDate(d.expiresAt), left = end ? Math.max(0, Math.ceil((end - Date.now())/864e5)) : null;
  const active = d.status === 'approved' && (!end || end > Date.now());
  const [color, title] =
    d.status === 'blocked' ? ['#dc2626', T('Konti yarafunzwe','Account blocked','Compte bloqué')]
    : end && end <= Date.now() ? ['#dc2626', T('Iminsi yashize','Access expired','Accès expiré')]
    : active && d.isTrial ? ['#d97706', T(`Free trial: iminsi ${left} isigaye`,`Free trial: ${left} days left`,`Essai : ${left} jours restants`)]
    : active ? ['#059669', end ? T(`Iminsi ${left} isigaye`,`${left} days left`,`${left} jours restants`) : T('Konti irakora','Account active','Compte actif')]
    : ['#d97706', T('Itegereje kwemezwa','Pending approval','En attente')];

  const names = { health:'Health Hub', driving:'Driving School', films:'Baho Films', cpd:'CPD', finance:'Finance' };
  const services = (d.selectedServices || d.interests || []).map(k => names[k] || k).join(', ');
  const loc = d.location || {};
  const yes = v => v ? '✅' : '—';
  const rows = [
    [T('Izina','Name','Nom'), d.name || d.hubServiceName],
    ['Email', email],
    [T('Telefone','Phone','Téléphone'), d.phone],
    ['National ID', d.nationalId ? '•••• ' + String(d.nationalId).slice(-4) : ''],
    [T('Aho utuye','Location','Adresse'), [loc.sector, loc.district, loc.province].filter(Boolean).join(', ')],
    [T('Wiyandikishije','Joined','Inscrit le'), day(d.createdAt)],
    [T('Serivisi','Services','Services'), services],
    [T('Irangira ku','Expires on','Expire le'), day(d.expiresAt)],
    ['Requirement', yes(d.requirementSubmitted)],
    [T('Kwishyura','Payment','Paiement'), d.paymentPending && d.paymentPendingAmount
        ? `⏳ ${Number(d.paymentPendingAmount).toLocaleString()} RWF` : yes(d.donationCompleted && !d.isTrial)],
    ['CPD', d.cpdProvider ? 'Teacher' : d.cpdActivated ? 'Learner' : d.cpdRequested ? 'Pending' : '—'],
    [T('Ikibazo cy’umutekano','Security question','Question secrète'), yes(d.securityQuestion)],
    [T('Device ikoreshwa','Active device','Appareil actif'), d.activeSessionDevice]
  ];
  const link = (href, label, locked) => `<a class="btn btn-sm btn-outline-primary rounded-pill fw-bold" href="${locked?'donate.html':href}">${locked?'🔒 ':''}${label}</a>`;

  box.innerHTML = `
  <div style="background:#fff;color:#0f172a;border:2px solid ${color};border-radius:22px;padding:16px;margin:14px 0;text-align:left">
    <h5 style="font-weight:900;color:${color}">${title}</h5>
    ${rows.map(([k,v]) => `<div class="account-row"><span class="k">${k}</span><span class="v">${esc(v || '—')}</span></div>`).join('')}
    <div class="account-row"><span class="k">Access Code</span><span class="v" id="bpCode">••••••••</span></div>
    <div class="d-flex flex-wrap gap-2 mt-2">
      <button class="btn btn-sm btn-light border rounded-pill" id="bpShow">👁 ${T('Reba code','Show code','Voir le code')}</button>
      <button class="btn btn-sm btn-light border rounded-pill" id="bpChange">${T('Hindura code','Change code','Changer le code')}</button>
      <a class="btn btn-sm btn-success rounded-pill fw-bold" href="donate.html">${T('Ongera iminsi','Add days','Ajouter des jours')}</a>
    </div>
    <div class="d-flex flex-wrap gap-2 mt-3">
      ${link('education-hub.html','Education',!active)}${link('quiz-center.html','Quizzes',!active)}
      ${link('library.html','Library',!active)}${link('baho_driving_index.html','Driving',!active)}
      ${link('baho-films.html','Films',!active)}${link('cpd-dashboard.html','CPD')}
    </div>
  </div>`;

  document.getElementById('bpShow').onclick = () => {
    const el = document.getElementById('bpCode');
    el.textContent = el.textContent.startsWith('•') ? (d.accessCode || '—') : '••••••••';
  };
  document.getElementById('bpChange').onclick = async () => {
    const r = await Swal.fire({ title:T('Code nshya','New access code','Nouveau code'), input:'password', showCancelButton:true,
      inputValidator: v => (v.length<6 || !/[A-Za-z]/.test(v) || !/\d/.test(v)) ? T('Nibura inyuguti 6 zirimo imibare','At least 6, letters and numbers','6 minimum, lettres et chiffres') : undefined });
    if (!r.value) return;
    try {
      await updateDoc(doc(db,'quiz-profile',email), { accessCode:r.value, prevAccessCode:d.accessCode||'', accessCodeSource:'user', codeChangedAt:serverTimestamp() });
      Swal.fire('OK', T('Code yahinduwe','Code changed','Code modifié'), 'success');
    } catch(e) { Swal.fire('Error', e.message, 'error'); }
  };
}

if (email) onSnapshot(doc(db,'quiz-profile',email), s => {
  const d = s.data(); if (!d) return;
  if (!shown && ((viewed && viewed !== email) || (short && short !== d.shortId))) return;   // profile y'undi muntu
  shown = true; render(d);
}, e => console.warn('[profile]', e.message));
