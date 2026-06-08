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
      <div className="bg-white p-3 border border-slate-100 shadow-xl rounded-xl z-50">
        <p className="text-xs font-bold text-slate-500 uppercase mb-1">{label}</p>
        <p className={`text-lg font-bold ${currency === 'ARS' ? 'text-emerald-600' : 'text-blue-600'}`}>
          {currency === 'USD' ? 'U$D' : 'ARS $'} {payload[0].value?.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </p>
      </div>
    );
  }
  return null;
};

export const Dashboard: React.FC<DashboardProps> = ({ state }) => {
  const [chartCurrency, setChartCurrency] = useState<'ARS' | 'USD'>('ARS');
  const [locationFilter, setLocationFilter] = useState<'ALL' | Location>('ALL');
  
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

  // Filtrar pagos según la sede seleccionada Y el rango de fechas
  const filteredPayments = useMemo(() => {
    return state.payments.filter(p => {
       // 1. Filtro por Sede
       const locMatches = locationFilter === 'ALL' || (p.location || 'PICO') === locationFilter;
       if (!locMatches) return false;

       // 2. Filtro por Fecha (Desde)
       if (startDate && p.date < startDate) return false;

       // 3. Filtro por Fecha (Hasta)
       if (endDate && p.date > endDate) return false;

       return true;
    });
  }, [state.payments, locationFilter, startDate, endDate]);

  // Cálculos de Cobros Realizados (Afectados por fecha y sede)
  const totalPaidArs = filteredPayments
    .filter(p => p.currency === 'ARS' && p.status === 'PAGADO')
    .reduce((acc, p) => acc + p.amount, 0);

  const totalPaidUsd = filteredPayments
    .filter(p => p.currency === 'USD' && p.status === 'PAGADO')
    .reduce((acc, p) => acc + p.amount, 0);

  // Cálculos de Restante por Cobrar Global (Deuda de clientes)
  // IMPORTANTE: Esto NO se filtra por fecha, es la deuda histórica global.
  // AHORA: Se filtra por SEDE si está seleccionada.
  const totals = (state.cases || []).reduce((acc, c) => {
    // 1. Determinar Sede del Expediente
    let caseLocation = c.location;
    
    // Si la causa no tiene sede (datos legacy), intentamos inferirla de sus pagos
    if (!caseLocation) {
        const relatedPayment = state.payments.find(p => p.caseId === c.id);
        caseLocation = relatedPayment ? relatedPayment.location : 'PICO'; // Default seguro
    }

    // 2. Aplicar Filtro de Sede
    if (locationFilter !== 'ALL' && caseLocation !== locationFilter) {
        return acc;
    }

    const pactado = c.totalFees || 0;
    
    // Pagos realizados a ESTA causa con conversión (Histórico total, sin filtro de fecha)
    // Usamos state.payments completo porque el saldo se calcula restando TODOS los pagos hechos a la causa,
    // independientemente de si el pago se hizo en la sede correcta (aunque debería coincidir).
    const casePaid = state.payments
      .filter(p => p.caseId === c.id && p.status === 'PAGADO') 
      .reduce((sum, p) => {
        // Misma moneda: suma directa
        if (p.currency === c.currency) {
          return sum + p.amount;
        }
        // Causa en USD, Pago en ARS: Convertir ARS a USD (dividir por cotización)
        if (c.currency === 'USD' && p.currency === 'ARS') {
          const rate = p.exchangeRate && p.exchangeRate > 0 ? p.exchangeRate : 1;
          return sum + (p.amount / rate);
        }
        // Causa en ARS, Pago en USD: Convertir USD a ARS (multiplicar por cotización)
        if (c.currency === 'ARS' && p.currency === 'USD') {
          const rate = p.exchangeRate && p.exchangeRate > 0 ? p.exchangeRate : 1;
          return sum + (p.amount * rate);
        }
        return sum;
      }, 0);
    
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

  // --- LÓGICA PARA EL GRÁFICO (Últimos 6 meses fijos para ver tendencia) ---
  const chartData = useMemo(() => {
    const data = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleString('es-ES', { month: 'short' });
      const year = d.getFullYear().toString().slice(-2);
      
      data.push({ key, name: `${label} ${year}`, amount: 0 });
    }

    // Para el gráfico usamos filteredPayments para respetar la SEDE y FECHAS seleccionadas por el usuario
    // Si el usuario selecciona un rango, el gráfico mostrará data dentro de ese rango que coincida con los meses.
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
      {/* Filtros Superiores: Sede y Fechas */}
      <div className="flex flex-col xl:flex-row gap-4 justify-between items-start xl:items-center bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
          
          {/* Selector de Sede */}
          <div className="flex overflow-x-auto no-scrollbar pb-2 md:pb-0 w-full xl:w-auto">
             <div className="bg-slate-100 p-1 rounded-xl inline-flex shrink-0">
                <button 
                    onClick={() => setLocationFilter('ALL')}
                    className={`px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${locationFilter === 'ALL' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                    Todas las Sedes
                </button>
                <button 
                    onClick={() => setLocationFilter('PICO')}
                    className={`px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${locationFilter === 'PICO' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                    Gral. Pico
                </button>
                <button 
                    onClick={() => setLocationFilter('BA')}
                    className={`px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${locationFilter === 'BA' ? 'bg-white text-purple-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                    Bs. As.
                </button>
             </div>
          </div>

          {/* Selector de Fechas */}
          <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
            {/* Selector de Año Rápido */}
            <select 
              value={selectedYear}
              onChange={handleYearChange}
              className="bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-500 outline-none focus:ring-2 focus:ring-slate-200 cursor-pointer"
            >
              <option value="">Año...</option>
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>

            <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 grow sm:grow-0">
                <span className="text-xs font-bold text-slate-400 uppercase">Desde</span>
                <input 
                    type="date" 
                    className="bg-transparent text-sm font-semibold text-slate-700 outline-none w-full sm:w-auto"
                    value={startDate}
                    onChange={(e) => { setStartDate(e.target.value); setSelectedYear(''); }}
                />
            </div>
            <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 grow sm:grow-0">
                <span className="text-xs font-bold text-slate-400 uppercase">Hasta</span>
                <input 
                    type="date" 
                    className="bg-transparent text-sm font-semibold text-slate-700 outline-none w-full sm:w-auto"
                    value={endDate}
                    onChange={(e) => { setEndDate(e.target.value); setSelectedYear(''); }}
                />
            </div>
            {(startDate || endDate) && (
                <button 
                    onClick={() => { setStartDate(''); setEndDate(''); setSelectedYear(''); }}
                    className="text-xs font-bold text-red-500 hover:bg-red-50 px-3 py-2 rounded-xl transition-colors"
                >
                    Limpiar
                </button>
            )}
          </div>
      </div>

      {/* SECCIÓN DE TOTALES COBRADOS */}
      <div>
          <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest px-1 mb-2">
            Ingresos Percibidos {startDate || endDate ? '(Filtrado por fecha)' : '(Histórico Total)'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            <div className="bg-white p-5 md:p-6 rounded-2xl border border-slate-100 shadow-sm border-l-4 border-l-emerald-500">
              <p className="text-slate-500 text-sm font-medium mb-1">Total Cobrado (ARS)</p>
              <p className="text-2xl md:text-3xl font-bold text-slate-900 truncate">ARS $ {totalPaidArs.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              <div className="mt-2 text-xs text-emerald-600 font-bold uppercase tracking-tighter flex justify-between">
                 <span>{locationFilter === 'ALL' ? 'Todas las sedes' : `Sede ${locationFilter === 'PICO' ? 'Gral. Pico' : 'Bs. As.'}`}</span>
                 {startDate && <span className="text-slate-400">Desde: {startDate}</span>}
              </div>
            </div>
            <div className="bg-white p-5 md:p-6 rounded-2xl border border-slate-100 shadow-sm border-l-4 border-l-blue-500">
              <p className="text-slate-500 text-sm font-medium mb-1">Total Cobrado (USD)</p>
              <p className="text-2xl md:text-3xl font-bold text-slate-900 truncate">U$D {totalPaidUsd.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              <div className="mt-2 text-xs text-blue-600 font-bold uppercase tracking-tighter flex justify-between">
                 <span>{locationFilter === 'ALL' ? 'Todas las sedes' : `Sede ${locationFilter === 'PICO' ? 'Gral. Pico' : 'Bs. As.'}`}</span>
                 {startDate && <span className="text-slate-400">Desde: {startDate}</span>}
              </div>
            </div>
          </div>
      </div>

      {/* SECCIÓN DE GRÁFICO DE EVOLUCIÓN */}
      <div className="bg-white p-4 md:p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
          <h3 className="text-lg font-bold text-slate-800 flex flex-wrap items-center gap-2">
            <span>📈</span> Evolución de Ingresos
            {locationFilter !== 'ALL' && (
                <span className={`text-xs px-2 py-0.5 rounded-full ${locationFilter === 'PICO' ? 'bg-indigo-100 text-indigo-700' : 'bg-purple-100 text-purple-700'}`}>
                    {locationFilter === 'PICO' ? 'Pico' : 'BA'}
                </span>
            )}
          </h3>
          <div className="bg-slate-100 p-1 rounded-xl flex w-full sm:w-auto">
            <button 
              onClick={() => setChartCurrency('ARS')}
              className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${chartCurrency === 'ARS' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
            >
              Pesos (ARS)
            </button>
            <button 
              onClick={() => setChartCurrency('USD')}
              className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${chartCurrency === 'USD' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
            >
              Dólares (USD)
            </button>
          </div>
        </div>
        
        <div className="h-[250px] md:h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis 
                dataKey="name" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#94a3b8', fontSize: 10 }} 
                dy={10}
              />
              <YAxis 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#94a3b8', fontSize: 10 }} 
                tickFormatter={(value) => value >= 1000 ? `${value / 1000}k` : value}
              />
              <Tooltip content={<CustomTooltip currency={chartCurrency} />} cursor={{ fill: '#f8fafc' }} />
              <Bar 
                dataKey="amount" 
                fill={chartCurrency === 'ARS' ? '#10b981' : '#3b82f6'} 
                radius={[6, 6, 0, 0]} 
                barSize={32}
                animationDuration={1500}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* SECCIÓN DE RESTANTE POR COBRAR */}
      <div>
        <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest px-1 flex flex-wrap items-center gap-2 mb-2">
            Por Percibir (Deuda Histórica {locationFilter === 'ALL' ? 'Global' : locationFilter === 'PICO' ? 'Gral. Pico' : 'Bs. As.'})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            <div className="bg-white p-5 md:p-6 rounded-2xl border border-slate-100 shadow-sm border-l-4 border-l-amber-500">
            <p className="text-slate-500 text-sm font-medium mb-1">Restante (ARS)</p>
            <p className="text-2xl md:text-3xl font-bold text-amber-600 truncate">ARS $ {totals.restanteArs.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            <div className="mt-2 text-xs text-amber-500 font-medium">Suma de saldos pendientes</div>
            </div>
            <div className="bg-white p-5 md:p-6 rounded-2xl border border-slate-100 shadow-sm border-l-4 border-l-slate-400">
            <p className="text-slate-500 text-sm font-medium mb-1">Restante (USD)</p>
            <p className="text-2xl md:text-3xl font-bold text-slate-700 truncate">U$D {totals.restanteUsd.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            <div className="mt-2 text-xs text-slate-500 font-medium">Suma de saldos pendientes</div>
            </div>
        </div>
      </div>

      {/* Movimientos Recientes */}
      <div className="bg-white p-4 md:p-6 rounded-2xl border border-slate-100 shadow-sm">
        <h3 className="text-lg font-bold text-slate-800 mb-6 flex flex-wrap items-center gap-2">
          <span>🕒</span> Movimientos {startDate || endDate ? '(Filtrados)' : 'Recientes'}
          {locationFilter !== 'ALL' && (
              <span className="text-xs font-normal text-slate-400 ml-2">
                  (Sede {locationFilter === 'PICO' ? 'Pico' : 'Bs. As.'})
              </span>
          )}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
          {filteredPayments.slice(0, 9).map(payment => (
            <div key={payment.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100 hover:shadow-md transition-shadow">
              <div className="flex items-center gap-3 overflow-hidden">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${payment.currency === 'USD' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
                  {payment.currency}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 line-clamp-1">{payment.concept}</p>
                  <div className="flex items-center gap-1">
                      <p className="text-[10px] text-slate-500 font-medium uppercase truncate max-w-[80px]">{getClientName(payment.clientId)}</p>
                      <span className="text-[10px] text-slate-300">•</span>
                      <p className="text-[9px] font-bold text-slate-400 uppercase">
                        {payment.location === 'BA' ? 'BsAs' : 'Pico'}
                      </p>
                      <span className="text-[10px] text-slate-300">•</span>
                      <p className="text-[9px] text-slate-400">{payment.date}</p>
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0 ml-2">
                <p className="text-sm font-bold text-slate-900">{payment.currency === 'USD' ? 'U$D' : 'ARS $'} {payment.amount.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                <p className={`text-[10px] font-bold uppercase tracking-wider ${payment.status === 'PAGADO' ? 'text-green-600' : 'text-amber-600'}`}>
                  {payment.status}
                </p>
              </div>
            </div>
          ))}
          {filteredPayments.length === 0 && (
            <div className="col-span-full py-12 text-center text-slate-400 italic">
              No hay movimientos que coincidan con los filtros.
            </div>
          )}
        </div>
      </div>
      
      {/* Footer */}
      <div className="mt-8 pt-6 border-t border-slate-200 text-center">
        <p className="text-xs text-slate-400">
          © 2026 Divoy-Altamirano Estudio Jurídico. Todos los derechos reservados. | Desarrollado por <span className="font-bold text-slate-500">INGROMA</span>
        </p>
      </div>
    </div>
  );
};