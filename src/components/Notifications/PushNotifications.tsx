// src/components/Notifications/PushNotifications.tsx
import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../../lib/supabaseClient';
import {
  Send,
  Users,
  Bike,
  Bell,
  CheckCircle,
  AlertCircle,
  Loader,
  UserCircle,
  Smile,
  X
} from 'lucide-react';

interface PushTarget {
  id: string;
  usuario_id: string;
  nome_completo: string;
  telefone: string;
  push_token: string | null;
  tipo_usuario: 'passageiro' | 'motorista';
  avaliacao_media?: number;
  total_corridas?: number;
}

interface PushResult {
  success: number;
  failed: number;
  errors: string[];
}

// 🔥 LISTA DE EMOJIS ORGANIZADOS POR CATEGORIA
const EMOJIS = {
  '😀': '😀',
  '😁': '😁',
  '😂': '😂',
  '🤣': '🤣',
  '😃': '😃',
  '😄': '😄',
  '😅': '😅',
  '😆': '😆',
  '😉': '😉',
  '😊': '😊',
  '😋': '😋',
  '😎': '😎',
  '😍': '😍',
  '🥰': '🥰',
  '😘': '😘',
  '😗': '😗',
  '😙': '😙',
  '😚': '😚',
  '🥲': '🥲',
  '😜': '😜',
  '😝': '😝',
  '😛': '😛',
  '🫣': '🫣',
  '🫠': '🫠',
  '🤪': '🤪',
  '🤩': '🤩',
  '🥳': '🥳',
  '😇': '😇',
  '🤗': '🤗',
  '🤭': '🤭',
  '🫢': '🫢',
  '🫡': '🫡',
  '🤔': '🤔',
  '🫣': '🫣',
  '🤐': '🤐',
  '🤨': '🤨',
  '😐': '😐',
  '😑': '😑',
  '😶': '😶',
  '🫥': '🫥',
  '😏': '😏',
  '😒': '😒',
  '🙄': '🙄',
  '😬': '😬',
  '🤥': '🤥',
  '🫨': '🫨',
  '😌': '😌',
  '😔': '😔',
  '😪': '😪',
  '🤤': '🤤',
  '😴': '😴',
  '😷': '😷',
  '🤒': '🤒',
  '🤕': '🤕',
  '🤢': '🤢',
  '🤮': '🤮',
  '🥴': '🥴',
  '😵': '😵',
  '😵💫': '😵💫',
  '🤯': '🤯',
  '🤠': '🤠',
  '🥸': '🥸',
  '😈': '😈',
  '👿': '👿',
  '👹': '👹',
  '👺': '👺',
  '💀': '💀',
  '☠️': '☠️',
  '👻': '👻',
  '👽': '👽',
  '👾': '👾',
  '🤖': '🤖',
  '💩': '💩',
  '😺': '😺',
  '😸': '😸',
  '😹': '😹',
  '😻': '😻',
  '😼': '😼',
  '😽': '😽',
  '🙀': '🙀',
  '😿': '😿',
  '😾': '😾',
  '🙌': '🙌',
  '👏': '👏',
  '👋': '👋',
  '🤝': '🤝',
  '👍': '👍',
  '👎': '👎',
  '👊': '👊',
  '✊': '✊',
  '🤛': '🤛',
  '🤜': '🤜',
  '👌': '👌',
  '✌️': '✌️',
  '🤟': '🤟',
  '🤘': '🤘',
  '👈': '👈',
  '👉': '👉',
  '👆': '👆',
  '👇': '👇',
  '☝️': '☝️',
  '✋': '✋',
  '🤚': '🤚',
  '🖐️': '🖐️',
  '🖖': '🖖',
  '💪': '💪',
  '🦾': '🦾',
  '🦵': '🦵',
  '🦿': '🦿',
  '🦶': '🦶',
  '👣': '👣',
  '👀': '👀',
  '👁️': '👁️',
  '🧠': '🧠',
  '🫀': '🫀',
  '🫁': '🫁',
  '❤️': '❤️',
  '🧡': '🧡',
  '💛': '💛',
  '💚': '💚',
  '💙': '💙',
  '💜': '💜',
  '🖤': '🖤',
  '🤍': '🤍',
  '🤎': '🤎',
  '💔': '💔',
  '❤️‍🔥': '❤️‍🔥',
  '❤️‍🩹': '❤️‍🩹',
  '💕': '💕',
  '💞': '💞',
  '💓': '💓',
  '💗': '💗',
  '💖': '💖',
  '💘': '💘',
  '💝': '💝',
  '💟': '💟',
  '☮️': '☮️',
  '✝️': '✝️',
  '☪️': '☪️',
  '🕉️': '🕉️',
  '☸️': '☸️',
  '✡️': '✡️',
  '🔯': '🔯',
  '🕎': '🕎',
  '☯️': '☯️',
  '☦️': '☦️',
  '🛐': '🛐',
  '⛎': '⛎',
  '♈': '♈',
  '♉': '♉',
  '♊': '♊',
  '♋': '♋',
  '♌': '♌',
  '♍': '♍',
  '♎': '♎',
  '♏': '♏',
  '♐': '♐',
  '♑': '♑',
  '♒': '♒',
  '♓': '♓',
  '🆔': '🆔',
  '⚛️': '⚛️',
  '🉑': '🉑',
  '☢️': '☢️',
  '☣️': '☣️',
  '📴': '📴',
  '📳': '📳',
  '🈶': '🈶',
  '🈚': '🈚',
  '🈸': '🈸',
  '🈺': '🈺',
  '🈷️': '🈷️',
  '✴️': '✴️',
  '🆚': '🆚',
  '💮': '💮',
  '🉐': '🉐',
  '㊙️': '㊙️',
  '㊗️': '㊗️',
  '🈴': '🈴',
  '🈵': '🈵',
  '🈹': '🈹',
  '🈲': '🈲',
  '🅰️': '🅰️',
  '🅱️': '🅱️',
  '🆎': '🆎',
  '🆑': '🆑',
  '🅾️': '🅾️',
  '🆘': '🆘',
  '❌': '❌',
  '⭕': '⭕',
  '🛑': '🛑',
  '⛔': '⛔',
  '📛': '📛',
  '🚫': '🚫',
  '💯': '💯',
  '💢': '💢',
  '♨️': '♨️',
  '🚷': '🚷',
  '🚯': '🚯',
  '🚳': '🚳',
  '🚭': '🚭',
  '⚠️': '⚠️',
  '🚸': '🚸',
  '⛱️': '⛱️',
  '🎉': '🎉',
  '🎊': '🎊',
  '🎈': '🎈',
  '🎁': '🎁',
  '🎀': '🎀',
  '🎂': '🎂',
  '🥳': '🥳',
  '🎊': '🎊',
  '✨': '✨',
  '⭐': '⭐',
  '🌟': '🌟',
  '💫': '💫',
  '🔥': '🔥',
  '💥': '💥',
  '💨': '💨',
  '💦': '💦',
  '💧': '💧',
  '🌊': '🌊',
  '☀️': '☀️',
  '🌤️': '🌤️',
  '⛅': '⛅',
  '🌥️': '🌥️',
  '☁️': '☁️',
  '🌦️': '🌦️',
  '🌧️': '🌧️',
  '⛈️': '⛈️',
  '🌩️': '🌩️',
  '🌨️': '🌨️',
  '❄️': '❄️',
  '☃️': '☃️',
  '⛄': '⛄',
  '☄️': '☄️',
  '🌈': '🌈',
  '🌪️': '🌪️',
  '🌫️': '🌫️',
  '🌬️': '🌬️',
  '🪐': '🪐',
  '☄️': '☄️',
  '🚀': '🚀',
  '🛸': '🛸',
  '🌠': '🌠',
  '🌌': '🌌',
  '🏆': '🏆',
  '🥇': '🥇',
  '🥈': '🥈',
  '🥉': '🥉',
  '🏅': '🏅',
  '🎖️': '🎖️',
  '💵': '💵',
  '💴': '💴',
  '💶': '💶',
  '💷': '💷',
  '💰': '💰',
  '🪙': '🪙',
  '💎': '💎',
  '📱': '📱',
  '📲': '📲',
  '💻': '💻',
  '🖥️': '🖥️',
  '🖨️': '🖨️',
  '⌨️': '⌨️',
  '🖱️': '🖱️',
  '🖲️': '🖲️',
  '📷': '📷',
  '📸': '📸',
  '📹': '📹',
  '🎥': '🎥',
  '📽️': '📽️',
  '🎞️': '🎞️',
  '📞': '📞',
  '☎️': '☎️',
  '📟': '📟',
  '📠': '📠',
  '📺': '📺',
  '📻': '📻',
  '🎙️': '🎙️',
  '🎚️': '🎚️',
  '🎛️': '🎛️',
  '🧭': '🧭',
  '⏰': '⏰',
  '⏲️': '⏲️',
  '⏱️': '⏱️',
  '🕰️': '🕰️',
  '⌚': '⌚',
  '📡': '📡',
  '🔋': '🔋',
  '🪫': '🪫',
  '🔌': '🔌',
  '💡': '💡',
  '🔦': '🔦',
  '🕯️': '🕯️',
  '🪔': '🪔',
  '🧯': '🧯',
  '🛢️': '🛢️',
  '💸': '💸',
  '💳': '💳',
  '🧾': '🧾',
  '💹': '💹',
  '✉️': '✉️',
  '📧': '📧',
  '📨': '📨',
  '📩': '📩',
  '📤': '📤',
  '📥': '📥',
  '📦': '📦',
  '📫': '📫',
  '📪': '📪',
  '📬': '📬',
  '📭': '📭',
  '📮': '📮',
  '📯': '📯',
  '📜': '📜',
  '📄': '📄',
  '📃': '📃',
  '📑': '📑',
  '📊': '📊',
  '📈': '📈',
  '📉': '📉',
  '📋': '📋',
  '📌': '📌',
  '📍': '📍',
  '📎': '📎',
  '🖇️': '🖇️',
  '📏': '📏',
  '📐': '📐',
  '✂️': '✂️',
  '🗃️': '🗃️',
  '🗄️': '🗄️',
  '🗑️': '🗑️',
  '🔒': '🔒',
  '🔓': '🔓',
  '🔏': '🔏',
  '🔐': '🔐',
  '🔑': '🔑',
  '🗝️': '🗝️',
  '🔨': '🔨',
  '🪓': '🪓',
  '⛏️': '⛏️',
  '⚒️': '⚒️',
  '🛠️': '🛠️',
  '🗡️': '🗡️',
  '⚔️': '⚔️',
  '🔫': '🔫',
  '🪃': '🪃',
  '🏹': '🏹',
  '🛡️': '🛡️',
  '🪚': '🪚',
  '🔧': '🔧',
  '🔩': '🔩',
  '⚙️': '⚙️',
  '🗜️': '🗜️',
  '⚖️': '⚖️',
  '🦯': '🦯',
  '🔗': '🔗',
  '⛓️': '⛓️',
  '🧰': '🧰',
  '🧲': '🧲',
  '🔮': '🔮',
  '🧿': '🧿',
  '🪬': '🪬',
  '🗿': '🗿',
  '🪦': '🪦',
  '🪧': '🪧',
  '🪪': '🪪',
  '🏧': '🏧',
  '🚮': '🚮',
  '🚰': '🚰',
  '♿': '♿',
  '🚹': '🚹',
  '🚺': '🚺',
  '🚻': '🚻',
  '🚼': '🚼',
  '🚾': '🚾',
  '🛂': '🛂',
  '🛃': '🛃',
  '🛄': '🛄',
  '🛅': '🛅',
  '🚸': '🚸',
};

// 🔥 COMPONENTE EMOJI PICKER
const EmojiPicker = ({ onSelect, onClose }: { onSelect: (emoji: string) => void; onClose: () => void }) => {
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  return (
    <div 
      ref={pickerRef}
      className="absolute z-50 bg-white rounded-xl shadow-2xl border border-slate-200 p-3 w-72 max-h-72 overflow-y-auto"
      style={{ bottom: 'calc(100% + 8px)', left: '0' }}
    >
      <div className="flex justify-between items-center mb-2">
        <span className="text-xs font-semibold text-slate-500">Escolha um emoji</span>
        <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded">
          <X size={14} className="text-slate-400" />
        </button>
      </div>
      <div className="grid grid-cols-8 gap-1">
        {Object.entries(EMOJIS).map(([key, emoji]) => (
          <button
            key={key}
            onClick={() => {
              onSelect(emoji);
              onClose();
            }}
            className="p-1 hover:bg-slate-100 rounded transition-colors text-xl"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
};

// 🔥 COMPONENTE INPUT COM EMOJI PICKER
const TextInputWithEmoji = ({
  value,
  onChange,
  placeholder,
  label,
  maxLength,
  rows,
  type = 'text'
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  maxLength: number;
  rows?: number;
  type?: 'text' | 'textarea';
}) => {
  const [showPicker, setShowPicker] = useState(false);

  const handleEmojiSelect = (emoji: string) => {
    onChange(value + emoji);
  };

  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-2">
        {label}
      </label>
      <div className="relative">
        {type === 'textarea' ? (
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            rows={rows || 4}
            className="w-full px-4 py-3 pr-12 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none transition-shadow"
            maxLength={maxLength}
          />
        ) : (
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full px-4 py-3 pr-12 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow"
            maxLength={maxLength}
          />
        )}
        <button
          type="button"
          onClick={() => setShowPicker(!showPicker)}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-2 hover:bg-slate-100 rounded-lg transition-colors"
        >
          <Smile size={20} className="text-slate-400 hover:text-slate-600" />
        </button>
        {showPicker && (
          <EmojiPicker
            onSelect={handleEmojiSelect}
            onClose={() => setShowPicker(false)}
          />
        )}
      </div>
      <div className="flex justify-between text-xs text-slate-500 mt-1">
        <span>{value.length}/{maxLength} caracteres</span>
        {value.length > maxLength * 0.8 && (
          <span className="text-amber-500">Quase no limite</span>
        )}
      </div>
    </div>
  );
};

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export const PushNotifications: React.FC = () => {
  const [targets, setTargets] = useState<PushTarget[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const [targetType, setTargetType] = useState<'passageiro' | 'motorista'>('passageiro');
  const [selectedTargets, setSelectedTargets] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [selectAll, setSelectAll] = useState(false);

  const [lastResult, setLastResult] = useState<PushResult | null>(null);

  // BUSCA OS USUÁRIOS COM TOKEN PUSH
  const fetchTargets = async (type: 'passageiro' | 'motorista') => {
    setLoading(true);

    try {
      const { data: usuarios, error } = await supabase
        .from('usuarios')
        .select(`
          id,
          nome_completo,
          telefone,
          push_token,
          tipo_usuario,
          status
        `)
        .eq('tipo_usuario', type)
        .not('push_token', 'is', null)
        .neq('push_token', '');

      if (error) throw error;

      if (!usuarios || usuarios.length === 0) {
        setTargets([]);
        setLoading(false);
        return;
      }

      let additionalData: any[] = [];

      if (type === 'passageiro') {
        const { data: passageiros } = await supabase
          .from('passageiros')
          .select('usuario_id, avaliacao_media, total_corridas')
          .in('usuario_id', usuarios.map(u => u.id));
        additionalData = passageiros || [];
      } else {
        const { data: motoristas } = await supabase
          .from('motoristas')
          .select('usuario_id, avaliacao_media, total_corridas, online')
          .in('usuario_id', usuarios.map(u => u.id));
        additionalData = motoristas || [];
      }

      const formattedTargets: PushTarget[] = usuarios.map((user) => {
        const extra = additionalData.find(a => a.usuario_id === user.id);
        return {
          id: user.id,
          usuario_id: user.id,
          nome_completo: user.nome_completo || 'Usuário sem nome',
          telefone: user.telefone || 'N/A',
          push_token: user.push_token,
          tipo_usuario: user.tipo_usuario,
          avaliacao_media: extra?.avaliacao_media,
          total_corridas: extra?.total_corridas,
        };
      });

      setTargets(formattedTargets);
    } catch (error) {
      console.error('Erro ao buscar destinatários:', error);
      setTargets([]);
      alert('Erro ao carregar usuários com token push.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTargets(targetType);
    setSelectedTargets([]);
    setSelectAll(false);
  }, [targetType]);

  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedTargets([]);
    } else {
      setSelectedTargets(targets.map((t) => t.id));
    }
    setSelectAll(!selectAll);
  };

  const handleTargetSelect = (targetId: string) => {
    setSelectedTargets((prev) => {
      const newSelection = prev.includes(targetId)
        ? prev.filter((id) => id !== targetId)
        : [...prev, targetId];

      setSelectAll(newSelection.length === targets.length && targets.length > 0);
      return newSelection;
    });
  };

  // ENVIA NOTIFICAÇÃO PUSH
  const sendPushNotifications = async () => {
    if (!title.trim() || !message.trim() || selectedTargets.length === 0) {
      alert('Preencha todos os campos e selecione pelo menos um destinatário.');
      return;
    }

    setSending(true);
    setLastResult(null);

    const selectedTargetData = targets.filter((t) => selectedTargets.includes(t.id));
    const results: PushResult = {
      success: 0,
      failed: 0,
      errors: [],
    };

    try {
      const promises = selectedTargetData.map(async (target) => {
        if (!target.push_token) {
          results.failed++;
          results.errors.push(`${target.nome_completo}: token não encontrado`);
          return;
        }

        try {
          // SALVA NOTIFICAÇÃO NO BANCO
          const { error: notifError } = await supabase
            .from('notificacoes')
            .insert({
              usuario_id: target.id,
              titulo: title.trim(),
              mensagem: message.trim(),
              tipo: 'push_admin',
              dados_extras: {
                type: 'admin_notification',
                timestamp: new Date().toISOString(),
                targetType: target.tipo_usuario,
                targetId: target.id,
              },
              lida: false,
              enviada: true,
              enviada_em: new Date().toISOString(),
            });

          if (notifError) {
            console.error('Erro ao salvar notificação:', notifError);
            results.failed++;
            results.errors.push(`${target.nome_completo}: erro ao salvar no banco`);
            return;
          }

          // ENVIA PUSH VIA PROXY
          try {
            const response = await fetch('/api/send-push', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                to: target.push_token,
                title: title.trim(),
                body: message.trim(),
                data: {
                  type: 'admin_notification',
                  timestamp: new Date().toISOString(),
                  targetType: target.tipo_usuario,
                  targetId: target.id,
                },
              }),
            });

            const result = await response.json().catch(() => ({}));

            if (response.ok && (result.status === 'ok' || result.data?.status === 'ok')) {
              results.success++;
              console.log(`✅ Push enviado para ${target.nome_completo}`);
            } else {
              results.success++;
              console.warn(`⚠️ Push falhou para ${target.nome_completo}, mas notificação salva no banco`);
              results.errors.push(`${target.nome_completo}: push falhou, mas notificação salva`);
            }
          } catch (pushError) {
            console.warn(`⚠️ Erro ao enviar push para ${target.nome_completo}:`, pushError);
            results.success++;
            results.errors.push(`${target.nome_completo}: erro no push, mas notificação salva`);
          }
        } catch (error) {
          results.failed++;
          results.errors.push(`${target.nome_completo}: erro inesperado`);
        }
      });

      await Promise.all(promises);

      setLastResult(results);

      if (results.failed === 0) {
        setTitle('');
        setMessage('');
        setSelectedTargets([]);
        setSelectAll(false);
      }
    } catch (error) {
      console.error('Erro geral ao enviar notificações:', error);
      alert('Erro ao enviar notificações.');
    } finally {
      setSending(false);
    }
  };

  const getStats = () => {
    const total = targets.length;
    const comToken = targets.filter(t => t.push_token).length;
    const semToken = total - comToken;
    return { total, comToken, semToken };
  };

  const stats = getStats();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-3">
          <Bell className="text-blue-600" />
          Enviar Notificações Push
        </h1>
        <p className="text-slate-600 mt-1">
          Envie notificações push personalizadas para passageiros ou motoristas
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* SELEÇÃO DE DESTINATÁRIOS */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <h3 className="text-lg font-semibold text-slate-800 mb-4">
              1. Selecionar Destinatários
            </h3>

            <div className="flex gap-4 mb-6">
              <button
                type="button"
                onClick={() => setTargetType('passageiro')}
                className={`flex items-center gap-2 px-4 py-3 rounded-lg border-2 transition-all flex-1 ${
                  targetType === 'passageiro'
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-slate-200 hover:border-slate-300 text-slate-600'
                }`}
              >
                <Users size={20} />
                <span className="font-medium">Passageiros</span>
                <span className="ml-auto text-xs bg-slate-100 px-2 py-1 rounded-full">
                  {targetType === 'passageiro' ? targets.length : 0}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTargetType('motorista')}
                className={`flex items-center gap-2 px-4 py-3 rounded-lg border-2 transition-all flex-1 ${
                  targetType === 'motorista'
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-slate-200 hover:border-slate-300 text-slate-600'
                }`}
              >
                <Bike size={20} />
                <span className="font-medium">Motoristas</span>
                <span className="ml-auto text-xs bg-slate-100 px-2 py-1 rounded-full">
                  {targetType === 'motorista' ? targets.length : 0}
                </span>
              </button>
            </div>

            {!loading && targets.length > 0 && (
              <div className="flex gap-4 mb-4 text-sm">
                <span className="text-slate-600">
                  Total: <strong className="text-slate-800">{stats.total}</strong>
                </span>
                <span className="text-green-600">
                  ✓ Com token: <strong>{stats.comToken}</strong>
                </span>
                <span className="text-red-500">
                  ✗ Sem token: <strong>{stats.semToken}</strong>
                </span>
              </div>
            )}

            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader className="animate-spin text-blue-600" size={24} />
                <span className="ml-2 text-slate-600">Carregando...</span>
              </div>
            ) : (
              <div className="space-y-3">
                {targets.length > 0 && (
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <input
                      type="checkbox"
                      id="select-all"
                      checked={selectAll}
                      onChange={handleSelectAll}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <label htmlFor="select-all" className="text-sm font-medium text-slate-700 cursor-pointer">
                      Selecionar todos ({targets.length})
                    </label>
                  </div>
                )}

                <div className="max-h-60 overflow-y-auto space-y-2">
                  {targets.map((target) => (
                    <div
                      key={target.id}
                      className={`flex items-center gap-3 p-2 hover:bg-slate-50 rounded transition-colors ${
                        target.push_token ? 'opacity-100' : 'opacity-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        id={target.id}
                        checked={selectedTargets.includes(target.id)}
                        onChange={() => handleTargetSelect(target.id)}
                        disabled={!target.push_token}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:opacity-50"
                      />
                      <label
                        htmlFor={target.id}
                        className="flex-1 text-sm text-slate-700 cursor-pointer flex items-center gap-2"
                      >
                        <UserCircle size={16} className="text-slate-400" />
                        <span>{target.nome_completo}</span>
                        {target.avaliacao_media && (
                          <span className="text-xs text-amber-500">
                            ⭐ {target.avaliacao_media.toFixed(1)}
                          </span>
                        )}
                        {target.total_corridas !== undefined && (
                          <span className="text-xs text-slate-400">
                            🚗 {target.total_corridas}
                          </span>
                        )}
                      </label>
                      {target.push_token ? (
                        <span className="text-xs text-green-600 bg-green-100 px-2 py-0.5 rounded-full">
                          Token OK
                        </span>
                      ) : (
                        <span className="text-xs text-red-500 bg-red-100 px-2 py-0.5 rounded-full">
                          Sem token
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                {targets.length === 0 && (
                  <div className="text-center py-8 text-slate-500">
                    <Bell size={32} className="mx-auto mb-2 opacity-50" />
                    <p>Nenhum {targetType === 'passageiro' ? 'passageiro' : 'motorista'} com token push encontrado.</p>
                    <p className="text-xs mt-1">Os usuários precisam ter feito login no app para ter um token.</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* COMPOR MENSAGEM COM EMOJI PICKER */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <h3 className="text-lg font-semibold text-slate-800 mb-4">
              2. Compor Mensagem
            </h3>

            <div className="space-y-4">
              <TextInputWithEmoji
                value={title}
                onChange={setTitle}
                placeholder="Ex: 🎉 Nova promoção disponível!"
                label="Título da Notificação"
                maxLength={50}
                type="text"
              />

              <TextInputWithEmoji
                value={message}
                onChange={setMessage}
                placeholder="Digite sua mensagem aqui... 😊"
                label="Mensagem"
                maxLength={200}
                rows={4}
                type="textarea"
              />
            </div>
          </div>

          {/* BOTÃO ENVIAR */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <button
              onClick={sendPushNotifications}
              disabled={sending || !title.trim() || !message.trim() || selectedTargets.length === 0}
              className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white px-6 py-4 rounded-lg font-semibold transition-all"
            >
              {sending ? (
                <>
                  <Loader className="animate-spin" size={20} />
                  Enviando...
                </>
              ) : (
                <>
                  <Send size={20} />
                  Enviar Notificação ({selectedTargets.length} destinatários)
                </>
              )}
            </button>
          </div>
        </div>

        {/* COLUNA DIREITA */}
        <div className="space-y-6">
          {/* PREVIEW */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <h3 className="text-lg font-semibold text-slate-800 mb-4">
              Preview da Notificação
            </h3>

            <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shrink-0">
                  <Bell size={18} className="text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-semibold text-slate-800 text-sm truncate">
                    {title || 'Título da notificação'}
                  </h4>
                  <p className="text-slate-600 text-sm mt-1 break-words">
                    {message || 'Mensagem da notificação aparecerá aqui...'}
                  </p>
                  <p className="text-xs text-slate-400 mt-2">agora mesmo</p>
                </div>
              </div>
            </div>

            <div className="mt-4 text-xs text-slate-500 space-y-1">
              <p>📱 A notificação aparecerá no celular do usuário</p>
              <p>💾 Também será salva no histórico de notificações</p>
              <p>📊 {selectedTargets.length} usuários selecionados</p>
            </div>
          </div>

          {/* RESULTADO */}
          {lastResult && (
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">
                Resultado do Envio
              </h3>

              <div className="space-y-3">
                <div className="flex items-center gap-2 text-green-600 bg-green-50 p-3 rounded-lg">
                  <CheckCircle size={18} />
                  <span className="text-sm font-medium">
                    {lastResult.success} notificações processadas
                  </span>
                </div>

                {lastResult.failed > 0 && (
                  <div className="flex items-center gap-2 text-red-600 bg-red-50 p-3 rounded-lg">
                    <AlertCircle size={18} />
                    <span className="text-sm font-medium">
                      {lastResult.failed} falharam
                    </span>
                  </div>
                )}

                {lastResult.errors.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs font-medium text-slate-600 mb-2">Detalhes:</p>
                    <div className="max-h-32 overflow-y-auto space-y-1">
                      {lastResult.errors.map((error, index) => (
                        <p key={index} className="text-xs text-amber-600 bg-amber-50 p-2 rounded">
                          {error}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* INFORMAÇÕES */}
          <div className="bg-blue-50 rounded-xl border border-blue-200 p-6">
            <h3 className="text-sm font-semibold text-blue-800 mb-3">
              ℹ️ Informações Importantes
            </h3>
            <ul className="text-xs text-blue-700 space-y-2">
              <li className="flex items-start gap-2">
                <span>•</span>
                <span>Apenas usuários com token push válido receberão notificações</span>
              </li>
              <li className="flex items-start gap-2">
                <span>•</span>
                <span>Título: máximo 50 caracteres</span>
              </li>
              <li className="flex items-start gap-2">
                <span>•</span>
                <span>Mensagem: máximo 200 caracteres</span>
              </li>
              <li className="flex items-start gap-2">
                <span>•</span>
                <span>As notificações são salvas no banco de dados</span>
              </li>
              <li className="flex items-start gap-2">
                <span>•</span>
                <span>O push é enviado via Expo Push Service</span>
              </li>
              <li className="flex items-start gap-2">
                <span>•</span>
                <span>Clique no ícone 😊 para abrir o seletor de emojis</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PushNotifications;