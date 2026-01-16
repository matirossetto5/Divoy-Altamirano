import React, { useState } from 'react';
import { User } from '../types';

interface UserManagementProps {
  currentUser: User | null;
  allUsers: User[];
  onUpdateRole: (userId: string, newRole: User['role']) => Promise<void>;
  onDeleteUser: (userId: string) => Promise<void>;
}

export const UserManagement: React.FC<UserManagementProps> = ({ currentUser, allUsers, onUpdateRole, onDeleteUser }) => {
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const handleRoleChange = async (userId: string, newRole: string) => {
    if (userId === currentUser?.id) {
      if (!window.confirm("Advertencia: Estás cambiando tu propio rol. Si te quitas permisos de admin, podrías perder acceso a esta sección. ¿Continuar?")) {
        return;
      }
    }
    
    setLoadingId(userId);
    try {
      await onUpdateRole(userId, newRole as User['role']);
    } catch (error) {
      console.error(error);
      alert("Error al actualizar el rol.");
    } finally {
      setLoadingId(null);
    }
  };

  const handleDelete = async (user: User) => {
    if (user.id === currentUser?.id) {
        alert("No puedes eliminar tu propio usuario.");
        return;
    }
    if (window.confirm(`¿Estás seguro de que deseas eliminar a "${user.name}" de la lista? \n\nNota: Esto borrará sus permisos y perfil en la base de datos, pero no elimina su cuenta de acceso (Google/Email). Si vuelve a iniciar sesión, aparecerá nuevamente.`)) {
        await onDeleteUser(user.id);
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-purple-100 text-purple-700 border-purple-200';
      case 'abogado': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'secretaria': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      default: return 'bg-slate-100 text-slate-600';
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <h2 className="text-xl font-bold text-slate-800 mb-2">Gestión de Equipo y Permisos</h2>
        <p className="text-slate-500 text-sm mb-6">
          Administra los roles de acceso para los usuarios registrados en la plataforma.
        </p>
        
        <div className="bg-amber-50 border border-amber-100 p-3 rounded-xl mb-6 flex items-start gap-3">
            <span className="text-amber-500 text-xl">💡</span>
            <p className="text-xs text-amber-800 pt-1">
                <span className="font-bold">Nota:</span> Los usuarios registrados solo aparecerán en esta lista 
                <span className="font-bold"> una vez que hayan iniciado sesión</span> en la aplicación al menos una vez.
            </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100">
                <th className="px-4 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Usuario</th>
                <th className="px-4 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Email</th>
                <th className="px-4 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Rol Actual</th>
                <th className="px-4 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {allUsers.map((user) => (
                <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-estudio-primary text-white flex items-center justify-center text-xs font-bold overflow-hidden">
                        {user.avatar ? (
                          <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                        ) : (
                          user.name.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div>
                          <span className="font-semibold text-slate-700 block">{user.name}</span>
                          {user.id === currentUser?.id && <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">Tú</span>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-sm text-slate-500">
                    {user.email || <span className="text-red-400 italic">Sin email</span>}
                  </td>
                  <td className="px-4 py-4">
                    <span className={`px-2 py-1 rounded-md text-xs font-bold border ${getRoleBadge(user.role)} uppercase`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2">
                        <div className="relative">
                        <select
                            value={user.role}
                            onChange={(e) => handleRoleChange(user.id, e.target.value)}
                            disabled={loadingId === user.id}
                            className={`appearance-none bg-white border border-slate-200 text-slate-700 py-1.5 pl-3 pr-8 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer hover:border-blue-400 transition-colors ${loadingId === user.id ? 'opacity-50' : ''}`}
                        >
                            <option value="admin">Administrador</option>
                            <option value="abogado">Abogado</option>
                            <option value="secretaria">Secretaria</option>
                        </select>
                        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-500">
                            {loadingId === user.id ? (
                            <div className="w-3 h-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                            ) : (
                            <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                            )}
                        </div>
                        </div>
                        
                        <button 
                            onClick={() => handleDelete(user)}
                            className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            title="Eliminar usuario de la lista"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      
      <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl">
         <h3 className="font-bold text-blue-800 text-sm mb-2">Guía de Roles:</h3>
         <ul className="text-sm text-blue-700 space-y-1 list-disc list-inside">
            <li><span className="font-bold">Administrador:</span> Acceso total (Dashboard Financiero, Gestión de Usuarios, Clientes, Honorarios).</li>
            <li><span className="font-bold">Abogado:</span> Acceso a Dashboard Financiero, Clientes y Honorarios.</li>
            <li><span className="font-bold">Secretaria:</span> Acceso limitado a Clientes y Honorarios (No ve totales financieros).</li>
         </ul>
      </div>
    </div>
  );
};