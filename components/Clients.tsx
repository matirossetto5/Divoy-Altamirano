
import React, { useState } from 'react';
import { Client, Payment, Currency, Case } from '../types';

interface ClientsProps {
  clients: Client[];
  cases: Case[];
  payments: Payment[];
  onAddClient: (client: Client) => void;
  onUpdateClient: (client: Client) => void;
  onDeleteClient: (clientId: string) => void;
  onAddCase: (newCase: Case) => void;
  onUpdateCase: (updatedCase: Case) => void;
  onDeleteCase: (caseId: string) => void;
}

export const Clients: React.FC<ClientsProps> = ({ 
  clients, cases, payments, 
  onAddClient, onUpdateClient, onDeleteClient,
  onAddCase, onUpdateCase, onDeleteCase
}) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  
  const [clientForm, setClientForm] = useState({ 
    firstName: '', lastName: '', email: '', phone: '' 
  });

  const [showCaseForm, setShowCaseForm] = useState(false);
  const [editingCaseId, setEditingCaseId] = useState<string | null>(null);
  const [caseForm, setCaseForm] = useState({
    title: '', description: '', totalFees: '', currency: 'ARS' as Currency, status: 'ACTIVO' as 'ACTIVO' | 'CERRADO'
  });

  // --- GESTIÓN DE CLIENTES ---

  const handleCreateClient = (e: React.FormEvent) => {
    e.preventDefault();
    const newClient: Client = {
      ...clientForm,
      id: Math.random().toString(36).substr(2, 9),
      createdAt: new Date().toISOString()
    };
    onAddClient(newClient);
    setClientForm({ firstName: '', lastName: '', email: '', phone: '' });
    setShowAddModal(false);
  };

  const handleUpdateClient = (e: React.FormEvent) => {
    e.preventDefault();
    // Wrap en setTimeout para evitar bloqueo de UI
    setTimeout(() => {
        if (selectedClient && window.confirm(`¿Guardar cambios en datos personales de ${selectedClient.lastName}?`)) {
          onUpdateClient(selectedClient);
        }
    }, 50);
  };

  const confirmDeleteClient = (e: React.MouseEvent, id: string, name: string) => {
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();
    
    // Usamos setTimeout para asegurar que el evento de clic termine antes del alert
    setTimeout(() => {
        if (window.confirm(`⚠️ ADVERTENCIA ⚠️\n\n¿Eliminar a ${name}?\nSe borrarán también sus expedientes de la vista.`)) {
          if (selectedClient?.id === id) {
            setSelectedClient(null);
          }
          onDeleteClient(id);
        }
    }, 50);
  };

  // --- GESTIÓN DE CAUSAS (Expedientes) ---

  const handleSaveCase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) return;

    if (editingCaseId) {
      const originalCase = cases.find(c => c.id === editingCaseId);
      if (originalCase) {
        onUpdateCase({
          ...originalCase,
          title: caseForm.title,
          description: caseForm.description,
          totalFees: caseForm.totalFees ? parseFloat(caseForm.totalFees) : 0,
          currency: caseForm.currency,
          status: caseForm.status
        });
      }
    } else {
      const newCase: Case = {
        id: Math.random().toString(36).substr(2, 9),
        userId: '',
        clientId: selectedClient.id,
        title: caseForm.title,
        description: caseForm.description,
        totalFees: caseForm.totalFees ? parseFloat(caseForm.totalFees) : 0,
        currency: caseForm.currency,
        status: caseForm.status,
        createdAt: new Date().toISOString()
      };
      onAddCase(newCase);
    }
    resetCaseForm();
  };

  const startEditCase = (e: React.MouseEvent, c: Case) => {
    e.stopPropagation();
    setEditingCaseId(c.id);
    setCaseForm({
      title: c.title,
      description: c.description || '',
      totalFees: c.totalFees?.toString() || '',
      currency: c.currency,
      status: c.status as any
    });
    setShowCaseForm(true);
  };

  const confirmDeleteCase = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();
    setTimeout(() => {
        if(window.confirm('¿Borrar causa permanentemente?')) {
          onDeleteCase(id);
        }
    }, 50);
  };

  const resetCaseForm = () => {
    setCaseForm({ title: '', description: '', totalFees: '', currency: 'ARS', status: 'ACTIVO' });
    setEditingCaseId(null);
    setShowCaseForm(false);
  };

  const getClientCases = (clientId: string) => cases.filter(c => c.clientId === clientId);
  
  const getCaseBalance = (caseId: string, totalFees: number, currency: Currency) => {
    const paid = payments
      .filter(p => p.caseId === caseId && p.status === 'PAGADO')
      .reduce((sum, p) => sum + p.amount, 0);
    return { paid, pending: Math.max(0, totalFees - paid) };
  };

  const filteredClients = clients.filter(c => 
    c.firstName.toLowerCase().includes(searchTerm.toLowerCase()) || 
    c.lastName.toLowerCase().includes(searchTerm.toLowerCase())
  ).sort((a, b) => a.lastName.localeCompare(b.lastName));

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="relative flex-1 max-w-xs">
          <span className="absolute inset-y-0 left-3 flex items-center text-slate-400">
            <svg className="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          </span>
          <input 
            type="text" 
            placeholder="Buscar cliente..." 
            className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-estudio-primary"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <button onClick={() => setShowAddModal(true)} className="bg-estudio-dark hover:bg-estudio-primary text-white px-6 py-2 rounded-xl font-semibold transition-all shadow-lg active:scale-95 flex items-center gap-2">
          <svg className="w-5 h-5 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Nuevo Cliente
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-slate-50 border-b border-slate-100">
            <tr>
              <th className="px-6 py-4 text-sm font-semibold text-slate-600">Cliente</th>
              <th className="px-6 py-4 text-sm font-semibold text-slate-600">Contacto</th>
              <th className="px-6 py-4 text-sm font-semibold text-slate-600 text-center">Causas Activas</th>
              <th className="px-6 py-4 text-sm font-semibold text-slate-600">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {filteredClients.map(client => {
              const activeCases = getClientCases(client.id).filter(c => c.status === 'ACTIVO').length;
              return (
                <tr key={client.id} className="hover:bg-slate-50/50 group">
                  <td className="px-6 py-4">
                    <p className="font-bold text-slate-900 uppercase">{client.lastName}</p>
                    <p className="text-sm text-slate-600">{client.firstName}</p>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-xs text-slate-500">{client.email}</p>
                    <p className="text-xs text-slate-400 font-bold">{client.phone}</p>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${activeCases > 0 ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-500'}`}>
                      {activeCases} Expedientes
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2 items-center">
                      <button 
                        type="button" 
                        onClick={() => setSelectedClient(client)} 
                        className="bg-slate-100 hover:bg-estudio-dark hover:text-white text-slate-700 px-3 py-2 rounded-lg font-medium transition-all text-sm border border-slate-200"
                      >
                        Ver Ficha
                      </button>
                      <button 
                        type="button" 
                        onClick={(e) => confirmDeleteClient(e, client.id, client.lastName)}
                        className="bg-white hover:bg-red-50 text-red-500 hover:text-red-700 p-2 rounded-lg border border-red-200 hover:border-red-300 transition-all shadow-sm"
                        title="Eliminar Cliente"
                      >
                        <svg className="w-5 h-5 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* MODAL NUEVO CLIENTE */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in border border-slate-200">
            <div className="p-6 bg-estudio-dark text-white flex justify-between items-center">
              <h2 className="font-bold text-lg">Alta de Cliente</h2>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white text-2xl">&times;</button>
            </div>
            <form onSubmit={handleCreateClient} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <input required placeholder="Apellido" className="w-full px-4 py-2 border rounded-xl" value={clientForm.lastName} onChange={e => setClientForm({...clientForm, lastName: e.target.value})} />
                <input required placeholder="Nombre" className="w-full px-4 py-2 border rounded-xl" value={clientForm.firstName} onChange={e => setClientForm({...clientForm, firstName: e.target.value})} />
              </div>
              <input required type="email" placeholder="Email" className="w-full px-4 py-2 border rounded-xl" value={clientForm.email} onChange={e => setClientForm({...clientForm, email: e.target.value})} />
              <input required placeholder="Teléfono" className="w-full px-4 py-2 border rounded-xl" value={clientForm.phone} onChange={e => setClientForm({...clientForm, phone: e.target.value})} />
              <button type="submit" className="w-full bg-estudio-dark text-white font-bold py-3 rounded-xl hover:bg-estudio-primary shadow-lg">Crear Cliente</button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL FICHA CLIENTE */}
      {selectedClient && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-[60] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-4xl min-h-[500px] rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-slate-300">
            <div className="p-6 bg-estudio-dark text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-white/10 rounded-full flex items-center justify-center text-xl">👤</div>
                <div>
                  <h2 className="text-xl font-bold">{selectedClient.lastName}, {selectedClient.firstName}</h2>
                  <p className="text-xs text-blue-300 font-bold uppercase tracking-widest">Gestión de Expedientes</p>
                </div>
              </div>
              <button onClick={() => setSelectedClient(null)} className="text-slate-400 hover:text-white text-3xl">&times;</button>
            </div>

            <div className="flex-1 bg-slate-50 p-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* COLUMNA IZQUIERDA: DATOS PERSONALES */}
                <div className="space-y-6">
                  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                    <h3 className="font-bold text-estudio-dark mb-4 border-b pb-2">Datos Personales</h3>
                    <form onSubmit={handleUpdateClient} className="space-y-3">
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Apellido</label>
                        <input className="w-full px-3 py-2 border rounded-lg bg-slate-50 font-bold" value={selectedClient.lastName} onChange={e => setSelectedClient({...selectedClient, lastName: e.target.value})} />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Nombre</label>
                        <input className="w-full px-3 py-2 border rounded-lg bg-slate-50" value={selectedClient.firstName} onChange={e => setSelectedClient({...selectedClient, firstName: e.target.value})} />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Email</label>
                        <input className="w-full px-3 py-2 border rounded-lg bg-slate-50" value={selectedClient.email} onChange={e => setSelectedClient({...selectedClient, email: e.target.value})} />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Teléfono</label>
                        <input className="w-full px-3 py-2 border rounded-lg bg-slate-50" value={selectedClient.phone} onChange={e => setSelectedClient({...selectedClient, phone: e.target.value})} />
                      </div>
                      <button type="submit" className="w-full bg-slate-100 text-slate-600 font-bold py-2 rounded-lg hover:bg-estudio-dark hover:text-white transition-all text-xs">Guardar Datos</button>
                    </form>
                  </div>
                </div>

                {/* COLUMNA DERECHA: EXPEDIENTES */}
                <div className="lg:col-span-2 space-y-6">
                  <div className="flex justify-between items-center">
                    <h3 className="font-bold text-slate-700 text-lg">Expedientes / Causas</h3>
                    <button onClick={() => setShowCaseForm(true)} className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-bold shadow hover:bg-emerald-700 transition-all flex items-center gap-2">
                      <svg className="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                      Nueva Causa
                    </button>
                  </div>

                  {showCaseForm && (
                    <div className="bg-white p-4 rounded-xl border-2 border-emerald-100 shadow-sm animate-in slide-in-from-top-4">
                      <h4 className="font-bold text-emerald-800 mb-2 text-sm">{editingCaseId ? 'Editar Causa' : 'Nueva Causa'}</h4>
                      <form onSubmit={handleSaveCase} className="space-y-3">
                        <input required placeholder="Carátula / Título del Expediente" className="w-full px-3 py-2 border rounded-lg" value={caseForm.title} onChange={e => setCaseForm({...caseForm, title: e.target.value})} />
                        <textarea placeholder="Descripción o detalles..." className="w-full px-3 py-2 border rounded-lg text-sm" rows={2} value={caseForm.description} onChange={e => setCaseForm({...caseForm, description: e.target.value})} />
                        <div className="grid grid-cols-2 gap-3">
                           <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase">Honorarios Pactados</label>
                              <input type="number" step="0.01" className="w-full px-3 py-2 border rounded-lg" value={caseForm.totalFees} onChange={e => setCaseForm({...caseForm, totalFees: e.target.value})} />
                           </div>
                           <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase">Moneda</label>
                              <select className="w-full px-3 py-2 border rounded-lg" value={caseForm.currency} onChange={e => setCaseForm({...caseForm, currency: e.target.value as Currency})}>
                                <option value="ARS">ARS (Pesos)</option>
                                <option value="USD">USD (Dólares)</option>
                              </select>
                           </div>
                        </div>
                        <div className="flex gap-2 justify-end pt-2">
                          <button type="button" onClick={resetCaseForm} className="text-slate-500 text-xs font-bold px-3 hover:text-slate-800">Cancelar</button>
                          <button type="submit" className="bg-emerald-600 text-white px-4 py-1.5 rounded-lg text-xs font-bold shadow-sm hover:bg-emerald-700">Guardar</button>
                        </div>
                      </form>
                    </div>
                  )}

                  <div className="space-y-3">
                    {getClientCases(selectedClient.id).map(c => {
                      const balance = getCaseBalance(c.id, c.totalFees || 0, c.currency);
                      return (
                        <div key={c.id} className="bg-white rounded-xl border border-slate-200 hover:shadow-md transition-shadow overflow-hidden">
                          {/* Header Flex */}
                          <div className="bg-slate-50 p-3 border-b border-slate-100 flex justify-between items-start">
                             <div className="pr-4">
                                <h4 className="font-bold text-slate-800">{c.title}</h4>
                                <span className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${c.status === 'ACTIVO' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                                  {c.status}
                                </span>
                             </div>
                             
                             <div className="flex gap-1 shrink-0">
                                <button type="button" onClick={(e) => startEditCase(e, c)} className="p-2 bg-white text-blue-600 rounded-lg border border-slate-200 hover:bg-blue-600 hover:text-white hover:border-blue-600 transition-colors shadow-sm" title="Editar">
                                  <svg className="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                                </button>
                                <button type="button" onClick={(e) => confirmDeleteCase(e, c.id)} className="p-2 bg-white text-red-600 rounded-lg border border-slate-200 hover:bg-red-600 hover:text-white hover:border-red-600 transition-colors shadow-sm" title="Eliminar">
                                  <svg className="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                </button>
                             </div>
                          </div>
                          
                          <div className="p-4">
                            <p className="text-xs text-slate-500 mb-3 italic">{c.description || 'Sin descripción adicional.'}</p>
                            
                            <div className="flex items-center gap-4 pt-2 border-t border-slate-50">
                              <div className="flex-1">
                                <p className="text-[10px] text-slate-400 font-bold uppercase">Pactado</p>
                                <p className="font-bold text-slate-700">{c.currency} {c.totalFees?.toLocaleString()}</p>
                              </div>
                              <div className="flex-1">
                                <p className="text-[10px] text-slate-400 font-bold uppercase">Cobrado</p>
                                <p className="font-bold text-emerald-600">{c.currency} {balance.paid.toLocaleString()}</p>
                              </div>
                              <div className="flex-1">
                                <p className="text-[10px] text-slate-400 font-bold uppercase">Pendiente</p>
                                <p className="font-bold text-amber-600">{c.currency} {balance.pending.toLocaleString()}</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {getClientCases(selectedClient.id).length === 0 && (
                      <p className="text-center text-slate-400 text-sm py-8 italic border-2 border-dashed border-slate-200 rounded-xl">
                        Este cliente no tiene causas asignadas.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
