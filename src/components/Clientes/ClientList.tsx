import React, { useEffect, useState } from 'react';
import { supabase } from '../../hooks/useSupabase';
import {
  Eye,
  X,
  Car,
  Ban,
  ShieldCheck,
  UserCircle2,
  Calendar,
  Clock,
  Phone,
  Mail,
  User,
  Star,
  StarHalf,
  StarOff,
} from 'lucide-react';

// ============================================================================
// TIPOS
// ============================================================================

interface PassageiroCompleto {
  id: string;
  email: string;
  nome_completo: string;
  telefone: string;
  cpf: string;
  data_nascimento: string;
  tipo_usuario: string;
  status: string;
  foto_perfil_url: string | null;
  created_at: string;
  updated_at: string;
  
  passageiro: {
    id: string;
    usuario_id: string;
    avaliacao_media: number;
    total_corridas: number;
    saldo_cashback: number;
    created_at: string;
    updated_at: string;
  } | null;
}

// ============================================================================
// HELPERS
// ============================================================================

function formatLastLogin(last?: string | null) {
  if (!last) return 'Nunca entrou';

  const diff = Date.now() - new Date(last).getTime();

  if (diff < 60_000) return 'agora mesmo';

  const min = Math.floor(diff / 60000);
  const h = Math.floor(diff / 3600000);
  const d = Math.floor(diff / 86400000);

  const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });

  if (min < 60) return rtf.format(-min, 'minute');
  if (h < 24) return rtf.format(-h, 'hour');

  return rtf.format(-d, 'day');
}

function formatDateTime(date?: string | null) {
  if (!date) return '—';
  return new Date(date).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short'
  });
}

function formatDateShort(date?: string | null) {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(value);
}

function renderStars(rating: number) {
  const full = Math.floor(rating);
  const half = rating % 1 >= 0.5 ? 1 : 0;
  const empty = 5 - full - half;

  return (
    <div className="flex items-center gap-0.5">
      {[...Array(full)].map((_, i) => (
        <Star key={`full-${i}`} size={14} className="fill-yellow-400 text-yellow-400" />
      ))}
      {half === 1 && <StarHalf size={14} className="fill-yellow-400 text-yellow-400" />}
      {[...Array(empty)].map((_, i) => (
        <StarOff key={`empty-${i}`} size={14} className="text-slate-300" />
      ))}
      <span className="ml-1 text-xs font-bold text-slate-600">{rating.toFixed(1)}</span>
    </div>
  );
}

// ============================================================================
// COMPONENTE PRINCIPAL - ClientList
// ============================================================================

export const ClientList: React.FC = () => {
  const [passageiros, setPassageiros] = useState<PassageiroCompleto[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const [selectedPassageiro, setSelectedPassageiro] = useState<PassageiroCompleto | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  // ===== BUSCAR PASSAGEIROS COM LOGS =====
  const fetchPassageiros = async () => {
    console.log('🔍 [1] Iniciando busca de passageiros...');
    setLoading(true);

    try {
      // 🔥 PASSO 1: Buscar na tabela usuarios
      console.log('🔍 [2] Buscando na tabela "usuarios" com tipo_usuario = "passageiro"...');
      
      const { data: usuariosData, error: error1 } = await supabase
        .from('usuarios')
        .select('*')
        .eq('tipo_usuario', 'passageiro')
        .order('created_at', { ascending: false });

      console.log('📊 [3] Resultado da busca em usuarios:');
      console.log('   - Quantidade:', usuariosData?.length || 0);
      console.log('   - Dados:', usuariosData);
      console.log('   - Erro:', error1);

      if (error1) {
        console.error('❌ [4] Erro ao buscar usuarios:', error1);
        throw error1;
      }

      if (!usuariosData || usuariosData.length === 0) {
        console.log('⚠️ [5] NENHUM passageiro encontrado na tabela usuarios!');
        setPassageiros([]);
        setLoading(false);
        return;
      }

      console.log('✅ [6] Encontrados', usuariosData.length, 'passageiros na tabela usuarios');

      // 🔥 PASSO 2: Buscar perfis na tabela passageiros
      const userIds = usuariosData.map(u => u.id);
      console.log('🔍 [7] Buscando perfis na tabela "passageiros" para os IDs:', userIds);
      
      const { data: passageirosData, error: error2 } = await supabase
        .from('passageiros')
        .select('*')
        .in('usuario_id', userIds);

      console.log('📊 [8] Resultado da busca em passageiros:');
      console.log('   - Quantidade:', passageirosData?.length || 0);
      console.log('   - Dados:', passageirosData);
      console.log('   - Erro:', error2);

      if (error2) {
        console.error('❌ [9] Erro ao buscar passageiros:', error2);
        throw error2;
      }

      // 🔥 PASSO 3: Mapear perfis
      const passageirosMap: Record<string, any> = {};
      (passageirosData || []).forEach((p: any) => {
        passageirosMap[p.usuario_id] = p;
      });
      console.log('📊 [10] Mapa de perfis criado:', Object.keys(passageirosMap));

      // 🔥 PASSO 4: Combinar dados
      const combined = usuariosData.map((u: any) => ({
        ...u,
        passageiro: passageirosMap[u.id] || {
          id: null,
          usuario_id: u.id,
          avaliacao_media: 0,
          total_corridas: 0,
          saldo_cashback: 0,
          created_at: u.created_at,
          updated_at: u.updated_at
        }
      }));

      console.log('✅ [11] Dados combinados:', combined);
      console.log('✅ [12] Total de passageiros prontos para exibir:', combined.length);

      setPassageiros(combined);
    } catch (error) {
      console.error('❌ [ERRO FINAL] Erro ao buscar passageiros:', error);
    } finally {
      console.log('🏁 [FIM] Busca finalizada, loading = false');
      setLoading(false);
    }
  };

  // ===== ABRIR MODAL =====
  const openPassageiroModal = (passageiro: PassageiroCompleto) => {
    console.log('👁️ Abrindo modal do passageiro:', passageiro.nome_completo);
    setSelectedPassageiro(passageiro);
    setProfileLoading(false);
  };

  // ===== BLOQUEAR PASSAGEIRO =====
  const handleBloquearPassageiro = async () => {
    if (!selectedPassageiro) return;

    console.log('🔒 Bloqueando passageiro:', selectedPassageiro.nome_completo);

    try {
      const { error } = await supabase
        .from('usuarios')
        .update({ 
          status: 'bloqueado',
          updated_at: new Date().toISOString()
        })
        .eq('id', selectedPassageiro.id);

      if (error) throw error;

      console.log('✅ Passageiro bloqueado com sucesso!');
      alert('Passageiro bloqueado com sucesso!');
      await fetchPassageiros();
      
      if (selectedPassageiro) {
        setSelectedPassageiro({
          ...selectedPassageiro,
          status: 'bloqueado'
        });
      }
    } catch (error) {
      console.error('❌ Erro ao bloquear passageiro:', error);
      alert('Erro ao bloquear passageiro.');
    }
  };

  // ===== DESBLOQUEAR PASSAGEIRO =====
  const handleDesbloquearPassageiro = async () => {
    if (!selectedPassageiro) return;

    console.log('🔓 Desbloqueando passageiro:', selectedPassageiro.nome_completo);

    try {
      const { error } = await supabase
        .from('usuarios')
        .update({ 
          status: 'ativo',
          updated_at: new Date().toISOString()
        })
        .eq('id', selectedPassageiro.id);

      if (error) throw error;

      console.log('✅ Passageiro desbloqueado com sucesso!');
      alert('Passageiro desbloqueado com sucesso!');
      await fetchPassageiros();
      
      if (selectedPassageiro) {
        setSelectedPassageiro({
          ...selectedPassageiro,
          status: 'ativo'
        });
      }
    } catch (error) {
      console.error('❌ Erro ao desbloquear passageiro:', error);
      alert('Erro ao desbloquear passageiro.');
    }
  };

  // ===== REAL TIME =====
  useEffect(() => {
    console.log('🔄 Inicializando componente ClientList');
    fetchPassageiros();

    const channel = supabase
      .channel('passageiros-admin')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'usuarios' },
        () => {
          console.log('📡 Mudança detectada na tabela usuarios, recarregando...');
          fetchPassageiros();
        }
      )
      .subscribe();

    console.log('📡 Inscrito no canal realtime');

    return () => {
      console.log('🧹 Limpando inscrição do canal realtime');
      supabase.removeChannel(channel);
    };
  }, []);

  // ===== FILTRO =====
  const filteredPassageiros = passageiros.filter(p =>
    p.nome_completo?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.telefone?.includes(searchTerm)
  );

  console.log('🔍 Filtro aplicado:', {
    total: passageiros.length,
    filtrados: filteredPassageiros.length,
    searchTerm
  });

  // ===== LOADING =====
  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin h-8 w-8 border-b-2 border-blue-600 rounded-full" />
      </div>
    );
  }

  // ===== RENDER =====
  return (
    <>
      <div className="bg-white rounded-xl shadow border">
        {/* HEADER */}
        <header className="p-6 border-b flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-xl font-bold flex items-center gap-2">
              <User size={24} className="text-blue-600" />
              Passageiros
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {passageiros.length} passageiros cadastrados
            </p>
          </div>

          <div className="flex gap-3 w-full sm:w-auto">
            <input
              className="border rounded-lg px-3 py-2 text-sm w-full sm:w-64 focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder="Buscar passageiro..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>
        </header>

        {/* TABELA */}
        {passageiros.length === 0 ? (
          <div className="text-center py-16 text-slate-500">
            <User size={48} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm">Nenhum passageiro cadastrado ainda</p>
            <p className="text-xs text-slate-400 mt-1">
              Os passageiros aparecerão aqui quando se cadastrarem no app
            </p>
            <button
              onClick={fetchPassageiros}
              className="mt-4 text-xs bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
            >
              🔄 Recarregar
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Passageiro
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Corridas
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Data Criação
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Último Login
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {filteredPassageiros.map((passageiro) => {
                  const isBlocked = passageiro.status === 'bloqueado';
                  const totalCorridas = passageiro.passageiro?.total_corridas || 0;
                  const avaliacao = passageiro.passageiro?.avaliacao_media || 0;
                  
                  return (
                    <tr key={passageiro.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {passageiro.foto_perfil_url ? (
                            <img
                              src={passageiro.foto_perfil_url}
                              alt={passageiro.nome_completo}
                              className="w-10 h-10 rounded-full object-cover border-2 border-slate-200"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-100 to-blue-200 flex items-center justify-center">
                              <UserCircle2 size={24} className="text-blue-600" />
                            </div>
                          )}
                          <div>
                            <div className="font-semibold text-slate-800">
                              {passageiro.nome_completo || 'Sem nome'}
                            </div>
                            <div className="text-xs text-slate-500 flex items-center gap-1">
                              <Mail size={12} />
                              {passageiro.email || 'Sem email'}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <Car size={16} className="text-slate-400" />
                          <span className="font-bold text-slate-700">
                            {totalCorridas}
                          </span>
                        </div>
                        {avaliacao > 0 && (
                          <div className="mt-1">
                            {renderStars(avaliacao)}
                          </div>
                        )}
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1 text-slate-600">
                          <Calendar size={14} />
                          <span>{formatDateShort(passageiro.created_at)}</span>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1 text-slate-600">
                          <Clock size={14} />
                          <span>{formatLastLogin(passageiro.updated_at)}</span>
                        </div>
                        {passageiro.updated_at && (
                          <div className="text-xs text-slate-400 mt-0.5">
                            {formatDateTime(passageiro.updated_at)}
                          </div>
                        )}
                      </td>

                      <td className="px-6 py-4">
                        {isBlocked ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs font-semibold">
                            <Ban size={12} /> Bloqueado
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-semibold">
                            <ShieldCheck size={12} /> Ativo
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => openPassageiroModal(passageiro)}
                          className="inline-flex items-center gap-1 px-3 py-2 border rounded-lg text-xs hover:bg-slate-50 transition-colors"
                        >
                          <Eye size={14} /> Ver detalhes
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ===== MODAL DE DETALHES ===== */}
      {selectedPassageiro && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl relative">
            <button
              onClick={() => setSelectedPassageiro(null)}
              className="absolute top-4 right-4 p-2 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <X size={24} className="text-slate-400" />
            </button>

            {profileLoading ? (
              <div className="flex justify-center items-center h-64">
                <div className="animate-spin h-8 w-8 border-b-2 border-blue-600 rounded-full" />
              </div>
            ) : (
              <>
                <div className="flex items-center gap-4 mb-6">
                  {selectedPassageiro.foto_perfil_url ? (
                    <img
                      src={selectedPassageiro.foto_perfil_url}
                      alt={selectedPassageiro.nome_completo}
                      className="w-20 h-20 rounded-full object-cover border-4 border-blue-100"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-100 to-blue-200 flex items-center justify-center border-4 border-blue-100">
                      <UserCircle2 size={48} className="text-blue-600" />
                    </div>
                  )}

                  <div>
                    <h3 className="text-xl font-bold text-slate-800">
                      {selectedPassageiro.nome_completo || 'Sem nome'}
                    </h3>
                    <p className="text-sm text-slate-500 flex items-center gap-1">
                      <Mail size={14} /> {selectedPassageiro.email || 'Sem email'}
                    </p>
                    <div className="mt-1">
                      {renderStars(selectedPassageiro.passageiro?.avaliacao_media || 0)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div className="bg-slate-50 p-3 rounded-lg">
                    <p className="text-xs text-slate-500">Telefone</p>
                    <p className="font-semibold flex items-center gap-1">
                      <Phone size={14} />
                      {selectedPassageiro.telefone || 'Não informado'}
                    </p>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-lg">
                    <p className="text-xs text-slate-500">CPF</p>
                    <p className="font-semibold">
                      {selectedPassageiro.cpf || 'Não informado'}
                    </p>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-lg">
                    <p className="text-xs text-slate-500">Data de Nascimento</p>
                    <p className="font-semibold">
                      {selectedPassageiro.data_nascimento 
                        ? formatDateShort(selectedPassageiro.data_nascimento)
                        : 'Não informado'}
                    </p>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-lg">
                    <p className="text-xs text-slate-500">Data de Cadastro</p>
                    <p className="font-semibold flex items-center gap-1">
                      <Calendar size={14} />
                      {formatDateTime(selectedPassageiro.created_at)}
                    </p>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-lg">
                    <p className="text-xs text-slate-500">Último Login</p>
                    <p className="font-semibold flex items-center gap-1">
                      <Clock size={14} />
                      {formatLastLogin(selectedPassageiro.updated_at)}
                    </p>
                    {selectedPassageiro.updated_at && (
                      <p className="text-xs text-slate-400 mt-0.5">
                        {formatDateTime(selectedPassageiro.updated_at)}
                      </p>
                    )}
                  </div>

                  <div className="bg-slate-50 p-3 rounded-lg">
                    <p className="text-xs text-slate-500">Total de Corridas</p>
                    <p className="font-semibold flex items-center gap-1">
                      <Car size={14} />
                      {selectedPassageiro.passageiro?.total_corridas || 0}
                    </p>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-lg">
                    <p className="text-xs text-slate-500">Cashback Disponível</p>
                    <p className="font-semibold text-green-600">
                      {formatCurrency(selectedPassageiro.passageiro?.saldo_cashback || 0)}
                    </p>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-lg">
                    <p className="text-xs text-slate-500">Status</p>
                    <p className="font-semibold">
                      {selectedPassageiro.status === 'bloqueado' ? (
                        <span className="text-red-600 flex items-center gap-1">
                          <Ban size={14} /> Bloqueado
                        </span>
                      ) : (
                        <span className="text-green-600 flex items-center gap-1">
                          <ShieldCheck size={14} /> Ativo
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t flex flex-wrap gap-3">
                  {selectedPassageiro.status === 'bloqueado' ? (
                    <button
                      onClick={handleDesbloquearPassageiro}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                    >
                      <ShieldCheck size={16} />
                      Desbloquear Passageiro
                    </button>
                  ) : (
                    <button
                      onClick={handleBloquearPassageiro}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors"
                    >
                      <Ban size={16} />
                      Bloquear Passageiro
                    </button>
                  )}

                  <button
                    onClick={() => setSelectedPassageiro(null)}
                    className="px-4 py-2 rounded-lg border hover:bg-slate-50 transition-colors"
                  >
                    Fechar
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
};