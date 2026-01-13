
import firebase from "firebase/compat/app";
import "firebase/compat/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBLtW1rvLTVzs9fmSdT9REssoQG7qCWlss",
  authDomain: "divoyaltamirano-d6d61.firebaseapp.com",
  projectId: "divoyaltamirano-d6d61",
  storageBucket: "divoyaltamirano-d6d61.firebasestorage.app",
  messagingSenderId: "418493204950",
  appId: "1:418493204950:web:5ac3dffbbf1e2e2d357c77",
  measurementId: "G-BWTPFB45D1"
};

// Inicialización de Firebase con compatibilidad para Auth
const app = firebase.initializeApp(firebaseConfig);
export const auth = firebase.auth();
export const db = getFirestore(app);

export default app;
