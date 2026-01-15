import { initializeApp } from "firebase/app";
import * as firebaseAuth from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// --- CONFIGURACIÓN ---
const firebaseConfig = {
  apiKey: "AIzaSyBLtW1rvLTVzs9fmSdT9REssoQG7qCWlss",
  authDomain: "divoyaltamirano-d6d61.firebaseapp.com",
  projectId: "divoyaltamirano-d6d61",
  storageBucket: "divoyaltamirano-d6d61.firebasestorage.app",
  messagingSenderId: "418493204950",
  appId: "1:418493204950:web:5ac3dffbbf1e2e2d357c77",
  measurementId: "G-BWTPFB45D1"
};

const app = initializeApp(firebaseConfig);
export const auth = firebaseAuth.getAuth(app);
export const db = getFirestore(app);
export default app;