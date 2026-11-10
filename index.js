/* ============================================================================
   Baho CPD — Cloud Functions (server-side quiz)
   ----------------------------------------------------------------------------
   Impamvu: ibisubizo by'ukuri BIGUMA kuri server. Browser ntiyigera ibibona.
     • startQuizAttempt   -> itangira igerageza, ivanga, igabanya inshuro, isubiza ibibazo BITARI ibisubizo
     • submitQuizAttempt  -> ikosora kuri server, ikandika amanota, ikatanga certificate
     • saveQuizKeys       -> mwarimu/admin abika ibibazo n'ibisubizo (muri cpd_quiz_keys, bifunze)
     • getQuizKeys        -> mwarimu/admin asoma ibibazo bye kugira ngo abihindure
     • manageEnrollment   -> reset attempts / block / unblock (mwarimu wa module cyangwa admin)
     • getItemAnalysis    -> item analysis ya mwarimu (nta kugaragaza amazina y'abanyeshuri)

   Imiterere ya identity: abanyeshuri ntibafite Firebase Auth (architecture yanyu),
   bityo email itangwa na client ni "claim". Function igenzura ko email ihari muri
   quiz-profile, ko yemewe (approved), ko yanditse kuri module, n'ibindi. Ntabwo ihagije
   kurwanya umuntu uzi email y'undi — kubwo ibyo hakenewe OTP login (reba ibisobanuro).
   ========================================================================== */
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import {
  normalizeSettings, resolvePolicy, buildAttempt, gradeAttempt, retryGate,
  newSeed, makeCertNumber, analyzeItems, normQuestion
} from './cpd-engine.js';

initializeApp();
const db = getFirestore();

const OWNER_EMAIL = 'rupaaime@gmail.com';
const OPTS = { region: 'us-central1', cors: true, maxInstances: 20, timeoutSeconds: 60 };

/* ---------- helpers ---------- */
const norm = (e) => String(e || '').trim().toLowerCase();
function need(cond, code, msg) { if (!cond) throw new HttpsError(code, msg); }

async function getProfile(email) {
  need(email && email.includes('@'), 'invalid-argument', 'Email itariho.');
  const s = await db.doc(`quiz-profile/${email}`).get();
  need(s.exists, 'permission-denied', 'Konti ntibonetse.');
  return s.data();
}
function profileIsAdmin(email, p) {
  return email === OWNER_EMAIL || p.role === 'admin' || p.isSuperAdmin === true || p.isAdmin === true || p.adminRole === true || p.superAdmin === true;
}
async function getMember(email) {            // umunyamuryango wemewe (approved)
  const p = await getProfile(email);
  need(p.status === 'approved', 'permission-denied', 'Konti yawe ntiremezwa (status ≠ approved).');
  return p;
}
async function getModule(moduleId) {
  need(typeof moduleId === 'string' && moduleId, 'invalid-argument', 'moduleId irabura.');
  const s = await db.doc(`cpd_modules/${moduleId}`).get();
  need(s.exists, 'not-found', 'Module ntibonetse.');
  return { id: s.id, ...s.data() };
}
async function getManager(email, mod) {       // admin cyangwa mwarimu nyir'iyo module
  const p = await getProfile(email);
  const admin = profileIsAdmin(email, p);
  const owner = p.cpdProvider === true && p.cpdSuspended !== true && norm(mod.teacherEmail) === email;
  need(admin || owner, 'permission-denied', 'Nta burenganzira kuri iyi module.');
  return { admin, owner, profile: p };
}
async function loadSettings() {
  const s = await db.doc('cpd_settings/global').get();
  return normalizeSettings(s.exists ? s.data() : {});
}
async function loadQuestions(mod) {
  const k = await db.doc(`cpd_quiz_keys/${mod.id}`).get();
  if (k.exists && Array.isArray(k.data().questions) && k.data().questions.length) return k.data().questions;
  return Array.isArray(mod.quiz?.questions) ? mod.quiz.questions.filter(Boolean) : []; // legacy
}
const enrollId = (email, moduleId) => `${email}_${moduleId}`;

/* ============================================================================
   1) START
   ========================================================================== */
export const startQuizAttempt = onCall(OPTS, async (req) => {
  const email = norm(req.data?.email);
  const moduleId = req.data?.moduleId;
  const profile = await getMember(email);
  const mod = await getModule(moduleId);
  need(mod.status === 'published', 'failed-precondition', 'Module ntiratangazwa.');

  const eRef = db.doc(`cpd_enrollments/${enrollId(email, moduleId)}`);
  const settings = await loadSettings();
  const policy = resolvePolicy(settings.quizPolicy, mod.quiz?.policy || {}, { passingScore: mod.quiz?.passingScore || mod.passingScore });
  const questions = await loadQuestions(mod);
  need(questions.length >= 1, 'failed-precondition', 'Quiz ntiruzura. Vugana na mwarimu.');

  // Gufunga + kubara igerageza mu buryo bumwe (transaction)
  const seed = newSeed(email, moduleId);
  const attempt = buildAttempt(questions, policy, seed);
  need(attempt.items.length > 0, 'failed-precondition', 'Nta bibazo bikoreshwa.');
  const sessionRef = db.collection('cpd_attempt_sessions').doc();

  await db.runTransaction(async (tx) => {
    const es = await tx.get(eRef);
    need(es.exists, 'failed-precondition', 'Ntiwanditse kuri iyi module.');
    const e = es.data();
    need(e.blocked !== true, 'permission-denied', e.blockedReason || 'Kwinjira kwahagaritswe.');
    need(e.quizPassed !== true, 'already-exists', 'Wamaze gutsinda iyi quiz.');
    const done = new Set(e.completedLessons || []);
    const lessons = (mod.lessons || []).map((l, i) => l.id || ('l' + i));
    need(lessons.every((id) => done.has(id)), 'failed-precondition', 'Banza urangize amasomo yose.');

    const gate = retryGate(e, policy, Date.now());
    need(gate.ok, 'resource-exhausted', 'Tegereza mbere yo kongera kugerageza.');
    const used = (gate.reset ? 0 : (e.attemptsUsed || 0)) + 1;
    const upd = {
      attemptsUsed: used, lastAttemptAtMs: Date.now(), lastActivityAt: FieldValue.serverTimestamp(),
      lockedUntilMs: used >= policy.maxAttempts ? Date.now() + policy.cooldownHours * 3600e3 : 0,
      activeAttemptId: sessionRef.id
    };
    tx.update(eRef, upd);
    tx.set(sessionRef, {
      email, moduleId, startedAtMs: Date.now(), used: false, policy,
      attemptNo: used,
      items: attempt.items.map((i) => ({ qid: i.qid, order: i.order })),
      expiresAtMs: Date.now() + (policy.timeLimitMin ? policy.timeLimitMin * 60e3 + 120e3 : 4 * 3600e3),
      createdAt: FieldValue.serverTimestamp()
    });
  });

  return {
    attemptId: sessionRef.id,
    startedAtMs: Date.now(),
    items: attempt.items.map((i) => i.view),       // ⭐ nta gisubizo cy'ukuri kirimo
    policy: { timeLimitMin: policy.timeLimitMin, confidenceMode: policy.confidenceMode, passingScore: policy.passingScore, maxTabSwitches: policy.maxTabSwitches }
  };
});

/* ============================================================================
   2) SUBMIT
   ========================================================================== */
export const submitQuizAttempt = onCall(OPTS, async (req) => {
  const email = norm(req.data?.email);
  const attemptId = req.data?.attemptId;
  need(typeof attemptId === 'string' && attemptId, 'invalid-argument', 'attemptId irabura.');
  const profile = await getMember(email);

  const sRef = db.doc(`cpd_attempt_sessions/${attemptId}`);
  const sSnap = await sRef.get();
  need(sSnap.exists, 'not-found', 'Igerageza ntiribonetse.');
  const sess = sSnap.data();
  need(sess.email === email, 'permission-denied', 'Igerageza si iryawe.');
  need(sess.used !== true, 'already-exists', 'Iri gerageza ryamaze koherezwa.');

  // Funga session ako kanya (kwirinda kohereza kabiri)
  const locked = await db.runTransaction(async (tx) => {
    const s = await tx.get(sRef);
    if (s.data().used) return false;
    tx.update(sRef, { used: true, submittedAtMs: Date.now() });
    return true;
  });
  need(locked, 'already-exists', 'Iri gerageza ryamaze koherezwa.');

  const mod = await getModule(sess.moduleId);
  const questions = await loadQuestions(mod);
  const policy = sess.policy;
  const n = sess.items.length;
  const clean = (v) => Array.isArray(v) ? v.map(Number).filter((x) => Number.isInteger(x) && x >= 0 && x < 20) : (Number.isInteger(Number(v)) && v !== null && v !== undefined && v !== '' ? Number(v) : undefined);
  const rawAns = Array.isArray(req.data?.answers) ? req.data.answers.slice(0, n) : [];
  const answers = Array.from({ length: n }, (_, i) => clean(rawAns[i]));
  const conf = Array.isArray(req.data?.confidence) ? req.data.confidence.slice(0, n).map((c) => [1, 2, 3].includes(Number(c)) ? Number(c) : 0) : null;
  const tabSwitches = Math.max(0, Math.min(999, parseInt(req.data?.tabSwitches) || 0));
  const elapsedSec = Math.round((Date.now() - sess.startedAtMs) / 1000);   // ⭐ igihe gipimwa na server

  const res = gradeAttempt(questions, { items: sess.items }, answers, policy.confidenceMode ? conf : null, policy, { elapsedSec, tabSwitches });

  // 1) Log
  await db.collection('cpd_attempts').add({
    userEmail: email, userName: profile.name || email.split('@')[0],
    moduleId: mod.id, moduleTitle: mod.title || '', teacherEmail: mod.teacherEmail || '',
    attemptNo: sess.attemptNo || 1, percent: res.percent, passed: res.passed, criticalWrong: res.criticalWrong,
    flags: res.flags, reasons: res.reasons, elapsedSec, tabSwitches, total: res.total, correctCount: res.correctCount,
    detail: res.detail.map((d) => ({ qid: d.qid, correct: d.correct, confidence: d.confidence, lessonId: d.lessonId || '', critical: d.critical, trap: d.trap, text: String(d.text || '').slice(0, 140) })),
    createdAt: FieldValue.serverTimestamp()
  });

  // 2) Enrollment + certificate
  const eRef = db.doc(`cpd_enrollments/${enrollId(email, mod.id)}`);
  const eSnap = await eRef.get();
  const e = eSnap.data() || {};
  const upd = {
    quizScore: Math.max(e.quizScore || 0, res.percent),
    weakLessonIds: res.passed ? [] : res.weakLessonIds,
    lastActivityAt: FieldValue.serverTimestamp()
  };
  let certificateNumber = null, certId = e.certificateId || null;
  if (res.passed) {
    if (!certId) {
      certificateNumber = makeCertNumber();
      const cRef = await db.collection('cpd_certificates').add({
        userEmail: email, userName: profile.name || email.split('@')[0],
        moduleId: mod.id, moduleTitle: mod.title || '', moduleCategory: mod.category || '',
        teacherName: mod.teacherName || '', teacherEmail: mod.teacherEmail || '',
        score: res.percent, passingScore: policy.passingScore, attemptNo: sess.attemptNo || 1,
        integrity: 'clean', certificateNumber, revoked: false, issuedAt: FieldValue.serverTimestamp()
      });
      certId = cRef.id;
    } else {
      const c = await db.doc(`cpd_certificates/${certId}`).get();
      certificateNumber = c.exists ? c.data().certificateNumber : null;
    }
    Object.assign(upd, { quizPassed: true, certificateId: certId, progress: 100 });
  } else {
    const lessons = Math.max(1, (mod.lessons || []).length);
    upd.progress = Math.round(((e.completedLessons || []).length / lessons) * 80);
  }
  await eRef.update(upd);

  // 3) Igisubizo: ibisubizo byuzuye BYEREKANWA GUSA nyuma yo gutsinda
  const showAnswers = res.passed && policy.showAnswersAfterPass;
  return {
    percent: res.percent, passed: res.passed, reasons: res.reasons, flags: res.flags,
    criticalWrong: res.criticalWrong, weakLessonIds: res.passed ? [] : res.weakLessonIds,
    correctCount: res.correctCount, total: res.total, elapsedSec,
    certificateId: certId, certificateNumber,
    quizScore: upd.quizScore,
    detail: res.detail.map((d) => showAnswers
      ? { correct: d.correct, trap: d.trap, text: d.text, picked: d.picked, correctIdx: d.correctIdx, options: d.options, explanation: d.explanation }
      : { correct: d.correct, trap: d.trap })
  };
});

/* ============================================================================
   3) KEYS (mwarimu/admin)
   ========================================================================== */
export const saveQuizKeys = onCall({ ...OPTS, timeoutSeconds: 120 }, async (req) => {
  const email = norm(req.data?.email);
  const mod = await getModule(req.data?.moduleId);
  await getManager(email, mod);
  const list = Array.isArray(req.data?.questions) ? req.data.questions : [];
  need(list.length <= 400, 'invalid-argument', 'Ibibazo byinshi cyane (max 400).');
  const questions = list.map((q, i) => {
    const n = normQuestion(q, i);
    return {
      id: String(q.id || n.id).slice(0, 60), type: n.type,
      question: String(q.question || q.text || '').slice(0, 1200),
      scenario: String(q.scenario || '').slice(0, 2000),
      options: n.options.slice(0, 8).map((o) => o.slice(0, 600)),
      correctIndex: n.type === 'multi' ? (n.correct[0] ?? 0) : (n.correct[0] ?? 0),
      correctIndexes: n.type === 'multi' ? n.correct : [],
      weight: n.weight, difficulty: ['easy', 'medium', 'hard'].includes(q.difficulty) ? q.difficulty : 'medium',
      critical: !!q.critical, trap: !!q.trap,
      explanation: String(q.explanation || '').slice(0, 2000), lessonId: String(q.lessonId || '').slice(0, 60)
    };
  });
  await db.doc(`cpd_quiz_keys/${mod.id}`).set({ teacherEmail: mod.teacherEmail || email, questions, updatedAt: FieldValue.serverTimestamp(), updatedBy: email });
  // module doc: ibibazo ntibikibikwa hano (public), hasigara umubare gusa
  await db.doc(`cpd_modules/${mod.id}`).update({ 'quiz.questions': [], 'quiz.count': questions.length, updatedAt: FieldValue.serverTimestamp() });
  return { ok: true, count: questions.length };
});

export const getQuizKeys = onCall(OPTS, async (req) => {
  const email = norm(req.data?.email);
  const mod = await getModule(req.data?.moduleId);
  await getManager(email, mod);
  return { questions: await loadQuestions(mod) };
});

/* ============================================================================
   4) ENROLLMENT CONTROL
   ========================================================================== */
export const manageEnrollment = onCall(OPTS, async (req) => {
  const email = norm(req.data?.email);
  const eid = String(req.data?.enrollId || '');
  const action = req.data?.action;
  const eRef = db.doc(`cpd_enrollments/${eid}`);
  const es = await eRef.get();
  need(es.exists, 'not-found', 'Enrollment ntibonetse.');
  const mod = await getModule(es.data().moduleId);
  await getManager(email, mod);
  if (action === 'resetAttempts') await eRef.update({ attemptsUsed: 0, lockedUntilMs: 0, lastAttemptAtMs: 0 });
  else if (action === 'block') await eRef.update({ blocked: true, blockedReason: String(req.data?.reason || 'Teacher').slice(0, 200) });
  else if (action === 'unblock') await eRef.update({ blocked: false, blockedReason: '' });
  else throw new HttpsError('invalid-argument', 'Action itazwi.');
  return { ok: true };
});

/* ============================================================================
   5) ITEM ANALYSIS
   ========================================================================== */
export const getItemAnalysis = onCall(OPTS, async (req) => {
  const email = norm(req.data?.email);
  const mod = await getModule(req.data?.moduleId);
  await getManager(email, mod);
  const snap = await db.collection('cpd_attempts').where('moduleId', '==', mod.id).limit(2000).get();
  const attempts = snap.docs.map((d) => d.data());
  const stats = analyzeItems(attempts).map(({ qid, n, difficulty, discrimination, verdict, note, confWrong, text }) => ({ qid, n, difficulty, discrimination, verdict, note, confWrong, text }));
  return {
    attempts: attempts.length,
    average: attempts.length ? Math.round(attempts.reduce((s, a) => s + (a.percent || 0), 0) / attempts.length) : 0,
    passRate: attempts.length ? Math.round(attempts.filter((a) => a.passed).length / attempts.length * 100) : 0,
    stats
  };
});
