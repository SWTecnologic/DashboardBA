// src/services/adminService.ts
import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import type { UserProfile } from '../types';
import { supabase } from '../lib/supabaseClient';

/* =====================================================
   HELPERS
===================================================== */

function withTimeout<T>(promise: Promise<T>, ms = 10000, label = 'timeout') {
  return new Promise<T>((resolve, reject) => {
    const id = setTimeout(() => reject(new Error(`[${label}] demorou mais de ${ms}ms`)), ms);
    promise
      .then((v) => {
        clearTimeout(id);
        resolve(v);
      })
      .catch((e) => {
        clearTimeout(id);
        reject(e);
      });
  });
}

function formatSupabaseError(err: any) {
  const code = err?.code;
  const msg = err?.message || 'Erro desconhecido';
  const lower = msg.toLowerCase();

  if (code === '42501' || lower.includes('permission denied')) {
    return 'Permissão negada (RLS). Crie políticas para a tabela usuarios.';
  }
  if (code === 'PGRST116') {
    return 'Perfil não encontrado.';
  }
  if (code === 'PGRST205') {
    return 'Tabela não encontrada. Verifique o nome da tabela.';
  }
  if (lower.includes('invalid refresh token')) {
    return 'Sessão expirada (refresh token inválido). Faça login novamente.';
  }
  if (lower.includes('jwt expired')) {
    return 'Sessão expirada (JWT). Faça login novamente.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Falha de rede. Verifique internet/URL do Supabase.';
  }
  if (lower.includes('duplicate key')) {
    return 'Registro duplicado. Verifique os dados.';
  }

  return msg;
}

/* =====================================================
   HOOK: CORRIDAS EM TEMPO REAL
===================================================== */

export const useRealtimeCorridas = (authUser: UserProfile | null) => {
  const [corridas, setCorridas] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const subRef = useRef<{ unsubscribe: () => void } | null>(null);

  const canRun = useMemo(() => !!authUser && authUser.role === 'admin', [authUser]);

  const fetchCorridas = useCallback(async () => {
    if (!canRun) {
      setCorridas([]);
      setLoading(false);
      setError(null);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const { data, error } = await withTimeout(
        supabase
          .from('corridas')
          .select(`
            *,
            passageiro:passageiro_id (
              id,
              avaliacao_media,
              total_corridas,
              saldo_cashback,
              usuario:usuario_id (
                id,
                nome_completo,
                telefone,
                email,
                foto_perfil_url,
                status
              )
            ),
            motorista:motorista_id (
              id,
              veiculo_modelo,
              veiculo_cor,
              veiculo_placa,
              avaliacao_media,
              disponivel,
              online,
              status_aprovacao,
              usuario:usuario_id (
                id,
                nome_completo,
                telefone,
                email,
                foto_perfil_url,
                status
              )
            )
          `)
          .order('created_at', { ascending: false }),
        15000,
        'fetchCorridas'
      );

      if (error) throw error;

      // Transforma os dados para o formato que o CorridaList espera
      const formattedData = (data || []).map((ride: any) => ({
        id: ride.id,
        created_at: ride.created_at,
        data_aceite: ride.data_aceite,
        data_inicio: ride.data_inicio,
        data_finalizacao: ride.data_finalizacao,
        status: ride.status || 'solicitada',
        valor_estimado: ride.valor_estimado || 0,
        valor_final: ride.valor_final,
        multiplicador_tarifa: ride.multiplicador_tarifa || 1,
        distancia_km: ride.distancia_km || 0,
        origem_endereco: ride.origem_endereco || '',
        destino_endereco: ride.destino_endereco || '',
        metodo_pagamento: ride.metodo_pagamento,
        categoria: ride.categoria || 'comum',
        origem_latitude: ride.origem_latitude || 0,
        origem_longitude: ride.origem_longitude || 0,
        destino_latitude: ride.destino_latitude || 0,
        destino_longitude: ride.destino_longitude || 0,
        passageiro: ride.passageiro?.usuario ? {
          id: ride.passageiro.usuario_id,
          nome_completo: ride.passageiro.usuario.nome_completo || 'N/A',
          telefone: ride.passageiro.usuario.telefone || 'N/A',
          foto_perfil_url: ride.passageiro.usuario.foto_perfil_url,
          avaliacao_media: ride.passageiro.avaliacao_media || 0,
        } : undefined,
        motorista: ride.motorista?.usuario ? {
          id: ride.motorista.usuario_id,
          nome_completo: ride.motorista.usuario.nome_completo || 'N/A',
          telefone: ride.motorista.usuario.telefone || 'N/A',
          veiculo_modelo: ride.motorista.veiculo_modelo,
          veiculo_placa: ride.motorista.veiculo_placa,
          foto_perfil_url: ride.motorista.usuario.foto_perfil_url,
          avaliacao_media: ride.motorista.avaliacao_media || 0,
        } : undefined,
        objetos_perdidos: [],
      }));

      setCorridas(formattedData);
    } catch (err: any) {
      console.error('[Corridas] Erro ao buscar corridas:', err);
      setError(formatSupabaseError(err));
    } finally {
      setLoading(false);
    }
  }, [canRun]);

  useEffect(() => {
    if (!canRun) {
      if (subRef.current) {
        subRef.current.unsubscribe();
        subRef.current = null;
      }
      setCorridas([]);
      setLoading(false);
      setError(null);
      return;
    }

    fetchCorridas();

    const channel = supabase
      .channel('realtime-corridas-admin')
      .on(
        'postgres_changes', 
        { 
          event: '*', 
          schema: 'public', 
          table: 'corridas' 
        }, 
        () => {
          fetchCorridas();
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('[Corridas] Conectado ao canal realtime');
        }
      });

    subRef.current = { 
      unsubscribe: () => {
        supabase.removeChannel(channel);
      }
    };

    return () => {
      if (subRef.current) {
        subRef.current.unsubscribe();
        subRef.current = null;
      }
    };
  }, [canRun, fetchCorridas]);

  const updateCorridaStatus = useCallback(async (id: string, status: string) => {
    if (!canRun) return null;
    
    try {
      const { data, error } = await supabase
        .from('corridas')
        .update({ 
          status, 
          updated_at: new Date().toISOString() 
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      
      await fetchCorridas();
      return data;
    } catch (err) {
      console.error('[Corridas] Erro ao atualizar status:', err);
      setError(formatSupabaseError(err));
      return null;
    }
  }, [canRun, fetchCorridas]);

  const cancelarCorrida = useCallback(async (id: string, motivo: string) => {
    if (!canRun) return null;
    
    try {
      const { data, error } = await supabase
        .from('corridas')
        .update({ 
          status: 'cancelada',
          cancelado_por: 'sistema',
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      
      await supabase
        .from('notificacoes')
        .insert({
          usuario_id: data.passageiro_id,
          titulo: 'Corrida cancelada',
          mensagem: `Sua corrida foi cancelada pelo sistema. Motivo: ${motivo}`,
          tipo: 'corrida_cancelada',
          dados_extras: { corrida_id: id, motivo }
        });

      await fetchCorridas();
      return data;
    } catch (err) {
      console.error('[Corridas] Erro ao cancelar:', err);
      setError(formatSupabaseError(err));
      return null;
    }
  }, [canRun, fetchCorridas]);

  return { 
    corridas, 
    loading, 
    error,
    refetch: fetchCorridas,
    updateCorridaStatus,
    cancelarCorrida
  };
};

/* =====================================================
   ALIAS PARA COMPATIBILIDADE
===================================================== */

export const useRealtimePedidos = useRealtimeCorridas;