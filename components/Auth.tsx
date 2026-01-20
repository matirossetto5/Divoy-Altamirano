import React, { useState } from 'react';
import { User } from '../types';
import { auth } from '../firebase';
// FIX: Use named imports from firebase/auth
import { 
  sendPasswordResetEmail, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  updateProfile 
} from 'firebase/auth';

interface AuthProps {
  onLogin: (user: User) => void;
}

type AuthMode = 'login' | 'register' | 'reset';

export const Auth: React.FC<AuthProps> = ({ onLogin }) => {
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [authCode, setAuthCode] = useState('');
  
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      if (authMode === 'reset') {
        if (!email) throw new Error("Ingresa tu email.");
        // FIX: Use named function sendPasswordResetEmail
        await sendPasswordResetEmail(auth, email);
        setSuccess('Se ha enviado un correo para restablecer tu contraseña.');
      } else if (authMode === 'login') {
        if (!email || !password) throw new Error("Credenciales incompletas.");
        // FIX: Use named function signInWithEmailAndPassword
        await signInWithEmailAndPassword(auth, email, password);
        // onLogin se maneja automáticamente en App.tsx vía onAuthStateChanged
      } else {
        // REGISTRO
        if (password !== confirmPassword) throw new Error("Las contraseñas no coinciden");
        if (authCode.trim() !== 'Penalistas2026') throw new Error("Código de estudio inválido");
        
        // FIX: Use named function createUserWithEmailAndPassword
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        // FIX: Use named function updateProfile
        await updateProfile(userCredential.user, {
            displayName: name || 'Abogado'
        });
      }
    } catch (err: any) {
      console.error(err);
      let msg = 'Error en la autenticación';
      if (err.code === 'auth/invalid-credential') msg = 'Credenciales incorrectas.';
      if (err.code === 'auth/email-already-in-use') msg = 'El correo ya está registrado.';
      if (err.code === 'auth/weak-password') msg = 'La contraseña es muy débil.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-estudio-dark p-6">
      <div className="mb-8">
        <img 
            src="https://static.wixstatic.com/media/25baa1_df2d99c638bf413ca55e1263aad79b8a~mv2.png/v1/crop/x_289,y_839,w_1672,h_571/fill/w_228,h_77,al_c,q_85,usm_0.66_1.00_0.01,enc_avif,quality_auto/Divoy-Altamirano%20-%20Estudio%20Jur%C3%ADdico-21.png" 
            alt="Divoy-Altamirano Logo" 
            className="h-20 object-contain filter brightness-110"
        />
      </div>
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden p-8">
        <div className="text-center mb-8">
          <h2 className="text-2xl font-bold text-slate-800">
            {authMode === 'login' ? 'Bienvenido' : authMode === 'register' ? 'Nuevo Acceso' : 'Recuperar'}
          </h2>
          <p className="text-xs text-slate-400 mt-2">Sistema de Gestión de Honorarios</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <div className="p-3 bg-red-50 text-red-600 rounded-xl text-sm border border-red-100">{error}</div>}
          {success && <div className="p-3 bg-green-50 text-green-600 rounded-xl text-sm border border-green-100">{success}</div>}
          
          {authMode === 'register' && (
            <>
              <input required placeholder="Nombre Completo" className="w-full px-4 py-3 border rounded-xl outline-none focus:ring-2 focus:ring-estudio-primary/20" value={name} onChange={e => setName(e.target.value)} />
              <input required placeholder="Código del Estudio" className="w-full px-4 py-3 border border-amber-200 bg-amber-50 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20" value={authCode} onChange={e => setAuthCode(e.target.value)} />
            </>
          )}
          
          <input required type="email" placeholder="Correo Electrónico" className="w-full px-4 py-3 border rounded-xl outline-none focus:ring-2 focus:ring-estudio-primary/20" value={email} onChange={e => setEmail(e.target.value)} />
          
          {authMode !== 'reset' && (
            <input required type="password" placeholder="Contraseña" className="w-full px-4 py-3 border rounded-xl outline-none focus:ring-2 focus:ring-estudio-primary/20" value={password} onChange={e => setPassword(e.target.value)} />
          )}
          
          {authMode === 'register' && (
            <input required type="password" placeholder="Confirmar Contraseña" className="w-full px-4 py-3 border rounded-xl outline-none focus:ring-2 focus:ring-estudio-primary/20" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
          )}

          <button disabled={loading} className="w-full bg-estudio-dark text-white font-bold py-4 rounded-xl shadow-lg hover:bg-slate-800 disabled:opacity-50 transition-all active:scale-95">
            {loading ? 'Procesando...' : authMode === 'login' ? 'Entrar' : authMode === 'register' ? 'Registrarse' : 'Enviar Correo'}
          </button>

          <div className="text-center pt-4 flex flex-col gap-2">
            <button type="button" onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setError(''); setSuccess(''); }} className="text-sm text-blue-600 font-semibold hover:underline">
              {authMode === 'login' ? '¿No tienes cuenta? Regístrate' : '¿Ya tienes cuenta? Ingresa'}
            </button>
            {authMode === 'login' && (
                <button type="button" onClick={() => { setAuthMode('reset'); setError(''); setSuccess(''); }} className="text-xs text-slate-400 hover:text-slate-600">
                    Olvidé mi contraseña
                </button>
            )}
            {authMode === 'reset' && (
                <button type="button" onClick={() => { setAuthMode('login'); setError(''); setSuccess(''); }} className="text-xs text-slate-400 hover:text-slate-600">
                    Volver al inicio
                </button>
            )}
          </div>
        </form>
      </div>

      {/* Footer */}
      <div className="mt-8 text-center px-4">
        <p className="text-xs text-slate-500">
          © 2026 Divoy-Altamirano Estudio Jurídico. Todos los derechos reservados. | Desarrollado por <span className="font-bold text-slate-400">INGROMA</span>
        </p>
      </div>
    </div>
  );
};