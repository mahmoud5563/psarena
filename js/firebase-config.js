// Firebase Configuration
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

// =================================================================================
// TODO: أدخل بيانات مشروعك على Firebase هنا
// =================================================================================
const firebaseConfig = {
    apiKey: "AIzaSyA1qPC-7y4WhHiOVjEz7ZTG9d46gHzuWHI",
    authDomain: "system-12494.firebaseapp.com",
    projectId: "system-12494",
    storageBucket: "system-12494.firebasestorage.app",
    messagingSenderId: "901458483580",
    appId: "1:901458483580:web:32047b0f1159236f1e2cf9",
    measurementId: "G-P4YQR0S34Z"
};
// =================================================================================

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Export for use in other modules
export { app, auth, db }; 