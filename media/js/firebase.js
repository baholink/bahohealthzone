// js/firebase.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {
  getFirestore, doc, getDoc, getDocs, setDoc, updateDoc, addDoc,
  collection, query, where, orderBy, limit, serverTimestamp,
  runTransaction, increment
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// ⭐ SAME Firebase project as Baho Health Hub
const firebaseConfig = {
  apiKey: "AIzaSyCwr5RzFCCModyytJ1I_5C31NX_qoqp4Vk",
  authDomain: "bahohealthzone-6b910.firebaseapp.com",
  projectId: "bahohealthzone-6b910",
  storageBucket: "bahohealthzone-6b910.firebasestorage.app",
  messagingSenderId: "932152774042",
  appId: "1:932152774042:web:8b4bb34584d9b28dffbe23"
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// Collections
export const USERS_COL = "quiz-profile";
export const TASKS_COL = "media-tasks";
export const SUBS_COL  = "media-submissions";
export const ADS_COL   = "media-ads";
export const AD_VIEWS_COL = "media-ad-views";
export const CONFIG_DOC = "media-config";

// Re-export firestore helpers
export {
  doc, getDoc, getDocs, setDoc, updateDoc, addDoc,
  collection, query, where, orderBy, limit, serverTimestamp,
  runTransaction, increment
};
