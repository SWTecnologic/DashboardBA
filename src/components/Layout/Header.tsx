import React from 'react';
import {
  Bell,
  Menu,
  X,
  Sparkles,
  CalendarDays,
  MessageSquare,
  Car, // 👈 ÍCONE DE CARRO PARA TRANSPORTE
} from 'lucide-react';
import { useRealtimeNotificacoes } from '../../hooks/useRealtime';

interface HeaderProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  currentSection: string;
}

const sectionTitles: Record<string, string> = {
  dashboard: 'Dashboard Principal',
  corridas: 'Gestão de Corridas',        // 👈 ANTES: pedidos
  motoristas: 'Gestão de Motoristas',    // 👈 ANTES: motoboys
  mapa_motoristas: 'Mapa dos Motoristas', // 👈 ANTES: mapa_motoboys
  passageiros: 'Gestão de Passageiros',   // 👈 ANTES: clientes
  notificacoes: 'Central de Notificações',
  relatorios: 'Relatórios e Analytics',
  configuracoes: 'Configurações do Sistema',
  suporte: 'Central de Suporte',
};

const sectionDescriptions: Record<string, string> = {
  dashboard: 'Acompanhe os principais indicadores da operação em tempo real.',
  corridas: 'Gerencie corridas, status, motoristas e fluxo operacional.',
  motoristas: 'Visualize desempenho, aprovações e disponibilidade dos motoristas.',
  mapa_motoristas: 'Monitore em tempo real a localização e o status dos motoristas.',
  passageiros: 'Acompanhe cadastros, corridas e comportamento dos passageiros.',
  notificacoes: 'Envie alertas e acompanhe notificações da plataforma.',
  relatorios: 'Analise métricas, resultados e evolução da operação.',
  configuracoes: 'Ajuste parâmetros, preços e opções gerais do sistema.',
  suporte: 'Gerencie chamados de suporte e atenda clientes em tempo real.',
};

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export const Header: React.FC<HeaderProps> = ({
  sidebarOpen,
  onToggleSidebar,
  currentSection,
}) => {
  const { unreadCount } = useRealtimeNotificacoes();

  const sectionTitle = sectionTitles[currentSection] || 'Dashboard';
  const sectionDescription =
    sectionDescriptions[currentSection] ||
    'Acompanhe os dados da plataforma em tempo real.';

  const formattedDate = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl px-4 sm:px-6 py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <button
            onClick={onToggleSidebar}
            className="lg:hidden mt-1 p-2 hover:bg-slate-100 rounded-xl transition-colors"
            type="button"
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                <Sparkles size={14} />
                {getGreeting()}, Admin
              </span>

              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                <CalendarDays size={14} />
                {formattedDate}
              </span>

              {currentSection === 'suporte' && (
                <span className="inline-flex items-center gap-2 rounded-full border border-purple-100 bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-700">
                  <MessageSquare size={14} />
                  Chamados ativos
                </span>
              )}
            </div>

            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-800">
                {sectionTitle}
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-slate-500">
                {sectionDescription}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            className="relative rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm transition-colors hover:bg-slate-50"
          >
            <Bell size={19} className="text-slate-600" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white shadow">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 via-indigo-500 to-purple-600 shadow-md">
              <span className="text-sm font-bold text-white">A</span>
            </div>

            <div className="hidden sm:block leading-tight">
              <p className="text-sm font-semibold text-slate-800">Administrador</p>
              <p className="text-xs text-slate-500">BoraAli - Painel de Controle</p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};