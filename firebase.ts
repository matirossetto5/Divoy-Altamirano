import { initializeApp } from "firebase/app";
import * as firebaseAuth from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// --- INSTRUCCIONES ---
// 1. Ve a la consola de Firebase: https://console.firebase.google.com/
// 2. Entra a "Configuración del proyecto" -> "General" -> "Tus apps".
// 3. Copia el objeto 'firebaseConfig' y reemplaza el siguiente bloque:

const firebaseConfig = {
  apiKey: "AIzaSyBLtW1rvLTVzs9fmSdT9REssoQG7qCWlss",
  authDomain: "divoyaltamirano-d6d61.firebaseapp.com",
  projectId: "divoyaltamirano-d6d61",
  storageBucket: "divoyaltamirano-d6d61.firebasestorage.app",
  messagingSenderId: "418493204950",
  appId: "1:418493204950:web:5ac3dffbbf1e2e2d357c77",
  measurementId: "G-BWTPFB45D1"
};

// Validación de seguridad para desarrollo
if (firebaseConfig.apiKey === "TU_API_KEY") {
  console.error("%c⚠️ ERROR CRÍTICO: Firebase no está configurado.", "color: red; font-size: 16px; font-weight: bold;");
  console.error("Edita el archivo 'firebase.ts' y pega tus credenciales reales de Firebase Console para que la app funcione.");
}

const app = initializeApp(firebaseConfig);
export const auth = firebaseAuth.getAuth(app);
export const db = getFirestore(app);
export default app;