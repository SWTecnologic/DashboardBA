// src/hooks/useSupabase.ts
import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import type { UserProfile } from '../types';
import { supabase } from '../lib/supabaseClient';

export { supabase };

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
   AUTH HOOK - VERSÃO CORRIGIDA (USANDO TABELA usuarios)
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

      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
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
    signIn, 
    signOut, 
    createAdminUser, 
    isAdmin,
    refreshSession 
  };
};