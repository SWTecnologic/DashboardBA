// src/components/Dashboard/RecentActivity.tsx
import React, { useEffect, useState } from 'react';
import {
  Clock,
  MapPin,
  CheckCircle,
  XCircle,
  AlertCircle,
  Package,
  Bike,
  User
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';

/* =====================================================
   TYPES
===================================================== */
interface RecentPedido {
  id: string;
  status: string;
  delivery_address: string | null;
  price: number | null;
  created_at: string;
  cliente_nome: string | null;
  motorista_nome: string | null;
}

/* =====================================================
   COMPONENT
===================================================== */
export const RecentActivity: React.FC = () => {
  const [pedidos, setPedidos] = useState<RecentPedido[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRecentActivity = async () => {
    setLoading(true);
    setError(null);

    try {
      const { data, error } = await supabase
        .from('recent_activity_dashboard')
        .select('*');

      if (error) {
        throw error;
      }

      setPedidos(data || []);
    } catch (error) {
      console.error('Erro ao buscar atividade recente:', error);
      setError('Não foi possível carregar a atividade recente.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecentActivity();

    // Atualizar a cada 30 segundos
    const interval = setInterval(fetchRecentActivity, 30000);
    return () => clearInterval(interval);
  }, []);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'finalizada':
        return <CheckCircle size={18} className="text-green-500" />;
      case 'cancelada':
        return <XCircle size={18} className="text-red-500" />;
      case 'em_progresso':
        return <Clock size={18} className="text-blue-500" />;
      case 'aceita':
        return <Bike size={18} className="text-purple-500" />;
      default:
        return <AlertCircle size={18} className="text-yellow-500" />;
    }
  };

  const getStatusText = (status: string) => {
    const map: Record<string, string> = {
      'solicitada': 'Solicitada',
      'aceita': 'Aceita',
      'em_progresso': 'Em Rota',
      'finalizada': 'Finalizada',
      'cancelada': 'Cancelada'
    };
    return map[status] || status;
  };

  const getStatusColor = (status: string) => {
    const map: Record<string, string> = {
      'solicitada': 'bg-yellow-100 text-yellow-700',
      'aceita': 'bg-purple-100 text-purple-700',
      'em_progresso': 'bg-blue-100 text-blue-700',
      'finalizada': 'bg-green-100 text-green-700',
      'cancelada': 'bg-red-100 text-red-700'
    };
    return map[status] || 'bg-gray-100 text-gray-700';
  };

  const formatCurrency = (value: number | null) => {
    if (value === null || value === undefined) return 'R$ 0,00';
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value);
  };

  const formatTime = (date: string) => {
    try {
      return new Date(date).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return '--:--';
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 h-full">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-800">Atividade Recente</h2>
          <span className="text-xs text-slate-400">Carregando...</span>
        </div>
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex items-start space-x-3 p-3 animate-pulse">
              <div className="w-10 h-10 bg-slate-200 rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-slate-200 rounded w-3/4" />
                <div className="h-3 bg-slate-200 rounded w-1/2" />
                <div className="h-3 bg-slate-200 rounded w-1/4" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 h-full">
        <h2 className="text-lg font-semibold text-slate-800 mb-4">Atividade Recente</h2>
        <div className="text-center text-red-500 py-8">
          <AlertCircle size={32} className="mx-auto mb-2" />
          <p className="text-sm">{error}</p>
          <button
            onClick={fetchRecentActivity}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition-colors"
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  if (pedidos.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 h-full">
        <h2 className="text-lg font-semibold text-slate-800 mb-4">Atividade Recente</h2>
        <div className="text-center text-slate-500 py-8">
          <Package size={32} className="mx-auto mb-2 opacity-30" />
          <p>Nenhuma corrida recente.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 h-full">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-slate-800">Atividade Recente</h2>
        <span className="text-xs text-slate-400">{pedidos.length} corridas</span>
      </div>

      <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
        {pedidos.map((pedido) => (
          <div
            key={pedido.id}
            className="flex items-start space-x-3 p-3 hover:bg-slate-50 rounded-lg transition-colors border border-transparent hover:border-slate-200"
          >
            <div className="mt-1 bg-blue-50 p-2 rounded-full shrink-0">
              <Package size={20} className="text-blue-600" />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex justify-between items-start gap-2">
                <p className="text-sm font-medium text-slate-900 truncate">
                  Corrida #{pedido.id.slice(0, 8)}
                </p>
                <div className="flex items-center gap-1 shrink-0">
                  {getStatusIcon(pedido.status)}
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${getStatusColor(pedido.status)}`}>
                    {getStatusText(pedido.status)}
                  </span>
                </div>
              </div>

              <div className="mt-1 flex items-center text-xs text-slate-500 space-x-2">
                <MapPin size={12} className="shrink-0" />
                <span className="truncate">
                  {pedido.delivery_address || 'Endereço não informado'}
                </span>
              </div>

              <div className="mt-1 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3 text-slate-400">
                  <span>{formatTime(pedido.created_at)}</span>
                  {pedido.motorista_nome && (
                    <span className="flex items-center gap-1">
                      <Bike size={12} />
                      {pedido.motorista_nome}
                    </span>
                  )}
                  {pedido.cliente_nome && (
                    <span className="flex items-center gap-1">
                      <User size={12} />
                      {pedido.cliente_nome}
                    </span>
                  )}
                </div>
                <span className="font-semibold text-slate-700">
                  {formatCurrency(pedido.price)}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default RecentActivity;