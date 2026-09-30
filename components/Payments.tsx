import React, { useState, useRef, useEffect } from 'react';
import { Payment, Client, Currency, Case, Location } from '../types';
import { formatCurrencyInput, onlyDigits, digitsToNumber, numberToDigits } from '../utils/currency';

interface PaymentsProps {
  payments: Payment[];
  clients: Client[];
  cases: Case[];
  onAddPayment: (payment: Payment) => void;
  onUpdatePayment: (payment: Payment) => void;
  onDeletePayment: (paymentId: string) => void;
}

const formatAmount = (amount: number) =>
  amount.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const Payments: React.FC<PaymentsProps> = ({ payments, clients, cases, onAddPayment, onUpdatePayment, onDeletePayment }) => {
  const [showModal, setShowModal] = useState(false);
  const [isFetchingRate, setIsFetchingRate] = useState(false);
  const [clientSearch, setClientSearch] = useState('');
  const [showClientDropdown, setShowClientDropdown] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null);
  
  // Estados para filtro de fechas
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedYear, setSelectedYear] = useState('');

  // Generar lista de años (Año actual y 4 anteriores)
  const currentYear = new Date().getFullYear();
  const years = Array.from({length: 5}, (_, i) => currentYear - i);

  const handleYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedYear(val);
    if (val) {
      setStartDate(`${val}-01-01`);
      setEndDate(`${val}-12-31`);
    } else {
      setStartDate('');
      setEndDate('');
    }
  };
  
  const [formData, setFormData] = useState({
    clientId: '',
    caseId: '',
    amount: '',
    currency: 'ARS' as Currency,
    exchangeRate: '',
    concept: '',
    date: new Date().toISOString().split('T')[0],
    status: 'PAGADO' as 'PAGADO' | 'PENDIENTE',
    location: 'PICO' as Location
  });

  const montoInputRef = useRef<HTMLInputElement>(null);

  // The input always displays a fixed ",00" decimal suffix that the user can't
  // actually edit, so raw digits must be taken only from the integer part
  // (before the last comma) to avoid the decimal digits leaking into the amount.
  const handleMontoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const commaIndex = raw.lastIndexOf(',');
    const integerPart = commaIndex >= 0 ? raw.slice(0, commaIndex) : raw;
    setFormData(prev => ({ ...prev, amount: onlyDigits(integerPart) }));
  };

  // Keep the caret just before the fixed ",00" suffix so typing/backspacing
  // always affects the integer part instead of the non-editable decimals.
  useEffect(() => {
    const el = montoInputRef.current;
    if (el && document.activeElement === el) {
      const pos = Math.max(0, el.value.length - 3);
      el.setSelectionRange(pos, pos);
    }
  }, [formData.amount, formData.currency]);

  const availableCases = cases.filter(c => c.clientId === formData.clientId && c.status === 'ACTIVO');

  // Clients that have at least one active case in the selected location
  const clientsForLocation = clients.filter(c =>
    cases.some(ca => ca.clientId === c.id && ca.location === formData.location && ca.status === 'ACTIVO')
  ).sort((a, b) => a.lastName.localeCompare(b.lastName));

  const searchFilteredClients = clientSearch.trim()
    ? clientsForLocation.filter(c =>
        `${c.lastName} ${c.firstName}`.toLowerCase().includes(clientSearch.toLowerCase())
      )
    : clientsForLocation;

  const selectedClientObj = formData.clientId ? clients.find(c => c.id === formData.clientId) : null;
  const selectedClientDisplayName = selectedClientObj
    ? `${selectedClientObj.lastName}, ${selectedClientObj.firstName}`
    : '';

  // Filtrado de pagos
  const filteredPayments = payments.filter(p => {
    if (startDate && p.date < startDate) return false;
    if (endDate && p.date > endDate) return false;
    return true;
  });

  const fetchBnaRate = async () => {
    setIsFetchingRate(true);
    // Configurar un timeout de 5 segundos para evitar bloqueos
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
      // Usamos DolarApi.com que es pública, gratuita y específica para Argentina
      const response = await fetch("https://dolarapi.com/v1/dolares/oficial", {
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error("Servicio no disponible momentáneamente.");
      }
      
      const data = await response.json();
      
      // La API devuelve un objeto con { compra: number, venta: number, ... }
      if (data && data.venta) {
        setFormData(prev => ({ ...prev, exchangeRate: data.venta.toString() }));
      } else {
        throw new Error("Formato de datos incorrecto.");
      }

    } catch (error: any) { 
        console.error(error);
        const msg = error.name === 'AbortError' ? 'La solicitud tardó demasiado.' : (error.message || "Error desconocido");
        alert("No se pudo obtener la cotización: " + msg);
    } finally { 
        clearTimeout(timeoutId);
        setIsFetchingRate(false); 
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const paymentData: Payment = {
      id: editingId || Math.random().toString(36).substr(2, 9),
      clientId: formData.clientId,
      caseId: formData.caseId,
      amount: digitsToNumber(formData.amount),
      currency: formData.currency,
      exchangeRate: formData.exchangeRate ? parseFloat(formData.exchangeRate) : undefined,
      concept: formData.concept,
      date: formData.date,
      status: formData.status,
      location: formData.location
    };
    editingId ? onUpdatePayment(paymentData) : onAddPayment(paymentData);
    closeModal();
  };

  const handleDelete = () => {
    if (paymentToDelete) {
      onDeletePayment(paymentToDelete.id);
      setPaymentToDelete(null);
    }
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setClientSearch('');
    setShowClientDropdown(false);
    setFormData({
      clientId: '', caseId: '', amount: '', currency: 'ARS', exchangeRate: '',
      concept: '', date: new Date().toISOString().split('T')[0], status: 'PAGADO',
      location: 'PICO'
    });
  };

  const getClientName = (id: string) => {
    const c = clients.find(c => c.id === id);
    return c ? `${c.lastName}, ${c.firstName}` : 'Desconocido';
  };

  const getCaseTitle = (id: string) => cases.find(c => c.id === id)?.title || '---';

  const startEdit = (e: React.MouseEvent, payment: Payment) => {
    e.stopPropagation();
    setEditingId(payment.id);
    setClientSearch('');
    setShowClientDropdown(false);
    setFormData({
      ...payment,
      amount: numberToDigits(payment.amount),
      exchangeRate: payment.exchangeRate?.toString() || '',
      caseId: payment.caseId || '',
      location: payment.location || 'PICO'
    });
    setShowModal(true);
  };

  return (
    <div className="space-y-6">
      {/* Mobile Responsive Header with Date Filters */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
        <h2 className="text-xl font-bold text-estudio-dark shrink-0">Historial de Cobros</h2>
        
        <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto items-center">
            {/* Selector de Año Rápido */}
            <select 
              value={selectedYear}
              onChange={handleYearChange}
              className="bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-500 outline-none w-full sm:w-auto focus:ring-2 focus:ring-slate-200 cursor-pointer"
            >
              <option value="">Año...</option>
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>

            <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 w-full sm:w-auto">
                <span className="text-xs font-bold text-slate-400 uppercase">Desde</span>
                <input 
                    type="date" 
                    className="bg-transparent text-sm font-semibold text-slate-700 outline-none w-full sm:w-auto"
                    value={startDate}
                    onChange={(e) => { setStartDate(e.target.value); setSelectedYear(''); }}
                />
            </div>
            <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 w-full sm:w-auto">
                <span className="text-xs font-bold text-slate-400 uppercase">Hasta</span>
                <input 
                    type="date" 
                    className="bg-transparent text-sm font-semibold text-slate-700 outline-none w-full sm:w-auto"
                    value={endDate}
                    onChange={(e) => { setEndDate(e.target.value); setSelectedYear(''); }}
                />
            </div>
            
            <button onClick={() => setShowModal(true)} className="w-full sm:w-auto bg-estudio-dark hover:bg-estudio-primary text-white px-6 py-2 rounded-xl font-semibold transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2 shrink-0">
              <span>+</span> Registrar
            </button>
        </div>
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="px-6 py-4 text-sm font-semibold text-slate-600">Fecha</th>
                <th className="px-6 py-4 text-sm font-semibold text-slate-600">Sede</th>
                <th className="px-6 py-4 text-sm font-semibold text-slate-600">Cliente / Causa</th>
                <th className="px-6 py-4 text-sm font-semibold text-slate-600">Monto</th>
                <th className="px-6 py-4 text-sm font-semibold text-slate-600">Concepto</th>
                <th className="px-6 py-4 text-sm font-semibold text-slate-600">Estado</th>
                <th className="px-6 py-4 text-sm font-semibold text-slate-600">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredPayments.map(payment => (
                <tr key={payment.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4 text-sm text-slate-600 whitespace-nowrap">{payment.date}</td>
                  <td className="px-6 py-4">
                    <span className={`text-[10px] font-bold px-2 py-1 rounded-md border ${
                      payment.location === 'BA' 
                        ? 'bg-purple-50 text-purple-700 border-purple-100' 
                        : 'bg-indigo-50 text-indigo-700 border-indigo-100'
                    }`}>
                      {payment.location === 'BA' ? 'BA' : 'GP'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <p className="font-semibold text-slate-900">{getClientName(payment.clientId)}</p>
                    <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wide">{getCaseTitle(payment.caseId)}</p>
                  </td>
                  <td className="px-6 py-4 font-bold text-slate-900 whitespace-nowrap">
                    {payment.currency === 'USD' ? 'U$D' : 'ARS $'} {formatAmount(payment.amount)}
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-700">{payment.concept}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded-lg text-[10px] font-bold ${payment.status === 'PAGADO' ? 'text-green-600 bg-green-50' : 'text-amber-600 bg-amber-50'}`}>{payment.status}</span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2 items-center">
                      <button 
                        type="button"
                        onClick={(e) => startEdit(e, payment)} 
                        className="text-slate-500 hover:text-blue-600 p-2 transition-colors rounded-lg hover:bg-blue-50 border border-transparent hover:border-blue-100"
                        title="Editar"
                      >
                        <svg className="w-5 h-5 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                      </button>
                      <button 
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setPaymentToDelete(payment); }}
                        className="text-slate-500 hover:text-red-600 p-2 transition-colors rounded-lg hover:bg-red-50 border border-transparent hover:border-red-100"
                        title="Eliminar"
                      >
                        <svg className="w-5 h-5 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredPayments.length === 0 && (
                <tr>
                    <td colSpan={7} className="text-center py-8 text-slate-400 italic">No se encontraron pagos en el período seleccionado.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden space-y-4">
        {filteredPayments.map(payment => (
          <div key={payment.id} className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
            <div className="flex justify-between items-start mb-2">
              <span className="text-xs font-bold text-slate-400">{payment.date}</span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                  payment.location === 'BA' 
                    ? 'bg-purple-50 text-purple-700 border-purple-100' 
                    : 'bg-indigo-50 text-indigo-700 border-indigo-100'
                }`}>
                  {payment.location === 'BA' ? 'BA' : 'GP'}
              </span>
            </div>
            
            <div className="mb-3">
               <h3 className="font-bold text-slate-800 text-lg">{getClientName(payment.clientId)}</h3>
               <p className="text-xs text-slate-500 uppercase tracking-wide">{getCaseTitle(payment.caseId)}</p>
            </div>
            
            <div className="flex justify-between items-end border-t border-slate-100 pt-3">
              <div>
                <p className="text-xs text-slate-400 mb-0.5">{payment.concept}</p>
                <div className="flex gap-2 items-center">
                   <p className="font-bold text-xl text-slate-900">{payment.currency === 'USD' ? 'U$D' : 'ARS $'} {formatAmount(payment.amount)}</p>
                   <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${payment.status === 'PAGADO' ? 'text-green-600 bg-green-50' : 'text-amber-600 bg-amber-50'}`}>{payment.status}</span>
                </div>
              </div>
              
              <div className="flex gap-1">
                 <button onClick={(e) => startEdit(e, payment)} className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                 </button>
                 <button onClick={(e) => { e.stopPropagation(); setPaymentToDelete(payment); }} className="p-2 bg-red-50 text-red-500 rounded-lg">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                 </button>
              </div>
            </div>
          </div>
        ))}
        {filteredPayments.length === 0 && (
          <div className="text-center py-8 text-slate-400">No hay cobros registrados en este período.</div>
        )}
      </div>

      {/* Modal Registro/Edición */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in duration-200 max-h-[95vh] overflow-y-auto">
            <div className="p-6 bg-estudio-dark text-white flex justify-between items-center sticky top-0 z-10">
              <h2 className="text-xl font-bold">{editingId ? 'Editar Cobro' : 'Registrar Cobro'}</h2>
              <button onClick={closeModal} className="text-slate-400 hover:text-white text-2xl transition-colors">&times;</button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              
              <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
                <label className="block text-[10px] font-bold text-blue-800 uppercase mb-1">Sede</label>
                <div className="grid grid-cols-2 gap-2">
                  <label className={`cursor-pointer flex items-center justify-center py-3 rounded-lg border text-sm font-semibold transition-all ${formData.location === 'PICO' ? 'bg-white border-blue-500 text-blue-700 shadow-sm' : 'border-transparent text-slate-500 hover:bg-white/50'}`}>
                    <input type="radio" name="location" value="PICO" checked={formData.location === 'PICO'} onChange={() => { setFormData({...formData, location: 'PICO', clientId: '', caseId: ''}); setClientSearch(''); }} className="hidden" />
                    📍 Gral. Pico
                  </label>
                  <label className={`cursor-pointer flex items-center justify-center py-3 rounded-lg border text-sm font-semibold transition-all ${formData.location === 'BA' ? 'bg-white border-purple-500 text-purple-700 shadow-sm' : 'border-transparent text-slate-500 hover:bg-white/50'}`}>
                    <input type="radio" name="location" value="BA" checked={formData.location === 'BA'} onChange={() => { setFormData({...formData, location: 'BA', clientId: '', caseId: ''}); setClientSearch(''); }} className="hidden" />
                    📍 Buenos Aires
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Cliente</label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder={selectedClientDisplayName || 'Buscar cliente...'}
                    className="w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-estudio-primary/20 outline-none"
                    value={showClientDropdown ? clientSearch : selectedClientDisplayName}
                    onChange={e => {
                      setClientSearch(e.target.value);
                      setShowClientDropdown(true);
                      if (!e.target.value) setFormData({...formData, clientId: '', caseId: ''});
                    }}
                    onFocus={() => { setClientSearch(''); setShowClientDropdown(true); }}
                    onBlur={() => setTimeout(() => setShowClientDropdown(false), 150)}
                  />
                  {showClientDropdown && (
                    <div className="absolute z-50 w-full bg-white border border-slate-200 rounded-xl shadow-xl mt-1 max-h-48 overflow-y-auto">
                      {searchFilteredClients.length > 0 ? searchFilteredClients.map(c => (
                        <button key={c.id} type="button"
                          className="w-full text-left px-4 py-2.5 hover:bg-slate-50 text-sm font-medium border-b last:border-0 border-slate-100"
                          onMouseDown={e => { e.preventDefault(); setFormData({...formData, clientId: c.id, caseId: ''}); setClientSearch(''); setShowClientDropdown(false); }}>
                          {c.lastName}, {c.firstName}
                        </button>
                      )) : (
                        <p className="px-4 py-3 text-sm text-slate-400 text-center">
                          {clientsForLocation.length === 0
                            ? 'Sin clientes con causas activas en esta sede'
                            : 'Sin resultados'}
                        </p>
                      )}
                    </div>
                  )}
                </div>
                {/* Hidden required input for validation */}
                <input type="text" className="sr-only" required readOnly value={formData.clientId} tabIndex={-1} />
              </div>
              
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Causa / Expediente</label>
                <select required className="w-full px-4 py-3 border rounded-xl bg-slate-50 focus:ring-2 focus:ring-estudio-primary/20 outline-none" value={formData.caseId} onChange={e => setFormData({...formData, caseId: e.target.value})} disabled={!formData.clientId}>
                  <option value="">Seleccionar causa...</option>
                  {availableCases.map(c => <option key={c.id} value={c.id}>{c.title} ({c.currency})</option>)}
                  {availableCases.length === 0 && formData.clientId && <option disabled>Sin causas activas</option>}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Monto</label>
                  <input ref={montoInputRef} required type="text" inputMode="decimal" placeholder={`${formData.currency === 'USD' ? 'US$' : '$'} 0,00`} className="w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-estudio-primary/20 outline-none" value={formatCurrencyInput(formData.amount, formData.currency)} onChange={handleMontoChange} />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Moneda</label>
                  <select className="w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-estudio-primary/20 outline-none bg-white" value={formData.currency} onChange={e => setFormData({...formData, currency: e.target.value as Currency})}>
                    <option value="ARS">ARS</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
              </div>
              
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-xs font-bold text-estudio-dark">Cotización Dólar BNA</label>
                  <button type="button" onClick={fetchBnaRate} disabled={isFetchingRate} className="text-[10px] bg-white hover:bg-slate-50 text-estudio-dark px-3 py-1 rounded-lg border shadow-sm transition-colors">
                    {isFetchingRate ? '⌛' : '✨ Obtener'}
                  </button>
                </div>
                <input type="number" step="0.01" placeholder="Ej: 1100.50" className="w-full px-4 py-3 border rounded-xl bg-white font-bold focus:ring-2 focus:ring-estudio-primary/20 outline-none" value={formData.exchangeRate} onChange={e => setFormData({...formData, exchangeRate: e.target.value})} />
              </div>

              <input required type="text" placeholder="Concepto (Ej: Adelanto)" className="w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-estudio-primary/20 outline-none" value={formData.concept} onChange={e => setFormData({...formData, concept: e.target.value})} />
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input required type="date" className="w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-estudio-primary/20 outline-none bg-white" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} />
                <select className="w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-estudio-primary/20 outline-none bg-white" value={formData.status} onChange={e => setFormData({...formData, status: e.target.value as any})}>
                  <option value="PAGADO">Cobrado</option>
                  <option value="PENDIENTE">Pendiente</option>
                </select>
              </div>

              <button type="submit" className="w-full bg-estudio-dark text-white font-bold py-3 rounded-xl hover:bg-estudio-primary shadow-lg transition-colors">Confirmar</button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Eliminación Pago */}
      {paymentToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[120] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-2xl animate-in fade-in zoom-in duration-200 border-2 border-red-50">
             <div className="text-center mb-4">
               <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-3 text-red-600">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
               </div>
               <h3 className="text-lg font-bold text-slate-800">¿Eliminar cobro?</h3>
               <p className="text-sm text-slate-500 mt-2">
                 Concepto: <span className="font-semibold">{paymentToDelete.concept}</span>
                 <br />
                 Monto: <span className="font-semibold">{paymentToDelete.currency === 'USD' ? 'U$D' : 'ARS $'} {formatAmount(paymentToDelete.amount)}</span>
               </p>
             </div>
             <div className="flex gap-3">
               <button onClick={() => setPaymentToDelete(null)} className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-50 rounded-xl transition-colors">Cancelar</button>
               <button onClick={handleDelete} className="flex-1 py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 shadow-lg transition-colors">Eliminar</button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};