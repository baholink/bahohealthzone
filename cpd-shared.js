/* ============================================================================
   cpd-shared.js  —  Baho CPD • Ibikoreshwa na pages zose za CPD
   ----------------------------------------------------------------------------
   Shyira iyi dosiye mu root, iruhande rwa cpd-module.html, cpd-teacher.html,
   cpd-admin.html, cpd-certificates.html na cpd-dashboard.html.

   Irimo:
     1. cpdImg()            -> amashusho yose avuye muri  pictures/cpd/  (GitHub)
     2. normalizeSettings() -> igenamiterere rya admin (signers, partners, policy)
     3. Quiz engine         -> buildAttempt() + gradeAttempt()
                               (kuvanga, pool, traps, critical, CBM, integrity)
     4. Lesson gate         -> autoMinSeconds()
     5. Leitner review      -> nextBox(), dueCards()
     6. Item analysis       -> analyzeItems()  (kuri mwarimu)
     7. Quality check       -> checkQuizQuality() (mwarimu mbere yo gutangaza)

   Nta Firebase Auth hano — ikoresha localStorage('userEmail') nk'uko
   architecture yanyu ibisaba. Ntabwo ihindura quiz-profile.
   ========================================================================== */

/* ---------------------------------------------------------------------------
   1. AMASHUSHO  (pictures/cpd/…)
   ---------------------------------------------------------------------------
   Muri Firestore/admin ushyiramo IZINA RYA DOSIYE gusa, urugero: "dr-aime.png"
   Page ihita ibikora:  pictures/cpd/dr-aime.png
   URL yuzuye (https://…) cyangwa data: cyangwa /path irakora uko iri.
--------------------------------------------------------------------------- */
export const IMG_BASE = 'pictures/cpd/';

export function cpdImg(v) {
  v = String(v || '').trim();
  if (!v) return '';
  if (/^(https?:)?\/\//i.test(v) || v.startsWith('data:') || v.startsWith('/') || v.startsWith('pictures/')) return v;
  return IMG_BASE + encodeURIComponent(v).replace(/%2F/g, '/');
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------------------------------------------------------------------------
   2. IGENAMITERERE  (cpd_settings/global)
--------------------------------------------------------------------------- */
export const DEFAULT_QUIZ_POLICY = {
  passingScore: 80,          // % ntarengwa yo gutsinda (admin ashobora kuyizamura)
  drawCount: 0,              // 0 = ibibazo byose; >0 = hitamo N mu bibazo byose (pool)
  shuffleQuestions: true,    // kuvanga ibibazo
  shuffleOptions: true,      // kuvanga ibisubizo (A,B,C,D)
  timeLimitMin: 0,           // 0 = nta gihe; >0 = iminota yose
  maxAttempts: 3,            // inshuro zemewe mbere yo gufungwa
  retryWaitMinutes: 10,      // gutegereza hagati y'inshuro (ugasubiramo amasomo)
  cooldownHours: 24,         // nyuma yo gukoresha inshuro zose
  confidenceMode: true,      // CBM: umunyeshuri avuga uko yizeye
  negativeMark: 0.25,        // igihano cy'igisubizo kibi (ku kibazo kimwe, ×weight)
  maxCriticalWrong: 0,       // ibibazo "critical" byemewe gukosa (0 = nta na kimwe)
  minSecondsPerQuestion: 6,  // munsi y'ibi ni "rushed" (gukeka guhuzagurika)
  maxTabSwitches: 6,         // inshuro zemewe zo kuva kuri page mu gihe cya quiz
  showAnswersAfterPass: true // nyuma yo gutsinda, erekana ibisubizo n'ibisobanuro
};

export const DEFAULT_SETTINGS = {
  directorName: '',
  directorTitle: 'CPD Director, Baho Health Hub',
  directorSignature: '',                       // izina rya dosiye muri pictures/cpd
  accreditation: { name: 'NCNM', role: 'Accreditation Body', logo: 'ncnm.png' },
  signers: [],      // [{id,name,title,image,active:true,showOn:'all'|'moduleIds'}]
  partners: [],     // [{id,name,logo,url,active:true}]
  validityYears: null,
  requireReview: true,         // module nshya zisaba kwemezwa na admin mbere yo gutangazwa
  defaultTeacherPerms: { canPublish: false, canDelete: true, maxModules: 20 },
  quizPolicy: { ...DEFAULT_QUIZ_POLICY },
  accent: '#d4af37'
};

export function normalizeSettings(d = {}) {
  const s = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  s.directorName = d.directorName || s.directorName;
  s.directorTitle = d.directorTitle || s.directorTitle;
  // compat: umurima wa kera ni directorSignatureUrl
  s.directorSignature = d.directorSignature || d.directorSignatureUrl || '';
  const a = d.accreditation || {};
  s.accreditation = {
    name: a.name || s.accreditation.name,
    role: a.role || s.accreditation.role,
    logo: a.logo || a.logoUrl || s.accreditation.logo
  };
  s.signers = Array.isArray(d.signers) ? d.signers.filter(x => x && x.name) : [];
  s.partners = Array.isArray(d.partners) ? d.partners.filter(x => x && (x.logo || x.name)) : [];
  s.validityYears = d.validityYears || null;
  s.requireReview = d.requireReview !== false;
  s.defaultTeacherPerms = { ...s.defaultTeacherPerms, ...(d.defaultTeacherPerms || {}) };
  s.quizPolicy = { ...DEFAULT_QUIZ_POLICY, ...(d.quizPolicy || {}) };
  s.accent = d.accent || s.accent;
  return s;
}

/** Politiki ya nyuma: global -> module (iy'umwarimu irarenga iy'admin, ariko ntishobora kujya munsi y'iminimum) */
export function resolvePolicy(globalPolicy = {}, modulePolicy = {}, moduleQuiz = {}) {
  const p = { ...DEFAULT_QUIZ_POLICY, ...globalPolicy };
  const m = { ...modulePolicy };
  if (moduleQuiz.passingScore) m.passingScore = moduleQuiz.passingScore;
  Object.keys(m).forEach(k => { if (m[k] !== undefined && m[k] !== null && m[k] !== '') p[k] = m[k]; });
  // Admin ashyiraho ntarengwa: mwarimu ntashobora kuyigabanya
  const floor = (globalPolicy.passingScore ?? DEFAULT_QUIZ_POLICY.passingScore);
  if (p.passingScore < floor) p.passingScore = floor;
  if (p.maxAttempts < 1) p.maxAttempts = 1;
  return p;
}

/* ---------------------------------------------------------------------------
   3. QUIZ ENGINE
   ---------------------------------------------------------------------------
   Question schema (inyuma-ihuza n'iya kera: question / options / correctIndex):
   {
     id?: 'q_xxx',
     type: 'single' | 'multi' | 'truefalse' | 'scenario',
     question: '…', scenario?: 'Inkuru y\'umurwayi…',
     options: ['…','…'],
     correctIndex: 0,            // single / truefalse / scenario
     correctIndexes: [0,2],      // multi
     weight: 1,                  // 1..3
     difficulty: 'easy'|'medium'|'hard',
     critical: false,            // ikibazo cy'umutekano w'umurwayi: gukosa = gutsindwa
     trap: false,                // "umutego": distractor yizewe (misconception)
     explanation: '…',
     lessonId: 'l123'            // isomo ryo gusubiramo iyo bakosheje
   }
--------------------------------------------------------------------------- */

/* PRNG ifite seed (kugira ngo ibisubizo biboneke kimwe mu gihe cy'igerageza) */
export function hash32(str) {
  let h = 2166136261 >>> 0;
  str = String(str);
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function newSeed(email = '', moduleId = '') {
  const buf = new Uint32Array(2);
  (self.crypto || window.crypto).getRandomValues(buf);
  return (hash32(email + moduleId + Date.now()) ^ buf[0] ^ buf[1]) >>> 0;
}

/** Hindura ikibazo cyo muri format ya kera/nshya ihinduke uko kimwe */
export function normQuestion(q, idx = 0) {
  const options = (q.options || []).map(o => String(o ?? ''));
  let type = q.type || 'single';
  if (type === 'truefalse' && options.length !== 2) q = { ...q, options: ['Ni ukuri (True)', 'Si ukuri (False)'] };
  const opts = type === 'truefalse' && options.length !== 2 ? ['Ni ukuri (True)', 'Si ukuri (False)'] : options;
  let correct = [];
  if (type === 'multi') correct = (q.correctIndexes || []).map(Number).filter(n => n >= 0 && n < opts.length);
  else correct = [Number.isInteger(q.correctIndex) ? q.correctIndex : 0];
  if (type === 'multi' && correct.length < 2) type = 'single'; // multi idafite ≥2 ihinduka single
  return {
    id: q.id || ('q' + idx),
    type,
    text: q.question || q.text || '',
    scenario: q.scenario || '',
    options: opts,
    correct: [...new Set(correct)].sort((a, b) => a - b),
    weight: Math.min(3, Math.max(1, Number(q.weight) || 1)),
    difficulty: q.difficulty || 'medium',
    critical: !!q.critical,
    trap: !!q.trap,
    explanation: q.explanation || '',
    lessonId: q.lessonId || ''
  };
}

/**
 * Kora igerageza rishya.
 * - Hitamo N mu bibazo byose (pool) — ibya "critical" bihora birimo.
 * - Bigabanye mu byoroshye/biringaniye/bikomeye kugira ngo hatabaho isaranganya ribi.
 * - Kuvanga ibibazo n'ibisubizo bishingiye kuri seed.
 * Isubiza  { seed, items:[{ qid, view:{…nta gisubizo…}, order:[origIndex…] }], startedAt }
 */
export function buildAttempt(quizQuestions, policy, seed) {
  const rnd = mulberry32(seed);
  const all = (quizQuestions || []).map(normQuestion).filter(q => q.text && q.options.length >= 2);
  let chosen = all;
  const n = Number(policy.drawCount) || 0;
  if (n > 0 && n < all.length) {
    const must = all.filter(q => q.critical);
    const rest = shuffle(all.filter(q => !q.critical), rnd);
    const need = Math.max(0, n - must.length);
    // intego: byibura 30% by'ibikomeye/traps niba bihari
    const hard = rest.filter(q => q.trap || q.difficulty === 'hard');
    const other = rest.filter(q => !(q.trap || q.difficulty === 'hard'));
    const wantHard = Math.min(hard.length, Math.ceil(need * 0.3));
    chosen = [...must, ...hard.slice(0, wantHard), ...other.slice(0, need - wantHard)];
    if (chosen.length < n) { // niba "other" idahagije, uzuza muri "hard" zisigaye
      const have = new Set(chosen.map(q => q.id));
      for (const q of rest) { if (chosen.length >= n) break; if (!have.has(q.id)) chosen.push(q); }
    }
  }
  if (policy.shuffleQuestions) chosen = shuffle(chosen, rnd);
  const items = chosen.map(q => {
    let order = q.options.map((_, i) => i);
    // "Zose zivuzwe/ntanimwe…" n'ibisa nabyo: ntibivange iyo habonetse amagambo nk'ayo
    const pinned = q.options.map(o => /^(all|none|zose|ntanimwe|nta na kimwe|byose)\b/i.test(o.trim()));
    if (policy.shuffleOptions && q.type !== 'truefalse' && !pinned.some(Boolean)) order = shuffle(order, rnd);
    else if (policy.shuffleOptions && q.type !== 'truefalse') {
      const free = order.filter(i => !pinned[i]);
      order = [...shuffle(free, rnd), ...order.filter(i => pinned[i])];
    }
    return {
      qid: q.id, order,
      view: { id: q.id, type: q.type, text: q.text, scenario: q.scenario, weight: q.weight, trap: false /* ntibyerekanwa */, options: order.map(i => q.options[i]) }
    };
  });
  return { seed, startedAt: Date.now(), items, total: items.length };
}

/**
 * Gukosora.
 * answers[i]     = umubare (single) | array y'imibare (multi)  — ni index MU BYERETSWE (ku nyuma yo kuvanga)
 * confidence[i]  = 1 (simbizi neza) | 2 (ndakeka) | 3 (nzi neza)
 * meta = { elapsedSec, tabSwitches }
 */
export function gradeAttempt(quizQuestions, attempt, answers, confidence, policy, meta = {}) {
  const bank = new Map((quizQuestions || []).map((q, i) => { const n = normQuestion(q, i); return [n.id, n]; }));
  let earned = 0, possible = 0, criticalWrong = 0;
  const detail = [];
  const weakLessons = new Map();

  attempt.items.forEach((it, i) => {
    const q = bank.get(it.qid);
    if (!q) return;
    const pickedView = Array.isArray(answers[i]) ? answers[i] : (answers[i] === undefined || answers[i] === null ? [] : [answers[i]]);
    const picked = pickedView.map(v => it.order[v]).filter(v => v !== undefined).sort((a, b) => a - b);
    const w = q.weight * (q.trap ? 1.5 : 1);
    possible += w;

    let frac = 0, exact = false;
    if (q.type === 'multi') {
      const right = picked.filter(p => q.correct.includes(p)).length;
      const wrong = picked.length - right;
      frac = Math.max(0, (right - wrong) / q.correct.length);
      exact = right === q.correct.length && wrong === 0;
    } else {
      exact = picked.length === 1 && q.correct.includes(picked[0]);
      frac = exact ? 1 : 0;
    }

    let pts = frac * w;
    const conf = confidence ? confidence[i] : 0;
    if (policy.confidenceMode && conf) {
      if (exact && conf === 1) pts = frac * w * 0.6;              // ukeka ariko wagize amahirwe: amanota make
      if (!exact && conf === 3) pts = -0.5 * w;                   // wizeye ariko wakosheje: igihano
    }
    if (!exact && picked.length && policy.negativeMark && !(policy.confidenceMode && conf === 3)) {
      pts -= (policy.negativeMark || 0) * w * (q.type === 'multi' ? 0.5 : 1);
    }
    earned += pts;

    if (q.critical && !exact) criticalWrong++;
    if (!exact && q.lessonId) weakLessons.set(q.lessonId, (weakLessons.get(q.lessonId) || 0) + 1);

    detail.push({
      qid: q.id, correct: exact, partial: frac, picked, confidence: conf || 0,
      critical: q.critical, trap: q.trap, difficulty: q.difficulty, lessonId: q.lessonId,
      explanation: q.explanation, correctIdx: q.correct, order: it.order, options: q.options, text: q.text
    });
  });

  earned = Math.max(0, earned);
  const percent = possible ? Math.round((earned / possible) * 100) : 0;
  const total = attempt.items.length;
  const minSec = Math.max(20, total * (policy.minSecondsPerQuestion || 6));
  const flags = [];
  if (meta.elapsedSec !== undefined && meta.elapsedSec < minSec) flags.push('rushed');
  if ((meta.tabSwitches || 0) > (policy.maxTabSwitches ?? 6)) flags.push('tab_switching');
  if (policy.timeLimitMin && meta.elapsedSec > policy.timeLimitMin * 60 + 15) flags.push('overtime');
  // Igisubizo kimwe gusa buri gihe (urugero "A" gusa): ikimenyetso cy'ubukeka
  const uniq = new Set(detail.map(d => (d.picked || []).join('-'))).size;
  if (total >= 8 && uniq <= 2) flags.push('pattern_answers');

  const hardFail = flags.includes('rushed') || flags.includes('tab_switching') || flags.includes('overtime') || flags.includes('pattern_answers');
  const passed = !hardFail && percent >= policy.passingScore && criticalWrong <= (policy.maxCriticalWrong || 0);
  const reasons = [];
  if (percent < policy.passingScore) reasons.push('score');
  if (criticalWrong > (policy.maxCriticalWrong || 0)) reasons.push('critical');
  flags.forEach(f => reasons.push(f));

  return {
    percent, passed, earned: Math.round(earned * 100) / 100, possible: Math.round(possible * 100) / 100,
    criticalWrong, flags, reasons, detail,
    weakLessonIds: [...weakLessons.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]),
    correctCount: detail.filter(d => d.correct).length, total
  };
}

/** Igihe cyo gutegereza mbere yo kongera kugerageza */
export function retryGate(enrollment, policy, now = Date.now()) {
  const attempts = enrollment?.attemptsUsed || 0;
  const lastAt = enrollment?.lastAttemptAtMs || 0;
  const lockedUntil = enrollment?.lockedUntilMs || 0;
  if (lockedUntil && now < lockedUntil) return { ok: false, reason: 'cooldown', untilMs: lockedUntil, attempts };
  if (attempts >= policy.maxAttempts) {
    const until = lastAt + policy.cooldownHours * 3600e3;
    if (now < until) return { ok: false, reason: 'cooldown', untilMs: until, attempts, exhausted: true };
    return { ok: true, attempts: 0, reset: true };   // cooldown yarangiye: inshuro zongera gutangira
  }
  const wait = lastAt + (policy.retryWaitMinutes || 0) * 60e3;
  if (attempts > 0 && now < wait) return { ok: false, reason: 'wait', untilMs: wait, attempts };
  return { ok: true, attempts };
}

export function fmtRemaining(ms) {
  ms = Math.max(0, ms);
  const h = Math.floor(ms / 3600e3), m = Math.floor((ms % 3600e3) / 60e3), s = Math.floor((ms % 60e3) / 1000);
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}:${String(s).padStart(2, '0')}`;
}

/* ---------------------------------------------------------------------------
   4. LESSON GATE  —  isomo ntirirangira ako kanya
--------------------------------------------------------------------------- */
export function autoMinSeconds(lesson) {
  if (!lesson) return 0;
  if (Number(lesson.minSeconds) > 0) return Number(lesson.minSeconds);
  const m = String(lesson.duration || '').match(/(\d+)/);
  const mins = m ? parseInt(m[1], 10) : 0;
  if (mins) return Math.min(600, Math.max(20, Math.round(mins * 60 * 0.4)));  // 40% y'igihe cyatanzwe, max 10 min
  const words = String(lesson.content || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  return Math.min(300, Math.max(15, Math.round(words / 200 * 60 * 0.6))); // ~200 ijambo/min ×60%
}

/* ---------------------------------------------------------------------------
   5. LEITNER — gusubiramo mu bihe bigenda byiyongera (spaced repetition)
   cards: [{ id, box:1..5, dueMs }]
--------------------------------------------------------------------------- */
const LEITNER_DAYS = [0, 1, 3, 7, 14, 30];
export function nextBox(card, correct, now = Date.now()) {
  const box = correct ? Math.min(5, (card.box || 1) + 1) : 1;
  return { ...card, box, dueMs: now + LEITNER_DAYS[box] * 86400e3, lastMs: now };
}
export function dueCards(cards, now = Date.now()) {
  return (cards || []).filter(c => (c.dueMs || 0) <= now).sort((a, b) => (a.box || 1) - (b.box || 1));
}

/* ---------------------------------------------------------------------------
   6. ITEM ANALYSIS (mwarimu)
   attempts: [{ percent, detail:[{qid,correct}] }]   (kuva muri cpd_attempts)
--------------------------------------------------------------------------- */
export function analyzeItems(attempts) {
  if (!attempts.length) return [];
  const sorted = attempts.slice().sort((a, b) => b.percent - a.percent);
  const k = Math.max(1, Math.round(sorted.length * 0.27));
  const top = sorted.slice(0, k), low = sorted.slice(-k);
  const stat = {};
  attempts.forEach(a => (a.detail || []).forEach(d => {
    const s = stat[d.qid] || (stat[d.qid] = { qid: d.qid, n: 0, right: 0, topRight: 0, lowRight: 0, topN: 0, lowN: 0, confWrong: 0, text: d.text });
    s.n++; if (d.correct) s.right++;
    if (!d.correct && d.confidence === 3) s.confWrong++;
  }));
  top.forEach(a => (a.detail || []).forEach(d => { const s = stat[d.qid]; if (s) { s.topN++; if (d.correct) s.topRight++; } }));
  low.forEach(a => (a.detail || []).forEach(d => { const s = stat[d.qid]; if (s) { s.lowN++; if (d.correct) s.lowRight++; } }));
  return Object.values(stat).map(s => {
    const p = s.right / s.n;
    const disc = (s.topN ? s.topRight / s.topN : 0) - (s.lowN ? s.lowRight / s.lowN : 0);
    let verdict = 'ok', note = 'Ikibazo cyiza.';
    if (s.n >= 5 && p > 0.92) { verdict = 'easy'; note = 'Cyoroshye cyane — abenshi barakibonye. Ongeraho ikibazo gikomeye/umutego.'; }
    else if (s.n >= 5 && p < 0.25) { verdict = 'hard'; note = 'Kibi cyane — reba niba igisubizo cyanditse neza cyangwa isomo ritaritaweho.'; }
    else if (s.n >= 8 && disc < 0.1) { verdict = 'weak'; note = 'Nticyerekana itandukaniro hagati y\'abakomeye n\'abadakomeye — gisubiremo.'; }
    if (s.confWrong / s.n > 0.4) { verdict = 'misconception'; note = 'Benshi barakosa bizeye — hari "misconception" ikwiye gusobanurwa mu isomo.'; }
    return { ...s, difficulty: Math.round(p * 100), discrimination: Math.round(disc * 100) / 100, verdict, note };
  }).sort((a, b) => a.difficulty - b.difficulty);
}

/* ---------------------------------------------------------------------------
   7. QUALITY CHECK  —  mwarimu mbere yo gutangaza
   Isubiza urutonde rw'ibibazo (errors zibuza gutangaza, warnings zirakwiriye gusuzumwa)
--------------------------------------------------------------------------- */
export function checkQuizQuality(questions, policy) {
  const errors = [], warnings = [];
  const qs = (questions || []).map(normQuestion);
  const need = Math.max(10, (policy.drawCount || 0) ? Math.ceil(policy.drawCount * 1.5) : 10);
  if (qs.length < 10) errors.push(`Ibibazo ni ${qs.length} — nibura 10 birasabwa kugira ngo isuzuma rigire ireme.`);
  if (policy.drawCount && qs.length < policy.drawCount * 1.3) warnings.push(`Pool ni nto: ugeze ibibazo ${qs.length} kandi buri gerageza rifata ${policy.drawCount}. Ongeraho kugeza ${need}+ kugira ngo ibibazo bidasa.`);
  const crit = qs.filter(q => q.critical).length, traps = qs.filter(q => q.trap).length, hard = qs.filter(q => q.difficulty === 'hard').length;
  if (crit === 0) warnings.push('Nta kibazo "critical" (umutekano w\'umurwayi) kirimo. Shyiramo nibura 2.');
  if (traps < Math.ceil(qs.length * 0.15)) warnings.push(`Imitego (trap) ni ${traps}. Shyiramo nibura 15% (${Math.ceil(qs.length * 0.15)}).`);
  if (hard < Math.ceil(qs.length * 0.2)) warnings.push(`Ibikomeye ni ${hard}. Shyiramo nibura 20%.`);
  const pos = {};
  qs.forEach((q, i) => {
    const label = `Ikibazo ${i + 1}`;
    if (!q.text.trim()) errors.push(`${label}: nta kibazo cyanditswe.`);
    if (q.options.some(o => !o.trim())) errors.push(`${label}: hari option ituzuye.`);
    if (new Set(q.options.map(o => o.trim().toLowerCase())).size !== q.options.length) errors.push(`${label}: hari ibisubizo bisa.`);
    if (q.type !== 'truefalse' && q.options.length < 4) warnings.push(`${label}: ibisubizo bigomba kuba nibura 4 (kugabanya amahirwe yo gukeka).`);
    if (q.type === 'multi' && q.correct.length < 2) errors.push(`${label}: "multi" igomba kugira ≥2 ibisubizo byukuri.`);
    if (!q.explanation.trim()) warnings.push(`${label}: nta gisobanuro. Banza usobanure impamvu igisubizo ari cyo.`);
    if (!q.lessonId) warnings.push(`${label}: ntihari isomo rihujwe (remediation).`);
    const longest = q.options.reduce((m, o, k) => (o.length > q.options[m].length ? k : m), 0);
    if (q.type === 'single' && q.options.length >= 4 && q.correct[0] === longest && q.options[longest].length > 1.6 * (q.options.reduce((s, o) => s + o.length, 0) / q.options.length)) warnings.push(`${label}: igisubizo cy'ukuri ni cyo kirekire cyane — abakeka bazakibona. Bringaniza uburebure.`);
    if (q.options.some(o => /^(all of the above|none of the above|zose zivuzwe|ntanimwe)/i.test(o.trim()))) warnings.push(`${label}: wirinde "zose/ntanimwe" — bifasha gukeka.`);
    if (q.type === 'single') pos[q.correct[0]] = (pos[q.correct[0]] || 0) + 1;
  });
  const single = qs.filter(q => q.type === 'single').length;
  Object.entries(pos).forEach(([k, v]) => {
    if (single >= 8 && v / single > 0.45) warnings.push(`Igisubizo cy'ukuri kiri ku mwanya ${String.fromCharCode(65 + Number(k))} mu bibazo ${Math.round(v / single * 100)}% — bivange (nubwo page ibivanga).`);
  });
  return { errors, warnings };
}

/** certificate number ikomeye (idashobora gukekwa) */
export function makeCertNumber() {
  const y = new Date().getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const buf = new Uint8Array(8);
  (self.crypto || window.crypto).getRandomValues(buf);
  const body = [...buf].map(b => alphabet[b % alphabet.length]).join('');
  return `BAHO-CPD-${y}-${body.slice(0, 4)}-${body.slice(4)}`;
}
