// src/components/Reports/ReportsPage.tsx
import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import {
  BarChart3,
  Bike,
  Package,
  DollarSign,
  Users,
  TrendingUp,
  Wifi,
  Star,
  Clock,
  CheckCircle,
  XCircle
} from 'lucide-react';

/* =====================================================
   TYPES
===================================================== */
interface DashboardStats {
  total_corridas: number;
  finalizadas: number;
  em_andamento: number;
  canceladas: number;
  faturamento_total: number;
  ticket_medio: number;
  taxa_conclusao: number;
  motoristas_online: number;
  motoristas_aprovados: number;
  total_passageiros: number;
  avaliacao_media: number;
}

interface MotoristaRanking {
  motorista_id: string;
  name: string;
  total_corridas: number;
  faturamento_total: number;
  avaliacao_media: number;
}

interface ChartData {
  data: string;
  total_corridas: number;
  finalizadas: number;
  canceladas: number;
  faturamento: number;
}

/* =====================================================
   COMPONENTE
===================================================== */
export const ReportsPage: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [ranking, setRanking] = useState<MotoristaRanking[]>([]);
  const [chartData, setChartData] = useState<ChartData[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = async () => {
    setLoading(true);

    try {
      // 🔥 Buscar estatísticas via função RPC
      const { data: statsData, error: statsError } = await supabase
        .rpc('get_dashboard_stats');

      if (statsError) throw statsError;
      setStats(statsData);

      // 🔥 Buscar ranking de motoristas
      const { data: rankingData, error: rankingError } = await supabase
        .rpc('get_motorista_ranking', { p_limit: 20 });

      if (rankingError) throw rankingError;
      setRanking(rankingData || []);

      // 🔥 Buscar dados do gráfico
      const { data: chartData, error: chartError } = await supabase
        .rpc('get_operational_chart_data', { p_days: 7 });

      if (chartError) throw chartError;
      setChartData(chartData || []);

    } catch (error) {
      console.error('Erro ao buscar dados:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();

    // Inscrever para mudanças em tempo real
    const channel = supabase
      .channel('reports-realtime')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'corridas' 
      }, fetchDashboardData)
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'motoristas' 
      }, fetchDashboardData)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (loading || !stats) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin h-8 w-8 border-b-2 border-blue-600 rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Relatórios & Analytics</h1>
        <p className="text-sm text-slate-500">
          Inteligência operacional e desempenho do aplicativo
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
        <StatCard 
          icon={<Package />} 
          title="Total Corridas" 
          value={stats.total_corridas} 
          color="blue"
        />
        <StatCard 
          icon={<CheckCircle />} 
          title="Finalizadas" 
          value={stats.finalizadas} 
          color="green"
        />
        <StatCard 
          icon={<XCircle />} 
          title="Canceladas" 
          value={stats.canceladas} 
          color="red"
        />
        <StatCard 
          icon={<TrendingUp />} 
          title="Taxa Conclusão" 
          value={`${stats.taxa_conclusao.toFixed(1)}%`} 
          color="purple"
        />
        <StatCard 
          icon={<DollarSign />} 
          title="Faturamento Total" 
          value={`R$ ${stats.faturamento_total.toFixed(2)}`} 
          color="emerald"
        />
        <StatCard 
          icon={<DollarSign />} 
          title="Ticket Médio" 
          value={`R$ ${stats.ticket_medio.toFixed(2)}`} 
          color="amber"
        />
        <StatCard 
          icon={<Bike />} 
          title="Motoristas Online" 
          value={stats.motoristas_online} 
          color="orange"
        />
        <StatCard 
          icon={<Users />} 
          title="Motoristas Aprovados" 
          value={stats.motoristas_aprovados} 
          color="indigo"
        />
        <StatCard 
          icon={<Users />} 
          title="Passageiros" 
          value={stats.total_passageiros} 
          color="cyan"
        />
        <StatCard 
          icon={<Star />} 
          title="Avaliação Média" 
          value={stats.avaliacao_media.toFixed(1)} 
          color="yellow"
        />
      </div>

      {/* Gráfico */}
      <div className="bg-white border rounded-xl shadow p-6">
        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          <BarChart3 size={20} className="text-blue-600" />
          Operacional - Últimos 7 dias
        </h2>
        <div className="h-64 flex items-end gap-2">
          {chartData.length === 0 ? (
            <div className="text-center text-slate-400 w-full">
              Nenhum dado disponível
            </div>
          ) : (
            chartData.reverse().map((item, index) => {
              const maxTotal = Math.max(...chartData.map(d => d.total_corridas), 1);
              const height = (item.total_corridas / maxTotal) * 100;
              
              return (
                <div key={index} className="flex-1 flex flex-col items-center gap-2">
                  <div className="w-full flex flex-col items-center gap-1">
                    <div className="relative w-full flex justify-center">
                      <div 
                        className="w-10 bg-blue-500 rounded-t transition-all duration-500"
                        style={{ height: `${Math.max(height, 2)}%`, minHeight: '4px' }}
                      />
                    </div>
                    <div className="text-xs text-slate-500 font-medium">
                      {new Date(item.data).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                    </div>
                    <div className="text-xs text-slate-600 font-bold">
                      {item.total_corridas}
                    </div>
                  </div>
                  <div className="flex gap-1 text-[10px] text-slate-400">
                    <span className="text-green-600">{item.finalizadas}</span>
                    <span className="text-red-500">{item.canceladas}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
        <div className="flex justify-center gap-6 mt-4 text-xs">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-blue-500 rounded" />
            <span>Total</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-green-500 rounded" />
            <span>Finalizadas</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-red-500 rounded" />
            <span>Canceladas</span>
          </div>
        </div>
      </div>

      {/* Ranking */}
      <div className="bg-white border rounded-xl shadow overflow-hidden">
        <header className="p-4 border-b font-bold bg-slate-50 flex items-center gap-2">
          <Users size={20} className="text-blue-600" />
          🏆 Ranking de Motoristas
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 text-left">#</th>
                <th className="px-4 py-3 text-left">Motorista</th>
                <th className="px-4 py-3 text-center">Corridas</th>
                <th className="px-4 py-3 text-center">⭐ Avaliação</th>
                <th className="px-4 py-3 text-center">Faturamento</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {ranking.map((m, index) => (
                <tr key={m.motorista_id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 font-bold text-center">
                    {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`}
                  </td>
                  <td className="px-4 py-3 font-medium">{m.name}</td>
                  <td className="px-4 py-3 text-center">{m.total_corridas}</td>
                  <td className="px-4 py-3 text-center">
                    <span className="flex items-center justify-center gap-1">
                      <Star size={14} className="fill-yellow-400 text-yellow-400" />
                      {m.avaliacao_media?.toFixed(1) || '5.0'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center font-semibold text-emerald-600">
                    R$ {Number(m.faturamento_total).toFixed(2)}
                  </td>
                </tr>
              ))}
              {ranking.length === 0 && (
                <tr>
                  <td className="px-4 py-6 text-center text-slate-500" colSpan={5}>
                    Nenhum motorista encontrado
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Botão atualizar */}
      <div className="flex justify-end">
        <button
          onClick={fetchDashboardData}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors flex items-center gap-2"
        >
          <TrendingUp size={16} />
          Atualizar Dados
        </button>
      </div>
    </div>
  );
};

/* =====================================================
   STAT CARD
===================================================== */
const StatCard = ({
  icon,
  title,
  value,
  color = 'blue'
}: {
  icon: React.ReactNode;
  title: string;
  value: string | number;
  color?: 'blue' | 'green' | 'red' | 'yellow' | 'purple' | 'indigo' | 'orange' | 'emerald' | 'amber' | 'cyan';
}) => {
  const colors: Record<string, string> = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    red: 'bg-red-100 text-red-600',
    yellow: 'bg-yellow-100 text-yellow-600',
    purple: 'bg-purple-100 text-purple-600',
    indigo: 'bg-indigo-100 text-indigo-600',
    orange: 'bg-orange-100 text-orange-600',
    emerald: 'bg-emerald-100 text-emerald-600',
    amber: 'bg-amber-100 text-amber-600',
    cyan: 'bg-cyan-100 text-cyan-600',
  };

  return (
    <div className="bg-white border rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-lg ${colors[color]}`}>
          {icon}
        </div>
        <div>
          <p className="text-xs text-slate-500 uppercase font-medium">{title}</p>
          <p className="text-lg font-bold text-slate-800">{value}</p>
        </div>
      </div>
    </div>
  );
};

export default ReportsPage;