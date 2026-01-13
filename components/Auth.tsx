
import React, { useState } from 'react';
import { User } from '../types';
import { auth, db } from '../firebase';
import { doc, setDoc } from 'firebase/firestore';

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
  const [authCode, setAuthCode] = useState(''); // Nuevo estado para el código
  
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const translateError = (code: string) => {
    switch (code) {
      case 'auth/invalid-email': return 'El correo electrónico no es válido.';
      case 'auth/user-disabled': return 'Este usuario ha sido deshabilitado.';
      case 'auth/user-not-found': return 'No existe una cuenta registrada con este correo.';
      case 'auth/wrong-password': return 'La contraseña es incorrecta.';
      case 'auth/email-already-in-use': return 'Este correo ya está registrado.';
      case 'auth/weak-password': return 'La contraseña debe tener al menos 6 caracteres.';
      case 'auth/invalid-credential': return 'Credenciales inválidas. Verifica tus datos.';
      case 'auth/missing-email': return 'Por favor ingresa tu correo electrónico.';
      case 'auth/unauthorized-continue-uri': return 'El dominio no está autorizado en Firebase.';
      case 'custom/invalid-auth-code': return 'Código de autorización incorrecto. Acceso denegado.';
      default: return `Error del sistema (${code})`;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    const cleanEmail = email.trim();

    try {
      if (authMode === 'reset') {
        // Recuperar Contraseña
        if (!cleanEmail) throw { code: 'auth/missing-email' };
        
        await auth.sendPasswordResetEmail(cleanEmail);
        
        setSuccess('¡Listo! Revisa tu correo para restablecer tu contraseña.');
        setLoading(false);
        return; 
      }

      if (authMode === 'login') {
        // Iniciar Sesión
        await auth.signInWithEmailAndPassword(cleanEmail, password);
      } else {
        // Registro
        if (password.length < 6) throw { code: 'auth/weak-password' };
        if (password !== confirmPassword) throw { code: 'custom/passwords-dont-match' };
        if (name.trim().length < 2) throw { code: 'custom/invalid-name' };

        // --- VALIDACIÓN DE SEGURIDAD ---
        // En un entorno de producción, esto idealmente se validaría vía Cloud Functions
        // o contra una colección de 'invitaciones' en Firestore.
        // Por ahora, usamos una clave maestra para el estudio.
        if (authCode.trim() !== 'Penalistas2026') {
          throw { code: 'custom/invalid-auth-code' };
        }

        const userCredential = await auth.createUserWithEmailAndPassword(cleanEmail, password);
        
        if (userCredential.user) {
          await userCredential.user.updateProfile({
            displayName: name
          });

          await setDoc(doc(db, "users", userCredential.user.uid), {
            name: name,
            email: cleanEmail,
            role: 'abogado',
            createdAt: new Date().toISOString()
          });
        }
      }
    } catch (err: any) {
      const errCode = err?.code || 'unknown';
      console.error(`Auth Error [${errCode}]:`, err);
      
      let msg = 'Ocurrió un error inesperado.';

      if (err?.code) {
         if (err.code === 'custom/passwords-dont-match') {
             msg = 'Las contraseñas no coinciden.';
         } else if (err.code === 'custom/invalid-name') {
             msg = 'Por favor ingresa un nombre válido.';
         } else {
             msg = translateError(err.code);
         }
      } 
      else if (err?.message) msg = err.message;
      else if (typeof err === 'string') msg = err;

      setError(msg);
    } finally {
      if (authMode !== 'reset') {
        setLoading(false);
      }
    }
  };

  const switchMode = (mode: AuthMode) => {
    setAuthMode(mode);
    setError('');
    setSuccess('');
    setPassword('');
    setConfirmPassword('');
    setAuthCode('');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-estudio-dark p-6 overflow-hidden relative">
      <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-500 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-slate-500 rounded-full blur-[120px]"></div>
      </div>

      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden relative z-10 animate-in fade-in slide-in-from-bottom-8 duration-700">
        <div className="p-8 bg-estudio-dark border-b border-slate-800 text-center">
          <div className="mb-4 flex justify-center">
            <img 
              src="https://static.wixstatic.com/media/25baa1_df2d99c638bf413ca55e1263aad79b8a~mv2.png/v1/crop/x_289,y_839,w_1672,h_571/fill/w_228,h_77,al_c,q_85,usm_0.66_1.00_0.01,enc_avif,quality_auto/Divoy-Altamirano%20-%20Estudio%20Jur%C3%ADdico-21.png" 
              alt="Logo" className="h-12 object-contain"
            />
          </div>
          <h2 className="text-xl font-bold text-white">
            {authMode === 'login' ? 'Bienvenido' : 
             authMode === 'register' ? 'Registro Privado' : 
             'Recuperar Acceso'}
          </h2>
          <p className="text-blue-200 text-sm mt-1">
            {authMode === 'reset' 
              ? 'Ingresa tu email registrado' 
              : 'Gestión de Honorarios y Cobranzas'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-4">
          {error && (
            <div className="p-4 bg-red-50 border border-red-100 text-red-600 text-sm font-medium rounded-xl animate-shake">
              <div className="flex gap-2">
                <span>⚠️</span>
                <span>{error}</span>
              </div>
            </div>
          )}

          {success && (
            <div className="p-4 bg-emerald-50 border border-emerald-100 text-emerald-600 text-sm font-medium rounded-xl animate-pulse">
              <div className="flex gap-2">
                <span>✅</span>
                <span>{success}</span>
              </div>
            </div>
          )}

          {authMode === 'register' && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Nombre y Apellido</label>
                <input 
                  required type="text" 
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-estudio-dark outline-none transition-all"
                  value={name} onChange={e => setName(e.target.value)}
                />
              </div>
              <div className="bg-amber-50 p-4 rounded-xl border border-amber-100">
                 <label className="block text-[10px] font-bold text-amber-600 uppercase tracking-widest mb-1">Código de Autorización</label>
                 <input 
                  required type="text" placeholder="Código del Estudio"
                  className="w-full px-4 py-2 bg-white border border-amber-200 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none text-amber-900 font-bold tracking-widest text-center"
                  value={authCode} onChange={e => setAuthCode(e.target.value)}
                />
                <p className="text-[10px] text-amber-600 mt-2 leading-tight">
                  * Este es un sistema privado. Se requiere un código proporcionado por la administración para crear cuentas nuevas.
                </p>
              </div>
            </>
          )}

          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Correo Electrónico</label>
            <input 
              required type="email" 
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-estudio-dark outline-none transition-all"
              value={email} onChange={e => setEmail(e.target.value)}
            />
          </div>

          {authMode !== 'reset' && (
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">Contraseña</label>
                {authMode === 'login' && (
                  <button 
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="text-[10px] text-estudio-accent hover:text-estudio-primary font-bold uppercase tracking-wide"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                )}
              </div>
              <input 
                required type="password" 
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-estudio-dark outline-none transition-all"
                value={password} onChange={e => setPassword(e.target.value)}
              />
            </div>
          )}

          {authMode === 'register' && (
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Confirmar Contraseña</label>
              <input 
                required type="password" 
                className={`w-full px-4 py-3 bg-slate-50 border rounded-xl focus:bg-white focus:ring-2 outline-none transition-all ${
                  confirmPassword && password !== confirmPassword 
                    ? 'border-red-300 focus:ring-red-200' 
                    : 'border-slate-200 focus:ring-estudio-dark'
                }`}
                value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
              />
            </div>
          )}

          <button 
            disabled={loading || (success !== '' && authMode === 'reset')}
            type="submit" 
            className="w-full bg-estudio-dark hover:bg-estudio-primary text-white font-bold py-4 rounded-xl shadow-xl transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Procesando...' : 
             authMode === 'login' ? 'Ingresar al Sistema' : 
             authMode === 'register' ? 'Crear Cuenta Profesional' : 
             'Enviar Enlace de Recuperación'}
          </button>

          <div className="text-center mt-6 space-y-2">
            {authMode === 'login' && (
              <button 
                type="button"
                onClick={() => switchMode('register')}
                className="text-sm font-semibold text-slate-500 hover:text-estudio-accent transition-colors"
              >
                ¿No tienes cuenta? Regístrate aquí
              </button>
            )}

            {authMode === 'register' && (
              <button 
                type="button"
                onClick={() => switchMode('login')}
                className="text-sm font-semibold text-slate-500 hover:text-estudio-accent transition-colors"
              >
                ¿Ya tienes cuenta? Inicia sesión
              </button>
            )}

            {authMode === 'reset' && (
              <button 
                type="button"
                onClick={() => switchMode('login')}
                className="text-sm font-semibold text-slate-500 hover:text-estudio-accent transition-colors"
              >
                ← Volver al inicio de sesión
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
