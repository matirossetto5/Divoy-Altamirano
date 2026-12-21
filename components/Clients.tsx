import React, { useState, useRef, useEffect } from 'react';
import { Client, Payment, Currency, Case, Location } from '../types';
import { digitsToNumber, numberToDigits } from '../utils/currency';
import { formatDate } from '../utils/date';
import CurrencyInput from './CurrencyInput';
import PaymentFormModal from './PaymentFormModal';
import PaymentDeleteModal from './PaymentDeleteModal';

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
  onAddPayment: (payment: Payment) => void;
  onUpdatePayment: (payment: Payment) => void;
  onDeletePayment: (paymentId: string) => void;
}

const toTitleCase = (str: string) =>
  str.trim().toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

const formatAmount = (amount: number) =>
  amount.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const Clients: React.FC<ClientsProps> = ({
  clients, cases, payments,
  onAddClient, onUpdateClient, onDeleteClient,
  onAddCase, onUpdateCase, onDeleteCase,
  onAddPayment, onUpdatePayment, onDeletePayment
}) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [locationFilter, setLocationFilter] = useState<'ALL' | 'PICO' | 'BA'>('ALL');
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [clientToDelete, setClientToDelete] = useState<Client | null>(null);
  const [editingClientId, setEditingClientId] = useState<string | null>(null);

  const [clientForm, setClientForm] = useState({ firstName: '', lastName: '', email: '', phone: '' });

  const [showCaseForm, setShowCaseForm] = useState(false);
  const [editingCaseId, setEditingCaseId] = useState<string | null>(null);
  const [expandedCaseId, setExpandedCaseId] = useState<string | null>(null);
  const [caseForm, setCaseForm] = useState({
    title: '', description: '', totalFees: '', currency: 'ARS' as Currency, status: 'ACTIVO' as 'ACTIVO' | 'CERRADO', location: 'PICO' as Location
  });
  const caseFormRef = useRef<HTMLFormElement>(null);

  // Cobros desde la ficha del cliente
  const [paymentModal, setPaymentModal] = useState<{ payment: Payment | null; caseId?: string } | null>(null);
  const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null);

  // Al abrir el formulario de causa (nueva o edición), llevarlo a la vista
  useEffect(() => {
    if (showCaseForm) caseFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [showCaseForm, editingCaseId]);

  const startEditCase = (c: Case) => {
    setEditingCaseId(c.id);
    setCaseForm({ title: c.title, description: c.description || '', totalFees: numberToDigits(c.totalFees), currency: c.currency, status: (c.status === 'CERRADO' ? 'CERRADO' : 'ACTIVO'), location: c.location || 'PICO' });
    setShowCaseForm(true);
  };

  const openNewPayment = (caseId?: string) => {
    // Si no se eligió causa y el cliente tiene una sola activa, preseleccionarla
    if (!caseId && selectedClient) {
      const active = cases.filter(c => c.clientId === selectedClient.id && c.status === 'ACTIVO');
      if (active.length === 1) caseId = active[0].id;
    }
    setPaymentModal({ payment: null, caseId });
  };
  const openEditPayment = (p: Payment) => setPaymentModal({ payment: p });

  const handleSavePayment = (payment: Payment, isEdit: boolean) => {
    isEdit ? onUpdatePayment(payment) : onAddPayment(payment);
  };

  const closeFicha = () => {
    setSelectedClient(null);
    setExpandedCaseId(null);
    resetCaseForm();
  };

  const handleCreateOrUpdateClient = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedForm = {
      ...clientForm,
      firstName: toTitleCase(clientForm.firstName),
      lastName: toTitleCase(clientForm.lastName),
    };
    if (editingClientId) {
      const originalClient = clients.find(c => c.id === editingClientId);
      if (originalClient) {
        onUpdateClient({ ...originalClient, ...normalizedForm });
      }
    } else {
      onAddClient({ ...normalizedForm, id: '', createdAt: new Date().toISOString() });
    }
    closeModal();
  };

  const openCreateModal = () => {
    setClientForm({ firstName: '', lastName: '', email: '', phone: '' });
    setEditingClientId(null);
    setShowAddModal(true);
  };

  const openEditModal = (client: Client, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setClientForm({ 
      firstName: client.firstName, 
      lastName: client.lastName, 
      email: client.email, 
      phone: client.phone 
    });
    setEditingClientId(client.id);
    setShowAddModal(true);
  };

  const closeModal = () => {
    setShowAddModal(false);
    setEditingClientId(null);
    setClientForm({ firstName: '', lastName: '', email: '', phone: '' });
  };

  const handleDeleteClient = () => {
    if (clientToDelete) {
      if (selectedClient?.id === clientToDelete.id) setSelectedClient(null);
      onDeleteClient(clientToDelete.id);
      setClientToDelete(null);
    }
  };

  const handleSaveCase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) return;
    const caseData: Case = {
      id: editingCaseId || '',
      userId: '',
      clientId: selectedClient.id,
      title: caseForm.title,
      description: caseForm.description,
      totalFees: digitsToNumber(caseForm.totalFees),
      currency: caseForm.currency,
      status: caseForm.status,
      location: caseForm.location,
      createdAt: (editingCaseId && cases.find(c => c.id === editingCaseId)?.createdAt) || new Date().toISOString()
    };
    editingCaseId ? onUpdateCase(caseData) : onAddCase(caseData);
    resetCaseForm();
  };

  const resetCaseForm = () => {
    setCaseForm({ title: '', description: '', totalFees: '', currency: 'ARS', status: 'ACTIVO', location: 'PICO' });
    setEditingCaseId(null);
    setShowCaseForm(false);
  };

  const filteredClients = clients.filter(c => {
    const nameMatch = `${c.firstName} ${c.lastName}`.toLowerCase().includes(searchTerm.toLowerCase());
    if (!nameMatch) return false;
    if (locationFilter === 'ALL') return true;
    return cases.some(ca => ca.clientId === c.id && ca.location === locationFilter);
  }).sort((a, b) => a.lastName.localeCompare(b.lastName));

  // Cálculos para el modal de eliminación
  const statsToDelete = clientToDelete ? {
    cases: cases.filter(c => c.clientId === clientToDelete.id).length,
    payments: payments.filter(p => p.clientId === clientToDelete.id).length
  } : { cases: 0, payments: 0 };

  return (
    <div className="space-y-6">
      {/* Search, Location Filter and Add Button */}
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <input
          placeholder="Buscar por nombre o apellido..."
          className="flex-1 w-full sm:max-w-xs px-4 py-3 sm:py-2 bg-white border rounded-xl focus:outline-none focus:ring-2 focus:ring-estudio-primary/20 text-base shadow-sm"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <button onClick={openCreateModal} className="w-full sm:w-auto bg-estudio-dark hover:bg-estudio-primary transition-colors text-white px-6 py-3 sm:py-2 rounded-xl font-bold shadow-lg flex items-center justify-center gap-2 active:scale-95">
          <span>+</span> Nuevo Cliente
        </button>
      </div>

      {/* Location Filter Tabs */}
      <div className="flex gap-2">
        {(['ALL', 'PICO', 'BA'] as const).map(loc => (
          <button
            key={loc}
            onClick={() => setLocationFilter(loc)}
            className={`px-4 py-2 rounded-xl text-sm font-bold border transition-colors ${
              locationFilter === loc
                ? loc === 'BA'
                  ? 'bg-purple-600 text-white border-purple-600 shadow'
                  : loc === 'PICO'
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow'
                  : 'bg-estudio-dark text-white border-estudio-dark shadow'
                : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {loc === 'ALL' ? 'Todos' : loc === 'PICO' ? '📍 Gral. Pico' : '📍 Buenos Aires'}
          </button>
        ))}
      </div>

      {/* Desktop Table View (Hidden on Mobile) */}
      <div className="hidden md:block bg-white rounded-2xl border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b">
              <tr>
                <th className="px-6 py-4 text-sm font-bold text-slate-600">Cliente</th>
                <th className="px-6 py-4 text-sm font-bold text-slate-600">Expedientes</th>
                <th className="px-6 py-4 text-sm font-bold text-slate-600 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filteredClients.map(client => (
                <tr key={client.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4">
                    <p className="font-bold text-slate-900 uppercase">{client.lastName}, {client.firstName}</p>
                    <p className="text-xs text-slate-500">{client.phone}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-xs font-bold border border-blue-100">
                      {cases.filter(c => c.clientId === client.id).length} Causas
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      <button onClick={() => setSelectedClient(client)} className="text-slate-600 hover:text-blue-600 font-bold text-sm bg-slate-100 hover:bg-blue-50 px-3 py-1.5 rounded-lg transition-colors">Ficha</button>
                      <button 
                        onClick={(e) => openEditModal(client, e)} 
                        className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Editar cliente"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                      </button>
                      <button 
                        onClick={(e) => { e.stopPropagation(); setClientToDelete(client); }} 
                        className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Eliminar cliente"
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

      {/* Mobile Card View (Hidden on Desktop) */}
      <div className="md:hidden grid grid-cols-1 gap-4">
        {filteredClients.map(client => (
          <div key={client.id} className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex flex-col gap-3">
             <div className="flex justify-between items-start">
                <div>
                   <h3 className="font-bold text-slate-900 text-lg uppercase">{client.lastName}, {client.firstName}</h3>
                   <p className="text-sm text-slate-500">{client.phone || 'Sin teléfono'}</p>
                   <p className="text-xs text-slate-400">{client.email}</p>
                </div>
                <span className="px-2 py-1 bg-blue-50 text-blue-600 rounded-lg text-xs font-bold border border-blue-100 whitespace-nowrap">
                  {cases.filter(c => c.clientId === client.id).length} Exp.
                </span>
             </div>
             <div className="flex gap-2 border-t pt-3 mt-1">
                <button onClick={() => setSelectedClient(client)} className="flex-1 bg-slate-100 text-slate-700 py-2 rounded-lg font-bold text-sm text-center active:bg-slate-200">
                   Ver Ficha
                </button>
                <button onClick={(e) => openEditModal(client, e)} className="w-10 flex items-center justify-center bg-blue-50 text-blue-500 rounded-lg active:bg-blue-100">
                   <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                </button>
                <button onClick={() => setClientToDelete(client)} className="w-10 flex items-center justify-center bg-red-50 text-red-500 rounded-lg active:bg-red-100">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                </button>
             </div>
          </div>
        ))}
      </div>

      {filteredClients.length === 0 && (
         <div className="text-center py-8 text-slate-400">
            No se encontraron clientes.
         </div>
      )}

      {/* Modal Alta/Edición Cliente */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold mb-4 text-estudio-dark">
                {editingClientId ? 'Editar Cliente' : 'Alta de Cliente'}
            </h2>
            <form onSubmit={handleCreateOrUpdateClient} className="space-y-4">
              <input required placeholder="Apellido" className="w-full p-3 border rounded-xl focus:ring-2 focus:ring-estudio-primary/20 outline-none" value={clientForm.lastName} onChange={e => setClientForm({...clientForm, lastName: e.target.value})} />
              <input required placeholder="Nombre" className="w-full p-3 border rounded-xl focus:ring-2 focus:ring-estudio-primary/20 outline-none" value={clientForm.firstName} onChange={e => setClientForm({...clientForm, firstName: e.target.value})} />
              <input placeholder="Teléfono" className="w-full p-3 border rounded-xl focus:ring-2 focus:ring-estudio-primary/20 outline-none" value={clientForm.phone} onChange={e => setClientForm({...clientForm, phone: e.target.value})} />
              <input type="email" placeholder="Email" className="w-full p-3 border rounded-xl focus:ring-2 focus:ring-estudio-primary/20 outline-none" value={clientForm.email} onChange={e => setClientForm({...clientForm, email: e.target.value})} />
              <div className="flex gap-2 justify-end pt-4">
                <button type="button" onClick={closeModal} className="px-4 py-2 font-bold text-slate-500 hover:text-slate-700 transition-colors">Cancelar</button>
                <button type="submit" className="px-6 py-2 bg-estudio-dark text-white rounded-xl font-bold hover:bg-estudio-primary transition-colors shadow-lg">
                    {editingClientId ? 'Actualizar' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Confirmación Eliminación */}
      {clientToDelete && (
        <div className="fixed inset-0 bg-red-900/40 backdrop-blur-sm z-[120] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl animate-in fade-in zoom-in duration-200 border-2 border-red-100">
            <div className="flex items-center gap-3 text-red-600 mb-4">
              <div className="bg-red-100 p-2 rounded-full">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
              </div>
              <h2 className="text-xl font-bold">¿Eliminar Cliente?</h2>
            </div>
            
            <p className="text-slate-600 mb-4">
              Estás a punto de eliminar a <span className="font-bold text-slate-900">{clientToDelete.lastName}, {clientToDelete.firstName}</span>.
            </p>
            
            <div className="bg-red-50 p-4 rounded-xl border border-red-100 mb-6 space-y-2">
              <p className="text-xs font-bold text-red-800 uppercase tracking-wide">Impacto de la eliminación:</p>
              <ul className="text-sm text-red-700 space-y-1 list-disc list-inside">
                <li>Se eliminarán <b>{statsToDelete.cases}</b> expedientes.</li>
                <li>Se eliminarán <b>{statsToDelete.payments}</b> registros de cobros.</li>
              </ul>
            </div>

            <div className="flex gap-3 justify-end">
              <button onClick={() => setClientToDelete(null)} className="px-4 py-2 font-bold text-slate-500 hover:text-slate-800 transition-colors">Cancelar</button>
              <button onClick={handleDeleteClient} className="px-6 py-2 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-colors shadow-lg">Eliminar</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ficha/Expedientes Full Screen on Mobile */}
      {selectedClient && (
        <div className="fixed inset-0 bg-slate-900/60 z-[100] flex items-center justify-center p-0 md:p-4">
          <div className="bg-white w-full h-full md:rounded-3xl md:h-[90vh] md:max-w-4xl overflow-hidden flex flex-col shadow-2xl animate-in slide-in-from-bottom-4 duration-300">
            <div className="p-4 md:p-6 bg-estudio-dark text-white flex justify-between items-center shrink-0">
              <div>
                <h2 className="text-lg md:text-xl font-bold">{selectedClient.lastName}, {selectedClient.firstName}</h2>
                <p className="text-xs text-slate-400">Expedientes y Honorarios</p>
              </div>
              <button onClick={closeFicha} className="text-2xl text-slate-400 hover:text-white transition-colors p-2">&times;</button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-slate-50 custom-scrollbar pb-20 md:pb-6">
               <div className="flex justify-between items-center mb-6">
                 <h3 className="font-bold text-slate-700 flex items-center gap-2">
                    <span>📁</span> Causas
                 </h3>
                 <div className="flex gap-2">
                   <button onClick={() => openNewPayment()} className="bg-estudio-dark text-white px-3 py-2 rounded-xl text-xs font-bold shadow-md hover:bg-estudio-primary transition-colors flex items-center gap-1 active:scale-95">
                      <span>+</span> Registrar Cobro
                   </button>
                   <button onClick={() => { resetCaseForm(); setShowCaseForm(true); }} className="bg-emerald-600 text-white px-3 py-2 rounded-xl text-xs font-bold shadow-md hover:bg-emerald-700 transition-colors flex items-center gap-1 active:scale-95">
                      <span>+</span> Nueva Causa
                   </button>
                 </div>
               </div>

               {showCaseForm && (
                 <form ref={caseFormRef} onSubmit={handleSaveCase} className="scroll-mt-4 bg-white p-4 md:p-6 rounded-2xl border-2 border-emerald-100 mb-6 space-y-4 shadow-sm animate-in fade-in duration-300">
                   <div className="flex justify-between items-center mb-2">
                      <h4 className="font-bold text-emerald-800 text-sm">{editingCaseId ? 'Editar Causa' : 'Nueva Causa'}</h4>
                      <button type="button" onClick={resetCaseForm} className="text-xs text-slate-400 hover:text-slate-600 p-2">Cerrar</button>
                   </div>
                   
                   {/* Location Select for Case */}
                   <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Sede del Expediente</label>
                      <div className="flex gap-4">
                         <label className="flex items-center gap-2 cursor-pointer">
                            <input type="radio" name="case-location" value="PICO" checked={caseForm.location === 'PICO'} onChange={() => setCaseForm({...caseForm, location: 'PICO'})} className="text-emerald-600 focus:ring-emerald-500" />
                            <span className="text-sm font-medium text-slate-700">Gral. Pico</span>
                         </label>
                         <label className="flex items-center gap-2 cursor-pointer">
                            <input type="radio" name="case-location" value="BA" checked={caseForm.location === 'BA'} onChange={() => setCaseForm({...caseForm, location: 'BA'})} className="text-purple-600 focus:ring-purple-500" />
                            <span className="text-sm font-medium text-slate-700">Buenos Aires</span>
                         </label>
                      </div>
                   </div>

                   <input required placeholder="Título / Carátula" className="w-full p-3 border rounded-xl focus:ring-2 focus:ring-emerald-500/20 outline-none" value={caseForm.title} onChange={e => setCaseForm({...caseForm, title: e.target.value})} />
                   <textarea placeholder="Descripción adicional..." className="w-full p-3 border rounded-xl focus:ring-2 focus:ring-emerald-500/20 outline-none" rows={2} value={caseForm.description} onChange={e => setCaseForm({...caseForm, description: e.target.value})} />
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <CurrencyInput placeholder={`Honorarios Pactados (${caseForm.currency === 'USD' ? 'US$' : '$'} 0,00)`} className="w-full p-3 border rounded-xl" digits={caseForm.totalFees} currency={caseForm.currency} onDigitsChange={d => setCaseForm(prev => ({...prev, totalFees: d}))} />
                      <select className="w-full p-3 border rounded-xl bg-white" value={caseForm.currency} onChange={e => setCaseForm({...caseForm, currency: e.target.value as Currency})}>
                        <option value="ARS">ARS</option>
                        <option value="USD">USD</option>
                      </select>
                   </div>
                   {editingCaseId && (
                     <div>
                       <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Estado</label>
                       <select className="w-full p-3 border rounded-xl bg-white" value={caseForm.status} onChange={e => setCaseForm({...caseForm, status: e.target.value as 'ACTIVO' | 'CERRADO'})}>
                         <option value="ACTIVO">Activa</option>
                         <option value="CERRADO">Cerrada</option>
                       </select>
                     </div>
                   )}
                   <div className="flex justify-end gap-2 pt-2">
                     <button type="button" onClick={resetCaseForm} className="text-sm font-bold text-slate-400 px-4 py-2 hover:text-slate-600">Cancelar</button>
                     <button type="submit" className="bg-emerald-600 text-white px-6 py-2 rounded-xl font-bold text-sm hover:bg-emerald-700 shadow-lg">Confirmar</button>
                   </div>
                 </form>
               )}

               <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                 {cases.filter(c => c.clientId === selectedClient.id).map(c => {
                   const casePayments = payments.filter(p => p.caseId === c.id);
                   const paymentsList = casePayments.filter(p => p.status === 'PAGADO');
                   
                   // Lógica de conversión para mostrar total cobrado correctamente
                   const totalPaid = paymentsList.reduce((sum, p) => {
                     if (p.currency === c.currency) return sum + p.amount;
                     
                     // Convertir ARS a USD
                     if (c.currency === 'USD' && p.currency === 'ARS') {
                        const rate = p.exchangeRate && p.exchangeRate > 0 ? p.exchangeRate : 1;
                        return sum + (p.amount / rate);
                     }
                     // Convertir USD a ARS
                     if (c.currency === 'ARS' && p.currency === 'USD') {
                        const rate = p.exchangeRate && p.exchangeRate > 0 ? p.exchangeRate : 1;
                        return sum + (p.amount * rate);
                     }
                     return sum;
                   }, 0);

                   const pending = Math.max(0, (c.totalFees || 0) - totalPaid);

                   return (
                     <div key={c.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative group hover:shadow-md transition-shadow">
                        <div className="flex justify-between items-start mb-2">
                           <div>
                              <div className="flex items-center gap-2">
                                <h4 className="font-bold text-slate-800 line-clamp-1" title={c.title}>{c.title}</h4>
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${c.location === 'BA' ? 'bg-purple-50 text-purple-700 border-purple-100' : 'bg-indigo-50 text-indigo-700 border-indigo-100'}`}>
                                    {c.location === 'BA' ? 'BA' : 'PICO'}
                                </span>
                                {c.status === 'CERRADO' && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded border bg-slate-100 text-slate-500 border-slate-200">CERRADA</span>
                                )}
                              </div>
                           </div>
                           <div className="flex gap-1 shrink-0 ml-2">
                             <button onClick={() => startEditCase(c)} className="px-2 py-1 text-xs font-bold text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors" title="Editar causa y honorarios pactados">✏️ Editar</button>
                             <button onClick={() => { if(window.confirm('¿Borrar causa? También se borrarán sus cobros.')) onDeleteCase(c.id); }} className="px-2 py-1 text-xs font-bold text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors" title="Borrar causa">🗑️</button>
                           </div>
                        </div>
                        <p className="text-xs text-slate-400 mb-4 line-clamp-2 min-h-[2.5em]">{c.description || 'Sin descripción'}</p>
                        <div className="grid grid-cols-3 gap-2 border-t pt-4">
                          <div className="text-center md:text-left">
                            <p className="text-[10px] font-bold text-slate-400 uppercase">Pactado</p>
                            <p className="text-sm font-bold">{c.currency === 'USD' ? 'U$D' : 'ARS $'} {formatAmount(c.totalFees || 0)}</p>
                          </div>
                          <div className="text-center md:text-left">
                            <p className="text-[10px] font-bold text-slate-400 uppercase text-emerald-500">Cobrado</p>
                            <p className="text-sm font-bold text-emerald-600">{c.currency === 'USD' ? 'U$D' : 'ARS $'} {formatAmount(totalPaid)}</p>
                          </div>
                          <div className="text-center md:text-left">
                            <p className="text-[10px] font-bold text-slate-400 uppercase text-amber-500">Saldo</p>
                            <p className="text-sm font-bold text-amber-600">{c.currency === 'USD' ? 'U$D' : 'ARS $'} {formatAmount(pending)}</p>
                          </div>
                        </div>

                        {/* Botón para ver pagos */}
                        <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center gap-2">
                          <button
                            onClick={() => openNewPayment(c.id)}
                            className="text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-100 px-3 py-1.5 rounded-lg transition-colors"
                          >
                            + Registrar cobro
                          </button>
                          <button 
                            onClick={() => setExpandedCaseId(expandedCaseId === c.id ? null : c.id)}
                            className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 transition-colors"
                          >
                            {expandedCaseId === c.id ? 'Ocultar Cobros' : `Ver Cobros (${casePayments.length})`}
                            <svg className={`w-4 h-4 transition-transform ${expandedCaseId === c.id ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                          </button>
                        </div>

                        {/* Lista de pagos */}
                        {expandedCaseId === c.id && (
                          <div className="mt-3 space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-100 animate-in fade-in slide-in-from-top-2 duration-200">
                            {casePayments.length > 0 ? casePayments.map(p => (
                              <div key={p.id} className="text-sm border-b border-slate-200 last:border-0 pb-2 last:pb-0 pt-2 first:pt-0">
                                <div className="flex justify-between items-center gap-2">
                                  <div className="min-w-0">
                                    <p className="font-semibold text-slate-800 truncate">{p.concept}</p>
                                    <p className="text-[10px] text-slate-500">
                                      {formatDate(p.date)}
                                      {p.status === 'PENDIENTE' && <span className="ml-1 font-bold text-amber-600">• PENDIENTE</span>}
                                    </p>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <div className="flex items-center gap-1 justify-end">
                                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${p.currency === 'USD' ? 'bg-green-50 text-green-700 border-green-100' : 'bg-blue-50 text-blue-700 border-blue-100'}`}>
                                        {p.currency}
                                      </span>
                                      <p className="font-bold text-slate-900">{p.currency === 'USD' ? 'U$D' : '$'} {formatAmount(p.amount)}</p>
                                    </div>
                                    {p.currency !== c.currency && p.exchangeRate && (
                                      <p className="text-[9px] text-slate-400">Cotiz: ${formatAmount(p.exchangeRate)}</p>
                                    )}
                                  </div>
                                </div>
                                <div className="flex justify-end gap-2 mt-1.5">
                                  <button onClick={() => openEditPayment(p)} className="text-[11px] font-bold text-blue-600 bg-white hover:bg-blue-50 border border-blue-100 px-2 py-1 rounded-lg transition-colors">✏️ Editar</button>
                                  <button onClick={() => setPaymentToDelete(p)} className="text-[11px] font-bold text-red-600 bg-white hover:bg-red-50 border border-red-100 px-2 py-1 rounded-lg transition-colors">🗑️ Borrar</button>
                                </div>
                              </div>
                            )) : (
                              <p className="text-xs text-center text-slate-400 py-2">No hay cobros registrados.</p>
                            )}
                          </div>
                        )}
                     </div>
                   );
                 })}
                 {cases.filter(c => c.clientId === selectedClient.id).length === 0 && !showCaseForm && (
                    <div className="col-span-full py-10 text-center border-2 border-dashed border-slate-200 rounded-2xl text-slate-400">
                        <p className="text-sm">No hay expedientes asociados.</p>
                        <button onClick={() => setShowCaseForm(true)} className="mt-2 text-emerald-600 font-bold text-sm hover:underline">Crear el primero</button>
                    </div>
                 )}
               </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Registro/Edición de Cobro desde la ficha */}
      {paymentModal && selectedClient && (
        <PaymentFormModal
          clients={clients}
          cases={cases}
          payment={paymentModal.payment}
          lockClient
          defaults={{
            clientId: selectedClient.id,
            caseId: paymentModal.caseId,
            location: cases.find(c => c.id === paymentModal.caseId)?.location
              || cases.find(c => c.clientId === selectedClient.id && c.status === 'ACTIVO')?.location
              || 'PICO',
            currency: cases.find(c => c.id === paymentModal.caseId)?.currency
          }}
          onSave={handleSavePayment}
          onClose={() => setPaymentModal(null)}
        />
      )}

      {paymentToDelete && (
        <PaymentDeleteModal
          payment={paymentToDelete}
          onConfirm={() => { onDeletePayment(paymentToDelete.id); setPaymentToDelete(null); }}
          onCancel={() => setPaymentToDelete(null)}
        />
      )}
    </div>
  );
};