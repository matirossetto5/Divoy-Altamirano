import React, { useState } from 'react';
import { Payment, Client, Case } from '../types';
import { formatDate } from '../utils/date';
import PaymentFormModal from './PaymentFormModal';
import PaymentDeleteModal from './PaymentDeleteModal';
import DateInput from './DateInput';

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
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null);

  // Estados para filtro de fechas
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedYear, setSelectedYear] = useState('');

  // Años disponibles: año actual y todos los años con cobros registrados
  const currentYear = new Date().getFullYear();
  const years = Array.from(new Set([
    currentYear,
    ...payments.map(p => parseInt((p.date || '').slice(0, 4), 10)).filter(y => !isNaN(y))
  ])).sort((a, b) => b - a);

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

  // Filtrado de pagos
  const filteredPayments = payments.filter(p => {
    if (startDate && p.date < startDate) return false;
    if (endDate && p.date > endDate) return false;
    return true;
  });

  const handleSave = (payment: Payment, isEdit: boolean) => {
    isEdit ? onUpdatePayment(payment) : onAddPayment(payment);
  };

  const handleDelete = () => {
    if (paymentToDelete) {
      onDeletePayment(paymentToDelete.id);
      setPaymentToDelete(null);
    }
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingPayment(null);
  };

  const getClientName = (id: string) => {
    const c = clients.find(c => c.id === id);
    return c ? `${c.lastName}, ${c.firstName}` : 'Desconocido';
  };

  const getCaseTitle = (id: string) => cases.find(c => c.id === id)?.title || '---';

  const startEdit = (e: React.MouseEvent, payment: Payment) => {
    e.stopPropagation();
    setEditingPayment(payment);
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
              <option value="">Todos los años</option>
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>

            <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 w-full sm:w-auto">
                <span className="text-xs font-bold text-slate-400 uppercase">Desde</span>
                <DateInput
                    className="text-sm font-semibold text-slate-700 w-full sm:w-32"
                    value={startDate}
                    onChange={(iso) => { setStartDate(iso); setSelectedYear(''); }}
                />
            </div>
            <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 w-full sm:w-auto">
                <span className="text-xs font-bold text-slate-400 uppercase">Hasta</span>
                <DateInput
                    className="text-sm font-semibold text-slate-700 w-full sm:w-32"
                    value={endDate}
                    onChange={(iso) => { setEndDate(iso); setSelectedYear(''); }}
                />
            </div>
            
            <button onClick={() => { setEditingPayment(null); setShowModal(true); }} className="w-full sm:w-auto bg-estudio-dark hover:bg-estudio-primary text-white px-6 py-2 rounded-xl font-semibold transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2 shrink-0">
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
                  <td className="px-6 py-4 text-sm text-slate-600 whitespace-nowrap">{formatDate(payment.date)}</td>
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
                        className="flex items-center gap-1 text-blue-600 bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 transition-colors rounded-lg border border-blue-100 text-xs font-bold"
                        title="Editar cobro"
                      >
                        <svg className="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                        Editar
                      </button>
                      <button 
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setPaymentToDelete(payment); }}
                        className="flex items-center gap-1 text-red-600 bg-red-50 hover:bg-red-100 px-2.5 py-1.5 transition-colors rounded-lg border border-red-100 text-xs font-bold"
                        title="Eliminar cobro"
                      >
                        <svg className="w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        Borrar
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
              <span className="text-xs font-bold text-slate-400">{formatDate(payment.date)}</span>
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
                 <button onClick={(e) => startEdit(e, payment)} className="flex items-center gap-1 px-2.5 py-2 bg-blue-50 text-blue-600 rounded-lg text-xs font-bold" title="Editar cobro">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg> Editar
                 </button>
                 <button onClick={(e) => { e.stopPropagation(); setPaymentToDelete(payment); }} className="flex items-center gap-1 px-2.5 py-2 bg-red-50 text-red-500 rounded-lg text-xs font-bold" title="Eliminar cobro">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg> Borrar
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
        <PaymentFormModal
          clients={clients}
          cases={cases}
          payment={editingPayment}
          onSave={handleSave}
          onClose={closeModal}
        />
      )}

      {/* Modal Eliminación Pago */}
      {paymentToDelete && (
        <PaymentDeleteModal
          payment={paymentToDelete}
          onConfirm={handleDelete}
          onCancel={() => setPaymentToDelete(null)}
        />
      )}
    </div>
  );
};