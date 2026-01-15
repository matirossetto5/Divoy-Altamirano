import React, { useState, useMemo } from 'react';
import { AppState, Location } from '../types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface DashboardProps {
  state: AppState;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: any[];
  label?: string;
  currency: string;
}

// Componente personalizado para el Tooltip del gráfico
const CustomTooltip = ({ active, payload, label, currency }: CustomTooltipProps) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white p-3 border border-slate-100 shadow-xl rounded-xl">
        <p className="text-xs font-bold text-slate-500 uppercase mb-1">{label}</p>
        <p className={`text-lg font-bold ${currency === 'ARS' ? 'text-emerald-600' : 'text-blue-600'}`}>
          {currency === 'USD' ? 'U$D' : '$'} {payload[0].value?.toLocaleString('es-AR')}
        </p>
      </div>
    );
  }
  return null;
};

export const Dashboard: React.FC<DashboardProps> = ({ state }) => {
  const [chartCurrency, setChartCurrency] = useState<'ARS' | 'USD'>('ARS');
  const [locationFilter, setLocationFilter] = useState<'ALL' | Location>('ALL');

  // Filtrar pagos según la sede seleccionada
  // Si no tiene 'location' definido (datos antiguos), asumimos que es 'PICO' o se muestra en 'ALL'
  const filteredPayments = useMemo(() => {
    return state.payments.filter(p => {
       if (locationFilter === 'ALL') return true;
       // Retrocompatibilidad: si no tiene location, asumimos PICO
       const loc = p.location || 'PICO'; 
       return loc === locationFilter;
    });
  }, [state.payments, locationFilter]);

  // Cálculos de Cobros Realizados (Usando la lista FILTRADA)
  const totalPaidArs = filteredPayments
    .filter(p => p.currency === 'ARS' && p.status === 'PAGADO')
    .reduce((acc, p) => acc + p.amount, 0);

  const totalPaidUsd = filteredPayments
    .filter(p => p.currency === 'USD' && p.status === 'PAGADO')
    .reduce((acc, p) => acc + p.amount, 0);

  // Cálculos de Restante por Cobrar Global
  // NOTA: El pactado es global por causa, no por sede. 
  // Para el cálculo de deuda "Por Percibir", usamos TODOS los pagos (state.payments) para saber la deuda real del cliente.
  // Sin embargo, si filtramos por Sede, podríamos querer ver solo lo que falta cobrar en esa sede, pero las causas no tienen sede.
  // Por ende, mantendremos "Por Percibir" como una métrica Global para evitar confusión, indicando que es el saldo total de expedientes.
  const totals = (state.cases || []).reduce((acc, c) => {
    const pactado = c.totalFees || 0;
    
    // Pagos realizados a ESTA causa (GLOBALES para calcular deuda real)
    const casePaid = state.payments
      .filter(p => p.caseId === c.id && p.status === 'PAGADO' && p.currency === c.currency) 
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

  // --- LÓGICA PARA EL GRÁFICO (Usando FILTRADA) ---
  const chartData = useMemo(() => {
    // 1. Generar los últimos 6 meses
    const data = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleString('es-ES', { month: 'short' });
      const year = d.getFullYear().toString().slice(-2);
      
      data.push({ key, name: `${label} ${year}`, amount: 0 });
    }

    // 2. Llenar con datos FILTRADOS
    filteredPayments.forEach(p => {
      if (p.status !== 'PAGADO' || p.currency !== chartCurrency) return;
      const pDateKey = p.date.substring(0, 7); 
      const monthEntry = data.find(m => m.key === pDateKey);
      if (monthEntry) {
        monthEntry.amount += p.amount;
      }
    });

    return data;
  }, [filteredPayments, chartCurrency]);

  return (
    <div className="space-y-6">
      {/* Selector de Sede */}
      <div className="flex justify-center md:justify-start mb-2">
         <div className="bg-white p-1 rounded-xl border border-slate-200 shadow-sm inline-flex">
            <button 
                onClick={() => setLocationFilter('ALL')}
                className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${locationFilter === 'ALL' ? 'bg-slate-800 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
            >
                Todo el Estudio
            </button>
            <div className="w-px bg-slate-200 my-1 mx-1"></div>
            <button 
                onClick={() => setLocationFilter('PICO')}
                className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${locationFilter === 'PICO' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-indigo-50'}`}
            >
                Gral. Pico
            </button>
            <button 
                onClick={() => setLocationFilter('BA')}
                className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${locationFilter === 'BA' ? 'bg-purple-600 text-white shadow-md' : 'text-slate-500 hover:bg-purple-50'}`}
            >
                Buenos Aires
            </button>
         </div>
      </div>

      {/* SECCIÓN DE TOTALES COBRADOS (Afectado por Filtro) */}
      <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest px-1">
        Ingresos en Caja {locationFilter === 'ALL' ? 'Total' : locationFilter === 'PICO' ? '(Gral. Pico)' : '(Buenos Aires)'}
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm border-l-4 border-l-emerald-500">
          <p className="text-slate-500 text-sm font-medium mb-1">Total Cobrado (ARS)</p>
          <p className="text-3xl font-bold text-slate-900">${totalPaidArs.toLocaleString('es-AR')}</p>
          <div className="mt-2 text-xs text-emerald-600 font-bold uppercase tracking-tighter">
             {locationFilter === 'ALL' ? 'Todas las sedes' : `Sede ${locationFilter === 'PICO' ? 'Gral. Pico' : 'Bs. As.'}`}
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm border-l-4 border-l-blue-500">
          <p className="text-slate-500 text-sm font-medium mb-1">Total Cobrado (USD)</p>
          <p className="text-3xl font-bold text-slate-900">U$D {totalPaidUsd.toLocaleString('en-US')}</p>
          <div className="mt-2 text-xs text-blue-600 font-bold uppercase tracking-tighter">
             {locationFilter === 'ALL' ? 'Todas las sedes' : `Sede ${locationFilter === 'PICO' ? 'Gral. Pico' : 'Bs. As.'}`}
          </div>
        </div>
      </div>

      {/* SECCIÓN DE GRÁFICO DE EVOLUCIÓN (Afectado por Filtro) */}
      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <span>📈</span> Evolución de Ingresos
            {locationFilter !== 'ALL' && (
                <span className={`text-xs px-2 py-0.5 rounded-full ${locationFilter === 'PICO' ? 'bg-indigo-100 text-indigo-700' : 'bg-purple-100 text-purple-700'}`}>
                    {locationFilter === 'PICO' ? 'Pico' : 'BA'}
                </span>
            )}
          </h3>
          <div className="bg-slate-100 p-1 rounded-xl flex">
            <button 
              onClick={() => setChartCurrency('ARS')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${chartCurrency === 'ARS' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
            >
              Pesos (ARS)
            </button>
            <button 
              onClick={() => setChartCurrency('USD')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${chartCurrency === 'USD' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
            >
              Dólares (USD)
            </button>
          </div>
        </div>
        
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis 
                dataKey="name" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#94a3b8', fontSize: 11 }} 
                dy={10}
              />
              <YAxis 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#94a3b8', fontSize: 11 }} 
                tickFormatter={(value) => value >= 1000 ? `${value / 1000}k` : value}
              />
              <Tooltip content={<CustomTooltip currency={chartCurrency} />} cursor={{ fill: '#f8fafc' }} />
              <Bar 
                dataKey="amount" 
                fill={chartCurrency === 'ARS' ? '#10b981' : '#3b82f6'} 
                radius={[6, 6, 0, 0]} 
                barSize={40}
                animationDuration={1500}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* SECCIÓN DE RESTANTE POR COBRAR (Global - No afectado por filtro de sede porque las deudas son del cliente al estudio) */}
      <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest px-1 flex items-center gap-2">
        Por Percibir (Deuda Global de Clientes)
        <span className="text-[9px] bg-slate-100 text-slate-500 px-2 rounded-full py-0.5 normal-case font-normal border border-slate-200">Independiente de la sede</span>
      </h2>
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
          {locationFilter !== 'ALL' && (
              <span className="text-xs font-normal text-slate-400 ml-2">
                  (Filtrado por sede {locationFilter === 'PICO' ? 'Pico' : 'Bs. As.'})
              </span>
          )}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPayments.slice(0, 9).map(payment => (
            <div key={payment.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100 hover:shadow-md transition-shadow">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-xs font-bold ${payment.currency === 'USD' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
                  {payment.currency}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 line-clamp-1">{payment.concept}</p>
                  <div className="flex items-center gap-1">
                      <p className="text-[10px] text-slate-500 font-medium uppercase truncate max-w-[80px]">{getClientName(payment.clientId)}</p>
                      <span className="text-[10px] text-slate-300">•</span>
                      <p className="text-[9px] font-bold text-slate-400 uppercase">
                        {payment.location === 'BA' ? 'BsAs' : 'Pico'}
                      </p>
                  </div>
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
          {filteredPayments.length === 0 && (
            <div className="col-span-full py-12 text-center text-slate-400 italic">
              No hay movimientos registrados para esta sede recientemente.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};