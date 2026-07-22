// src/components/Suporte/SupportList.tsx
import React, { useState, useEffect } from 'react';
import { 
  MessageSquare, 
  ArrowRight, 
  Clock, 
  Archive, 
  CheckCircle, 
  AlertCircle,
  Search,
  ChevronDown,
  ChevronUp,
  Download,
  User,
  Bike,
  HelpCircle,
  Package,
  DollarSign,
  Bug,
  Users,
  UserCircle
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';

interface SupportListProps {
  onSelectTicket: (id: string) => void;
}

type Chamado = {
  id: string;
  motorista_id: string;
  tipo: 'corrida' | 'bug' | 'pagamento';
  descricao: string;
  status: 'pendente' | 'em_analise' | 'resolvido' | 'cancelado';
  created_at: string;
  updated_at: string;
  resolvido_em?: string;
  resposta?: string;
  motorista?: {
    id: string;
    usuario_id: string;
    veiculo_modelo: string;
    veiculo_placa: string;
    avaliacao_media: number;
    usuario: {
      id: string;
      nome_completo: string;
      telefone: string;
      email: string;
      foto_perfil_url: string | null;
    };
  };
  // Dados do passageiro (via corrida)
  passageiro_nome?: string;
  passageiro_id?: string;
  corrida_info?: {
    id: string;
    origem_endereco: string;
    destino_endereco: string;
    valor_estimado: number;
    valor_final?: number;
    status: string;
    passageiro?: {
      usuario: {
        nome_completo: string;
        telefone: string;
      };
    };
  };
};

type TabType = 'pendentes' | 'historico';
type TipoUsuarioFilter = 'todos' | 'motorista' | 'passageiro';

export default function SupportList({ onSelectTicket }: SupportListProps) {
  const [chamados, setChamados] = useState<Chamado[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>('pendentes');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('todos');
  const [tipoFilter, setTipoFilter] = useState<string>('todos');
  const [tipoUsuarioFilter, setTipoUsuarioFilter] = useState<TipoUsuarioFilter>('todos');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [stats, setStats] = useState({
    pendentes: 0,
    em_analise: 0,
    resolvidos: 0,
    cancelados: 0,
    motoristas: 0,
    passageiros: 0
  });

  const fetchChamados = async () => {
    setLoading(true);
    try {
      // Buscar chamados com dados do motorista
      let query = supabase
        .from('chamados_suporte')
        .select(`
          *,
          motorista:motorista_id (
            id,
            usuario_id,
            veiculo_modelo,
            veiculo_placa,
            avaliacao_media,
            usuario:usuario_id (
              id,
              nome_completo,
              telefone,
              email,
              foto_perfil_url
            )
          )
        `)
        .order('created_at', { ascending: false });

      // Filtrar por status
      if (activeTab === 'pendentes') {
        query = query.in('status', ['pendente', 'em_analise']);
      } else {
        query = query.in('status', ['resolvido', 'cancelado']);
      }

      const { data, error } = await query;
      if (error) throw error;

      // Buscar dados da corrida se for do tipo 'corrida'
      const chamadosCompletos = await Promise.all((data || []).map(async (item: any) => {
        let corrida_info = null;
        let passageiro_nome = null;
        let passageiro_id = null;

        if (item.tipo === 'corrida') {
          // Buscar corrida mais recente do motorista
          const { data: corridaData } = await supabase
            .from('corridas')
            .select(`
              id,
              origem_endereco,
              destino_endereco,
              valor_estimado,
              valor_final,
              status,
              passageiro:passageiro_id (
                id,
                usuario:usuario_id (
                  id,
                  nome_completo,
                  telefone
                )
              )
            `)
            .eq('motorista_id', item.motorista_id)
            .order('created_at', { ascending: false })
            .limit(1)
            .single();

          if (corridaData) {
            corrida_info = corridaData;
            passageiro_nome = corridaData.passageiro?.usuario?.nome_completo || 'N/A';
            passageiro_id = corridaData.passageiro?.usuario?.id || null;
          }
        }

        return { 
          ...item, 
          corrida_info,
          passageiro_nome,
          passageiro_id
        };
      }));

      setChamados(chamadosCompletos);

      // Calcular estatísticas
      const allData = data || [];
      const motoristasCount = allData.filter(c => c.motorista_id).length;
      const passageirosCount = chamadosCompletos.filter(c => c.passageiro_id).length;

      setStats({
        pendentes: allData.filter(c => c.status === 'pendente').length,
        em_analise: allData.filter(c => c.status === 'em_analise').length,
        resolvidos: allData.filter(c => c.status === 'resolvido').length,
        cancelados: allData.filter(c => c.status === 'cancelado').length,
        motoristas: motoristasCount,
        passageiros: passageirosCount
      });
    } catch (error) {
      console.error('Erro ao buscar chamados:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchChamados();
    
    const subscription = supabase
      .channel('public:chamados_suporte_list')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'chamados_suporte' 
      }, fetchChamados)
      .subscribe();

    return () => { subscription.unsubscribe(); };
  }, [activeTab]);

  // Filtrar chamados
  const filteredChamados = chamados.filter(item => {
    const motoristaNome = item.motorista?.usuario?.nome_completo || '';
    const passageiroNome = item.passageiro_nome || '';
    
    const matchesSearch = 
      motoristaNome.toLowerCase().includes(searchTerm.toLowerCase()) ||
      passageiroNome.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.descricao?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.id.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'todos' || item.status === statusFilter;
    const matchesTipo = tipoFilter === 'todos' || item.tipo === tipoFilter;
    
    // 🔥 FILTRO POR TIPO DE USUÁRIO
    let matchesTipoUsuario = true;
    if (tipoUsuarioFilter === 'motorista') {
      matchesTipoUsuario = !!item.motorista_id;
    } else if (tipoUsuarioFilter === 'passageiro') {
      matchesTipoUsuario = !!item.passageiro_id;
    }
    
    return matchesSearch && matchesStatus && matchesTipo && matchesTipoUsuario;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pendente': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'em_analise': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'resolvido': return 'bg-green-100 text-green-800 border-green-200';
      case 'cancelado': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pendente': return AlertCircle;
      case 'em_analise': return MessageSquare;
      case 'resolvido': return CheckCircle;
      default: return Clock;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'pendente': return 'Aguardando';
      case 'em_analise': return 'Em Análise';
      case 'resolvido': return 'Resolvido';
      case 'cancelado': return 'Cancelado';
      default: return status;
    }
  };

  const getTipoIcon = (tipo: string) => {
    switch (tipo) {
      case 'corrida': return <Package size={14} className="text-blue-500" />;
      case 'pagamento': return <DollarSign size={14} className="text-green-500" />;
      case 'bug': return <Bug size={14} className="text-red-500" />;
      default: return <HelpCircle size={14} className="text-gray-500" />;
    }
  };

  const getTipoLabel = (tipo: string) => {
    switch (tipo) {
      case 'corrida': return '🚗 Corrida';
      case 'bug': return '🐛 Bug';
      case 'pagamento': return '💰 Pagamento';
      default: return tipo;
    }
  };

  const formatTimeAgo = (date: string) => {
    const now = new Date();
    const past = new Date(date);
    const diffMs = now.getTime() - past.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 60) return `${diffMins} min atrás`;
    if (diffHours < 24) return `${diffHours} horas atrás`;
    return `${diffDays} dias atrás`;
  };

  const exportToCSV = () => {
    const headers = ['ID', 'Motorista', 'Passageiro', 'Tipo', 'Status', 'Data', 'Descrição'];
    const rows = filteredChamados.map(c => [
      c.id.slice(0, 8),
      c.motorista?.usuario?.nome_completo || 'N/A',
      c.passageiro_nome || 'N/A',
      getTipoLabel(c.tipo),
      getStatusLabel(c.status),
      new Date(c.created_at).toLocaleDateString('pt-BR'),
      c.descricao.slice(0, 50)
    ]);
    
    const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chamados_${activeTab}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="p-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                <HelpCircle className="text-blue-600" />
                Central de Suporte
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Gerencie chamados de motoristas e passageiros
              </p>
            </div>

            <button
              onClick={exportToCSV}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
            >
              <Download size={16} />
              Exportar
            </button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            <div className="bg-gradient-to-br from-yellow-50 to-yellow-100 p-3 rounded-xl border border-yellow-200">
              <p className="text-xs text-yellow-700 font-medium">Pendentes</p>
              <p className="text-xl font-bold text-yellow-900">{stats.pendentes}</p>
            </div>
            
            <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-3 rounded-xl border border-blue-200">
              <p className="text-xs text-blue-700 font-medium">Em Análise</p>
              <p className="text-xl font-bold text-blue-900">{stats.em_analise}</p>
            </div>
            
            <div className="bg-gradient-to-br from-green-50 to-green-100 p-3 rounded-xl border border-green-200">
              <p className="text-xs text-green-700 font-medium">Resolvidos</p>
              <p className="text-xl font-bold text-green-900">{stats.resolvidos}</p>
            </div>

            <div className="bg-gradient-to-br from-red-50 to-red-100 p-3 rounded-xl border border-red-200">
              <p className="text-xs text-red-700 font-medium">Cancelados</p>
              <p className="text-xl font-bold text-red-900">{stats.cancelados}</p>
            </div>

            <div className="bg-gradient-to-br from-orange-50 to-orange-100 p-3 rounded-xl border border-orange-200">
              <p className="text-xs text-orange-700 font-medium">Motoristas</p>
              <p className="text-xl font-bold text-orange-900">{stats.motoristas}</p>
            </div>

            <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-3 rounded-xl border border-purple-200">
              <p className="text-xs text-purple-700 font-medium">Passageiros</p>
              <p className="text-xl font-bold text-purple-900">{stats.passageiros}</p>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-4 mt-6 border-b border-gray-200">
            <button
              onClick={() => setActiveTab('pendentes')}
              className={`pb-3 px-1 font-medium text-sm flex items-center gap-2 transition-colors ${
                activeTab === 'pendentes'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <AlertCircle size={16} />
              Pendentes
              {stats.pendentes + stats.em_analise > 0 && (
                <span className="ml-1 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                  {stats.pendentes + stats.em_analise}
                </span>
              )}
            </button>
            
            <button
              onClick={() => setActiveTab('historico')}
              className={`pb-3 px-1 font-medium text-sm flex items-center gap-2 transition-colors ${
                activeTab === 'historico'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <Archive size={16} />
              Histórico
            </button>
          </div>

          {/* Filtros */}
          <div className="flex flex-col sm:flex-row gap-3 mt-4 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={18} className="absolute left-3 top-2.5 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar por motorista, passageiro ou ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
            
            {/* 🔥 FILTRO POR TIPO DE USUÁRIO */}
            <select
              value={tipoUsuarioFilter}
              onChange={(e) => setTipoUsuarioFilter(e.target.value as TipoUsuarioFilter)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white min-w-[160px]"
            >
              <option value="todos">👥 Todos os usuários</option>
              <option value="motorista">🏍️ Motoristas</option>
              <option value="passageiro">👤 Passageiros</option>
            </select>

            <select
              value={tipoFilter}
              onChange={(e) => setTipoFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white min-w-[140px]"
            >
              <option value="todos">Todos os tipos</option>
              <option value="corrida">🚗 Corrida</option>
              <option value="bug">🐛 Bug</option>
              <option value="pagamento">💰 Pagamento</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white min-w-[140px]"
            >
              <option value="todos">Todos os status</option>
              {activeTab === 'pendentes' ? (
                <>
                  <option value="pendente">Aguardando</option>
                  <option value="em_analise">Em análise</option>
                </>
              ) : (
                <>
                  <option value="resolvido">Resolvidos</option>
                  <option value="cancelado">Cancelados</option>
                </>
              )}
            </select>
          </div>

          {/* Indicador de filtro ativo */}
          {tipoUsuarioFilter !== 'todos' && (
            <div className="mt-2 flex items-center gap-2">
              <span className="text-xs text-gray-500">Filtrando por:</span>
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                tipoUsuarioFilter === 'motorista' 
                  ? 'bg-orange-100 text-orange-700' 
                  : 'bg-purple-100 text-purple-700'
              }`}>
                {tipoUsuarioFilter === 'motorista' ? '🏍️ Motoristas' : '👤 Passageiros'}
              </span>
              <button
                onClick={() => setTipoUsuarioFilter('todos')}
                className="text-xs text-blue-600 hover:text-blue-800"
              >
                Limpar filtro ✕
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Lista */}
      <div className="p-6">
        {loading ? (
          <div className="flex justify-center p-12">
            <div className="animate-spin h-8 w-8 border-4 border-blue-500 rounded-full border-t-transparent"></div>
          </div>
        ) : filteredChamados.length === 0 ? (
          <div className="text-center p-12 bg-white rounded-xl border border-dashed border-gray-300">
            {activeTab === 'pendentes' ? (
              <>
                <MessageSquare size={48} className="mx-auto mb-4 text-gray-300" />
                <h3 className="text-lg font-bold text-gray-700 mb-2">
                  Nenhum chamado pendente
                </h3>
                <p className="text-gray-500">
                  {tipoUsuarioFilter !== 'todos' 
                    ? `Nenhum chamado de ${tipoUsuarioFilter === 'motorista' ? 'motoristas' : 'passageiros'} pendente.`
                    : 'Todos os chamados foram atendidos.'}
                </p>
              </>
            ) : (
              <>
                <Archive size={48} className="mx-auto mb-4 text-gray-300" />
                <h3 className="text-lg font-bold text-gray-700 mb-2">
                  Histórico vazio
                </h3>
                <p className="text-gray-500">
                  {tipoUsuarioFilter !== 'todos'
                    ? `Nenhum chamado de ${tipoUsuarioFilter === 'motorista' ? 'motoristas' : 'passageiros'} resolvido ainda.`
                    : 'Nenhum chamado resolvido ainda.'}
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredChamados.map((item) => {
              const StatusIcon = getStatusIcon(item.status);
              const isExpanded = expandedId === item.id;
              const isMotorista = !!item.motorista_id;
              const isPassageiro = !!item.passageiro_id;

              return (
                <div 
                  key={item.id} 
                  className="bg-white rounded-xl shadow-sm border border-gray-200 hover:shadow-md transition-all overflow-hidden"
                >
                  <div 
                    className="p-5 cursor-pointer"
                    onClick={() => onSelectTicket(item.id)}
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex items-center gap-2">
                        <div className={`p-2 rounded-lg ${
                          item.status === 'pendente' ? 'bg-yellow-100' :
                          item.status === 'em_analise' ? 'bg-blue-100' : 
                          item.status === 'resolvido' ? 'bg-green-100' : 'bg-red-100'
                        }`}>
                          <StatusIcon size={16} className={
                            item.status === 'pendente' ? 'text-yellow-700' :
                            item.status === 'em_analise' ? 'text-blue-700' :
                            item.status === 'resolvido' ? 'text-green-700' : 'text-red-700'
                          } />
                        </div>
                        <span className={`px-2 py-1 rounded text-xs font-bold uppercase border ${getStatusColor(item.status)}`}>
                          {getStatusLabel(item.status)}
                        </span>
                      </div>
                      
                      <span className="text-xs text-gray-400 flex items-center gap-1">
                        <Clock size={12} />
                        {formatTimeAgo(item.created_at)}
                      </span>
                    </div>
                    
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      {getTipoIcon(item.tipo)}
                      <span className="text-xs bg-gray-100 px-2 py-0.5 rounded-full">
                        {getTipoLabel(item.tipo)}
                      </span>
                      
                      {/* 🔥 BADGE DO TIPO DE USUÁRIO */}
                      {isMotorista && (
                        <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Bike size={12} />
                          Motorista
                        </span>
                      )}
                      {isPassageiro && (
                        <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <User size={12} />
                          Passageiro
                        </span>
                      )}
                    </div>

                    <h3 className="font-bold text-gray-800 text-lg mb-1 flex items-center gap-2">
                      {isMotorista ? (
                        <Bike size={16} className="text-orange-500" />
                      ) : (
                        <User size={16} className="text-purple-500" />
                      )}
                      {isMotorista 
                        ? item.motorista?.usuario?.nome_completo || 'Motorista Desconhecido'
                        : item.passageiro_nome || 'Passageiro Desconhecido'
                      }
                    </h3>

                    {isMotorista && item.passageiro_nome && (
                      <p className="text-sm text-gray-500 flex items-center gap-1">
                        <User size={14} />
                        Passageiro: {item.passageiro_nome}
                      </p>
                    )}
                    
                    <p className="text-sm text-gray-600 line-clamp-2 mt-2">
                      {item.descricao}
                    </p>

                    {/* Informações da corrida */}
                    {item.corrida_info && (
                      <div className="mt-3 p-2 bg-gray-50 rounded-lg text-xs">
                        <p className="text-gray-500">🚗 {item.corrida_info.origem_endereco}</p>
                        <p className="text-gray-500">🏁 {item.corrida_info.destino_endereco}</p>
                        <p className="text-green-600 font-semibold">
                          R$ {item.corrida_info.valor_final?.toFixed(2) || item.corrida_info.valor_estimado?.toFixed(2)}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Footer */}
                  <div className="border-t border-gray-100 p-3 bg-gray-50 flex items-center justify-between">
                    <button
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                      className="text-xs text-gray-500 hover:text-gray-700 flex items-center gap-1"
                    >
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      {isExpanded ? 'Menos' : 'Mais detalhes'}
                    </button>

                    <button
                      onClick={() => onSelectTicket(item.id)}
                      className="text-blue-600 font-medium text-sm flex items-center gap-1 hover:gap-2 transition-all"
                    >
                      {item.status === 'pendente' ? 'Aceitar' : 'Ver Chat'}
                      <ArrowRight size={16} />
                    </button>
                  </div>

                  {/* Expandido */}
                  {isExpanded && (
                    <div className="p-4 bg-gray-50 border-t border-gray-200 space-y-3">
                      <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                        Informações Detalhadas
                      </h4>
                      
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <p className="text-xs text-gray-500">ID</p>
                          <p className="font-mono text-xs">{item.id}</p>
                        </div>
                        
                        <div>
                          <p className="text-xs text-gray-500">Aberto em</p>
                          <p className="text-xs">
                            {new Date(item.created_at).toLocaleString('pt-BR')}
                          </p>
                        </div>

                        {item.motorista?.veiculo_modelo && (
                          <div>
                            <p className="text-xs text-gray-500">Veículo</p>
                            <p className="text-xs">{item.motorista.veiculo_modelo}</p>
                          </div>
                        )}

                        {item.motorista?.veiculo_placa && (
                          <div>
                            <p className="text-xs text-gray-500">Placa</p>
                            <p className="text-xs font-mono uppercase">{item.motorista.veiculo_placa}</p>
                          </div>
                        )}

                        {item.passageiro_nome && (
                          <div>
                            <p className="text-xs text-gray-500">Passageiro</p>
                            <p className="text-xs">{item.passageiro_nome}</p>
                          </div>
                        )}
                        
                        {item.resolvido_em && (
                          <div className="col-span-2">
                            <p className="text-xs text-gray-500">Resolvido em</p>
                            <p className="text-xs">
                              {new Date(item.resolvido_em).toLocaleString('pt-BR')}
                            </p>
                          </div>
                        )}

                        {item.resposta && (
                          <div className="col-span-2">
                            <p className="text-xs text-gray-500">Resposta</p>
                            <p className="text-xs bg-white p-2 rounded border border-gray-200 mt-1">
                              {item.resposta}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}