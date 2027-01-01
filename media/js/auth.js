// media/js/auth.js
// ⭐ Seamless bridge: Health Hub ikoresha "userEmail", Media ikoresha "media_email"
import { db, USERS_COL, doc, getDoc, updateDoc, serverTimestamp } from './firebase.js';

/* ============================================================
   SESSION BRIDGE
   ============================================================ */

/**
 * Soma email ya user: gerageza "media_email" mbere,
 * niba itabonetse → soma "userEmail" (iya Health Hub) → migrate silently
 */
export const getUserEmail = () => {
  let email = localStorage.getItem('media_email');
  if (!email) {
    email = localStorage.getItem('userEmail');   // ⭐ Health Hub key
    if (email) {
      localStorage.setItem('media_email', email); // migrate
    }
  }
  return email;
};

/**
 * Bika email: bandika kuri keys ZOMBI (media_email + userEmail)
 * → niba user yinjiye kuri Media, ahita yinjira kuri Health Hub
 */
export const setUserEmail = (e) => {
  localStorage.setItem('media_email', e);
  localStorage.setItem('userEmail', e);   // ⭐ sync na Health Hub
};

/**
 * Siba session ya Media GUSA
 * ⚠️ NTUKURE "userEmail" — iyo ni iya Health Hub, ntukayikorere
 */
export const clearUser = () => {
  localStorage.removeItem('media_email');
};

/* ============================================================
   LOGIN
   ============================================================ */

/**
 * Login na email + accessCode (same credentials nka Baho Health Hub)
 * Niba ari first login kuri Media → auto-enable media profile + 5 welcome credits
 */
export async function loginWithAccessCode(email, code) {
  email = (email || '').trim().toLowerCase();
  code  = (code  || '').trim();

  if (!email || !code) throw new Error('Uzuza email na access code.');

  const snap = await getDoc(doc(db, USERS_COL, email));
  if (!snap.exists()) {
    throw new Error('Account ntibonetse. Iyandikishe kuri Baho Health Hub mbere.');
  }

  const data = snap.data();
  if (data.banned) throw new Error('Account yawe yahagaritswe.');

  // Verify access code (same field nka Health Hub)
  if (data.accessCode !== code) {
    throw new Error('Access code ntariyo cyangwa ntabwo ari yo.');
  }

  // ⭐ First login on Media → auto-enable media profile
  if (!data.media?.registered) {
    await updateDoc(doc(db, USERS_COL, email), {
      media: {
        registered: true,
        role: 'user',
        credits: 5,                  // welcome bonus
        reputation: 100,
        totalEarned: 5,
        totalSpent: 0,
        tasksCompleted: 0,
        adsViewed: 0,
        socialLinks: {
          youtube: '', tiktok: '', instagram: '', x: '', facebook: ''
        },
        lastDailyBonus: null,
        createdAt: serverTimestamp()
      }
    });
  }

  setUserEmail(email);
  return true;
}

/* ============================================================
   GUARD — koreshwa kuri buri page ya protected
   ============================================================ */

/**
 * Genzura niba user yinjiye kandi afite media profile.
 * Niba nta → redirect kuri index.html (login).
 * Niba ari → garuka { email, ...data }
 */
export async function requireLogin() {
  const email = getUserEmail();
  if (!email) {
    window.location.href = 'index.html';
    return null;
  }

  const snap = await getDoc(doc(db, USERS_COL, email));
  if (!snap.exists() || !snap.data().media?.registered) {
    clearUser();
    window.location.href = 'index.html';
    return null;
  }

  const data = snap.data();
  if (data.banned) {
    clearUser();
    window.location.href = 'index.html';
    return null;
  }

  return { email, ...data };
}

/* ============================================================
   LOGOUT — koreshwa kuri dashboard
   ============================================================ */

export function logout() {
  clearUser();
  window.location.href = 'index.html';
}
