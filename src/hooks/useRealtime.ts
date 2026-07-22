import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import type { 
  UserProfile, 
  Corrida, 
  Notificacao, 
  Motorista, 
  Passageiro
} from '../types';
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
  const [corridas, setCorridas] = useState<Corrida[]>([]);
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
            passageiro:passageiros (
              id,
              avaliacao_media,
              total_corridas,
              saldo_cashback,
              usuario:usuarios (
                id,
                nome_completo,
                telefone,
                email,
                foto_perfil_url,
                status
              )
            ),
            motorista:motoristas (
              id,
              veiculo_modelo,
              veiculo_cor,
              veiculo_placa,
              avaliacao_media,
              disponivel,
              online,
              status_aprovacao,
              usuario:usuarios (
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

      setCorridas((data as any) || []);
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

  const updateCorridaStatus = useCallback(async (id: string, status: Corrida['status']) => {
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
   HOOK: NOTIFICAÇÕES EM TEMPO REAL
===================================================== */

export const useRealtimeNotificacoes = (authUser: UserProfile | null) => {
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const subRef = useRef<{ unsubscribe: () => void } | null>(null);

  const canRun = useMemo(() => !!authUser && authUser.role === 'admin', [authUser]);

  const fetchNotificacoes = useCallback(async () => {
    if (!canRun) {
      setNotificacoes([]);
      setUnreadCount(0);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const { data, error } = await withTimeout(
        supabase
          .from('notificacoes')
          .select(`
            *,
            usuario:usuarios (
              id,
              nome_completo,
              email,
              telefone,
              foto_perfil_url
            )
          `)
          .order('created_at', { ascending: false })
          .limit(50),
        10000,
        'fetchNotificacoes'
      );

      if (error) throw error;

      if (data) {
        setNotificacoes(data as Notificacao[]);
        setUnreadCount(data.filter((n) => !n.lida).length);
      }
    } catch (err: any) {
      console.error('[Notificações] erro:', err);
      setError(formatSupabaseError(err));
    } finally {
      setLoading(false);
    }
  }, [canRun]);

  const marcarComoLida = useCallback(async (id: string) => {
    if (!canRun) return;
    
    try {
      await supabase
        .from('notificacoes')
        .update({ lida: true })
        .eq('id', id);
      
      await fetchNotificacoes();
    } catch (err) {
      console.error('[Notificações] erro ao marcar como lida:', err);
    }
  }, [canRun, fetchNotificacoes]);

  const marcarTodasComoLidas = useCallback(async () => {
    if (!canRun) return;
    
    try {
      await supabase
        .from('notificacoes')
        .update({ lida: true })
        .eq('lida', false);
      
      await fetchNotificacoes();
    } catch (err) {
      console.error('[Notificações] erro ao marcar todas como lidas:', err);
    }
  }, [canRun, fetchNotificacoes]);

  const enviarNotificacao = useCallback(async (
    usuarioId: string,
    titulo: string,
    mensagem: string,
    tipo: Notificacao['tipo'] = 'sistema',
    dadosExtras?: any
  ) => {
    if (!canRun) return null;
    
    try {
      const { data, error } = await supabase
        .from('notificacoes')
        .insert({
          usuario_id: usuarioId,
          titulo,
          mensagem,
          tipo,
          dados_extras: dadosExtras || {},
          lida: false,
          enviada: true
        })
        .select()
        .single();

      if (error) throw error;
      
      await fetchNotificacoes();
      return data;
    } catch (err) {
      console.error('[Notificações] erro ao enviar:', err);
      setError(formatSupabaseError(err));
      return null;
    }
  }, [canRun, fetchNotificacoes]);

  useEffect(() => {
    if (!canRun) {
      if (subRef.current) {
        subRef.current.unsubscribe();
        subRef.current = null;
      }
      setNotificacoes([]);
      setUnreadCount(0);
      setLoading(false);
      return;
    }

    fetchNotificacoes();

    const channel = supabase
      .channel('realtime-notificacoes-admin')
      .on(
        'postgres_changes', 
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'notificacoes' 
        }, 
        fetchNotificacoes
      )
      .subscribe();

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
  }, [canRun, fetchNotificacoes]);

  return { 
    notificacoes, 
    unreadCount, 
    loading,
    error,
    marcarComoLida, 
    marcarTodasComoLidas,
    enviarNotificacao,
    refetch: fetchNotificacoes 
  };
};

/* =====================================================
   HOOK: MOTORISTAS EM TEMPO REAL
===================================================== */

export const useRealtimeMotoristas = (authUser: UserProfile | null) => {
  const [motoristas, setMotoristas] = useState<Motorista[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const subRef = useRef<{ unsubscribe: () => void } | null>(null);

  const canRun = useMemo(() => !!authUser && authUser.role === 'admin', [authUser]);

  const fetchMotoristas = useCallback(async () => {
    if (!canRun) {
      setMotoristas([]);
      setLoading(false);
      setError(null);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const { data, error } = await withTimeout(
        supabase
          .from('motoristas')
          .select(`
            *,
            usuario:usuarios (
              id,
              nome_completo,
              email,
              telefone,
              cpf,
              foto_perfil_url,
              status
            )
          `)
          .order('created_at', { ascending: false }),
        10000,
        'fetchMotoristas'
      );

      if (error) throw error;

      setMotoristas((data as any) || []);
    } catch (err: any) {
      console.error('[Motoristas] Erro ao buscar motoristas:', err);
      setError(formatSupabaseError(err));
    } finally {
      setLoading(false);
    }
  }, [canRun]);

  const aprovarMotorista = useCallback(async (id: string) => {
    if (!canRun) return null;
    
    try {
      const { data, error } = await supabase
        .from('motoristas')
        .update({ 
          status_aprovacao: 'aprovado',
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      
      await fetchMotoristas();
      return data;
    } catch (err) {
      console.error('[Motoristas] Erro ao aprovar:', err);
      setError(formatSupabaseError(err));
      return null;
    }
  }, [canRun, fetchMotoristas]);

  const reprovarMotorista = useCallback(async (id: string, motivo: string) => {
    if (!canRun) return null;
    
    try {
      const { data, error } = await supabase
        .from('motoristas')
        .update({ 
          status_aprovacao: 'reprovado',
          bloqueado: true,
          motivo_bloqueio: motivo,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      
      await fetchMotoristas();
      return data;
    } catch (err) {
      console.error('[Motoristas] Erro ao reprovar:', err);
      setError(formatSupabaseError(err));
      return null;
    }
  }, [canRun, fetchMotoristas]);

  useEffect(() => {
    if (!canRun) {
      if (subRef.current) {
        subRef.current.unsubscribe();
        subRef.current = null;
      }
      setMotoristas([]);
      setLoading(false);
      setError(null);
      return;
    }

    fetchMotoristas();

    const channel = supabase
      .channel('realtime-motoristas-admin')
      .on(
        'postgres_changes', 
        { 
          event: '*', 
          schema: 'public', 
          table: 'motoristas' 
        }, 
        fetchMotoristas
      )
      .subscribe();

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
  }, [canRun, fetchMotoristas]);

  return { 
    motoristas, 
    loading,
    error,
    refetch: fetchMotoristas,
    aprovarMotorista,
    reprovarMotorista
  };
};

/* =====================================================
   HOOK: PASSAGEIROS EM TEMPO REAL
===================================================== */

export const useRealtimePassageiros = (authUser: UserProfile | null) => {
  const [passageiros, setPassageiros] = useState<Passageiro[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const subRef = useRef<{ unsubscribe: () => void } | null>(null);

  const canRun = useMemo(() => !!authUser && authUser.role === 'admin', [authUser]);

  const fetchPassageiros = useCallback(async () => {
    if (!canRun) {
      setPassageiros([]);
      setLoading(false);
      setError(null);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const { data, error } = await withTimeout(
        supabase
          .from('passageiros')
          .select(`
            *,
            usuario:usuarios (
              id,
              nome_completo,
              email,
              telefone,
              cpf,
              foto_perfil_url,
              status
            )
          `)
          .order('created_at', { ascending: false }),
        10000,
        'fetchPassageiros'
      );

      if (error) throw error;

      setPassageiros((data as any) || []);
    } catch (err: any) {
      console.error('[Passageiros] Erro ao buscar passageiros:', err);
      setError(formatSupabaseError(err));
    } finally {
      setLoading(false);
    }
  }, [canRun]);

  const bloquearPassageiro = useCallback(async (id: string, motivo: string) => {
    if (!canRun) return null;
    
    try {
      const passageiro = passageiros.find(p => p.id === id);
      if (!passageiro) return null;

      const { data, error } = await supabase
        .from('usuarios')
        .update({ 
          status: 'bloqueado',
          updated_at: new Date().toISOString()
        })
        .eq('id', passageiro.usuario_id)
        .select()
        .single();

      if (error) throw error;
      
      await fetchPassageiros();
      return data;
    } catch (err) {
      console.error('[Passageiros] Erro ao bloquear:', err);
      setError(formatSupabaseError(err));
      return null;
    }
  }, [canRun, fetchPassageiros, passageiros]);

  useEffect(() => {
    if (!canRun) {
      if (subRef.current) {
        subRef.current.unsubscribe();
        subRef.current = null;
      }
      setPassageiros([]);
      setLoading(false);
      setError(null);
      return;
    }

    fetchPassageiros();

    const channel = supabase
      .channel('realtime-passageiros-admin')
      .on(
        'postgres_changes', 
        { 
          event: '*', 
          schema: 'public', 
          table: 'passageiros' 
        }, 
        fetchPassageiros
      )
      .subscribe();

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
  }, [canRun, fetchPassageiros]);

  return { 
    passageiros, 
    loading,
    error,
    refetch: fetchPassageiros,
    bloquearPassageiro
  };
};

/* =====================================================
   HOOK: AUTH - CORRIGIDO (USANDO TABELA usuarios)
===================================================== */

export const useAuth = () => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const userRef = useRef<UserProfile | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);

  const bootedRef = useRef(false);
  const sessionCheckRef = useRef(false);
  const lastActivityRef = useRef(Date.now());

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const isAdmin = useMemo(() => user?.role === 'admin', [user]);

  const fetchUserProfile = useCallback(async (userId: string, isRetry = false) => {
    if (userRef.current && !isRetry) {
      return userRef.current;
    }

    try {
      const { data, error } = await withTimeout(
        supabase
          .from('usuarios')
          .select('id, tipo_usuario, status, created_at, updated_at')
          .eq('id', userId)
          .single(),
        10000,
        'fetchUserProfile'
      );

      if (error) {
        console.error('[fetchUserProfile] Supabase error:', error);
        throw error;
      }

      if (!data) {
        setError('Usuário não encontrado.');
        setUser(null);
        return null;
      }

      const roleMap: Record<string, 'admin' | 'motorista' | 'passageiro' | 'pendente'> = {
        'admin': 'admin',
        'motorista': 'motorista',
        'passageiro': 'passageiro'
      };

      const profile: UserProfile = {
        id: data.id,
        role: roleMap[data.tipo_usuario] || 'pendente',
        is_active: data.status === 'ativo',
        last_login: null,
        created_at: data.created_at,
        updated_at: data.updated_at
      };

      if (profile.role !== 'admin') {
        setError('Acesso negado. Apenas administradores.');
        setUser(null);
        return null;
      }

      supabase
        .from('usuarios')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', userId)
        .then(() => {});

      setUser(profile);
      setError(null);
      return profile;
    } catch (err: any) {
      console.error('[fetchUserProfile] erro:', err);
      setError('Erro ao carregar perfil: ' + formatSupabaseError(err));
      setUser(null);
      return null;
    }
  }, []);

  const checkSession = useCallback(async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        if (userRef.current) {
          setUser(null);
        }
        return false;
      }

      const expiresAt = session.expires_at;
      if (expiresAt && expiresAt * 1000 < Date.now()) {
        const { data: { session: newSession }, error } = await supabase.auth.refreshSession();
        if (error || !newSession) {
          setUser(null);
          return false;
        }
      }

      return true;
    } catch (error) {
      console.error('[checkSession] erro:', error);
      return false;
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    let visibilityHandler: (() => void) | null = null;

    if (bootedRef.current) return;
    bootedRef.current = true;

    const boot = async () => {
      try {
        setLoading(true);

        const res = await withTimeout(supabase.auth.getSession(), 10000, 'getSession');
        const session = res?.data?.session;

        if (!mounted) return;

        if (session?.user?.id) {
          await fetchUserProfile(session.user.id);
        } else {
          setUser(null);
          setError(null);
        }
      } catch (err: any) {
        console.error('[BOOT] erro:', err);
        if (!mounted) return;
        setUser(null);
        setError('Erro no boot: ' + formatSupabaseError(err));
      } finally {
        if (mounted) {
          setLoading(false);
          setInitialized(true);
        }
      }
    };

    boot();

    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'visible') {
        const now = Date.now();
        const timeSinceLastActivity = now - lastActivityRef.current;
        
        if (timeSinceLastActivity > 60000 && userRef.current) {
          console.log('[Visibility] Verificando sessão...');
          const hasValidSession = await checkSession();
          
          if (!hasValidSession && userRef.current) {
            console.log('[Visibility] Sessão inválida, recarregando...');
            const session = await supabase.auth.getSession();
            if (session.data.session?.user?.id) {
              await fetchUserProfile(session.data.session.user.id, true);
            } else {
              setUser(null);
            }
          }
        }
        
        lastActivityRef.current = now;
      }
    };

    visibilityHandler = handleVisibilityChange;
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const { data: sub } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;

      console.log('[Auth Change]', event, session?.user?.id);

      if (sessionCheckRef.current) return;
      sessionCheckRef.current = true;

      try {
        setLoading(true);

        if (event === 'SIGNED_OUT') {
          setUser(null);
          setError(null);
          return;
        }

        if (!session?.user?.id) {
          setUser(null);
          setError(null);
          return;
        }

        if (event === 'SIGNED_IN') {
          await fetchUserProfile(session.user.id);
          return;
        }

        if (event === 'TOKEN_REFRESHED') {
          if (!userRef.current) {
            await fetchUserProfile(session.user.id);
          }
          return;
        }

        if (event === 'USER_UPDATED') {
          if (userRef.current && userRef.current.id !== session.user.id) {
            await fetchUserProfile(session.user.id);
          }
          return;
        }

        if (!userRef.current) {
          await fetchUserProfile(session.user.id);
        }
      } catch (err: any) {
        console.error('[AuthState] erro:', err);
        setUser(null);
        setError('Erro auth: ' + formatSupabaseError(err));
      } finally {
        setLoading(false);
        setTimeout(() => {
          sessionCheckRef.current = false;
        }, 1000);
      }
    });

    return () => {
      mounted = false;
      if (visibilityHandler) {
        document.removeEventListener('visibilitychange', visibilityHandler);
      }
      sub?.subscription?.unsubscribe();
    };
  }, [fetchUserProfile, checkSession]);

  const signIn = async (email: string, password: string) => {
    try {
      setLoading(true);
      setError(null);

      const { data, error } = await supabase.auth.signInWithPassword({ 
        email, 
        password 
      });
      
      if (error) throw error;
      
      if (data.user) {
        await fetchUserProfile(data.user.id);
      }
      
      return data;
    } catch (err: any) {
      const msg = formatSupabaseError(err);
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    try {
      setLoading(true);
      setError(null);

      const { error } = await supabase.auth.signOut();
      if (error) throw error;

      setUser(null);
    } catch (err: any) {
      console.error(err);
      setError('Erro ao sair: ' + formatSupabaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const createAdminUser = async (email: string, password: string) => {
    try {
      setLoading(true);
      setError(null);

      const { data: existingUser, error: checkError } = await supabase
        .from('usuarios')
        .select('id')
        .eq('email', email)
        .maybeSingle();

      if (checkError && checkError.code !== 'PGRST116') {
        throw checkError;
      }

      if (existingUser) {
        const { error: updateError } = await supabase
          .from('usuarios')
          .update({ tipo_usuario: 'admin' })
          .eq('id', existingUser.id);

        if (updateError) throw updateError;
        return existingUser;
      }

      const { data, error } = await supabase.auth.signUp({ 
        email, 
        password,
        options: {
          data: {
            tipo_usuario: 'admin'
          }
        }
      });
      
      if (error) throw error;

      if (data.user) {
        const { error: pError } = await supabase
          .from('usuarios')
          .insert({ 
            id: data.user.id,
            email,
            nome_completo: email.split('@')[0],
            telefone: '00000000000',
            cpf: '00000000000',
            data_nascimento: '2000-01-01',
            tipo_usuario: 'admin',
            status: 'ativo'
          });

        if (pError) throw pError;
        return data.user;
      }
      
      throw new Error('Erro ao criar usuário');
    } catch (err: any) {
      console.error(err);
      setError('Erro ao criar admin: ' + formatSupabaseError(err));
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const refreshSession = useCallback(async () => {
    try {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session?.user?.id) {
        await fetchUserProfile(session.user.id, true);
      }
    } catch (error) {
      console.error('[refreshSession] erro:', error);
    } finally {
      setLoading(false);
    }
  }, [fetchUserProfile]);

  return { 
    user, 
    loading, 
    error, 
    initialized,
    isAdmin,
    signIn, 
    signOut, 
    createAdminUser, 
    refreshSession 
  };
};

/* =====================================================
   ALIAS PARA COMPATIBILIDADE COM O CÓDIGO EXISTENTE
===================================================== */

export { 
  useRealtimeCorridas as useRealtimePedidos,        
  useRealtimeNotificacoes as useRealtimeNotifications,
  useRealtimeMotoristas as useRealtimeMotoboys,
  useRealtimePassageiros as useRealtimeClientes
};