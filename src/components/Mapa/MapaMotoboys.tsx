// src/components/Mapa/MapaMotoboys.tsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GoogleMap, InfoWindow, Marker, Polyline, Circle, useJsApiLoader } from '@react-google-maps/api';
import { supabase } from '../../lib/supabaseClient';
import { 
  MapPin, Navigation, Filter, Globe, Building2, Moon, Sun, 
  User, Phone, Star, Car, Shield, Calendar, Clock, 
  Award, TrendingUp, CheckCircle, XCircle, AlertCircle,
  X, UserCircle2, Mail, Map, DollarSign, Package
} from 'lucide-react';

// ============================================================
// TIPOS
// ============================================================

type MotoristaMapRow = {
  id: string;
  usuario_id: string;
  nome_completo: string | null;
  telefone: string | null;
  email: string | null;
  foto_perfil_url: string | null;
  online: boolean | null;
  current_latitude: number | null;
  current_longitude: number | null;
  ultima_atividade: string | null;
  veiculo_modelo: string | null;
  veiculo_cor: string | null;
  veiculo_placa: string | null;
  avaliacao_media: number | null;
  total_corridas: number | null;
  status_aprovacao: string | null;
  cnh: string | null;
  categoria: string | null;
  aceita_pet: boolean | null;
  taxa_aceitacao: number | null;
};

type ActiveOrder = {
  id: string;
  motorista_id: string;
  status: 'aceita' | 'em_progresso';
  origem_lat: number | null;
  origem_lng: number | null;
  destino_lat: number | null;
  destino_lng: number | null;
  origem_endereco: string | null;
  destino_endereco: string | null;
  data_aceite: string | null;
};

type MotoristaPhase = 'IDLE' | 'TO_PICKUP' | 'TO_DELIVERY';

type HeatPoint = { lat: number; lng: number; weight: number };
type Hotspot = { lat: number; lng: number; count: number };

// ============================================================
// CONSTANTES
// ============================================================

type City = {
  id: string;
  name: string;
  center: { lat: number; lng: number };
  zoom: number;
  bounds?: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
};

const CITIES: City[] = [
  {
    id: 'santa_rita',
    name: 'Santa Rita do Sapucaí',
    center: { lat: -22.2536, lng: -45.7031 },
    zoom: 14,
    bounds: {
      north: -22.2000,
      south: -22.3000,
      east: -45.6500,
      west: -45.7500
    }
  },
  {
    id: 'cachoeira_minas',
    name: 'Cachoeira de Minas',
    center: { lat: -22.3575, lng: -45.7803 },
    zoom: 14,
    bounds: {
      north: -22.3200,
      south: -22.3900,
      east: -45.7400,
      west: -45.8200
    }
  },
  {
    id: 'itajuba',
    name: 'Itajubá',
    center: { lat: -22.4258, lng: -45.4528 },
    zoom: 14,
    bounds: {
      north: -22.3800,
      south: -22.4700,
      east: -45.4000,
      west: -45.5000
    }
  },
  {
    id: 'pouso_alegre',
    name: 'Pouso Alegre',
    center: { lat: -22.2267, lng: -45.9364 },
    zoom: 14,
    bounds: {
      north: -22.1800,
      south: -22.2700,
      east: -45.8800,
      west: -45.9800
    }
  }
];

const MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
const DEFAULT_CENTER = { lat: -22.2536, lng: -45.7031 };

const containerStyle: React.CSSProperties = {
  width: '100%',
  height: '70vh'
};

// ============================================================
// HELPERS
// ============================================================

function formatLastOnline(last?: string | null) {
  if (!last) return '-';
  const lastMs = new Date(last).getTime();
  if (Number.isNaN(lastMs)) return '-';

  const diff = Date.now() - lastMs;
  if (diff < 60_000) return 'agora';

  const minutes = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days = Math.floor(diff / 86_400_000);

  const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });
  if (minutes < 60) return rtf.format(-minutes, 'minute');
  if (hours < 24) return rtf.format(-hours, 'hour');
  return rtf.format(-days, 'day');
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(value);
}

function formatDateTime(date?: string | null) {
  if (!date) return '—';
  return new Date(date).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short'
  });
}

function clampLatLng(lat: number, lng: number) {
  const clampedLat = Math.max(-85, Math.min(85, lat));
  const clampedLng = Math.max(-180, Math.min(180, lng));
  return { lat: clampedLat, lng: clampedLng };
}

function isNum(n: any): n is number {
  return typeof n === 'number' && !Number.isNaN(n);
}

function svgToDataUrl(svg: string) {
  const encoded = encodeURIComponent(svg).replace(/'/g, '%27').replace(/"/g, '%22');
  return `data:image/svg+xml;charset=UTF-8,${encoded}`;
}

function makeMotoristaSvgIcon(color: string) {
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
    <defs>
      <filter id="s" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity="0.25"/>
      </filter>
    </defs>
    <path filter="url(#s)" d="M32 2C20.95 2 12 10.95 12 22c0 14.5 20 40 20 40s20-25.5 20-40C52 10.95 43.05 2 32 2z" fill="${color}"/>
    <circle cx="32" cy="22" r="13" fill="#ffffff" opacity="0.95"/>
    <g transform="translate(18,14)">
      <path d="M14 6c0-3.3 2.7-6 6-6s6 2.7 6 6v4h-12V6z" fill="#111827"/>
      <rect x="10" y="10" width="16" height="8" rx="4" fill="#111827"/>
      <path d="M2 22h8l4-6h10l4 6h6" stroke="#111827" stroke-width="3" stroke-linecap="round" fill="none"/>
      <circle cx="8" cy="24" r="4" fill="#111827"/>
      <circle cx="30" cy="24" r="4" fill="#111827"/>
    </g>
  </svg>`;
  return svgToDataUrl(svg);
}

function makeCircleIcon(color: string) {
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">
    <defs>
      <filter id="s" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity="0.25"/>
      </filter>
    </defs>
    <circle filter="url(#s)" cx="22" cy="22" r="14" fill="${color}"/>
    <circle cx="22" cy="22" r="7" fill="#ffffff" opacity="0.95"/>
  </svg>`;
  return svgToDataUrl(svg);
}

// 🔥 FUNÇÃO CORRIGIDA - Usa objeto em vez de Map para evitar conflitos
function buildHotspots(points: HeatPoint[], cellSize = 0.002): Hotspot[] {
  const map: Record<string, { lat: number; lng: number; count: number }> = {};

  for (const p of points) {
    const keyLat = Math.round(p.lat / cellSize) * cellSize;
    const keyLng = Math.round(p.lng / cellSize) * cellSize;
    const key = `${keyLat.toFixed(6)}|${keyLng.toFixed(6)}`;

    if (map[key]) {
      map[key].count += p.weight || 1;
    } else {
      map[key] = { lat: keyLat, lng: keyLng, count: p.weight || 1 };
    }
  }

  return Object.values(map)
    .sort((a, b) => b.count - a.count)
    .slice(0, 35);
}

function isNightTime() {
  const now = new Date();
  const hours = now.getHours();
  const minutes = now.getMinutes();
  
  const currentMinutes = hours * 60 + minutes;
  const NIGHT_START = 18 * 60 + 30;
  const NIGHT_END = 5 * 60;
  
  if (NIGHT_END < NIGHT_START) {
    return currentMinutes >= NIGHT_START || currentMinutes < NIGHT_END;
  } else {
    return currentMinutes >= NIGHT_START && currentMinutes < NIGHT_END;
  }
}

// ============================================================
// COMPONENTE: Modal Perfil do Motorista
// ============================================================

const MotoristaProfileModal = ({ 
  motorista, 
  onClose 
}: { 
  motorista: MotoristaMapRow | null;
  onClose: () => void;
}) => {
  const [loading, setLoading] = useState(false);
  const [corridasRecentes, setCorridasRecentes] = useState<any[]>([]);
  const [metricas, setMetricas] = useState<any>(null);

  useEffect(() => {
    if (!motorista) return;

    const loadData = async () => {
      setLoading(true);
      try {
        const { data: corridas, error: cError } = await supabase
          .from('corridas')
          .select(`
            id,
            status,
            valor_estimado,
            valor_final,
            origem_endereco,
            destino_endereco,
            created_at,
            data_aceite,
            data_inicio,
            data_finalizacao,
            avaliacao_motorista,
            passageiro:passageiro_id (
              usuario_id,
              usuarios:usuario_id (
                nome_completo,
                foto_perfil_url
              )
            )
          `)
          .eq('motorista_id', motorista.id)
          .order('created_at', { ascending: false })
          .limit(10);

        if (cError) throw cError;
        setCorridasRecentes(corridas || []);

        const { data: metricasData, error: mError } = await supabase
          .from('metricas_motorista')
          .select('*')
          .eq('motorista_id', motorista.id)
          .order('data_referencia', { ascending: false })
          .limit(7);

        if (mError) throw mError;
        setMetricas(metricasData?.[0] || null);

      } catch (error) {
        console.error('Erro ao carregar dados do motorista:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [motorista]);

  if (!motorista) return null;

  const isOnline = motorista.online;
  const isAprovado = motorista.status_aprovacao === 'aprovado';
  const totalCorridas = motorista.total_corridas || 0;
  const avaliacao = motorista.avaliacao_media || 0;

  return (
    <div className="fixed inset-0 bg-black/50 z-[999] flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl relative">
        
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 hover:bg-slate-100 rounded-lg transition-colors z-10"
        >
          <X size={24} className="text-slate-400 hover:text-slate-600" />
        </button>

        <div className="p-6">
          {/* HEADER */}
          <div className="flex items-start gap-6 border-b border-slate-100 pb-6">
            <div className="relative">
              {motorista.foto_perfil_url ? (
                <img
                  src={motorista.foto_perfil_url}
                  alt={motorista.nome_completo || 'Motorista'}
                  className="w-24 h-24 rounded-full object-cover border-4 border-blue-100"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-blue-100 to-blue-200 flex items-center justify-center border-4 border-blue-100">
                  <UserCircle2 size={48} className="text-blue-600" />
                </div>
              )}
              
              <div className={`absolute bottom-0 right-0 w-6 h-6 rounded-full border-4 border-white ${
                isOnline ? 'bg-green-500' : 'bg-gray-400'
              }`} />
            </div>

            <div className="flex-1">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-2xl font-bold text-slate-800">
                  {motorista.nome_completo || 'Motorista sem nome'}
                </h2>
                <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                  isOnline 
                    ? 'bg-green-100 text-green-700' 
                    : 'bg-gray-100 text-gray-600'
                }`}>
                  {isOnline ? '🟢 Online' : '🔴 Offline'}
                </span>
                <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                  isAprovado 
                    ? 'bg-emerald-100 text-emerald-700' 
                    : 'bg-amber-100 text-amber-700'
                }`}>
                  {isAprovado ? '✅ Aprovado' : '⏳ Pendente'}
                </span>
              </div>

              <div className="flex items-center gap-4 mt-2 text-sm text-slate-500">
                <span className="flex items-center gap-1">
                  <Phone size={14} /> {motorista.telefone || 'N/A'}
                </span>
                <span className="flex items-center gap-1">
                  <Mail size={14} /> {motorista.email || 'N/A'}
                </span>
              </div>

              <div className="flex items-center gap-4 mt-3">
                <div className="flex items-center gap-1 text-amber-500">
                  <Star size={16} className="fill-amber-400" />
                  <span className="font-bold text-slate-700">{avaliacao.toFixed(1)}</span>
                  <span className="text-xs text-slate-400">({totalCorridas} corridas)</span>
                </div>
                <div className="flex items-center gap-1 text-slate-500">
                  <Clock size={14} />
                  <span className="text-xs">Última atividade: {formatLastOnline(motorista.ultima_atividade)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* GRID DE INFORMAÇÕES */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
            
            <div className="space-y-4">
              <div className="bg-slate-50 rounded-xl p-4">
                <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2 mb-3">
                  <Car size={16} className="text-blue-600" />
                  Veículo
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Modelo</span>
                    <span className="font-medium text-slate-800">{motorista.veiculo_modelo || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Cor</span>
                    <span className="font-medium text-slate-800">{motorista.veiculo_cor || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Placa</span>
                    <span className="font-medium text-slate-800 font-mono uppercase">{motorista.veiculo_placa || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">CNH</span>
                    <span className="font-medium text-slate-800">{motorista.cnh ? '✅ Cadastrada' : '❌ Não cadastrada'}</span>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 rounded-xl p-4">
                <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2 mb-3">
                  <Shield size={16} className="text-blue-600" />
                  Detalhes da Conta
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Categoria</span>
                    <span className="font-medium text-slate-800 capitalize">{motorista.categoria || 'Comum'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Aceita Pets</span>
                    <span className="font-medium text-slate-800">{motorista.aceita_pet ? '✅ Sim' : '❌ Não'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Taxa de Aceitação</span>
                    <span className="font-medium text-slate-800">{motorista.taxa_aceitacao || 0}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Total de Corridas</span>
                    <span className="font-medium text-slate-800">{totalCorridas}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="bg-slate-50 rounded-xl p-4">
                <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2 mb-3">
                  <TrendingUp size={16} className="text-emerald-600" />
                  Métricas (Últimos 7 dias)
                </h3>
                {loading ? (
                  <div className="flex justify-center py-4">
                    <div className="animate-spin h-6 w-6 border-b-2 border-blue-600 rounded-full" />
                  </div>
                ) : metricas ? (
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Corridas Aceitas</span>
                      <span className="font-medium text-slate-800">{metricas.corridas_aceitas || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Corridas Finalizadas</span>
                      <span className="font-medium text-slate-800">{metricas.corridas_finalizadas || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Corridas Canceladas</span>
                      <span className="font-medium text-red-600">{metricas.corridas_canceladas || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Ganhos Brutos</span>
                      <span className="font-medium text-emerald-600">{formatCurrency(metricas.ganhos_brutos || 0)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Tempo Online</span>
                      <span className="font-medium text-slate-800">
                        {Math.floor((metricas.tempo_online_segundos || 0) / 3600)}h
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 text-center py-4">Nenhuma métrica disponível</p>
                )}
              </div>
            </div>
          </div>

          {/* CORRIDAS RECENTES */}
          <div className="mt-6">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2 mb-3">
              <Package size={16} className="text-purple-600" />
              Corridas Recentes
            </h3>

            {loading ? (
              <div className="flex justify-center py-4">
                <div className="animate-spin h-6 w-6 border-b-2 border-blue-600 rounded-full" />
              </div>
            ) : corridasRecentes.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-4">Nenhuma corrida encontrada</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-slate-600">ID</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-slate-600">Status</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-slate-600">Origem</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-slate-600">Destino</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-slate-600">Valor</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-slate-600">Data</th>
                      <th className="px-4 py-2 text-left text-xs font-semibold text-slate-600">Avaliação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {corridasRecentes.map((corrida) => {
                      const statusColors: Record<string, string> = {
                        'solicitada': 'bg-amber-100 text-amber-700',
                        'aceita': 'bg-blue-100 text-blue-700',
                        'em_progresso': 'bg-purple-100 text-purple-700',
                        'finalizada': 'bg-emerald-100 text-emerald-700',
                        'cancelada': 'bg-red-100 text-red-700'
                      };
                      const statusLabels: Record<string, string> = {
                        'solicitada': 'Solicitada',
                        'aceita': 'Aceita',
                        'em_progresso': 'Em Rota',
                        'finalizada': 'Concluída',
                        'cancelada': 'Cancelada'
                      };
                      
                      return (
                        <tr key={corrida.id} className="hover:bg-slate-50">
                          <td className="px-4 py-2 font-mono text-xs">{corrida.id.slice(0, 8)}</td>
                          <td className="px-4 py-2">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${statusColors[corrida.status] || 'bg-gray-100 text-gray-700'}`}>
                              {statusLabels[corrida.status] || corrida.status}
                            </span>
                          </td>
                          <td className="px-4 py-2 max-w-[120px] truncate">{corrida.origem_endereco || 'N/A'}</td>
                          <td className="px-4 py-2 max-w-[120px] truncate">{corrida.destino_endereco || 'N/A'}</td>
                          <td className="px-4 py-2 font-semibold text-emerald-600">
                            {formatCurrency(corrida.valor_final || corrida.valor_estimado || 0)}
                          </td>
                          <td className="px-4 py-2 text-xs text-slate-500">{formatDateTime(corrida.created_at)}</td>
                          <td className="px-4 py-2">
                            {corrida.avaliacao_motorista ? (
                              <span className="flex items-center gap-1 text-amber-500">
                                <Star size={14} className="fill-amber-400" />
                                {corrida.avaliacao_motorista}/5
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="mt-6 pt-6 border-t border-slate-100 flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
            >
              Fechar
            </button>
            {motorista.online && (
              <button
                onClick={() => {
                  navigator.clipboard.writeText(motorista.id);
                  alert('ID do motorista copiado!');
                }}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 rounded-lg font-medium transition-colors text-sm"
              >
                📋 Copiar ID
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================

export default function MapaMotoboys() {
  const [loadingData, setLoadingData] = useState(true);
  const [motoristas, setMotoristas] = useState<MotoristaMapRow[]>([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<MotoristaMapRow | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const [isNight, setIsNight] = useState(isNightTime());
  const [autoNightMode, setAutoNightMode] = useState(true);

  const [selectedCity, setSelectedCity] = useState<string>('todas');
  const [showCityBounds, setShowCityBounds] = useState(false);

  const [activeOrders, setActiveOrders] = useState<Record<string, ActiveOrder | null>>({});

  // 🔥 REMOVIDO: states relacionados ao Heatmap
  // const [showHeatmap, setShowHeatmap] = useState(true);
  // const [heatDays, setHeatDays] = useState<number>(30);
  // const [heatPoints, setHeatPoints] = useState<HeatPoint[]>([]);
  // const [heatLoading, setHeatLoading] = useState(false);

  const [showHotspots, setShowHotspots] = useState(true);
  const [heatPoints, setHeatPoints] = useState<HeatPoint[]>([]);

  const mapRef = useRef<google.maps.Map | null>(null);

  const { isLoaded, loadError } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: MAPS_KEY || '',
    libraries: [] // 🔥 REMOVIDO: 'visualization'
  });

  // ============================================================
  // EFEITOS
  // ============================================================

  useEffect(() => {
    if (!autoNightMode) return;
    const checkNightTime = () => setIsNight(isNightTime());
    checkNightTime();
    const interval = setInterval(checkNightTime, 60000);
    return () => clearInterval(interval);
  }, [autoNightMode]);

  // ============================================================
  // BUSCA DE DADOS
  // ============================================================

  // 🔥 REMOVIDO: fetchHeatmapPoints - Não usa mais heatmap

  const fetchOnlineMotoristas = useCallback(async () => {
    setLoadingData(true);
    try {
      const { data, error } = await supabase
        .from('motoristas')
        .select(`
          id,
          usuario_id,
          veiculo_modelo,
          veiculo_cor,
          veiculo_placa,
          avaliacao_media,
          total_corridas,
          status_aprovacao,
          online,
          ultima_atividade,
          cnh,
          categoria,
          aceita_pet,
          taxa_aceitacao,
          usuario:usuario_id (
            id,
            nome_completo,
            telefone,
            email,
            foto_perfil_url
          )
        `)
        .eq('online', true)
        .not('ultima_atividade', 'is', null);

      if (error) throw error;

      const motoristaIds = (data || []).map(m => m.id);
      let locations: any[] = [];

      if (motoristaIds.length > 0) {
        const { data: locData, error: locError } = await supabase
          .from('localizacao_motorista_atual')
          .select('motorista_id, latitude, longitude, ultima_atualizacao')
          .in('motorista_id', motoristaIds);

        if (!locError) {
          locations = locData || [];
        }
      }

      const formatted = (data || []).map((m: any) => {
        const loc = locations.find(l => l.motorista_id === m.id);
        const usuario = m.usuario;

        return {
          id: m.id,
          usuario_id: m.usuario_id,
          nome_completo: usuario?.nome_completo || null,
          telefone: usuario?.telefone || null,
          email: usuario?.email || null,
          foto_perfil_url: usuario?.foto_perfil_url || null,
          online: m.online || false,
          current_latitude: loc?.latitude || null,
          current_longitude: loc?.longitude || null,
          ultima_atividade: loc?.ultima_atualizacao || m.ultima_atividade || null,
          veiculo_modelo: m.veiculo_modelo,
          veiculo_cor: m.veiculo_cor,
          veiculo_placa: m.veiculo_placa,
          avaliacao_media: m.avaliacao_media || 0,
          total_corridas: m.total_corridas || 0,
          status_aprovacao: m.status_aprovacao,
          cnh: m.cnh,
          categoria: m.categoria,
          aceita_pet: m.aceita_pet,
          taxa_aceitacao: m.taxa_aceitacao || 0,
        };
      });

      setMotoristas(formatted);

      if (motoristaIds.length > 0) {
        const { data: orders, error: oErr } = await supabase
          .from('corridas')
          .select('id,motorista_id,status,origem_latitude,origem_longitude,destino_latitude,destino_longitude,origem_endereco,destino_endereco,data_aceite')
          .in('motorista_id', motoristaIds)
          .in('status', ['aceita', 'em_progresso'])
          .order('created_at', { ascending: false });

        if (!oErr) {
          const map: Record<string, ActiveOrder | null> = {};
          (orders || []).forEach((o: any) => {
            if (!map[o.motorista_id]) {
              map[o.motorista_id] = {
                id: o.id,
                motorista_id: o.motorista_id,
                status: o.status,
                origem_lat: o.origem_latitude,
                origem_lng: o.origem_longitude,
                destino_lat: o.destino_latitude,
                destino_lng: o.destino_longitude,
                origem_endereco: o.origem_endereco,
                destino_endereco: o.destino_endereco,
                data_aceite: o.data_aceite,
              };
            }
          });

          motoristaIds.forEach(id => {
            if (!(id in map)) map[id] = null;
          });

          setActiveOrders(map);
        }
      } else {
        setActiveOrders({});
      }
    } catch (e) {
      console.error('Erro ao buscar motoristas:', e);
      setMotoristas([]);
      setActiveOrders({});
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    fetchOnlineMotoristas();
    // 🔥 REMOVIDO: fetchHeatmapPoints();

    const channel = supabase
      .channel('motoristas-map-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'motoristas' }, () => {
        fetchOnlineMotoristas();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'corridas' }, () => {
        fetchOnlineMotoristas();
        // 🔥 REMOVIDO: fetchHeatmapPoints();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'localizacao_motorista_atual' }, () => {
        fetchOnlineMotoristas();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchOnlineMotoristas]);

  // ============================================================
  // FILTROS E MAPA
  // ============================================================

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return motoristas;
    return motoristas.filter(m => {
      const n = (m.nome_completo || '').toLowerCase();
      const p = (m.telefone || '').toLowerCase();
      return n.includes(q) || p.includes(q);
    });
  }, [motoristas, search]);

  const fitBoundsToCity = useCallback((cityId: string) => {
    if (!mapRef.current) return;
    if (cityId === 'todas') {
      const bounds = new google.maps.LatLngBounds();
      CITIES.forEach(city => bounds.extend(city.center));
      mapRef.current.fitBounds(bounds, 50);
    } else {
      const city = CITIES.find(c => c.id === cityId);
      if (city) {
        mapRef.current.setCenter(city.center);
        mapRef.current.setZoom(city.zoom);
      }
    }
  }, []);

  const fitBoundsToMotoristas = useCallback((map: google.maps.Map, list: MotoristaMapRow[]) => {
    const points = list
      .filter(m => isNum(m.current_latitude) && isNum(m.current_longitude))
      .map(m => clampLatLng(m.current_latitude as number, m.current_longitude as number));

    if (!points.length) {
      if (selectedCity !== 'todas') {
        fitBoundsToCity(selectedCity);
      } else {
        map.setCenter(DEFAULT_CENTER);
        map.setZoom(13);
      }
      return;
    }

    const bounds = new google.maps.LatLngBounds();
    points.forEach(pt => bounds.extend(pt));
    map.fitBounds(bounds, 60);
  }, [selectedCity, fitBoundsToCity]);

  const onLoad = useCallback((map: google.maps.Map) => {
    mapRef.current = map;
    if (selectedCity !== 'todas') {
      fitBoundsToCity(selectedCity);
    } else {
      map.setCenter(DEFAULT_CENTER);
      map.setZoom(13);
    }
  }, [selectedCity, fitBoundsToCity]);

  const onUnmount = useCallback(() => {
    mapRef.current = null;
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    if (selectedCity !== 'todas') {
      fitBoundsToCity(selectedCity);
    } else {
      if (filtered.length > 0) {
        fitBoundsToMotoristas(mapRef.current, filtered);
      } else {
        mapRef.current.setCenter(DEFAULT_CENTER);
        mapRef.current.setZoom(11);
      }
    }
  }, [selectedCity, filtered, fitBoundsToCity, fitBoundsToMotoristas]);

  // ============================================================
  // FUNÇÕES DO MAPA
  // ============================================================

  const getPhase = useCallback((motoristaId: string): MotoristaPhase => {
    const o = activeOrders[motoristaId];
    if (!o) return 'IDLE';
    if (o.status === 'aceita') return 'TO_PICKUP';
    return 'TO_DELIVERY';
  }, [activeOrders]);

  const phaseColor = useCallback((phase: MotoristaPhase) => {
    if (phase === 'TO_PICKUP') return '#F59E0B';
    if (phase === 'TO_DELIVERY') return '#7C3AED';
    return '#2563EB';
  }, []);

  const getTargetForOrder = (o: ActiveOrder | null) => {
    if (!o) return null;

    if (o.status === 'aceita') {
      if (isNum(o.origem_lat) && isNum(o.origem_lng)) {
        return {
          kind: 'PICKUP' as const,
          pos: clampLatLng(o.origem_lat, o.origem_lng),
          label: o.origem_endereco || 'Retirada'
        };
      }
      return null;
    }

    if (isNum(o.destino_lat) && isNum(o.destino_lng)) {
      return {
        kind: 'DELIVERY' as const,
        pos: clampLatLng(o.destino_lat, o.destino_lng),
        label: o.destino_endereco || 'Entrega'
      };
    }

    return null;
  };

  // ============================================================
  // HANDLERS
  // ============================================================

  const handleMarkerClick = (motorista: MotoristaMapRow) => {
    setSelected(motorista);
  };

  const handleInfoWindowClick = (motorista: MotoristaMapRow) => {
    setSelected(null);
    setShowProfileModal(true);
  };

  // ============================================================
  // RENDER
  // ============================================================

  if (!MAPS_KEY) {
    return (
      <div className="bg-white border rounded-xl shadow p-6">
        <h2 className="text-xl font-bold text-slate-800 mb-2">Mapa de Motoristas</h2>
        <p className="text-sm text-red-700">
          Falta configurar <b>VITE_GOOGLE_MAPS_API_KEY</b> no seu <code>.env</code>.
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="bg-white border rounded-xl shadow p-6">
        <h2 className="text-xl font-bold text-slate-800 mb-2">Mapa de Motoristas</h2>
        <p className="text-sm text-red-700">Erro ao carregar Google Maps: {String(loadError)}</p>
      </div>
    );
  }

  // 🔥 REMOVIDO: heatmapData
  // 🔥 REMOVIDO: maxHot

  // Mantido: hotspots
  const hotspots = useMemo(() => {
    if (!heatPoints.length) return [];
    return buildHotspots(heatPoints, 0.002);
  }, [heatPoints]);

  const maxHot = useMemo(() => {
    if (!hotspots.length) return 1;
    return Math.max(1, ...hotspots.map(h => h.count));
  }, [hotspots]);

  return (
    <div className="bg-white border rounded-xl shadow overflow-hidden">
      <header className="p-6 border-b bg-slate-50">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <MapPin className="text-blue-600" />
                Mapa — Motoristas Online
                {isNight ? (
                  <span className="ml-2 px-2 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs font-semibold flex items-center gap-1">
                    <Moon size={12} />
                    Modo Noturno
                  </span>
                ) : (
                  <span className="ml-2 px-2 py-1 bg-yellow-100 text-yellow-700 rounded-full text-xs font-semibold flex items-center gap-1">
                    <Sun size={12} />
                    Modo Diurno
                  </span>
                )}
              </h2>
              <p className="text-sm text-slate-500">
                Monitore motoristas em tempo real
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="text-xs font-bold px-3 py-1 rounded-full border bg-white text-slate-600">
                Online: {filtered.length}
              </div>

              <button
                onClick={() => fitBoundsToMotoristas(mapRef.current!, filtered)}
                className="px-3 py-2 rounded-lg text-xs font-bold border bg-white text-slate-700 hover:bg-slate-100 flex items-center gap-1"
              >
                <Navigation size={14} />
                Centralizar
              </button>

              <button
                onClick={() => setAutoNightMode(!autoNightMode)}
                className={`px-3 py-2 rounded-lg text-xs font-bold border flex items-center gap-1 ${
                  autoNightMode 
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700' 
                    : 'bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {autoNightMode ? <Moon size={14} /> : <Sun size={14} />}
                {autoNightMode ? 'Auto' : 'Manual'}
              </button>
            </div>
          </div>

          {/* Filtros */}
          <div className="flex flex-wrap items-center gap-3 p-3 bg-white rounded-lg border border-slate-200">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <Filter size={16} className="text-blue-600" />
              <span>Filtrar:</span>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedCity('todas')}
                className={`px-4 py-2 rounded-lg text-xs font-bold border transition-all flex items-center gap-1 ${
                  selectedCity === 'todas'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-md'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Globe size={14} />
                Todas
              </button>

              {CITIES.map(city => (
                <button
                  key={city.id}
                  onClick={() => setSelectedCity(city.id)}
                  className={`px-4 py-2 rounded-lg text-xs font-bold border transition-all flex items-center gap-1 ${
                    selectedCity === city.id
                      ? 'bg-blue-600 text-white border-blue-600 shadow-md'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Building2 size={14} />
                  {city.name}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 ml-auto">
              <input
                type="checkbox"
                checked={showCityBounds}
                onChange={(e) => setShowCityBounds(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-xs text-slate-600">Limites das cidades</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nome ou telefone..."
                className="w-96 px-3 py-2 border rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-200"
              />

              {/* 🔥 REMOVIDO: select de heatDays */}
              {/* 🔥 REMOVIDO: botão Heatmap */}

              <button
                onClick={() => setShowHotspots(v => !v)}
                className={`px-3 py-2 rounded-lg text-xs font-bold border ${
                  showHotspots ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'bg-white text-slate-700'
                }`}
              >
                Hotspots
              </button>

              <button
                onClick={() => {
                  fetchOnlineMotoristas();
                }}
                className="px-3 py-2 rounded-lg text-xs font-bold border bg-white text-slate-700 hover:bg-slate-100"
              >
                Atualizar
              </button>
            </div>

            <div className="text-sm text-slate-500">
              {loadingData ? 'Carregando...' : filtered.length === 0 ? 'Nenhum motorista online.' : `${filtered.length} motorista(s) online`}
            </div>
          </div>
        </div>
      </header>

      <div className="p-4">
        {!isLoaded ? (
          <div className="h-[70vh] flex items-center justify-center text-slate-500">Carregando Google Maps...</div>
        ) : (
          <GoogleMap
            mapContainerStyle={containerStyle}
            center={DEFAULT_CENTER}
            zoom={11}
            onLoad={onLoad}
            onUnmount={onUnmount}
            options={{
              fullscreenControl: false,
              streetViewControl: false,
              mapTypeControl: true,
              clickableIcons: false,
              styles: isNight ? [
                { "elementType": "geometry", "stylers": [{ "color": "#242f3e" }] },
                { "elementType": "labels.text.fill", "stylers": [{ "color": "#746855" }] },
                { "elementType": "labels.text.stroke", "stylers": [{ "color": "#242f3e" }] },
                { "featureType": "administrative.locality", "elementType": "labels.text.fill", "stylers": [{ "color": "#d59563" }] },
                { "featureType": "poi", "elementType": "labels.text.fill", "stylers": [{ "color": "#d59563" }] },
                { "featureType": "poi.park", "elementType": "geometry", "stylers": [{ "color": "#263c3f" }] },
                { "featureType": "poi.park", "elementType": "labels.text.fill", "stylers": [{ "color": "#6b9a76" }] },
                { "featureType": "road", "elementType": "geometry", "stylers": [{ "color": "#38414e" }] },
                { "featureType": "road", "elementType": "geometry.stroke", "stylers": [{ "color": "#212a37" }] },
                { "featureType": "road", "elementType": "labels.text.fill", "stylers": [{ "color": "#9ca5b3" }] },
                { "featureType": "road.highway", "elementType": "geometry", "stylers": [{ "color": "#746855" }] },
                { "featureType": "road.highway", "elementType": "geometry.stroke", "stylers": [{ "color": "#1f2835" }] },
                { "featureType": "road.highway", "elementType": "labels.text.fill", "stylers": [{ "color": "#f3d19c" }] },
                { "featureType": "transit", "elementType": "geometry", "stylers": [{ "color": "#2f3948" }] },
                { "featureType": "transit.station", "elementType": "labels.text.fill", "stylers": [{ "color": "#d59563" }] },
                { "featureType": "water", "elementType": "geometry", "stylers": [{ "color": "#17263c" }] },
                { "featureType": "water", "elementType": "labels.text.fill", "stylers": [{ "color": "#515c6d" }] },
                { "featureType": "water", "elementType": "labels.text.stroke", "stylers": [{ "color": "#17263c" }] }
              ] : []
            }}
          >
            {/* Limites das cidades */}
            {showCityBounds && CITIES.map(city => (
              city.bounds && (
                <Polyline
                  key={`bounds-${city.id}`}
                  path={[
                    { lat: city.bounds.north, lng: city.bounds.west },
                    { lat: city.bounds.north, lng: city.bounds.east },
                    { lat: city.bounds.south, lng: city.bounds.east },
                    { lat: city.bounds.south, lng: city.bounds.west },
                    { lat: city.bounds.north, lng: city.bounds.west }
                  ]}
                  options={{
                    strokeColor: selectedCity === city.id ? '#2563EB' : '#94A3B8',
                    strokeOpacity: 0.6,
                    strokeWeight: 2,
                    fillColor: selectedCity === city.id ? '#2563EB' : '#94A3B8',
                    fillOpacity: 0.05
                  }}
                />
              )
            ))}

            {/* 🔥 REMOVIDO: HeatmapLayer */}

            {/* Hotspots */}
            {showHotspots && hotspots.map((h, idx) => {
              const intensity = h.count / maxHot;
              const radius = 120 + intensity * 420;
              return (
                <Circle
                  key={`${h.lat}-${h.lng}-${idx}`}
                  center={{ lat: h.lat, lng: h.lng }}
                  radius={radius}
                  options={{
                    strokeOpacity: 0,
                    fillOpacity: 0.18 + intensity * 0.22
                  }}
                />
              );
            })}

            {/* Marcadores dos Motoristas */}
            {filtered.map((m) => {
              if (m.current_latitude == null || m.current_longitude == null) return null;

              const pos = clampLatLng(m.current_latitude, m.current_longitude);
              const phase = getPhase(m.id);
              const color = phaseColor(phase);

              const icon: google.maps.Icon = {
                url: makeMotoristaSvgIcon(color),
                scaledSize: new google.maps.Size(44, 44),
                anchor: new google.maps.Point(22, 44)
              };

              const order = activeOrders[m.id] || null;
              const target = getTargetForOrder(order);

              const targetIcon: google.maps.Icon = {
                url: makeCircleIcon(target?.kind === 'PICKUP' ? '#10B981' : '#EF4444'),
                scaledSize: new google.maps.Size(34, 34),
                anchor: new google.maps.Point(17, 17)
              };

              return (
                <React.Fragment key={m.id}>
                  <Marker
                    position={pos}
                    icon={icon}
                    onClick={() => handleMarkerClick(m)}
                    title={m.nome_completo || 'Motorista'}
                  />

                  {target && (
                    <>
                      <Marker position={target.pos} icon={targetIcon} title={target.kind === 'PICKUP' ? 'Retirada' : 'Entrega'} />
                      <Polyline path={[pos, target.pos]} options={{ strokeOpacity: 0.9, strokeWeight: 4 }} />
                    </>
                  )}
                </React.Fragment>
              );
            })}

            {/* InfoWindow */}
            {selected && selected.current_latitude != null && selected.current_longitude != null && (
              <InfoWindow
                position={clampLatLng(selected.current_latitude, selected.current_longitude)}
                onCloseClick={() => setSelected(null)}
              >
                <div style={{ minWidth: 240, maxWidth: 320 }}>
                  <div className="flex items-center gap-3 mb-2">
                    {selected.foto_perfil_url ? (
                      <img
                        src={selected.foto_perfil_url}
                        alt={selected.nome_completo || 'Motorista'}
                        className="w-10 h-10 rounded-full object-cover border-2 border-blue-100"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                        <User size={20} className="text-blue-600" />
                      </div>
                    )}
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{selected.nome_completo || 'Motorista'}</div>
                      <div style={{ fontSize: 12, color: '#6B7280' }}>{selected.telefone || '-'}</div>
                    </div>
                  </div>

                  <div style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}>
                    ⭐ {selected.avaliacao_media?.toFixed(1) || 'N/A'} • 🚗 {selected.total_corridas || 0} corridas
                  </div>

                  <div style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}>
                    📍 {formatLastOnline(selected.ultima_atividade)}
                  </div>

                  {(() => {
                    const o = activeOrders[selected.id] || null;
                    if (!o) return <div style={{ fontSize: 12, color: '#6B7280', marginTop: 8 }}>Status: <b>Online</b></div>;

                    const phase = o.status === 'aceita' ? 'Indo retirar' : 'Indo entregar';
                    const addr = o.status === 'aceita' ? (o.origem_endereco || '-') : (o.destino_endereco || '-');

                    return (
                      <div style={{ fontSize: 12, color: '#6B7280', marginTop: 8 }}>
                        <div>Corrida: <b>{phase}</b></div>
                        <div style={{ marginTop: 4, fontSize: 11 }}>📍 {addr}</div>
                      </div>
                    );
                  })()}

                  <button
                    onClick={() => handleInfoWindowClick(selected)}
                    style={{
                      marginTop: 12,
                      width: '100%',
                      padding: '6px 12px',
                      background: '#2563EB',
                      color: 'white',
                      border: 'none',
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    👤 Ver Perfil Completo
                  </button>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        )}
      </div>

      {/* Legenda */}
      <div className="p-4 border-t bg-slate-50">
        <div className="flex flex-wrap items-center gap-6 text-xs">
          <span className="font-medium text-slate-700">Cidades:</span>
          {CITIES.map(city => (
            <div key={city.id} className="flex items-center gap-1">
              <div className={`w-3 h-3 rounded-full ${selectedCity === city.id ? 'bg-blue-600' : 'bg-slate-300'}`} />
              <span>{city.name}</span>
            </div>
          ))}
          <span className="text-slate-400">|</span>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-blue-500" /> Idle</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-amber-500" /> Indo retirar</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-purple-500" /> Indo entregar</span>
          </div>
        </div>
      </div>

      {/* Modal de Perfil */}
      {showProfileModal && (
        <MotoristaProfileModal
          motorista={selected}
          onClose={() => setShowProfileModal(false)}
        />
      )}
    </div>
  );
}