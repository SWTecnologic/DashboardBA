// src/components/Suporte/SupportChat.tsx
import React, { useState, useEffect, useRef } from 'react';
import { Send, ArrowLeft, CheckCircle, Lock, Play, User, Bike, Package, DollarSign, AlertCircle } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { useAuth } from '../../hooks/useSupabase';

interface SupportChatProps {
  ticketId: string;
  onBack: () => void;
}

type Mensagem = {
  id: string;
  chamado_id: string;
  user_id: string;
  mensagem: string;
  lido: boolean;
  created_at: string;
};

type ChamadoDetalhes = {
  id: string;
  motorista_id: string;
  tipo: 'corrida' | 'bug' | 'pagamento';
  descricao: string;
  status: 'pendente' | 'em_analise' | 'resolvido' | 'cancelado';
  created_at: string;
  resolvido_em?: string;
  resposta?: string;
  motorista?: {
    id: string;
    usuario_id: string;
    veiculo_modelo: string;
    veiculo_placa: string;
    usuario: {
      id: string;
      nome_completo: string;
      telefone: string;
      email: string;
      foto_perfil_url: string | null;
    };
  };
  corrida_info?: {
    id: string;
    origem_endereco: string;
    destino_endereco: string;
    valor_estimado: number;
    valor_final?: number;
    passageiro?: {
      usuario: {
        nome_completo: string;
        telefone: string;
      };
    };
  };
};

export default function SupportChat({ ticketId, onBack }: SupportChatProps) {
  const { user } = useAuth();
  
  const [chamado, setChamado] = useState<ChamadoDetalhes | null>(null);
  const [status, setStatus] = useState<'pendente' | 'em_analise' | 'resolvido' | 'cancelado'>('pendente');
  const [messages, setMessages] = useState<Mensagem[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Verificar se é admin
  useEffect(() => {
    const checkAdmin = async () => {
      if (user) {
        const { data } = await supabase
          .from('usuarios')
          .select('tipo_usuario')
          .eq('id', user.id)
          .single();
        setIsAdmin(data?.tipo_usuario === 'admin');
      }
    };
    checkAdmin();
  }, [user]);

  // Buscar dados
  useEffect(() => {
    if (!ticketId) return;

    const fetchData = async () => {
      setLoading(true);
      try {
        // Buscar chamado
        const { data: chamadoData, error: cError } = await supabase
          .from('chamados_suporte')
          .select(`
            *,
            motorista:motorista_id (
              id,
              usuario_id,
              veiculo_modelo,
              veiculo_placa,
              usuario:usuario_id (
                id,
                nome_completo,
                telefone,
                email,
                foto_perfil_url
              )
            )
          `)
          .eq('id', ticketId)
          .single();

        if (cError) throw cError;

        if (chamadoData) {
          // Buscar corrida se for do tipo 'corrida'
          let corrida_info = null;
          if (chamadoData.tipo === 'corrida') {
            const { data: corridaData } = await supabase
              .from('corridas')
              .select(`
                id,
                origem_endereco,
                destino_endereco,
                valor_estimado,
                valor_final,
                passageiro:passageiro_id (
                  usuario:usuario_id (
                    nome_completo,
                    telefone
                  )
                )
              `)
              .eq('motorista_id', chamadoData.motorista_id)
              .order('created_at', { ascending: false })
              .limit(1)
              .single();
            corrida_info = corridaData;
          }

          setChamado({
            ...chamadoData,
            corrida_info
          });
          setStatus(chamadoData.status);
        }

        // Buscar mensagens
        const { data: msgData, error: mError } = await supabase
          .from('suporte_mensagens')
          .select('*')
          .eq('chamado_id', ticketId)
          .order('created_at', { ascending: true });

        if (mError) throw mError;
        setMessages(msgData || []);

      } catch (error) {
        console.error('Erro ao carregar dados:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();

    // Inscrever para novas mensagens
    const msgSubscription = supabase
      .channel(`chat_web:${ticketId}`)
      .on('postgres_changes', { 
        event: 'INSERT', 
        schema: 'public', 
        table: 'suporte_mensagens', 
        filter: `chamado_id=eq.${ticketId}` 
      }, (payload) => {
        setMessages((prev) => [...prev, payload.new as Mensagem]);
      })
      .subscribe();

    const statusSubscription = supabase
      .channel(`status:${ticketId}`)
      .on('postgres_changes', { 
        event: 'UPDATE', 
        schema: 'public', 
        table: 'chamados_suporte', 
        filter: `id=eq.${ticketId}` 
      }, (payload) => {
        if (payload.new) {
          setStatus(payload.new.status);
        }
      })
      .subscribe();

    return () => {
      msgSubscription.unsubscribe();
      statusSubscription.unsubscribe();
    };
  }, [ticketId]);

  const handleAcceptTicket = async () => {
    try {
      const { error } = await supabase
        .from('chamados_suporte')
        .update({ 
          status: 'em_analise',
          updated_at: new Date().toISOString()
        })
        .eq('id', ticketId);
      
      if (error) throw error;
      
      setStatus('em_analise');
      sendMessage("Olá! Recebi seu chamado e vou analisar agora. Em breve retorno com uma resposta.");
    } catch (err) {
      alert('Erro ao aceitar chamado');
    }
  };

  const handleResolveTicket = async () => {
    if (!window.confirm('Tem certeza que deseja marcar como resolvido?')) return;
    
    try {
      const { error } = await supabase
        .from('chamados_suporte')
        .update({ 
          status: 'resolvido',
          resolvido_em: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('id', ticketId);
      
      if (!error) {
        setStatus('resolvido');
        setTimeout(() => onBack(), 1500);
      }
    } catch (err) {
      alert('Erro ao resolver chamado');
    }
  };

  const handleCancelTicket = async () => {
    if (!window.confirm('Tem certeza que deseja cancelar este chamado?')) return;
    
    try {
      const { error } = await supabase
        .from('chamados_suporte')
        .update({ 
          status: 'cancelado',
          updated_at: new Date().toISOString()
        })
        .eq('id', ticketId);
      
      if (!error) {
        setStatus('cancelado');
        setTimeout(() => onBack(), 1500);
      }
    } catch (err) {
      alert('Erro ao cancelar chamado');
    }
  };

  const sendMessage = async (text: string = inputText) => {
    if (!text.trim() || !user) return;
    
    setSending(true);
    try {
      const { error } = await supabase
        .from('suporte_mensagens')
        .insert({
          chamado_id: ticketId,
          user_id: user.id,
          mensagem: text.trim(),
          lido: false
        });

      if (!error) {
        setInputText('');
      }
    } catch (error) {
      console.error('Erro ao enviar mensagem:', error);
    } finally {
      setSending(false);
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

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'pendente': return 'Aguardando';
      case 'em_analise': return 'Em Análise';
      case 'resolvido': return 'Resolvido';
      case 'cancelado': return 'Cancelado';
      default: return status;
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin h-8 w-8 border-4 border-blue-500 rounded-full border-t-transparent"></div>
      </div>
    );
  }

  // Tela bloqueada
  if (status === 'pendente') {
    return (
      <div className="flex flex-col h-screen bg-gray-50">
        <header className="bg-white border-b px-6 py-4 flex items-center gap-4">
          <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full">
            <ArrowLeft size={20} />
          </button>
          <h1 className="font-bold text-lg">Chamado Pendente</h1>
        </header>
        
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <div className="bg-gray-200 p-6 rounded-full mb-6">
            <Lock size={48} className="text-gray-500" />
          </div>
          <h2 className="text-2xl font-bold text-gray-800 mb-2">Aguardando Atendimento</h2>
          <p className="text-gray-500 max-w-md mb-8">
            Para visualizar as mensagens e responder, você precisa aceitar este chamado.
          </p>
          <button 
            onClick={handleAcceptTicket}
            className="flex items-center gap-2 bg-blue-600 text-white px-8 py-3 rounded-lg font-bold hover:bg-blue-700 transition-colors shadow-lg"
          >
            <Play size={20} fill="currentColor" />
            INICIAR ATENDIMENTO
          </button>
        </div>
      </div>
    );
  }

  // Chat ativo
  return (
    <div className="flex flex-col h-screen bg-gray-100">
      <header className="bg-white border-b px-4 py-3 flex justify-between items-center shadow-sm z-10">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full">
            <ArrowLeft size={20} className="text-gray-600" />
          </button>
          <div>
            <h1 className="font-bold text-gray-800 flex items-center gap-2">
              <Bike size={16} className="text-orange-500" />
              {chamado?.motorista?.usuario?.nome_completo || 'Motorista'}
            </h1>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-gray-500">{getTipoLabel(chamado?.tipo || '')}</span>
              <span className="text-gray-300">|</span>
              <span className={`font-bold ${
                status === 'em_analise' ? 'text-blue-600' : 
                status === 'resolvido' ? 'text-green-600' : 
                status === 'cancelado' ? 'text-red-600' : 'text-yellow-600'
              }`}>
                ● {getStatusLabel(status)}
              </span>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          {status === 'em_analise' && (
            <>
              <button 
                onClick={handleResolveTicket}
                className="flex items-center gap-1 bg-green-50 text-green-700 border border-green-200 px-3 py-1.5 rounded-lg hover:bg-green-100 font-medium text-xs transition-colors"
              >
                <CheckCircle size={14} />
                Resolver
              </button>
              <button 
                onClick={handleCancelTicket}
                className="flex items-center gap-1 bg-red-50 text-red-700 border border-red-200 px-3 py-1.5 rounded-lg hover:bg-red-100 font-medium text-xs transition-colors"
              >
                Cancelar
              </button>
            </>
          )}
        </div>
      </header>

      {/* Informações do chamado */}
      {chamado && (
        <div className="bg-white border-b px-4 py-2 text-xs text-gray-500 flex flex-wrap items-center gap-4">
          <span>📋 {chamado.descricao}</span>
          {chamado.corrida_info && (
            <>
              <span className="text-green-600">💰 R$ {chamado.corrida_info.valor_final?.toFixed(2) || chamado.corrida_info.valor_estimado?.toFixed(2)}</span>
              <span className="text-gray-400">|</span>
              <span>👤 Passageiro: {chamado.corrida_info.passageiro?.usuario?.nome_completo || 'N/A'}</span>
            </>
          )}
          {chamado.motorista?.veiculo_modelo && (
            <span className="text-gray-400">🚗 {chamado.motorista.veiculo_modelo}</span>
          )}
        </div>
      )}

      {/* Mensagens */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => {
          const isMe = msg.user_id === user?.id;
          const isAdminMsg = isMe && isAdmin;
          
          return (
            <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[75%] px-4 py-3 rounded-2xl shadow-sm text-sm ${
                isMe 
                  ? isAdminMsg 
                    ? 'bg-blue-600 text-white rounded-br-none' 
                    : 'bg-purple-600 text-white rounded-br-none'
                  : 'bg-white text-gray-800 rounded-bl-none border border-gray-100'
              }`}>
                <p className="whitespace-pre-wrap leading-relaxed">{msg.mensagem}</p>
                <span className={`text-[10px] block mt-1 text-right opacity-70`}>
                  {new Date(msg.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                  {isAdminMsg && ' • Admin'}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      {status === 'em_analise' ? (
        <div className="bg-white p-4 border-t border-gray-200">
          <form 
            onSubmit={(e) => { e.preventDefault(); sendMessage(); }}
            className="flex gap-2 max-w-4xl mx-auto"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Digite sua resposta..."
              className="flex-1 border border-gray-300 rounded-full px-5 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={sending}
            />
            <button 
              type="submit"
              disabled={!inputText.trim() || sending}
              className="bg-blue-600 text-white p-3 rounded-full hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center w-12 h-12 shadow-md"
            >
              <Send size={20} />
            </button>
          </form>
        </div>
      ) : status === 'resolvido' ? (
        <div className="bg-green-50 p-4 text-center border-t border-green-100 text-green-800 font-medium">
          ✅ Este chamado foi resolvido.
        </div>
      ) : (
        <div className="bg-red-50 p-4 text-center border-t border-red-100 text-red-800 font-medium">
          ❌ Este chamado foi cancelado.
        </div>
      )}
    </div>
  );
}