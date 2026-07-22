import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Car,           // 👈 Para corridas
  Users,         // 👈 Para motoristas
  Map,
  User,          // 👈 Para passageiros
  Bell,
  BarChart3,
  Settings,
  LogOut,
  ChevronRight,
  Sparkles,
  MessageSquare,
  MapPin,
} from 'lucide-react';
import { supabase } from '../../hooks/useSupabase';

interface SidebarProps {
  activeSection: string;
  onSectionChange: (section: string) => void;
  onSignOut: () => void;
}

// 👈 MENU ATUALIZADO PARA BORAALI
const menuItems = [
  { id: 'dashboard', label: 'Dashboard Principal', icon: LayoutDashboard },
  { id: 'corridas', label: 'Corridas', icon: Car },              // ANTES: pedidos
  { id: 'motoristas', label: 'Motoristas', icon: Users },        // ANTES: motoboys
  { id: 'mapa_motoristas', label: 'Mapa dos Motoristas', icon: Map }, // ANTES: mapa_motoboys
  { id: 'passageiros', label: 'Passageiros', icon: User },       // ANTES: clientes
  { id: 'suporte', label: 'Central de Suporte', icon: MessageSquare },
  { id: 'notificacoes', label: 'Notificações', icon: Bell },
  { id: 'relatorios', label: 'Relatórios', icon: BarChart3 },
  { id: 'configuracoes', label: 'Configurações', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSectionChange,
  onSignOut,
}) => {
  const [pendentesCount, setPendentesCount] = useState(0);

  // Buscar quantidade de chamados pendentes - TABELA CORRETA: chamados_suporte
  useEffect(() => {
    const fetchPendentes = async () => {
      const { count, error } = await supabase
        .from('chamados_suporte') // ✅ NOME CORRETO da sua tabela
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pendente');
      
      if (!error) {
        setPendentesCount(count || 0);
      }
    };

    fetchPendentes();

    const subscription = supabase
      .channel('sidebar_suporte_count')
      .on(
        'postgres_changes', 
        { event: '*', schema: 'public', table: 'chamados_suporte' }, 
        fetchPendentes
      )
      .subscribe();

    return () => subscription.unsubscribe();
  }, []);

  return (
    <aside className="flex h-full flex-col border-r border-slate-200 bg-white">
      <div className="border-b border-slate-200 bg-gradient-to-br from-slate-50 via-white to-blue-50/40 p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-500 to-purple-600 shadow-md">
            <span className="text-lg font-extrabold text-white">B</span>
          </div>

          <div>
            <div className="text-lg font-extrabold leading-tight text-slate-800">
              BoraAli
            </div>
            <div className="mt-1 flex items-center gap-1 text-xs text-slate-500">
              <Sparkles size={12} />
              Painel Administrativo
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50/70 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            Transporte sob demanda
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Controle completo de corridas, motoristas, passageiros e suporte.
          </p>
        </div>
      </div>

      <nav className="flex-1 overflow-auto p-3">
        <div className="mb-3 px-3 pt-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
            Navegação
          </p>
        </div>

        <div className="space-y-1.5">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;

            return (
              <button
                key={item.id}
                onClick={() => onSectionChange(item.id)}
                type="button"
                className={`group w-full rounded-2xl px-3 py-3 text-left transition-all duration-200 ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 via-indigo-500 to-purple-600 text-white shadow-lg shadow-blue-100'
                    : 'text-slate-700 hover:bg-slate-100/80'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                        active
                          ? 'border-white/20 bg-white/10 text-white'
                          : 'border-slate-200 bg-white text-slate-500 group-hover:border-slate-300'
                      }`}
                    >
                      <Icon size={18} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <p
                          className={`truncate text-sm font-semibold ${
                            active ? 'text-white' : 'text-slate-700'
                          }`}
                        >
                          {item.label}
                        </p>
                        
                        {item.id === 'suporte' && pendentesCount > 0 && (
                          <span className={`ml-2 inline-flex items-center justify-center px-2 py-1 text-xs font-bold rounded-full ${
                            active
                              ? 'bg-white text-blue-600'
                              : 'bg-red-500 text-white'
                          }`}>
                            {pendentesCount}
                          </span>
                        )}
                      </div>

                      {item.id === 'suporte' && !active && pendentesCount > 0 && (
                        <p className="mt-0.5 text-xs text-red-500 font-medium">
                          {pendentesCount} chamado(s) pendente(s)
                        </p>
                      )}
                    </div>
                  </div>

                  <ChevronRight
                    size={16}
                    className={`shrink-0 transition-transform ${
                      active
                        ? 'text-white/90'
                        : 'text-slate-400 group-hover:translate-x-0.5'
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </nav>

      <div className="border-t border-slate-200 p-3">
        <div className="mb-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs font-semibold text-slate-700">Sessão ativa</p>
          <p className="mt-1 text-xs text-slate-500">
            Você está acessando o painel administrativo do BoraAli.
          </p>
        </div>

        <button
          onClick={onSignOut}
          type="button"
          className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600">
            <LogOut size={18} />
          </div>
          <div className="text-left">
            <p>Sair da conta</p>
            <p className="text-xs font-medium text-red-400">
              Encerrar sessão do administrador
            </p>
          </div>
        </button>
      </div>
    </aside>
  );
};