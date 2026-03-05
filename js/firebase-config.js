// js/firebase-config.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
// import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";  // ← add later

const firebaseConfig = {
  apiKey: "AIzaSyCwr5RzFCCModyytJ1I_5C31NX_qoqp4Vk",
  authDomain: "bahohealthzone-6b910.firebaseapp.com",
  projectId: "bahohealthzone-6b910",
  storageBucket: "bahohealthzone-6b910.firebasestorage.app",
  messagingSenderId: "932152774042",
  appId: "1:932152774042:web:8b4bb34584d9b28dffbe23",
  measurementId: "G-E47GN9H5GJ"
};

const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
// const db   = getFirestore(app);  // uncomment when you need Firestore

export { auth };  // we'll export more later
