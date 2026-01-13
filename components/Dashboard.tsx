
import React from 'react';
import { AppState } from '../types';

interface DashboardProps {
  state: AppState;
}

export const Dashboard: React.FC<DashboardProps> = ({ state }) => {
  // Cálculos de Cobros Realizados
  const totalPaidArs = state.payments
    .filter(p => p.currency === 'ARS' && p.status === 'PAGADO')
    .reduce((acc, p) => acc + p.amount, 0);

  const totalPaidUsd = state.payments
    .filter(p => p.currency === 'USD' && p.status === 'PAGADO')
    .reduce((acc, p) => acc + p.amount, 0);

  // Cálculos de Restante por Cobrar Global
  // Iteramos sobre las CAUSAS (Expedientes) para sumar los saldos
  const totals = (state.cases || []).reduce((acc, c) => {
    const pactado = c.totalFees || 0;
    
    // Pagos realizados a ESTA causa
    const casePaid = state.payments
      .filter(p => p.caseId === c.id && p.status === 'PAGADO' && p.currency === c.currency) // Asumimos misma moneda
      .reduce((sum, p) => sum + p.amount, 0);
    
    const restante = Math.max(0, pactado - casePaid);

    if (c.currency === 'ARS') {
      acc.restanteArs += restante;
    } else {
      acc.restanteUsd += restante;
    }
    return acc;
  }, { restanteArs: 0, restanteUsd: 0 });

  const getClientName = (id: string) => {
    const c = state.clients.find(cl => cl.id === id);
    return c ? `${c.lastName}, ${c.firstName}` : '';
  };

  return (
    <div className="space-y-6">
      {/* SECCIÓN DE TOTALES COBRADOS */}
      <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest px-1">Resumen de Cobros</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm border-l-4 border-l-emerald-500">
          <p className="text-slate-500 text-sm font-medium mb-1">Total Cobrado (ARS)</p>
          <p className="text-3xl font-bold text-slate-900">${totalPaidArs.toLocaleString('es-AR')}</p>
          <div className="mt-2 text-xs text-emerald-600 font-bold uppercase tracking-tighter">Fondos en Pesos</div>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm border-l-4 border-l-blue-500">
          <p className="text-slate-500 text-sm font-medium mb-1">Total Cobrado (USD)</p>
          <p className="text-3xl font-bold text-slate-900">U$D {totalPaidUsd.toLocaleString('en-US')}</p>
          <div className="mt-2 text-xs text-blue-600 font-bold uppercase tracking-tighter">Activos en Dólares</div>
        </div>
      </div>

      {/* SECCIÓN DE RESTANTE POR COBRAR */}
      <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest px-1">Por Percibir (Honorarios Pendientes)</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm border-l-4 border-l-amber-500">
          <p className="text-slate-500 text-sm font-medium mb-1">Restante Global (ARS)</p>
          <p className="text-3xl font-bold text-amber-600">${totals.restanteArs.toLocaleString('es-AR')}</p>
          <div className="mt-2 text-xs text-amber-500 font-medium">Suma de saldos de expedientes en ARS</div>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm border-l-4 border-l-slate-400">
          <p className="text-slate-500 text-sm font-medium mb-1">Restante Global (USD)</p>
          <p className="text-3xl font-bold text-slate-700">U$D {totals.restanteUsd.toLocaleString('en-US')}</p>
          <div className="mt-2 text-xs text-slate-500 font-medium">Suma de saldos de expedientes en USD</div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
          <span>🕒</span> Últimos Movimientos
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {state.payments.slice(0, 9).map(payment => (
            <div key={payment.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100 hover:shadow-md transition-shadow">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-xs font-bold ${payment.currency === 'USD' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
                  {payment.currency}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 line-clamp-1">{payment.concept}</p>
                  <p className="text-[10px] text-slate-500 font-medium uppercase truncate w-32">{getClientName(payment.clientId)}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold text-slate-900">{payment.currency === 'USD' ? 'U$D' : '$'} {payment.amount.toLocaleString()}</p>
                <p className={`text-[10px] font-bold uppercase tracking-wider ${payment.status === 'PAGADO' ? 'text-green-600' : 'text-amber-600'}`}>
                  {payment.status}
                </p>
              </div>
            </div>
          ))}
          {state.payments.length === 0 && (
            <div className="col-span-full py-12 text-center text-slate-400 italic">
              No hay movimientos registrados recientemente.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
