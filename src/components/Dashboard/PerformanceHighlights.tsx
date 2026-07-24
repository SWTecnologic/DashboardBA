// src/components/dashboard/PerformanceHighlights.tsx
import React, { useEffect, useState } from 'react';
import {
  Trophy,
  ThumbsDown,
  Users,
  Wallet,
  AlertCircle,
} from 'lucide-react';
import { supabase } from '../../hooks/useSupabase';

interface HighlightsData {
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

interface HighlightCardProps {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
  theme: 'green' | 'red' | 'blue' | 'purple';
}

const formatCurrencyBRL = (value: number) => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value || 0));
};

const formatNumberBR = (value: number) => {
  return new Intl.NumberFormat('pt-BR').format(Number(value || 0));
};

const getInitials = (name: string) => {
  if (!name) return '?';

  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length === 1) return parts[0][0]?.toUpperCase() || '?';

  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
};

const HighlightCard: React.FC<HighlightCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  theme,
}) => {
  const themes = {
    green: {
      wrapper: 'from-emerald-500/10 to-green-500/10 border-emerald-100',
      iconBox: 'bg-emerald-50 text-emerald-600 border-emerald-200',
      avatar: 'from-emerald-500 to-green-500',
    },
    red: {
      wrapper: 'from-red-500/10 to-rose-500/10 border-red-100',
      iconBox: 'bg-red-50 text-red-600 border-red-200',
      avatar: 'from-red-500 to-rose-500',
    },
    blue: {
      wrapper: 'from-blue-500/10 to-cyan-500/10 border-blue-100',
      iconBox: 'bg-blue-50 text-blue-600 border-blue-200',
      avatar: 'from-blue-500 to-cyan-500',
    },
    purple: {
      wrapper: 'from-violet-500/10 to-purple-500/10 border-violet-100',
      iconBox: 'bg-violet-50 text-violet-600 border-violet-200',
      avatar: 'from-violet-500 to-purple-500',
    },
  };

  const currentTheme = themes[theme];

  return (
    <div
      className={`group relative overflow-hidden rounded-2xl border bg-gradient-to-br ${currentTheme.wrapper} bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg`}
    >
      <div className="absolute right-0 top-0 h-24 w-24 rounded-full bg-white/40 blur-2xl" />

      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-slate-500">{title}</p>

          <div className="mt-4 flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${currentTheme.avatar} text-sm font-bold text-white shadow-sm`}
            >
              {value && value !== 'Sem dados' ? getInitials(value) : '?'}
            </div>

            <div className="min-w-0">
              <h4 className="truncate text-lg font-bold text-slate-800">
                {value}
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                {subtitle}
              </p>
            </div>
          </div>
        </div>

        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${currentTheme.iconBox}`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
};

const HighlightsSkeleton = () => {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
      {[...Array(4)].map((_, index) => (
        <div
          key={index}
          className="h-40 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="animate-pulse">
            <div className="flex items-start justify-between">
              <div className="space-y-3">
                <div className="h-4 w-36 rounded bg-slate-200" />
                <div className="mt-4 flex items-center gap-3">
                  <div className="h-11 w-11 rounded-full bg-slate-200" />
                  <div className="space-y-2">
                    <div className="h-5 w-28 rounded bg-slate-300" />
                    <div className="h-3 w-40 rounded bg-slate-200" />
                  </div>
                </div>
              </div>
              <div className="h-12 w-12 rounded-xl bg-slate-200" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export const PerformanceHighlights: React.FC = () => {
  const [data, setData] = useState<HighlightsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const fetchHighlights = async () => {
    try {
      setLoading(true);
      setErrorMessage('');

      const { data, error } = await supabase
        .from('dashboard_highlights')
        .select('*')
        .single();

      if (error) {
        throw error;
      }

      setData(data);
    } catch (error) {
      console.error('Erro ao carregar destaques da dashboard:', error);
      setErrorMessage('Não foi possível carregar os destaques da operação.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHighlights();

    const interval = setInterval(() => {
      fetchHighlights();
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  if (loading && !data) {
    return <HighlightsSkeleton />;
  }

  if (errorMessage && !data) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 text-red-600">
            <AlertCircle size={20} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-red-800">
              Erro ao carregar destaques
            </h3>
            <p className="mt-1 text-sm text-red-700">{errorMessage}</p>
            <button
              onClick={fetchHighlights}
              className="mt-4 inline-flex items-center rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700"
            >
              Tentar novamente
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-bold text-slate-800">
          Destaques da Operação de Corridas
        </h3>
        <p className="text-sm text-slate-500">
          Ranking atualizado dos principais motoristas e passageiros da plataforma
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
        <HighlightCard
          title="Motorista Melhor Avaliação"
          value={data.best_motorista_name || 'Sem dados'}
          subtitle={
            data.best_motorista_name
              ? `${formatNumberBR(data.best_motorista_rating || 0)} estrelas • ${formatNumberBR(data.best_motorista_total_reviews || 0)} avaliações`
              : 'Ainda não há avaliações suficientes'
          }
          icon={<Trophy size={22} />}
          theme="green"
        />

        <HighlightCard
          title="Motorista Pior Avaliação"
          value={data.worst_motorista_name || 'Sem dados'}
          subtitle={
            data.worst_motorista_name
              ? `${formatNumberBR(data.worst_motorista_rating || 0)} estrelas • ${formatNumberBR(data.worst_motorista_total_reviews || 0)} avaliações`
              : 'Ainda não há avaliações suficientes'
          }
          icon={<ThumbsDown size={22} />}
          theme="red"
        />

        <HighlightCard
          title="Passageiro com Mais Corridas"
          value={data.top_passageiro_corridas_name || 'Sem dados'}
          subtitle={
            data.top_passageiro_corridas_name
              ? `${formatNumberBR(data.top_passageiro_total_corridas || 0)} corridas realizadas`
              : 'Nenhum passageiro em destaque ainda'
          }
          icon={<Users size={22} />}
          theme="blue"
        />

        <HighlightCard
          title="Passageiro que Mais Investiu"
          value={data.top_passageiro_gasto_name || 'Sem dados'}
          subtitle={
            data.top_passageiro_gasto_name
              ? `${formatCurrencyBRL(data.top_passageiro_total_gasto || 0)} em corridas`
              : 'Nenhum gasto registrado ainda'
          }
          icon={<Wallet size={22} />}
          theme="purple"
        />
      </div>
    </div>
  );
};