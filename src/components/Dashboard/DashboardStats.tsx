// src/components/dashboard/DashboardStats.tsx
import React, { useEffect, useState } from 'react';
import {
  Car,
  UserCheck,
  DollarSign,
  Clock,
  Timer,
  AlertCircle,
  TrendingUp,
  Trophy,
  ThumbsDown,
  Users,
  Wallet,
} from 'lucide-react';
import { supabase } from '../../hooks/useSupabase';

/* =====================================================
   TYPES
===================================================== */
interface DashboardStatsData {
  corridas_hoje: number;
  corridas_andamento: number;
  motoristas_online: number;
  faturamento_dia: number;
  taxas_pendentes: number;
  tempo_medio_corrida: number; // em minutos
  tempo_medio_embarque: number; // em minutos
}

interface DashboardHighlightsData {
  best_motorista_name: string | null;
  best_motorista_rating: number | null;
  best_motorista_total_reviews: number | null;

  worst_motorista_name: string | null;
  worst_motorista_rating: number | null;
  worst_motorista_total_reviews: number | null;

  top_passageiro_corridas_name: string | null;
  top_passageiro_total_corridas: number | null;

  top_passageiro_gasto_name: string | null;
  top_passageiro_total_gasto: number | null;
}

interface StatsCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  color: 'blue' | 'green' | 'orange' | 'red' | 'purple';
}

interface HighlightCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ReactNode;
  color: 'green' | 'red' | 'blue' | 'purple';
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

/* =====================================================
   CARD PADRÃO
===================================================== */
const StatsCard: React.FC<StatsCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  color,
}) => {
  const colorClasses = {
    blue: {
      wrapper: 'from-blue-500/10 to-cyan-500/10 border-blue-100',
      iconBox: 'bg-blue-50 text-blue-600 border-blue-200',
      glow: 'shadow-blue-100',
    },
    green: {
      wrapper: 'from-emerald-500/10 to-green-500/10 border-emerald-100',
      iconBox: 'bg-emerald-50 text-emerald-600 border-emerald-200',
      glow: 'shadow-emerald-100',
    },
    orange: {
      wrapper: 'from-orange-500/10 to-amber-500/10 border-orange-100',
      iconBox: 'bg-orange-50 text-orange-600 border-orange-200',
      glow: 'shadow-orange-100',
    },
    red: {
      wrapper: 'from-red-500/10 to-rose-500/10 border-red-100',
      iconBox: 'bg-red-50 text-red-600 border-red-200',
      glow: 'shadow-red-100',
    },
    purple: {
      wrapper: 'from-violet-500/10 to-purple-500/10 border-violet-100',
      iconBox: 'bg-violet-50 text-violet-600 border-violet-200',
      glow: 'shadow-violet-100',
    },
  };

  const theme = colorClasses[color];

  return (
    <div
      className={`group relative overflow-hidden rounded-2xl border bg-gradient-to-br ${theme.wrapper} bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${theme.glow}`}
    >
      <div className="absolute right-0 top-0 h-24 w-24 rounded-full bg-white/40 blur-2xl" />

      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-2xl md:text-3xl font-bold tracking-tight text-slate-800">
            {value}
          </p>
          {subtitle && (
            <p className="mt-2 text-xs text-slate-500">{subtitle}</p>
          )}
        </div>

        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${theme.iconBox} shadow-sm`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
};

/* =====================================================
   CARD DE DESTAQUE
===================================================== */
const HighlightCard: React.FC<HighlightCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  color,
}) => {
  const colorClasses = {
    green: {
      wrapper: 'from-emerald-500/10 to-green-500/10 border-emerald-100',
      iconBox: 'bg-emerald-50 text-emerald-600 border-emerald-200',
      glow: 'shadow-emerald-100',
    },
    red: {
      wrapper: 'from-red-500/10 to-rose-500/10 border-red-100',
      iconBox: 'bg-red-50 text-red-600 border-red-200',
      glow: 'shadow-red-100',
    },
    blue: {
      wrapper: 'from-blue-500/10 to-cyan-500/10 border-blue-100',
      iconBox: 'bg-blue-50 text-blue-600 border-blue-200',
      glow: 'shadow-blue-100',
    },
    purple: {
      wrapper: 'from-violet-500/10 to-purple-500/10 border-violet-100',
      iconBox: 'bg-violet-50 text-violet-600 border-violet-200',
      glow: 'shadow-violet-100',
    },
  };

  const theme = colorClasses[color];

  return (
    <div
      className={`group relative overflow-hidden rounded-2xl border bg-gradient-to-br ${theme.wrapper} bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${theme.glow}`}
    >
      <div className="absolute right-0 top-0 h-24 w-24 rounded-full bg-white/40 blur-2xl" />

      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-xl md:text-2xl font-bold tracking-tight text-slate-800">
            {value}
          </p>
          {subtitle && (
            <p className="mt-2 text-xs text-slate-500 leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>

        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${theme.iconBox} shadow-sm`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
};

/* =====================================================
   SKELETONS
===================================================== */
const StatsSkeleton = () => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
      {[...Array(7)].map((_, i) => (
        <div
          key={i}
          className="h-36 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="animate-pulse">
            <div className="flex items-start justify-between">
              <div className="space-y-3">
                <div className="h-4 w-28 rounded bg-slate-200" />
                <div className="h-8 w-24 rounded bg-slate-300" />
                <div className="h-3 w-32 rounded bg-slate-200" />
              </div>
              <div className="h-12 w-12 rounded-xl bg-slate-200" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

const HighlightsSkeleton = () => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
      {[...Array(4)].map((_, i) => (
        <div
          key={i}
          className="h-36 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="animate-pulse">
            <div className="flex items-start justify-between">
              <div className="space-y-3">
                <div className="h-4 w-32 rounded bg-slate-200" />
                <div className="h-6 w-28 rounded bg-slate-300" />
                <div className="h-3 w-40 rounded bg-slate-200" />
              </div>
              <div className="h-12 w-12 rounded-xl bg-slate-200" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

/* =====================================================
   DASHBOARD STATS
===================================================== */
export const DashboardStats: React.FC = () => {
  const [stats, setStats] = useState<DashboardStatsData | null>(null);
  const [highlights, setHighlights] = useState<DashboardHighlightsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingHighlights, setLoadingHighlights] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [highlightsErrorMessage, setHighlightsErrorMessage] = useState('');

  const fetchStats = async () => {
    try {
      setLoading(true);
      setErrorMessage('');

      const { data, error } = await supabase
        .from('dashboard_stats_today')
        .select('*')
        .single();

      if (error) {
        throw error;
      }

      setStats(data);
    } catch (error) {
      console.error('Erro ao carregar dashboard:', error);
      setErrorMessage('Não foi possível carregar os indicadores da dashboard.');
    } finally {
      setLoading(false);
    }
  };

  const fetchHighlights = async () => {
    try {
      setLoadingHighlights(true);
      setHighlightsErrorMessage('');

      const { data, error } = await supabase
        .from('dashboard_highlights')
        .select('*')
        .single();

      if (error) {
        throw error;
      }

      setHighlights(data);
    } catch (error) {
      console.error('Erro ao carregar destaques da dashboard:', error);
      setHighlightsErrorMessage('Não foi possível carregar os destaques da operação.');
    } finally {
      setLoadingHighlights(false);
    }
  };

  useEffect(() => {
    fetchStats();
    fetchHighlights();

    const interval = setInterval(() => {
      fetchStats();
      fetchHighlights();
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-8">
      {/* ================= RESUMO DO DIA ================= */}
      <section className="space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-800">
              Visão Geral do Aplicativo de Corridas
            </h3>
            <p className="text-sm text-slate-500">
              Métricas de faturamento, tempo de espera e corridas em tempo real
            </p>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 w-fit">
            <TrendingUp size={14} />
            Dados atualizados automaticamente
          </div>
        </div>

        {loading && !stats ? (
          <StatsSkeleton />
        ) : errorMessage && !stats ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 text-red-600">
                <AlertCircle size={20} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-red-800">
                  Erro ao carregar indicadores
                </h3>
                <p className="mt-1 text-sm text-red-700">{errorMessage}</p>
                <button
                  onClick={fetchStats}
                  className="mt-4 inline-flex items-center rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700"
                >
                  Tentar novamente
                </button>
              </div>
            </div>
          </div>
        ) : stats ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            <StatsCard
              title="Corridas Hoje"
              value={formatNumberBR(stats.corridas_hoje)}
              subtitle="Total de corridas solicitadas hoje"
              icon={<Car size={24} />}
              color="blue"
            />

            <StatsCard
              title="Corridas em Andamento"
              value={formatNumberBR(stats.corridas_andamento)}
              subtitle="Viagens ativas no momento"
              icon={<Clock size={24} />}
              color="orange"
            />

            <StatsCard
              title="Motoristas Online"
              value={formatNumberBR(stats.motoristas_online)}
              subtitle="Profissionais disponíveis no app"
              icon={<UserCheck size={24} />}
              color="green"
            />

            <StatsCard
              title="Faturamento do Dia"
              value={formatCurrencyBRL(stats.faturamento_dia)}
              subtitle="Valor total gerado nas viagens hoje"
              icon={<DollarSign size={24} />}
              color="purple"
            />

            <StatsCard
              title="Taxas Pendentes"
              value={formatNumberBR(stats.taxas_pendentes)}
              subtitle="Comissões ou taxas aguardando repasse"
              icon={<AlertCircle size={24} />}
              color="red"
            />

            <StatsCard
              title="Tempo Médio de Corrida"
              value={`${formatNumberBR(stats.tempo_medio_corrida)} min`}
              subtitle="Duração média das viagens finalizadas"
              icon={<Timer size={24} />}
              color="blue"
            />

            <StatsCard
              title="Tempo Médio de Embarque"
              value={`${formatNumberBR(stats.tempo_medio_embarque)} min`}
              subtitle="Espera do passageiro até o motorista chegar"
              icon={<Clock size={24} />}
              color="orange"
            />
          </div>
        ) : null}
      </section>

      {/* ================= DESTAQUES DA OPERAÇÃO ================= */}
      <section className="space-y-5">
        <div>
          <h3 className="text-lg font-bold text-slate-800">
            Destaques da Operação
          </h3>
          <p className="text-sm text-slate-500">
            Ranking dinâmico de desempenho de motoristas e passageiros
          </p>
        </div>

        {loadingHighlights && !highlights ? (
          <HighlightsSkeleton />
        ) : highlightsErrorMessage && !highlights ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 text-red-600">
                <AlertCircle size={20} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-red-800">
                  Erro ao carregar destaques
                </h3>
                <p className="mt-1 text-sm text-red-700">
                  {highlightsErrorMessage}
                </p>
                <button
                  onClick={fetchHighlights}
                  className="mt-4 inline-flex items-center rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700"
                >
                  Tentar novamente
                </button>
              </div>
            </div>
          </div>
        ) : highlights ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            <HighlightCard
              title="Motorista Melhor Avaliação"
              value={highlights.best_motorista_name || 'Sem dados'}
              subtitle={
                highlights.best_motorista_name
                  ? `${formatNumberBR(highlights.best_motorista_rating || 0)} estrelas • ${formatNumberBR(highlights.best_motorista_total_reviews || 0)} avaliações`
                  : 'Ainda não há avaliações suficientes'
              }
              icon={<Trophy size={22} />}
              color="green"
            />

            <HighlightCard
              title="Motorista Pior Avaliação"
              value={highlights.worst_motorista_name || 'Sem dados'}
              subtitle={
                highlights.worst_motorista_name
                  ? `${formatNumberBR(highlights.worst_motorista_rating || 0)} estrelas • ${formatNumberBR(highlights.worst_motorista_total_reviews || 0)} avaliações`
                  : 'Ainda não há avaliações suficientes'
              }
              icon={<ThumbsDown size={22} />}
              color="red"
            />

            <HighlightCard
              title="Passageiro com Mais Corridas"
              value={highlights.top_passageiro_corridas_name || 'Sem dados'}
              subtitle={
                highlights.top_passageiro_corridas_name
                  ? `${formatNumberBR(highlights.top_passageiro_total_corridas || 0)} corridas realizadas`
                  : 'Nenhum passageiro em destaque ainda'
              }
              icon={<Users size={22} />}
              color="blue"
            />

            <HighlightCard
              title="Passageiro que Mais Investiu"
              value={highlights.top_passageiro_gasto_name || 'Sem dados'}
              subtitle={
                highlights.top_passageiro_gasto_name
                  ? `${formatCurrencyBRL(highlights.top_passageiro_total_gasto || 0)} em corridas`
                  : 'Nenhum gasto registrado ainda'
              }
              icon={<Wallet size={22} />}
              color="purple"
            />
          </div>
        ) : null}
      </section>
    </div>
  );
};