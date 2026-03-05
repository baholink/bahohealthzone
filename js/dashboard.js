// js/dashboard.js – Protected dashboard logic

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
// import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js"; // add later if needed

const firebaseConfig = {
    apiKey: "AIzaSyCwr5RzFCCModyytJ1I_5C31NX_qoqp4Vk",
    authDomain: "bahohealthzone-6b910.firebaseapp.com",
    projectId: "bahohealthzone-6b910",
    storageBucket: "bahohealthzone-6b910.appspot.com",
    messagingSenderId: "932152774042",
    appId: "1:932152774042:web:8b4bb34584d9b28dffbe23"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

onAuthStateChanged(auth, user => {
    if (!user) {
        window.location.href = "auth.html";
        return;
    }

    // Personalization
    const firstname = user.displayName?.split(' ')[0] || 'User';
    document.getElementById('user-firstname').textContent = firstname;

    const avatar = user.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(firstname)}&background=0062ff&color=fff`;
    document.getElementById('nav-avatar').src = avatar;

    // Placeholder stats (replace with real Firestore later)
    document.getElementById('quiz-progress').textContent = "68%";
    document.getElementById('lessons-completed').textContent = "21";
    document.getElementById('mentor-connections').textContent = "5";
    document.getElementById('job-applications').textContent = "3";
});
