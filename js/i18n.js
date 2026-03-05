// js/i18n.js
// Modular i18n system for Baho Health Zone
// - Default: English ('en')
// - Supported: en, rw, fr
// - Priority: user profile > browser > 'en'

/**
 * Translation dictionary – grouped by page/section for easier maintenance
 */
const translations = {
  common: {
    en: {
      loading: "Loading...",
      errorGeneric: "Something went wrong. Please try again.",
      success: "Success!",
      save: "Save Changes",
      cancel: "Cancel",
      logout: "Sign Out",
      dashboard: "Dashboard",
      profile: "Profile"
    },
    rw: {
      loading: "Birimo gutegurwa...",
      errorGeneric: "Habaye ikibazo. Gerageza nanone.",
      success: "Byagenze neza!",
      save: "Bika impinduka",
      cancel: "Kurinda",
      logout: "Gusohoka",
      dashboard: "Ibiro by'ubuyobozi",
      profile: "Umwirondoro"
    },
    fr: {
      loading: "Chargement...",
      errorGeneric: "Une erreur s'est produite. Veuillez réessayer.",
      success: "Succès !",
      save: "Enregistrer",
      cancel: "Annuler",
      logout: "Se déconnecter",
      dashboard: "Tableau de bord",
      profile: "Profil"
    }
  },

  auth: {
    en: {
      welcome: "Welcome to Baho Health Zone",
      subtitle: "Your Health, Your Community – lessons, quizzes, mentors & jobs.",
      createAccount: "Create Your Account",
      signIn: "Sign In",
      newHere: "New to Baho Health Zone?",
      alreadyHave: "Already have an account?",
      continue: "Continue",
      google: "Continue with Google",
      fullName: "Your full name",
      preferredLang: "Preferred Language",
      role: "Your Role",
      email: "Your email",
      password: "Password",
      confirmPassword: "Confirm password",
      forgot: "Forgot password?",
      terms: "I agree to the <a href='terms.html' class='toggle-link'>Terms of Service</a> and <a href='privacy.html' class='toggle-link'>Privacy Policy</a>",
      passwordRules: {
        length: "At least 10 characters",
        upper: "One uppercase letter",
        number: "One number",
        special: "One special character (!@#$% etc.)"
      }
    },
    rw: {
      welcome: "Murakaza neza kuri Baho Health Zone",
      subtitle: "Ubuzima bwawe, umuryango wawe – amasomo, quiz, mentors n'akazi mu buzima.",
      createAccount: "Iyandikishe",
      signIn: "Injira",
      newHere: "Mushya kuri Baho Health Zone?",
      alreadyHave: "Ufite konti?",
      continue: "Komeza",
      google: "Komeza na Google",
      fullName: "Amazina yawe yose",
      preferredLang: "Ururimi rukundwa",
      role: "Uruhare rwawe",
      email: "Email yawe",
      password: "Ijambobanga",
      confirmPassword: "Subiramo ijambobanga",
      forgot: "Wibagiwe ijambobanga?",
      terms: "Ndemeza <a href='terms.html' class='toggle-link'>Amategeko y'ikoreshwa</a> na <a href='privacy.html' class='toggle-link'>Politiki y'ibanga</a>",
      passwordRules: {
        length: "Ijambo rigira ibice 10+",
        upper: "Inyuguti nkuru imwe",
        number: "Inomero imwe",
        special: "Ikimenyetso kimwe (!@#$% n'ibindi)"
      }
    },
    fr: {
      // ... (French translations – nshobora kuyongeramo niba ukeneye)
      welcome: "Bienvenue sur Baho Health Zone",
      // etc.
    }
  },

  // Add more sections as you build: dashboard, quiz, mentors, jobs, etc.
  dashboard: {
    en: { /* ... */ },
    rw: { /* ... */ },
    fr: { /* ... */ }
  }
};

/**
 * Get user's preferred language
 * @param {Object} db - Firestore instance
 * @param {Object} user - Firebase auth user (optional)
 * @returns {Promise<string>} 'en' | 'rw' | 'fr'
 */
export async function getUserLanguage(db, user = null) {
  // Priority 1: Saved in profile
  if (user) {
    try {
      const userRef = doc(db, "profiles", user.uid);
      const snap = await getDoc(userRef);
      if (snap.exists() && snap.data().lang) {
        const lang = snap.data().lang;
        if (['en', 'rw', 'fr'].includes(lang)) return lang;
      }
    } catch (err) {
      console.warn("Failed to get user lang from Firestore:", err);
    }
  }

  // Priority 2: Browser preference
  const browser = (navigator.language || navigator.userLanguage || 'en').toLowerCase();
  if (browser.startsWith('rw')) return 'rw';
  if (browser.startsWith('fr')) return 'fr';

  // Default
  return 'en';
}

/**
 * Apply translations to current page
 * @param {string} lang - 'en', 'rw', or 'fr'
 * @param {string} [section='auth'] - which part of translations to use
 */
export function applyTranslations(lang = 'en', section = 'auth') {
  const t = translations[section]?.[lang] || translations[section]?.en || {};
  const common = translations.common[lang] || translations.common.en;

  // Common elements (used on all pages)
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    if (t[key]) el.textContent = t[key];
    else if (common[key]) el.textContent = common[key];
  });

  // Auth-specific (if on auth page)
  if (section === 'auth') {
    document.getElementById('auth-title')?.textContent = t.welcome;
    document.getElementById('auth-subtitle')?.textContent = t.subtitle;

    // Placeholders
    document.getElementById('full-name')?.setAttribute('placeholder', t.fullName);
    document.getElementById('email')?.setAttribute('placeholder', t.email);
    document.getElementById('password')?.setAttribute('placeholder', t.password);
    document.getElementById('confirm-password')?.setAttribute('placeholder', t.confirmPassword);

    // Labels
    document.querySelector('label[for="preferred-lang"]')?.textContent = t.preferredLang;
    document.querySelector('label[for="user-role"]')?.textContent = t.role;

    // Terms
    const terms = document.querySelector('.form-check-label');
    if (terms) terms.innerHTML = t.terms;

    // Password rules
    const v = t.passwordRules || {};
    document.getElementById('v-length')?.querySelector('span')?.textContent = v.length || '';
    document.getElementById('v-upper')?.querySelector('span')?.textContent = v.upper || '';
    document.getElementById('v-number')?.querySelector('span')?.textContent = v.number || '';
    document.getElementById('v-special')?.querySelector('span')?.textContent = v.special || '';
  }

  // Add similar blocks for other sections (dashboard, etc.) when you create them
}

/**
 * Change user language and apply immediately
 * @param {Object} db
 * @param {Object} user
 * @param {string} newLang
 */
export async function changeLanguage(db, user, newLang) {
  if (!user || !['en', 'rw', 'fr'].includes(newLang)) return;

  try {
    await updateDoc(doc(db, "profiles", user.uid), { lang: newLang });
    applyTranslations(newLang); // Apply to current page
    // Optional: window.location.reload(); for full refresh
  } catch (err) {
    console.error("Failed to update language:", err);
  }
}
