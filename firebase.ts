import { initializeApp } from "firebase/app";
import * as firebaseAuth from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// --- CONFIGURACIÓN SEGURA ---
// Las credenciales ahora se cargan desde variables de entorno para evitar errores de seguridad en Netlify.
// Configura estas claves en tu archivo .env local y en el panel de Netlify.

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
  measurementId: process.env.VITE_FIREBASE_MEASUREMENT_ID
};

// Validación de configuración para facilitar el debug
if (!firebaseConfig.apiKey) {
  console.error("%c⚠️ ERROR CRÍTICO: Variables de entorno de Firebase no detectadas.", "color: red; font-size: 16px; font-weight: bold;");
  console.error("Asegúrate de agregar las variables que comienzan con VITE_FIREBASE_* en tu archivo .env o en la configuración de Netlify.");
}

const app = initializeApp(firebaseConfig);
export const auth = firebaseAuth.getAuth(app);
export const db = getFirestore(app);
export default app;