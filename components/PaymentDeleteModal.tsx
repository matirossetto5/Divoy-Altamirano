import React from 'react';
import { Payment } from '../types';
import { formatDate } from '../utils/date';

interface PaymentDeleteModalProps {
  payment: Payment;
  onConfirm: () => void;
  onCancel: () => void;
}

const formatAmount = (amount: number) =>
  amount.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const PaymentDeleteModal: React.FC<PaymentDeleteModalProps> = ({ payment, onConfirm, onCancel }) => (
  <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[140] flex items-center justify-center p-4">
    <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-2xl animate-in fade-in zoom-in duration-200 border-2 border-red-50">
      <div className="text-center mb-4">
        <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-3 text-red-600">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
        </div>
        <h3 className="text-lg font-bold text-slate-800">¿Eliminar cobro?</h3>
        <p className="text-sm text-slate-500 mt-2">
          Concepto: <span className="font-semibold">{payment.concept}</span>
          <br />
          Monto: <span className="font-semibold">{payment.currency === 'USD' ? 'U$D' : 'ARS $'} {formatAmount(payment.amount)}</span>
          <br />
          Fecha: <span className="font-semibold">{formatDate(payment.date)}</span>
        </p>
      </div>
      <div className="flex gap-3">
        <button onClick={onCancel} className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-50 rounded-xl transition-colors">Cancelar</button>
        <button onClick={onConfirm} className="flex-1 py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 shadow-lg transition-colors">Eliminar</button>
      </div>
    </div>
  </div>
);

export default PaymentDeleteModal;
