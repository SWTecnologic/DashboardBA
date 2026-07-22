// src/App.tsx
import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from './hooks/useSupabase';
import { useRealtimeCorridas } from './services/adminService';
import { supabase } from './lib/supabaseClient';

import { LoginForm } from './components/Auth/LoginForm';
import { Sidebar } from './components/Layout/Sidebar';
import { Header } from './components/Layout/Header';
import { DashboardStats } from './components/Dashboard/DashboardStats';
import { RecentActivity } from './components/Dashboard/RecentActivity';
import { OperationalChart } from './components/Dashboard/OperationalChart';
import { CorridaList } from './components/Corridas/CorridasList';
import { MotoboyList } from './components/Motorista/MotoristaList';
import { ClientList } from './components/Clientes/ClientList';
import { Settings } from './components/Config/Settings';
import { ReportsPage } from './components/Reports/ReportsPage';
import SupportList from './components/Suporte/SupportList';
import SupportChat from './components/Suporte/SupportChat';
import { PushNotifications } from './components/Notifications/PushNotifications';
import MapaMotoboys from './components/Mapa/MapaMotoboys';

function App() {
  const { user, loading, error, signIn, signOut, createAdminUser } = useAuth();
  
  const { 
    corridas, 
    loading: loadingCorridas,
    refetch,
    updateCorridaStatus,
    cancelarCorrida
  } = useRealtimeCorridas(user);

  const [activeSection, setActiveSection] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [motoboysOnlineCount, setMotoboysOnlineCount] = useState(0);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;

    const fetchOnlineCount = async () => {
      const { count } = await supabase
        .from('motoristas')
        .select('*', { count: 'exact', head: true })
        .eq('online', true);

      setMotoboysOnlineCount(count || 0);
    };

    fetchOnlineCount();

    const channel = supabase
      .channel('app-online-counter')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'motoristas' }, fetchOnlineCount)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const chartData = useMemo(() => {
    if (!corridas || corridas.length === 0) return [];

    const days = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;
    const out: { name: string; pedidos: number; faturamento: number }[] = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);

      const pedidosDoDia = corridas.filter((p) => {
        if (!p.created_at) return false;
        const pDate = new Date(p.created_at);
        pDate.setHours(0, 0, 0, 0);
        return pDate.getTime() === d.getTime();
      });

      const faturamento = pedidosDoDia
        .filter((p) => p.status === 'finalizada')
        .reduce((acc, curr) => acc + (curr.valor_final || curr.valor_estimado || 0), 0);

      out.push({
        name: days[d.getDay()],
        pedidos: pedidosDoDia.length,
        faturamento,
      });
    }

    return out;
  }, [corridas]);

  const stats = useMemo(() => {
    if (!corridas) {
      return {
        pedidosHoje: 0,
        entregasAndamento: 0,
        motoboysonline: 0,
        faturamentoDia: 0,
        taxasPendentes: 0,
        tempoMedioEntrega: 0,
      };
    }

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    const pedidosHoje = corridas.filter((p) => {
      if (!p.created_at) return false;
      const pedidoDate = new Date(p.created_at);
      pedidoDate.setHours(0, 0, 0, 0);
      return pedidoDate.getTime() === hoje.getTime();
    }).length;

    const entregasAndamento = corridas.filter((p) => p.status === 'aceita' || p.status === 'em_progresso').length;

    const faturamentoDia = corridas
      .filter((p) => {
        if (!p.created_at) return false;
        const pedidoDate = new Date(p.created_at);
        pedidoDate.setHours(0, 0, 0, 0);
        return pedidoDate.getTime() === hoje.getTime() && p.status === 'finalizada';
      })
      .reduce((total, p) => total + (p.valor_final || p.valor_estimado || 0), 0);

    const taxasPendentes = corridas.filter((p) => p.status === 'finalizada').length;

    return {
      pedidosHoje,
      entregasAndamento,
      motoboysonline: motoboysOnlineCount,
      faturamentoDia: Math.round(faturamentoDia),
      taxasPendentes,
      tempoMedioEntrega: 25,
    };
  }, [corridas, motoboysOnlineCount]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 p-4">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-600 font-medium mb-2">Carregando sistema...</p>
          {error && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 px-3 py-2 rounded mb-3 max-w-md">
              {error}
            </p>
          )}
          <button
            onClick={() => {
              localStorage.clear();
              window.location.reload();
            }}
            className="text-xs text-red-500 hover:text-red-700 border border-red-200 px-3 py-1 rounded bg-white"
          >
            Travou? Limpar sessão
          </button>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div>
        {error && (
          <div className="fixed top-4 right-4 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded z-50 max-w-md">
            <p className="text-sm">{error}</p>
          </div>
        )}
        <LoginForm onLogin={signIn} onCreateAdmin={createAdminUser} />
      </div>
    );
  }

  const renderContent = () => {
    switch (activeSection) {
      case 'dashboard':
        return (
          <div className="space-y-6">
            <DashboardStats stats={stats} />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <RecentActivity pedidos={corridas || []} />
              <OperationalChart data={chartData} />
            </div>
          </div>
        );
      case 'corridas':
      case 'pedidos':
        return (
          <CorridaList 
            pedidos={corridas || []}
            loading={loadingCorridas}
            onUpdateStatus={updateCorridaStatus}
            onCancelOrder={(id) => cancelarCorrida(id, 'Cancelado pelo administrador')}
            onRefresh={refetch}
          />
        );
      case 'motoristas':
      case 'motoboys':
        return <MotoboyList />;
      case 'mapa_motoristas':
      case 'mapa_motoboys':
        return <MapaMotoboys />;
      case 'passageiros':
      case 'clientes':
        return <ClientList />;
      case 'suporte':
        if (selectedTicketId) {
          return <SupportChat ticketId={selectedTicketId} onBack={() => setSelectedTicketId(null)} />;
        }
        return <SupportList onSelectTicket={(id) => setSelectedTicketId(id)} />;
      case 'notificacoes':
        return <PushNotifications />;
      case 'relatorios':
        return <ReportsPage />;
      case 'configuracoes':
        return <Settings />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex">
      <div
        className={`fixed inset-y-0 left-0 z-50 w-64 transform ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 lg:static lg:inset-0 transition-transform duration-200 ease-in-out`}
      >
        <Sidebar
          activeSection={activeSection}
          onSectionChange={(section) => {
            setActiveSection(section);
            setSidebarOpen(false);
            if (section !== 'suporte') setSelectedTicketId(null);
          }}
          onSignOut={signOut}
        />
      </div>

      {sidebarOpen && <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      <div className="flex-1 flex flex-col overflow-hidden">
        <Header sidebarOpen={sidebarOpen} onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} currentSection={activeSection} />
        <main className="flex-1 overflow-auto p-4 md:p-6">
          <div className="max-w-7xl mx-auto">{renderContent()}</div>
        </main>
      </div>
    </div>
  );
}

export default App;