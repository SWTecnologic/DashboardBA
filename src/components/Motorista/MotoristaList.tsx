import React, { useEffect, useState } from 'react';
import { supabase } from '../../hooks/useSupabase';
import {
  X,
  Eye,
  Download,
  User,
  ShieldCheck,
  ShieldAlert,
  FileText,
  FileCheck,
  FileWarning,
  Wifi,
  WifiOff,
  Car,
  Star,
  DollarSign,
  TrendingUp,
  CheckCircle2,
  Clock,
  Ban,
  Activity,
  AlertCircle
} from 'lucide-react';

export const MotoboyList: React.FC = () => {
  const [motoristas, setMotoristas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedMotorista, setSelectedMotorista] = useState<any | null>(null);
  const [modalData, setModalData] = useState<{
    corridas: any[];
    pagamentos: any[];
    solicitacoesTaxa: any[];
    documentos: any[];
  }>({
    corridas: [],
    pagamentos: [],
    solicitacoesTaxa: [],
    documentos: [],
  });

  const [profileLoading, setProfileLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'financial' | 'documents'>('overview');
  const [processingTaxa, setProcessingTaxa] = useState<string | null>(null);

  /* ================= HELPERS ================= */
  const formatLastOnline = (last?: string | null) => {
    if (!last) return 'Nunca';

    const lastMs = new Date(last).getTime();
    const nowMs = Date.now();
    if (Number.isNaN(lastMs)) return '—';

    const diff = nowMs - lastMs;

    if (diff < 60_000) return 'Agora';

    const minutes = Math.floor(diff / 60_000);
    const hours = Math.floor(diff / 3_600_000);
    const days = Math.floor(diff / 86_400_000);

    const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });

    if (minutes < 60) return rtf.format(-minutes, 'minute');
    if (hours < 24) return rtf.format(-hours, 'hour');
    return rtf.format(-days, 'day');
  };

  const formatDate = (date?: string | null) =>
    date ? new Date(date).toLocaleDateString('pt-BR') : '—';

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

  /* ================= FETCH LISTA ================= */
  const fetchMotoristas = async () => {
    setLoading(true);
    try {
      // Busca motoristas juntando com os dados cadastrais da tabela 'usuarios' e localização/corrida atual
      const { data: mData, error: mErr } = await supabase
        .from('motoristas')
        .select(`
          *,
          usuarios:usuario_id (
            nome_completo,
            email,
            telefone,
            cpf,
            foto_perfil_url
          )
        `)
        .order('created_at', { ascending: false });

      if (mErr) throw mErr;

      // Buscar se existe corrida ativa no momento para saber quem está "Em Corrida"
      const motoristaIds = (mData || []).map((m) => m.id);
      let corridasEmAndamento: Record<string, boolean> = {};

      if (motoristaIds.length > 0) {
        const { data: corridasAtivas } = await supabase
          .from('corridas')
          .select('motorista_id')
          .in('motorista_id', motoristaIds)
          .in('status', ['aceita', 'em_andamento', 'chegou_origem']);

        (corridasAtivas || []).forEach((c) => {
          if (c.motorista_id) corridasEmAndamento[c.motorista_id] = true;
        });
      }

      const merged = (mData || []).map((m) => ({
        ...m,
        em_corrida: !!corridasEmAndamento[m.id],
      }));

      setMotoristas(merged);
    } catch (err) {
      console.error('Erro ao buscar motoristas:', err);
    } finally {
      setLoading(false);
    }
  };

  /* ================= FETCH DETALHES DO MOTORISTA ================= */
  const fetchMotoristaDetails = async (motoristaId: string) => {
    setProfileLoading(true);
    try {
      const [corridasRes, pagamentosRes, solicitacoesRes, docsRes] = await Promise.all([
        supabase
          .from('corridas')
          .select('*')
          .eq('motorista_id', motoristaId)
          .order('created_at', { ascending: false })
          .limit(20),
        supabase
          .from('pagamentos')
          .select('*')
          .eq('motorista_id', motoristaId)
          .order('created_at', { ascending: false }),
        supabase
          .from('solicitacoes_pagamento_taxa')
          .select('*')
          .eq('motorista_id', motoristaId)
          .order('created_at', { ascending: false }),
        supabase
          .from('documentos_motorista')
          .select('*')
          .eq('motorista_id', motoristaId),
      ]);

      setModalData({
        corridas: corridasRes.data || [],
        pagamentos: pagamentosRes.data || [],
        solicitacoesTaxa: solicitacoesRes.data || [],
        documentos: docsRes.data || [],
      });
    } catch (err) {
      console.error('Erro ao carregar histórico do motorista:', err);
    } finally {
      setProfileLoading(false);
    }
  };

  const openMotoristaModal = async (moto: any) => {
    setSelectedMotorista(moto);
    setActiveTab('overview');
    await fetchMotoristaDetails(moto.id);
  };

  /* ================= ACOES DA CONTA ================= */
  const toggleOnline = async (id: string, currentStatus: boolean) => {
    const newStatus = !currentStatus;
    const nowIso = new Date().toISOString();

    setMotoristas((prev) =>
      prev.map((m) => (m.id === id ? { ...m, online: newStatus, ultima_atividade: nowIso } : m))
    );
    if (selectedMotorista?.id === id) {
      setSelectedMotorista({ ...selectedMotorista, online: newStatus, ultima_atividade: nowIso });
    }

    try {
      const { error } = await supabase
        .from('motoristas')
        .update({ online: newStatus, ultima_atividade: nowIso })
        .eq('id', id);
      if (error) throw error;
    } catch (err) {
      alert('Erro ao alterar status online.');
      fetchMotoristas();
    }
  };

  const toggleApproval = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === 'aprovado' ? 'reprovado' : 'aprovado';

    setMotoristas((prev) =>
      prev.map((m) => (m.id === id ? { ...m, status_aprovacao: newStatus } : m))
    );
    if (selectedMotorista?.id === id) {
      setSelectedMotorista({ ...selectedMotorista, status_aprovacao: newStatus });
    }

    try {
      const { error } = await supabase
        .from('motoristas')
        .update({ status_aprovacao: newStatus })
        .eq('id', id);
      if (error) throw error;
    } catch (err) {
      alert('Erro ao atualizar status de aprovação.');
      fetchMotoristas();
    }
  };

  const toggleBloqueio = async (moto: any) => {
    const currentBloqueado = moto.bloqueado;
    let motivo: string | null = null;

    if (!currentBloqueado) {
      motivo = window.prompt('Motivo do bloqueio (opcional):', 'Infração operacional');
      if (motivo === null) return; // cancelou
    }

    const newBloqueado = !currentBloqueado;

    setMotoristas((prev) =>
      prev.map((m) =>
        m.id === moto.id
          ? { ...m, bloqueado: newBloqueado, motivo_bloqueio: newBloqueado ? motivo : null }
          : m
      )
    );

    if (selectedMotorista?.id === moto.id) {
      setSelectedMotorista({
        ...selectedMotorista,
        bloqueado: newBloqueado,
        motivo_bloqueio: newBloqueado ? motivo : null,
      });
    }

    try {
      const { error } = await supabase
        .from('motoristas')
        .update({
          bloqueado: newBloqueado,
          motivo_bloqueio: newBloqueado ? motivo : null,
          online: false, // se bloqueado, sai de linha
        })
        .eq('id', moto.id);
      if (error) throw error;
    } catch (err) {
      alert('Erro ao atualizar bloqueio do motorista.');
      fetchMotoristas();
    }
  };

  const aprovarPagamentoTaxa = async (solicitacaoId: string, motoristaId: string) => {
    const confirm = window.confirm('Confirmar o pagamento da taxa para este motorista?');
    if (!confirm) return;

    setProcessingTaxa(solicitacaoId);
    try {
      const nowIso = new Date().toISOString();
      const proximoVencimento = new Date();
      proximoVencimento.setDate(proximoVencimento.getDate() + 30);

      // 1. Atualizar solicitação de taxa
      const { error: solErr } = await supabase
        .from('solicitacoes_pagamento_taxa')
        .update({
          status: 'pago',
          data_pagamento: nowIso,
        })
        .eq('id', solicitacaoId);

      if (solErr) throw solErr;

      // 2. Atualizar tabela de motoristas liberando a taxa
      const { error: motoErr } = await supabase
        .from('motoristas')
        .update({
          taxa_mensal_paga: true,
          data_vencimento_taxa: proximoVencimento.toISOString().split('T')[0],
        })
        .eq('id', motoristaId);

      if (motoErr) throw motoErr;

      alert('✅ Taxa mensal confirmada e motorista liberado!');
      fetchMotoristas();
      if (selectedMotorista) fetchMotoristaDetails(motoristaId);
    } catch (err) {
      console.error(err);
      alert('Erro ao confirmar pagamento.');
    } finally {
      setProcessingTaxa(null);
    }
  };

  const downloadDocument = async (url: string, filename: string) => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = filename;
      link.click();
    } catch (e) {
      alert('Erro ao baixar documento.');
    }
  };

  /* ================= REALTIME ================= */
  useEffect(() => {
    fetchMotoristas();

    const channel = supabase
      .channel('realtime-motoristas-admin')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'motoristas' }, fetchMotoristas)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'solicitacoes_pagamento_taxa' }, fetchMotoristas)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <header className="flex items-center justify-between border-b border-slate-100 bg-slate-50/50 p-6">
          <div>
            <h2 className="text-xl font-bold text-slate-800">Gestão de Motoristas</h2>
            <p className="text-xs text-slate-500">Acompanhe disponibilidade, aceitações, pagamentos e status dos motoristas.</p>
          </div>
          <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700 shadow-sm">
            Total: {motoristas.length}
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200/80 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-6 py-4">Motorista & Veículo</th>
                <th className="px-6 py-4 text-center">Status Operacional</th>
                <th className="px-6 py-4 text-center">Desempenho & Avaliação</th>
                <th className="px-6 py-4 text-center">Taxa de Uso</th>
                <th className="px-6 py-4 text-right">Ações</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {motoristas.map((moto) => {
                const isOnline = moto.online;
                const emCorrida = moto.em_corrida;
                const bloqueado = moto.bloqueado;
                const aprovado = moto.status_aprovacao === 'aprovado';
                const taxaPaga = moto.taxa_mensal_paga;
                const taxaAceitacao = Math.round(Number(moto.taxa_aceitacao) || 100);
                const avaliacao = Number(moto.avaliacao_media || 5.0).toFixed(1);

                return (
                  <tr key={moto.id} className="transition-colors hover:bg-slate-50/80">
                    {/* MOTORISTA & VEÍCULO */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 border border-slate-200">
                          {moto.usuarios?.foto_perfil_url ? (
                            <img
                              src={moto.usuarios.foto_perfil_url}
                              className="h-full w-full object-cover"
                              alt="Foto"
                            />
                          ) : (
                            <User size={20} className="text-slate-400" />
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-slate-800">
                            {moto.usuarios?.nome_completo || 'Sem Nome'}
                          </div>
                          <div className="text-xs text-slate-500">
                            {moto.usuarios?.telefone || 'Sem Telefone'}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                            <Car size={13} className="text-blue-600" />
                            <span>{moto.veiculo_modelo || 'Não informado'}</span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.2 uppercase font-mono text-[10px] text-slate-700 border border-slate-200">
                              {moto.veiculo_placa || 'SEM PLACA'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* STATUS OPERACIONAL */}
                    <td className="px-6 py-4 text-center">
                      <div className="flex flex-col items-center gap-1.5">
                        {bloqueado ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-1 text-[11px] font-bold text-red-700">
                            <Ban size={12} /> Bloqueado
                          </span>
                        ) : emCorrida ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-1 text-[11px] font-bold text-purple-700 animate-pulse">
                            <Activity size={12} /> Em Corrida
                          </span>
                        ) : isOnline ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                            <Wifi size={12} /> Online
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500">
                            <WifiOff size={12} /> Offline
                          </span>
                        )}

                        <span className="text-[11px] text-slate-400">
                          Visto: <span className="font-medium">{formatLastOnline(moto.ultima_atividade)}</span>
                        </span>
                      </div>
                    </td>

                    {/* DESEMPENHO E AVALIAÇÃO */}
                    <td className="px-6 py-4 text-center">
                      <div className="flex flex-col items-center gap-1">
                        <div className="flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700 border border-amber-200/60">
                          <Star size={13} className="fill-amber-400 text-amber-400" />
                          <span>{avaliacao}</span>
                        </div>

                        {/* Velocímetro da Taxa de Aceitação */}
                        <div className="w-28 space-y-1 mt-1">
                          <div className="flex justify-between text-[10px] font-semibold text-slate-500">
                            <span>Aceitação</span>
                            <span className={taxaAceitacao < 70 ? 'text-red-600' : 'text-emerald-600'}>
                              {taxaAceitacao}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full transition-all ${
                                taxaAceitacao < 70 ? 'bg-red-500' : taxaAceitacao < 85 ? 'bg-amber-500' : 'bg-emerald-500'
                              }`}
                              style={{ width: `${taxaAceitacao}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* TAXA MENSAL */}
                    <td className="px-6 py-4 text-center">
                      <div className="flex flex-col items-center gap-1">
                        {taxaPaga ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                            <CheckCircle2 size={12} /> Em dia
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 border border-amber-200">
                            <AlertCircle size={12} /> Pendente
                          </span>
                        )}
                        <span className="text-[10px] text-slate-400">
                          Venc.: {formatDate(moto.data_vencimento_taxa)}
                        </span>
                      </div>
                    </td>

                    {/* AÇÕES */}
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => toggleOnline(moto.id, isOnline)}
                          className={`rounded-lg border p-2 transition-colors ${
                            isOnline
                              ? 'border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100'
                              : 'border-slate-200 bg-slate-50 text-slate-400 hover:bg-slate-100'
                          }`}
                          title={isOnline ? 'Mudar para Offline' : 'Mudar para Online'}
                        >
                          <Wifi size={14} />
                        </button>

                        <button
                          onClick={() => toggleApproval(moto.id, moto.status_aprovacao)}
                          className={`rounded-lg border p-2 transition-colors ${
                            aprovado
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                              : 'border-red-200 bg-red-50 text-red-500 hover:bg-red-100'
                          }`}
                          title={aprovado ? 'Status: Aprovado (clique para reprovar)' : 'Status: Pendente/Reprovado (clique para aprovar)'}
                        >
                          {aprovado ? <ShieldCheck size={14} /> : <ShieldAlert size={14} />}
                        </button>

                        <button
                          onClick={() => toggleBloqueio(moto)}
                          className={`rounded-lg border p-2 transition-colors ${
                            bloqueado
                              ? 'border-red-300 bg-red-100 text-red-700 hover:bg-red-200'
                              : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                          }`}
                          title={bloqueado ? 'Desbloquear Motorista' : 'Bloquear Motorista'}
                        >
                          <Ban size={14} />
                        </button>

                        <button
                          onClick={() => openMotoristaModal(moto)}
                          className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                        >
                          <Eye size={14} /> Detalhes
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL DE DETALHES COMPLETO */}
      {selectedMotorista && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
            <button
              onClick={() => setSelectedMotorista(null)}
              className="absolute right-4 top-4 rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
            >
              <X size={20} />
            </button>

            {/* Cabeçalho do Perfil */}
            <div className="mb-6 flex flex-wrap items-start gap-4 pr-8">
              <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 shadow-md">
                {selectedMotorista.usuarios?.foto_perfil_url ? (
                  <img
                    src={selectedMotorista.usuarios.foto_perfil_url}
                    className="h-full w-full object-cover"
                    alt="Foto do motorista"
                  />
                ) : (
                  <span className="text-xl font-bold text-white">
                    {selectedMotorista.usuarios?.nome_completo?.charAt(0) || 'M'}
                  </span>
                )}
              </div>

              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-2xl font-bold text-slate-800">
                    {selectedMotorista.usuarios?.nome_completo}
                  </h2>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                    selectedMotorista.status_aprovacao === 'aprovado'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}>
                    {selectedMotorista.status_aprovacao || 'Pendente'}
                  </span>
                </div>

                <p className="text-sm text-slate-500">
                  CPF: {selectedMotorista.usuarios?.cpf || 'Não informado'} • CNH: {selectedMotorista.cnh || 'Não informada'}
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span className="flex items-center gap-1 font-semibold text-amber-600">
                    <Star size={14} className="fill-amber-400 text-amber-400" />
                    {Number(selectedMotorista.avaliacao_media || 5).toFixed(1)} / 5.0
                  </span>
                  <span>•</span>
                  <span>
                    Corridas Aceitas: <b>{selectedMotorista.total_corridas_aceitas || 0}</b> / {selectedMotorista.total_corridas_recebidas || 0}
                  </span>
                  <span>•</span>
                  <span>
                    Taxa Aceitação: <b>{Math.round(selectedMotorista.taxa_aceitacao || 100)}%</b>
                  </span>
                </div>
              </div>
            </div>

            {/* Abas */}
            <div className="mb-6 flex gap-2 border-b border-slate-200/80 pb-3">
              <button
                onClick={() => setActiveTab('overview')}
                className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                  activeTab === 'overview'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Activity size={16} /> Desempenho & Veículo
              </button>
              <button
                onClick={() => setActiveTab('financial')}
                className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                  activeTab === 'financial'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <DollarSign size={16} /> Financeiro & Taxa Mensal
              </button>
              <button
                onClick={() => setActiveTab('documents')}
                className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                  activeTab === 'documents'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <FileText size={16} /> Documentação
              </button>
            </div>

            {profileLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600" />
              </div>
            ) : (
              <>
                {/* ABA 1: OVERVIEW */}
                {activeTab === 'overview' && (
                  <div className="space-y-6">
                    {/* Indicadores Cards */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4">
                        <span className="text-xs font-semibold uppercase text-slate-400">Total de Corridas</span>
                        <p className="mt-1 text-2xl font-bold text-slate-800">{selectedMotorista.total_corridas || 0}</p>
                      </div>
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4">
                        <span className="text-xs font-semibold uppercase text-slate-400">Taxa de Aceitação</span>
                        <p className="mt-1 text-2xl font-bold text-emerald-600">
                          {Math.round(selectedMotorista.taxa_aceitacao || 100)}%
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4">
                        <span className="text-xs font-semibold uppercase text-slate-400">Categoria</span>
                        <p className="mt-1 text-xl font-bold capitalize text-indigo-600">
                          {selectedMotorista.categoria || 'Comum'}
                        </p>
                      </div>
                    </div>

                    {/* Dados do Veículo */}
                    <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                      <h3 className="text-sm font-bold uppercase tracking-wide text-slate-700 flex items-center gap-2">
                        <Car size={16} className="text-blue-600" /> Informações do Veículo
                      </h3>
                      <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                        <div>
                          <span className="block text-xs text-slate-400">Modelo</span>
                          <span className="font-semibold text-slate-800">{selectedMotorista.veiculo_modelo || '—'}</span>
                        </div>
                        <div>
                          <span className="block text-xs text-slate-400">Placa</span>
                          <span className="font-mono font-bold text-slate-800">{selectedMotorista.veiculo_placa || '—'}</span>
                        </div>
                        <div>
                          <span className="block text-xs text-slate-400">Cor</span>
                          <span className="font-semibold text-slate-800">{selectedMotorista.veiculo_cor || '—'}</span>
                        </div>
                        <div>
                          <span className="block text-xs text-slate-400">Aceita Pet</span>
                          <span className="font-semibold text-slate-800">{selectedMotorista.aceita_pet ? 'Sim 🐾' : 'Não'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Últimas Corridas */}
                    <div className="space-y-3">
                      <h3 className="text-sm font-bold uppercase tracking-wide text-slate-700">Últimas Corridas Realizadas</h3>
                      {modalData.corridas.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">Nenhuma corrida registrada para este motorista.</p>
                      ) : (
                        <div className="overflow-x-auto rounded-xl border border-slate-200">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                              <tr>
                                <th className="p-3">Data</th>
                                <th className="p-3">Origem -&gt; Destino</th>
                                <th className="p-3">Valor</th>
                                <th className="p-3">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {modalData.corridas.slice(0, 5).map((c) => (
                                <tr key={c.id}>
                                  <td className="p-3 font-medium text-slate-600">
                                    {new Date(c.created_at).toLocaleDateString('pt-BR')}
                                  </td>
                                  <td className="p-3 max-w-xs truncate text-slate-700">
                                    {c.origem_endereco} -&gt; {c.destino_endereco}
                                  </td>
                                  <td className="p-3 font-bold text-slate-800">
                                    {formatCurrency(c.valor_final || c.valor_estimado)}
                                  </td>
                                  <td className="p-3">
                                    <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold capitalize text-slate-700">
                                      {c.status}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ABA 2: FINANCEIRO */}
                {activeTab === 'financial' && (
                  <div className="space-y-6">
                    {/* Status da Taxa Mensal */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-bold text-slate-800">Status da Taxa Mensal do Sistema</h3>
                          <p className="text-xs text-slate-500">Valor fixo: {formatCurrency(selectedMotorista.valor_taxa_mensal || 50)}</p>
                        </div>
                        <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                          selectedMotorista.taxa_mensal_paga ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {selectedMotorista.taxa_mensal_paga ? 'Taxa em Dia' : 'Pagamento Pendente'}
                        </span>
                      </div>

                      {/* Solicitações de taxa pendentes */}
                      {modalData.solicitacoesTaxa.length > 0 && (
                        <div className="mt-3 space-y-2 border-t border-slate-200 pt-3">
                          <h4 className="text-xs font-bold uppercase text-slate-600">Solicitações de Pagamento Enviadas pelo Motorista</h4>
                          {modalData.solicitacoesTaxa.map((sol) => (
                            <div key={sol.id} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3 text-xs">
                              <div>
                                <p className="font-bold text-slate-800">Valor: {formatCurrency(sol.valor)}</p>
                                <p className="text-slate-400">Data: {new Date(sol.created_at).toLocaleString('pt-BR')}</p>
                              </div>
                              {sol.status === 'pago' ? (
                                <span className="font-bold text-emerald-600 flex items-center gap-1">
                                  <CheckCircle2 size={14} /> Confirmado
                                </span>
                              ) : (
                                <button
                                  onClick={() => aprovarPagamentoTaxa(sol.id, selectedMotorista.id)}
                                  disabled={processingTaxa === sol.id}
                                  className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700 transition-colors"
                                >
                                  {processingTaxa === sol.id ? 'Confirmando...' : 'Aprovar / Liberar Motorista'}
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Histórico de Faturamento de Corridas */}
                    <div className="space-y-3">
                      <h3 className="text-sm font-bold uppercase tracking-wide text-slate-700">Ganhos em Corridas (Pagamentos)</h3>
                      {modalData.pagamentos.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">Nenhum histórico de faturamento recente.</p>
                      ) : (
                        <div className="overflow-x-auto rounded-xl border border-slate-200">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                              <tr>
                                <th className="p-3">Data</th>
                                <th className="p-3">Valor da Corrida</th>
                                <th className="p-3">Método</th>
                                <th className="p-3">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {modalData.pagamentos.map((p) => (
                                <tr key={p.id}>
                                  <td className="p-3 font-medium text-slate-600">
                                    {new Date(p.created_at).toLocaleDateString('pt-BR')}
                                  </td>
                                  <td className="p-3 font-bold text-emerald-600">
                                    {formatCurrency(p.valor_corrida)}
                                  </td>
                                  <td className="p-3 uppercase font-semibold text-slate-700">
                                    {p.metodo_pagamento}
                                  </td>
                                  <td className="p-3">
                                    <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 border border-emerald-200">
                                      {p.status_pagamento}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ABA 3: DOCUMENTAÇÃO */}
                {activeTab === 'documents' && (
                  <div className="space-y-4">
                    {modalData.documentos.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-400">
                        <FileWarning size={32} className="mx-auto mb-2 opacity-50" />
                        <p className="text-sm font-medium">Nenhum documento cadastrado na tabela de documentos.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {modalData.documentos.map((doc) => (
                          <div key={doc.id} className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                            <span className="mb-2 text-xs font-bold uppercase text-slate-700">
                              {doc.tipo_documento}
                            </span>
                            <div className="mb-3 flex h-48 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white">
                              <img src={doc.url} className="h-full w-full object-contain" alt="Documento" />
                            </div>
                            <button
                              onClick={() => downloadDocument(doc.url, `${doc.tipo_documento}.jpg`)}
                              className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 py-2 text-xs font-bold text-white hover:bg-blue-700 transition-colors"
                            >
                              <Download size={14} /> Baixar Documento
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
              <button
                onClick={() => setSelectedMotorista(null)}
                className="rounded-xl bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200 transition-colors"
              >
                Fechar Detalhes
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};