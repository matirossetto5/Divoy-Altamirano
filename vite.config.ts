import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Cargar variables de entorno para que estén disponibles durante el build
  const env = loadEnv(mode, (process as any).cwd(), '');
  return {
    plugins: [react()],
    define: {
      // Reemplazo seguro de process.env.API_KEY por el valor real
      'process.env.API_KEY': JSON.stringify(env.API_KEY)
    }
  };
});