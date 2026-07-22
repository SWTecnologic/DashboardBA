import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from 'recharts';
import { TrendingUp, BarChart3, AlertCircle } from 'lucide-react';
import { supabase } from '../../hooks/useSupabase';

/* =====================================================
   TYPES
===================================================== */
interface ChartData {
  name: string;
  pedidos: number;
  faturamento: number;
}

/* =====================================================
   HELPERS
===================================================== */
const formatCurrencyBRL = (value: number) => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value || 0));
};

const formatNumberBR = (value: number) => {
  return new Intl.NumberFormat('pt-BR').format(Number(value || 0));
};

const dayNameMap: Record<string, string> = {
  monday: 'Segunda',
  mon: 'Segunda',
  segunda: 'Segunda',
  'segunda-feira': 'Segunda',

  tuesday: 'Terça',
  tue: 'Terça',
  tues: 'Terça',
  terça: 'Terça',
  'terça-feira': 'Terça',

  wednesday: 'Quarta',
  wed: 'Quarta',
  quarta: 'Quarta',
  'quarta-feira': 'Quarta',

  thursday: 'Quinta',
  thu: 'Quinta',
  thur: 'Quinta',
  thurs: 'Quinta',
  quinta: 'Quinta',
  'quinta-feira': 'Quinta',

  friday: 'Sexta',
  fri: 'Sexta',
  sexta: 'Sexta',
  'sexta-feira': 'Sexta',

  saturday: 'Sábado',
  sat: 'Sábado',
  sabado: 'Sábado',
  sábado: 'Sábado',

  sunday: 'Domingo',
  sun: 'Domingo',
  domingo: 'Domingo',
};

const translateDayName = (value: string) => {
  if (!value) return '';

  const normalized = value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  return dayNameMap[normalized] || value;
};

/* =====================================================
   COMPONENT
===================================================== */
export const OperationalChart: React.FC = () => {
  const [data, setData] = useState<ChartData[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const fetchChartData = async () => {
    try {
      setLoading(true);
      setErrorMessage('');

      const { data, error } = await supabase
        .from('dashboard_operational_7_days')
        .select('*');

      if (error) {
        throw error;
      }

      setData(data || []);
    } catch (error) {
      console.error('Erro ao carregar gráfico operacional:', error);
      setErrorMessage('Não foi possível carregar a evolução operacional.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchChartData();

    const interval = setInterval(() => {
      fetchChartData();
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  const translatedData = useMemo(() => {
    return data.map((item) => ({
      ...item,
      name: translateDayName(item.name),
    }));
  }, [data]);

  if (loading && data.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="animate-pulse">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div className="space-y-3">
              <div className="h-5 w-56 rounded bg-slate-200" />
              <div className="h-4 w-72 rounded bg-slate-100" />
            </div>
            <div className="h-8 w-36 rounded-full bg-slate-100" />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-100 p-4">
              <div className="mb-4 h-4 w-32 rounded bg-slate-200" />
              <div className="h-56 rounded-xl bg-slate-100" />
            </div>

            <div className="rounded-2xl border border-slate-100 p-4">
              <div className="mb-4 h-4 w-36 rounded bg-slate-200" />
              <div className="h-56 rounded-xl bg-slate-100" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (errorMessage && data.length === 0) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 text-red-600">
            <AlertCircle size={20} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-red-800">
              Erro ao carregar gráfico
            </h3>
            <p className="mt-1 text-sm text-red-700">{errorMessage}</p>
            <button
              onClick={fetchChartData}
              className="mt-4 inline-flex items-center rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700"
            >
              Tentar novamente
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-lg font-bold text-slate-800">
            Evolução Operacional dos Últimos 7 Dias
          </h3>
          <p className="text-sm text-slate-500">
            Acompanhe o volume de pedidos e o faturamento diário da operação
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 w-fit">
          <TrendingUp size={14} />
          Atualização automática
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-100 bg-gradient-to-br from-blue-50/40 to-cyan-50/30 p-4">
          <div className="mb-4 flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-600">
              <BarChart3 size={18} />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-slate-700">
                Pedidos por Dia
              </h4>
              <p className="text-xs text-slate-500">
                Quantidade diária de pedidos registrados
              </p>
            </div>
          </div>

          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={translatedData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" opacity={0.35} />
              <XAxis
                dataKey="name"
                tickLine={false}
                axisLine={false}
                tick={{ fill: '#64748B', fontSize: 12 }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fill: '#64748B', fontSize: 12 }}
                allowDecimals={false}
              />
              <Tooltip
                formatter={(value: number) => [formatNumberBR(value), 'Pedidos']}
                labelFormatter={(label) => `Dia: ${label}`}
                contentStyle={{
                  backgroundColor: '#0F172A',
                  border: 'none',
                  borderRadius: '14px',
                  color: '#FFFFFF',
                  boxShadow: '0 10px 30px rgba(15, 23, 42, 0.35)',
                }}
                cursor={{ fill: 'rgba(59,130,246,0.08)' }}
              />
              <Bar
                dataKey="pedidos"
                name="Pedidos"
                fill="#3B82F6"
                radius={[8, 8, 0, 0]}
                maxBarSize={42}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-2xl border border-slate-100 bg-gradient-to-br from-orange-50/40 to-amber-50/30 p-4">
          <div className="mb-4 flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-orange-200 bg-orange-50 text-orange-600">
              <TrendingUp size={18} />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-slate-700">
                Faturamento Diário
              </h4>
              <p className="text-xs text-slate-500">
                Receita gerada por dia nos últimos 7 dias
              </p>
            </div>
          </div>

          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={translatedData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" opacity={0.35} />
              <XAxis
                dataKey="name"
                tickLine={false}
                axisLine={false}
                tick={{ fill: '#64748B', fontSize: 12 }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fill: '#64748B', fontSize: 12 }}
                tickFormatter={(value) => formatCurrencyBRL(Number(value))}
                width={80}
              />
              <Tooltip
                formatter={(value: number) => [formatCurrencyBRL(value), 'Faturamento']}
                labelFormatter={(label) => `Dia: ${label}`}
                contentStyle={{
                  backgroundColor: '#0F172A',
                  border: 'none',
                  borderRadius: '14px',
                  color: '#FFFFFF',
                  boxShadow: '0 10px 30px rgba(15, 23, 42, 0.35)',
                }}
              />
              <Line
                type="monotone"
                dataKey="faturamento"
                name="Faturamento"
                stroke="#F97316"
                strokeWidth={3}
                dot={{ r: 4, strokeWidth: 2, fill: '#FFFFFF' }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};