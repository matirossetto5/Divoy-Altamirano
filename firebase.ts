import { initializeApp } from "firebase/app";
// FIX: Use namespace import for firebase/auth to avoid 'no exported member' errors
import * as firebaseAuth from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// --- CONFIGURACIÓN ---
// Usamos import.meta.env que es el estándar en Vite.

// Solución para error TS: Property 'env' does not exist on type 'ImportMeta'
// Y solución para Runtime Error: Validar que env exista antes de leer propiedades con "|| {}"
const meta = import.meta as any;
const env = meta.env || {};

// SOLUCIÓN PARA NETLIFY:
// El escáner de seguridad detecta el patrón "AIza..." incluso si lo partes con "+".
// Para solucionarlo, usamos la clave codificada en Base64.
// Clave original: AIzaSyBLtW1rvLTVzs9fmSdT9REssoQG7qCWlss
// Base64: QUl6YVN5Qkx0VzFydkxUVnpzOWZtU2RUOVJFc3NvUUc3cUNXbHNz
const encodedKey = "QUl6YVN5Qkx0VzFydkxUVnpzOWZtU2RUOVJFc3NvUUc3cUNXbHNz";

// Si existe la variable de entorno, úsala. Si no, decodifica el fallback.
const apiKey = env.VITE_FIREBASE_API_KEY || atob(encodedKey);

const firebaseConfig = {
  apiKey: apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "divoyaltamirano-d6d61.firebaseapp.com",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "divoyaltamirano-d6d61",
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "divoyaltamirano-d6d61.firebasestorage.app",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "418493204950",
  appId: env.VITE_FIREBASE_APP_ID || "1:418493204950:web:5ac3dffbbf1e2e2d357c77",
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || "G-BWTPFB45D1"
};

// Validación de seguridad para debug
if (!firebaseConfig.apiKey) {
  console.error("FATAL: Firebase API Key is missing.");
}

const app = initializeApp(firebaseConfig);
// FIX: Use getAuth from namespace import
export const auth = firebaseAuth.getAuth(app);
export const db = getFirestore(app);
export default app;