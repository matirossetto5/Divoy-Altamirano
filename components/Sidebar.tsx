import React from 'react';
import { User } from '../types';

interface SidebarProps {
  currentView: string;
  setView: (view: any) => void;
  user: User | null;
  onLogout?: () => void;
  onClearCache?: () => void;
  isOpen?: boolean;
  onClose?: () => void;
  isSuperAdmin?: boolean; // Nueva prop para controlar acceso especial
}

export const Sidebar: React.FC<SidebarProps> = ({ currentView, setView, user, onLogout, onClearCache, isOpen, onClose, isSuperAdmin }) => {
  // Definición del menú con permisos
  const menuItems = [
    { 
      id: 'dashboard', 
      label: 'Inicio', 
      icon: '🏠', 
      allowed: ['admin', 'abogado'] 
    },
    { 
      id: 'clients', 
      label: 'Clientes', 
      icon: '👥', 
      allowed: ['admin', 'abogado', 'secretaria'] 
    },
    { 
      id: 'payments', 
      label: 'Honorarios', 
      icon: '💰', 
      allowed: ['admin', 'abogado', 'secretaria'] 
    },
  ];

  // Filtrar ítems según el rol del usuario actual
  const userRole = user?.role || 'secretaria';
  const visibleItems = menuItems.filter(item => item.allowed.includes(userRole));

  const handleMenuClick = (viewId: string) => {
    setView(viewId);
    if (onClose) onClose();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-estudio-dark text-white transform transition-transform duration-300 ease-in-out border-r border-slate-800 ${isOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 shadow-2xl lg:shadow-none`}>
        <div className="p-6 h-full flex flex-col">
          {/* Mobile Close Button */}
          <div className="lg:hidden flex justify-end mb-2">
            <button onClick={onClose} className="p-2 text-slate-400 hover:text-white">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>

          <div className="mb-8 flex justify-center">
            <img 
              src="https://static.wixstatic.com/media/25baa1_df2d99c638bf413ca55e1263aad79b8a~mv2.png/v1/crop/x_289,y_839,w_1672,h_571/fill/w_228,h_77,al_c,q_85,usm_0.66_1.00_0.01,enc_avif,quality_auto/Divoy-Altamirano%20-%20Estudio%20Jur%C3%ADdico-21.png" 
              alt="Divoy-Altamirano Logo" 
              className="h-auto w-full object-contain filter brightness-110"
            />
          </div>

          <nav className="space-y-1 flex-1">
            {visibleItems.map((item) => (
              <button
                key={item.id}
                onClick={() => handleMenuClick(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                  currentView === item.id 
                  ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30 shadow-inner' 
                  : 'text-slate-400 hover:bg-slate-800/50 hover:text-white'
                }`}
              >
                <span className="text-lg">{item.icon}</span>
                <span className="font-medium">{item.label}</span>
              </button>
            ))}

            {/* Ítem Especial para Super Admins */}
            {isSuperAdmin && (
               <div className="pt-4 mt-4 border-t border-slate-800">
                  <p className="px-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Administración</p>
                  <button
                    onClick={() => handleMenuClick('users')}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                      currentView === 'users' 
                      ? 'bg-purple-600/20 text-purple-400 border border-purple-500/30 shadow-inner' 
                      : 'text-slate-400 hover:bg-slate-800/50 hover:text-white'
                    }`}
                  >
                    <span className="text-lg">🛡️</span>
                    <span className="font-medium">Equipo</span>
                  </button>
               </div>
            )}
          </nav>

          <div className="pt-6 border-t border-slate-800">
            <button 
              onClick={() => handleMenuClick('profile')}
              className={`w-full flex items-center gap-3 p-2 rounded-xl transition-all hover:bg-slate-700/50 group mb-2 ${currentView === 'profile' ? 'bg-slate-700/50 ring-1 ring-blue-500/50' : ''}`}
            >
              <div className="w-10 h-10 bg-slate-700 rounded-full flex items-center justify-center text-lg border border-slate-600 shadow-sm overflow-hidden flex-shrink-0">
                {user?.avatar ? (
                  <img src={user.avatar} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  '⚖️'
                )}
              </div>
              <div className="text-left overflow-hidden">
                <p className="text-xs font-semibold truncate group-hover:text-blue-400 transition-colors">{user?.name || 'Usuario'}</p>
                <p className="text-[9px] text-slate-500 uppercase tracking-widest font-bold">{user?.role || 'Abogado'}</p>
              </div>
            </button>
            
            {onClearCache && (
              <button 
                onClick={onClearCache}
                className="w-full flex items-center gap-3 px-4 py-2 text-slate-500 hover:text-blue-400 transition-colors text-xs font-bold uppercase"
              >
                <span>♻️</span> Recargar Sistema
              </button>
            )}

            <button 
              onClick={onLogout}
              className="w-full flex items-center gap-3 px-4 py-2 text-slate-500 hover:text-red-400 transition-colors text-xs font-bold uppercase"
            >
              <span>🚪</span> Cerrar Sesión
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};