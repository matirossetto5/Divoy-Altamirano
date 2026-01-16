
import React, { useState, useRef } from 'react';
import { User, ActivityLog } from '../types';

interface ProfileProps {
  user: User | null;
  onUpdate: (user: User) => Promise<void>;
  activityLogs?: ActivityLog[];
}

export const Profile: React.FC<ProfileProps> = ({ user, onUpdate, activityLogs = [] }) => {
  const [formData, setFormData] = useState<User>(user || { id: '', name: '', role: 'abogado' });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  // Determinar si el usuario actual puede editar roles (Solo Admins)
  const isAdmin = user?.role === 'admin';

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({ ...prev, avatar: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      await onUpdate(formData);
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3000);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const getActionIcon = (entity: string, action: string) => {
    if (entity === 'PAYMENT') return '💰';
    if (entity === 'CLIENT') return action === 'CREATE' ? '👤' : '✏️';
    if (entity === 'PROFILE') return '⚙️';
    return '📝';
  };

  const formatDate = (isoString: string) => {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('es-AR', {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
    }).format(date);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Columna Izquierda: Configuración de Perfil */}
      <div className="lg:col-span-2 space-y-8">
        <div className="bg-white rounded-3xl border border-slate-100 shadow-xl overflow-hidden">
          <div className="h-32 bg-estudio-dark relative">
            <div className="absolute -bottom-12 left-8 p-1 bg-white rounded-full shadow-lg">
              <div 
                className="w-24 h-24 bg-slate-200 rounded-full border-4 border-white overflow-hidden flex items-center justify-center relative group cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                {formData.avatar ? (
                  <img src={formData.avatar} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-3xl text-slate-400">👤</span>
                )}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold">
                  CAMBIAR
                </div>
              </div>
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*" 
                onChange={handleImageChange} 
              />
            </div>
          </div>

          <div className="pt-16 p-8">
            <div className="mb-8">
              <h2 className="text-2xl font-bold text-slate-900">Configuración de Perfil</h2>
              <p className="text-slate-500 text-sm">Administra tu información profesional.</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Nombre Completo</label>
                  <input 
                    type="text" 
                    required
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-estudio-dark outline-none transition-all font-medium"
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Rol / Cargo</label>
                  <select 
                    disabled={!isAdmin} // Solo los administradores pueden cambiar roles
                    className={`w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-estudio-dark outline-none transition-all font-medium ${!isAdmin ? 'opacity-60 cursor-not-allowed' : ''}`}
                    value={formData.role}
                    onChange={e => setFormData({ ...formData, role: e.target.value as any })}
                  >
                    <option value="admin">Administrador</option>
                    <option value="abogado">Abogado Senior</option>
                    <option value="secretaria">Secretaría / Administración</option>
                  </select>
                  {!isAdmin && <p className="text-[10px] text-red-400 mt-1">Solo administradores pueden cambiar roles.</p>}
                </div>
              </div>

              <div className="pt-4 flex items-center justify-between">
                <button 
                  disabled={loading}
                  type="submit"
                  className="bg-estudio-dark hover:bg-estudio-primary text-white font-bold px-8 py-3 rounded-xl transition-all shadow-lg shadow-slate-200 active:scale-95 flex items-center gap-2 disabled:opacity-50"
                >
                  {loading ? 'Guardando...' : '💾 Guardar Cambios'}
                </button>

                {isSaved && (
                  <div className="flex items-center gap-2 text-emerald-600 font-bold text-sm animate-in fade-in slide-in-from-right-4">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    ¡Perfil actualizado!
                  </div>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Columna Derecha: Registro de Auditoría */}
      <div className="lg:col-span-1">
        <div className="bg-white rounded-3xl border border-slate-100 shadow-xl overflow-hidden h-full max-h-[600px] flex flex-col">
          <div className="p-6 border-b border-slate-100 bg-slate-50">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <span>🕒</span> Actividad Reciente
            </h3>
            <p className="text-xs text-slate-500 mt-1">Registro de auditoría de tus acciones.</p>
          </div>
          <div className="overflow-y-auto p-4 flex-1 space-y-4 custom-scrollbar">
            {activityLogs.length > 0 ? (
              activityLogs.map((log) => (
                <div key={log.id} className="flex gap-3 relative pb-4 last:pb-0">
                  {/* Línea conectora */}
                  <div className="absolute left-[15px] top-8 bottom-0 w-0.5 bg-slate-100 last:hidden"></div>
                  
                  <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center flex-shrink-0 z-10 text-sm">
                    {getActionIcon(log.entity, log.action)}
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-slate-400 font-bold mb-0.5">{formatDate(log.timestamp)}</p>
                    <p className="text-sm font-medium text-slate-800 leading-tight">{log.description}</p>
                    <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded mt-1 inline-block ${
                      log.action === 'CREATE' ? 'bg-emerald-50 text-emerald-600' :
                      log.action === 'UPDATE' ? 'bg-blue-50 text-blue-600' :
                      'bg-slate-100 text-slate-500'
                    }`}>
                      {log.action} {log.entity}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-10 text-slate-400 text-sm italic">
                No hay actividad registrada aún.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};