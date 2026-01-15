import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

// Polyfill para compatibilidad con librerías que esperan process.env (como Google GenAI)
// Esto conecta las variables de Vite (import.meta.env) con process.env
// @ts-ignore
const meta = import.meta as any;
// @ts-ignore
const env = meta.env || {};

// @ts-ignore
window.process = window.process || { env: {} };

// @ts-ignore
if (!window.process.env.API_KEY) {
    // Intentar mapear claves comunes de Vite a process.env.API_KEY
    // @ts-ignore
    window.process.env.API_KEY = env.VITE_API_KEY || env.VITE_GOOGLE_GENAI_API_KEY || env.API_KEY;
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("No se pudo encontrar el elemento raíz");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
    <App />
);