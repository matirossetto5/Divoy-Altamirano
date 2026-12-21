import React, { useState } from 'react';
import { Payment, Client, Currency, Case, Location } from '../types';
import { digitsToNumber, numberToDigits } from '../utils/currency';
import { todayIso } from '../utils/date';
import CurrencyInput from './CurrencyInput';
import DateInput from './DateInput';

interface PaymentFormModalProps {
  clients: Client[];
  cases: Case[];
  /** Cobro a editar. Si no se pasa, se registra uno nuevo. */
  payment?: Payment | null;
  /** Valores iniciales para un cobro nuevo (ej: desde la ficha del cliente). */
  defaults?: Partial<Pick<Payment, 'clientId' | 'caseId' | 'location' | 'currency'>>;
  /** Si es true, no se puede cambiar de cliente (se usa desde la ficha). */
  lockClient?: boolean;
  onSave: (payment: Payment, isEdit: boolean) => void;
  onClose: () => void;
}

// Accepts digits and a single decimal separator (comma or dot).
const sanitizeRate = (value: string): string => {
  const cleaned = value.replace(/[^\d.,]/g, '').replace(',', '.');
  const [intPart, ...rest] = cleaned.split('.');
  return rest.length ? `${intPart}.${rest.join('').replace(/[.,]/g, '')}` : intPart;
};

export const PaymentFormModal: React.FC<PaymentFormModalProps> = ({
  clients, cases, payment, defaults, lockClient, onSave, onClose
}) => {
  const isEdit = !!payment;
  const [isFetchingRate, setIsFetchingRate] = useState(false);
  const [clientSearch, setClientSearch] = useState('');
  const [showClientDropdown, setShowClientDropdown] = useState(false);

  const [formData, setFormData] = useState(() => {
    if (payment) {
      return {
        clientId: payment.clientId || '',
        caseId: payment.caseId || '',
        amount: numberToDigits(payment.amount),
        currency: (payment.currency || 'ARS') as Currency,
        exchangeRate: payment.exchangeRate?.toString() || '',
        concept: payment.concept || '',
        date: payment.date || todayIso(),
        status: (payment.status || 'PAGADO') as 'PAGADO' | 'PENDIENTE',
        location: (payment.location || 'PICO') as Location
      };
    }
    return {
      clientId: defaults?.clientId || '',
      caseId: defaults?.caseId || '',
      amount: '',
      currency: (defaults?.currency || 'ARS') as Currency,
      exchangeRate: '',
      concept: '',
      date: todayIso(),
      status: 'PAGADO' as 'PAGADO' | 'PENDIENTE',
      location: (defaults?.location || 'PICO') as Location
    };
  });

  // Causas del cliente: activas, más la causa actual del cobro aunque esté cerrada.
  const availableCases = cases.filter(c =>
    c.clientId === formData.clientId && (c.status === 'ACTIVO' || c.id === formData.caseId)
  );

  // Un cobro viejo puede no tener causa asociada: en ese caso no la exigimos al editar.
  const caseRequired = !(isEdit && !payment?.caseId);

  // Clientes con al menos una causa activa en la sede elegida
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

  const changeLocation = (location: Location) => {
    if (lockClient) {
      setFormData(prev => ({ ...prev, location }));
    } else {
      setFormData(prev => ({ ...prev, location, clientId: '', caseId: '' }));
      setClientSearch('');
    }
  };

  const changeCase = (caseId: string) => {
    const c = cases.find(ca => ca.id === caseId);
    setFormData(prev => ({ ...prev, caseId, location: c?.location || prev.location }));
  };

  const fetchBnaRate = async () => {
    setIsFetchingRate(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch("https://dolarapi.com/v1/dolares/oficial", { signal: controller.signal });
      if (!response.ok) throw new Error("Servicio no disponible momentáneamente.");
      const data = await response.json();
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
    if (!formData.clientId) { alert('Seleccioná un cliente.'); return; }
    if (!formData.date) { alert('Ingresá una fecha válida (DD/MM/AAAA).'); return; }
    if (!digitsToNumber(formData.amount)) { alert('Ingresá un monto.'); return; }
    const paymentData: Payment = {
      ...(payment || {}),
      id: payment?.id || '',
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
    onSave(paymentData, isEdit);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[130] flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in duration-200 max-h-[95vh] overflow-y-auto">
        <div className="p-6 bg-estudio-dark text-white flex justify-between items-center sticky top-0 z-10">
          <h2 className="text-xl font-bold">{isEdit ? 'Editar Cobro' : 'Registrar Cobro'}</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white text-2xl transition-colors">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">

          <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
            <label className="block text-[10px] font-bold text-blue-800 uppercase mb-1">Sede</label>
            <div className="grid grid-cols-2 gap-2">
              <label className={`cursor-pointer flex items-center justify-center py-3 rounded-lg border text-sm font-semibold transition-all ${formData.location === 'PICO' ? 'bg-white border-blue-500 text-blue-700 shadow-sm' : 'border-transparent text-slate-500 hover:bg-white/50'}`}>
                <input type="radio" name="payment-location" value="PICO" checked={formData.location === 'PICO'} onChange={() => changeLocation('PICO')} className="hidden" />
                📍 Gral. Pico
              </label>
              <label className={`cursor-pointer flex items-center justify-center py-3 rounded-lg border text-sm font-semibold transition-all ${formData.location === 'BA' ? 'bg-white border-purple-500 text-purple-700 shadow-sm' : 'border-transparent text-slate-500 hover:bg-white/50'}`}>
                <input type="radio" name="payment-location" value="BA" checked={formData.location === 'BA'} onChange={() => changeLocation('BA')} className="hidden" />
                📍 Buenos Aires
              </label>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Cliente</label>
            {lockClient ? (
              <div className="w-full px-4 py-3 border rounded-xl bg-slate-50 font-semibold text-slate-700">{selectedClientDisplayName}</div>
            ) : (
              <div className="relative">
                <input
                  type="text"
                  placeholder={selectedClientDisplayName || 'Buscar cliente...'}
                  className="w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-estudio-primary/20 outline-none"
                  value={showClientDropdown ? clientSearch : selectedClientDisplayName}
                  onChange={e => {
                    setClientSearch(e.target.value);
                    setShowClientDropdown(true);
                    if (!e.target.value) setFormData({ ...formData, clientId: '', caseId: '' });
                  }}
                  onFocus={() => { setClientSearch(''); setShowClientDropdown(true); }}
                  onBlur={() => setTimeout(() => setShowClientDropdown(false), 150)}
                />
                {showClientDropdown && (
                  <div className="absolute z-50 w-full bg-white border border-slate-200 rounded-xl shadow-xl mt-1 max-h-48 overflow-y-auto">
                    {searchFilteredClients.length > 0 ? searchFilteredClients.map(c => (
                      <button key={c.id} type="button"
                        className="w-full text-left px-4 py-2.5 hover:bg-slate-50 text-sm font-medium border-b last:border-0 border-slate-100"
                        onMouseDown={e => { e.preventDefault(); setFormData({ ...formData, clientId: c.id, caseId: '' }); setClientSearch(''); setShowClientDropdown(false); }}>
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
            )}
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Causa / Expediente</label>
            <select required={caseRequired} className="w-full px-4 py-3 border rounded-xl bg-slate-50 focus:ring-2 focus:ring-estudio-primary/20 outline-none" value={formData.caseId} onChange={e => changeCase(e.target.value)} disabled={!formData.clientId}>
              <option value="">{caseRequired ? 'Seleccionar causa...' : 'Sin causa asociada'}</option>
              {availableCases.map(c => <option key={c.id} value={c.id}>{c.title} ({c.currency})</option>)}
              {availableCases.length === 0 && formData.clientId && <option disabled>Sin causas activas</option>}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Monto</label>
              <CurrencyInput required placeholder={`${formData.currency === 'USD' ? 'US$' : '$'} 0,00`} className="w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-estudio-primary/20 outline-none" digits={formData.amount} currency={formData.currency} onDigitsChange={d => setFormData(prev => ({ ...prev, amount: d }))} />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Moneda</label>
              <select className="w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-estudio-primary/20 outline-none bg-white" value={formData.currency} onChange={e => setFormData({ ...formData, currency: e.target.value as Currency })}>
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
            <input type="text" inputMode="decimal" placeholder="Ej: 1100,50" className="w-full px-4 py-3 border rounded-xl bg-white font-bold focus:ring-2 focus:ring-estudio-primary/20 outline-none" value={formData.exchangeRate} onChange={e => setFormData({ ...formData, exchangeRate: sanitizeRate(e.target.value) })} />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Concepto</label>
            <input required type="text" placeholder="Ej: Adelanto" className="w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-estudio-primary/20 outline-none" value={formData.concept} onChange={e => setFormData({ ...formData, concept: e.target.value })} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Fecha</label>
              <DateInput required className="w-full px-4 py-3 border rounded-xl focus-within:ring-2 focus-within:ring-estudio-primary/20 bg-white" value={formData.date} onChange={iso => setFormData(prev => ({ ...prev, date: iso }))} />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Estado</label>
              <select className="w-full px-4 py-3 border rounded-xl focus:ring-2 focus:ring-estudio-primary/20 outline-none bg-white" value={formData.status} onChange={e => setFormData({ ...formData, status: e.target.value as any })}>
                <option value="PAGADO">Cobrado</option>
                <option value="PENDIENTE">Pendiente</option>
              </select>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-50 rounded-xl transition-colors">Cancelar</button>
            <button type="submit" className="flex-1 bg-estudio-dark text-white font-bold py-3 rounded-xl hover:bg-estudio-primary shadow-lg transition-colors">{isEdit ? 'Guardar cambios' : 'Confirmar'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PaymentFormModal;
