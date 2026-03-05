// js/auth.js
import { auth, db } from './firebase-config.js';  // assume firebase-config exports auth & db
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile,
  sendPasswordResetEmail,
  sendEmailVerification,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  doc, setDoc, updateDoc, getDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const provider = new GoogleAuthProvider();

// --------------------- Helper: show alert (using SweetAlert2) ---------------------
function showAlert(title, text, icon = 'info') {
  Swal.fire({ title, text, icon, confirmButtonColor: '#0062ff' });
}

// --------------------- Password Strength Check ---------------------
export function isStrongPassword(password) {
  return password.length >= 10 &&
         /[A-Z]/.test(password) &&
         /[0-9]/.test(password) &&
         /[!@#$%^&*(),.?":{}|<>]/.test(password);
}

// --------------------- Complete Auth & Profile Setup ---------------------
export async function completeAuth(user, extraData = {}) {
  const { fullName, selectedRole = "user", selectedLang = "en" } = extraData;

  try {
    const userRef = doc(db, "profiles", user.uid);
    const snap = await getDoc(userRef);
    const sid = "sid_" + Math.random().toString(36).substring(2, 14);

    const isProfessional = selectedRole !== "user" && selectedRole !== "";

    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        name: fullName || user.displayName || "Baho Member",
        email: user.email,
        photoURL: user.photoURL || null,
        role: "user",                    // default safe
        requestedRole: isProfessional ? selectedRole : null,
        status: isProfessional ? "pending" : "active",
        lang: selectedLang,
        createdAt: serverTimestamp(),
        lastSessionId: sid,
        lastLogin: serverTimestamp(),
        emailVerified: user.emailVerified || false
      });

      // Send verification email if not Google & not verified
      if (!user.providerData.some(p => p.providerId === 'google.com') && !user.emailVerified) {
        await sendEmailVerification(user);
        showAlert("Verification Sent", "Check your email (incl. spam) to verify your account.", "success");
      }
    } else {
      await updateDoc(userRef, {
        lastSessionId: sid,
        lastLogin: serverTimestamp(),
        emailVerified: user.emailVerified || false
      });
    }

    localStorage.setItem("active_sid", sid);

    // Verification gating logic
    if (!user.emailVerified) {
      const result = await Swal.fire({
        title: "Verify Email",
        text: "You need to verify your email to access full features.",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Resend Email",
        cancelButtonText: "Logout"
      });

      if (result.isConfirmed) {
        await sendEmailVerification(user);
        showAlert("Resent!", "New verification link sent.", "success");
      } else {
        await signOut(auth);
        return false;  // don't redirect
      }
      return false;  // stay on auth page until verified
    }

    // If verified → redirect to main app
    window.location.href = "index.html";
    return true;

  } catch (err) {
    console.error("Profile error:", err);
    showAlert("Error", "Could not complete setup. Try again.", "error");
    return false;
  }
}

// --------------------- Login ---------------------
export async function handleLogin(email, password) {
  if (!email || !password) {
    showAlert("Required", "Enter email and password", "warning");
    return;
  }

  try {
    const res = await signInWithEmailAndPassword(auth, email, password);
    await completeAuth(res.user);
  } catch (err) {
    let msg = "Authentication failed.";
    if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
      msg = "Incorrect email or password.";
    } else if (err.code === 'auth/invalid-email') {
      msg = "Invalid email format.";
    }
    showAlert("Login Error", msg, "error");
  }
}

// --------------------- Signup ---------------------
export async function handleSignup(email, password, fullName, selectedRole, selectedLang, confirmPassword, termsChecked) {
  if (!email || !password || !fullName || !selectedRole || !selectedLang) {
    showAlert("Required", "Fill all fields", "warning");
    return;
  }

  if (password !== confirmPassword) {
    showAlert("Error", "Passwords do not match", "error");
    return;
  }

  if (!termsChecked) {
    showAlert("Required", "Accept Terms & Privacy Policy", "warning");
    return;
  }

  if (!isStrongPassword(password)) {
    showAlert("Weak Password", "Use 10+ chars, uppercase, number, special char", "error");
    return;
  }

  try {
    const res = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(res.user, { displayName: fullName });
    await completeAuth(res.user, { fullName, selectedRole, selectedLang });
  } catch (err) {
    let msg = "Signup failed.";
    if (err.code === 'auth/email-already-in-use') msg = "Email already in use.";
    else if (err.code === 'auth/weak-password') msg = "Password too weak.";
    else if (err.code === 'auth/invalid-email') msg = "Invalid email.";
    showAlert("Signup Error", msg, "error");
  }
}

// --------------------- Google Sign-In ---------------------
export async function handleGoogleSignIn() {
  try {
    const res = await signInWithPopup(auth, provider);
    await completeAuth(res.user);
  } catch (err) {
    let msg = "Google sign-in failed.";
    if (err.code === 'auth/popup-closed-by-user') msg = "Sign-in cancelled.";
    showAlert("Error", msg, "error");
  }
}

// --------------------- Forgot Password ---------------------
export async function handleForgotPassword(email) {
  if (!email) {
    showAlert("Required", "Enter your email first", "info");
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    showAlert("Sent!", "Check your email for reset instructions (incl. spam).", "success");
  } catch (err) {
    let msg = err.message;
    if (err.code?.includes('user-not-found')) msg = "No account with this email.";
    showAlert("Error", msg, "error");
  }
}

// --------------------- Init Auth Listener (call this on every protected page) ---------------------
export function initAuthListener() {
  onAuthStateChanged(auth, async (user) => {
    if (user) {
      const userRef = doc(db, "profiles", user.uid);
      const snap = await getDoc(userRef);
      const profile = snap.exists() ? snap.data() : null;

      // If verified & active → allow access
      if (user.emailVerified && profile?.status !== "pending") {
        // User can stay / proceed
        console.log("Logged in & verified:", user.email);
      } else {
        // Redirect to auth or show verification message
        if (window.location.pathname !== '/auth.html') {
          window.location.href = "auth.html";
        }
      }
    } else {
      // Not logged in → public pages ok, protected → redirect to auth
      if (window.location.pathname !== '/auth.html' && window.location.pathname !== '/index.html') {
        window.location.href = "auth.html";
      }
    }
  });
}
