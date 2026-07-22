// src/components/Corridas/CorridasList.tsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { GoogleMap, useJsApiLoader, DirectionsRenderer, Marker } from '@react-google-maps/api';
import { 
  Search, MapPin, User, AlertTriangle, 
  Package, Bike, DollarSign, Clock, 
  CheckCircle2, XCircle, Award, 
  Download, MessageSquare, X,
  Layers, Route, Star, Banknote, Smartphone, CreditCard, ArrowRight,
  Calendar, Navigation, Eye, 
  RefreshCw, ChevronDown, ChevronUp,
  Car, Phone, Mail, UserCircle2,
} from 'lucide-react';
import { format, formatDistanceToNow, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { supabase } from '../../hooks/useSupabase'; // ← MUDOU PARA O MESMO PADRÃO DO CLIENTLIST

// ============================================================
// TIPOS
// ============================================================
export interface Corrida {
  id: string;
  created_at: string;
  data_aceite?: string;
  data_inicio?: string;
  data_finalizacao?: string;
  status: 'solicitada' | 'aceita' | 'em_progresso' | 'finalizada' | 'cancelada';
  valor_estimado: number;
  valor_final?: number;
  multiplicador_tarifa: number;
  distancia_km: number;
  origem_endereco: string;
  destino_endereco: string;
  metodo_pagamento?: 'pix' | 'dinheiro' | 'cartao_credito' | 'cartao_debito';
  categoria?: string;
  
  passageiro?: {
    id: string;
    nome_completo: string;
    telefone: string;
    foto_perfil_url?: string;
    avaliacao_media?: number;
  };
  
  motorista?: {
    id: string;
    nome_completo: string;
    telefone: string;
    veiculo_modelo?: string;
    veiculo_placa?: string;
    foto_perfil_url?: string;
    avaliacao_media?: number;
  };

  origem_latitude: number;
  origem_longitude: number;
  destino_latitude: number;
  destino_longitude: number;
  
  objetos_perdidos?: any[];
}

interface CorridaListProps {
  pedidos: Corrida[];
  onUpdateStatus?: (id: string, status: string) => void;
  onCancelOrder?: (id: string) => void;
  onRefresh?: () => void;
  loading?: boolean;
}

// ============================================================
// HELPERS (IGUAIS AO CLIENTLIST)
// ============================================================

function formatDateTime(date?: string | null) {
  if (!date) return '—';
  return new Date(date).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short'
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
  const empty = 5 - full;

  return (
    <div className="flex items-center gap-0.5">
      {[...Array(full)].map((_, i) => (
        <Star key={`full-${i}`} size={14} className="fill-yellow-400 text-yellow-400" />
      ))}
      {[...Array(empty)].map((_, i) => (
        <Star key={`empty-${i}`} size={14} className="text-slate-300" />
      ))}
      <span className="ml-1 text-xs font-bold text-slate-600">{rating.toFixed(1)}</span>
    </div>
  );
}

// ============================================================
// COMPONENTE DO MAPA
// ============================================================
const MapaInterativo = ({ 
  pickupCoords, 
  deliveryCoords, 
  motoristaCoords,
  showMotorista = false 
}: { 
  pickupCoords?: {lat: number, lng: number}, 
  deliveryCoords?: {lat: number, lng: number},
  motoristaCoords?: {lat: number, lng: number} | null,
  showMotorista?: boolean
}) => {
  const { isLoaded, loadError } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '',
    libraries: ['places'],
  });

  const [directionsResponse, setDirectionsResponse] = useState<google.maps.DirectionsResult | null>(null);
  const [mapCenter, setMapCenter] = useState<{lat: number, lng: number}>({ lat: -22.251, lng: -45.703 });

  useEffect(() => {
    if (!isLoaded || !pickupCoords || !deliveryCoords) return;

    const directionsService = new window.google.maps.DirectionsService();
    directionsService.route(
      {
        origin: pickupCoords,
        destination: deliveryCoords,
        travelMode: window.google.maps.TravelMode.DRIVING,
      },
      (result, status) => {
        if (status === window.google.maps.DirectionsStatus.OK && result) {
          setDirectionsResponse(result);
          if (result.routes[0]?.bounds) {
            const bounds = result.routes[0].bounds;
            const center = bounds.getCenter();
            setMapCenter({ lat: center.lat(), lng: center.lng() });
          }
        } else {
          console.error(`Erro ao traçar rota: ${status}`);
          setMapCenter({
            lat: (pickupCoords.lat + deliveryCoords.lat) / 2,
            lng: (pickupCoords.lng + deliveryCoords.lng) / 2,
          });
        }
      }
    );
  }, [isLoaded, pickupCoords, deliveryCoords]);

  if (loadError) {
    return (
      <div className="h-full w-full bg-slate-100 flex flex-col items-center justify-center text-red-400">
        <AlertTriangle size={32} className="mb-2" />
        <span className="text-sm font-bold">Erro ao carregar mapa</span>
        <span className="text-xs text-slate-500 mt-1">Verifique sua chave de API</span>
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div className="h-full w-full bg-slate-100 flex flex-col items-center justify-center text-slate-400 animate-pulse">
        <MapPin size={32} className="mb-2" />
        <span className="text-sm font-bold">Carregando mapa...</span>
      </div>
    );
  }

  return (
    <GoogleMap
      mapContainerStyle={{ width: '100%', height: '100%' }}
      center={mapCenter}
      zoom={14}
      options={{
        disableDefaultUI: true,
        zoomControl: true,
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: false,
      }}
    >
      {directionsResponse ? (
        <DirectionsRenderer 
          directions={directionsResponse} 
          options={{
            polylineOptions: { 
              strokeColor: '#2563eb', 
              strokeWeight: 5,
              strokeOpacity: 0.8,
            },
            suppressMarkers: false,
          }}
        />
      ) : (
        <>
          {pickupCoords && (
            <Marker 
              position={pickupCoords} 
              label={{ text: 'A', color: '#fff', fontWeight: 'bold' }}
              icon={{
                url: 'https://maps.google.com/mapfiles/ms/icons/green-dot.png',
                scaledSize: new google.maps.Size(32, 32),
              }}
            />
          )}
          {deliveryCoords && (
            <Marker 
              position={deliveryCoords} 
              label={{ text: 'B', color: '#fff', fontWeight: 'bold' }}
              icon={{
                url: 'https://maps.google.com/mapfiles/ms/icons/red-dot.png',
                scaledSize: new google.maps.Size(32, 32),
              }}
            />
          )}
        </>
      )}
      
      {showMotorista && motoristaCoords && (
        <Marker 
          position={motoristaCoords} 
          icon={{
            url: 'https://maps.google.com/mapfiles/ms/icons/blue-dot.png',
            scaledSize: new google.maps.Size(40, 40),
          }}
          animation={google.maps.Animation.BOUNCE}
          label={{ text: 'M', color: '#fff', fontWeight: 'bold' }}
        />
      )}
    </GoogleMap>
  );
};

// ============================================================
// FUNÇÕES AUXILIARES
// ============================================================
const getStatusColor = (status: string) => {
  switch (status) {
    case 'solicitada': 
      return { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-200', icon: Clock };
    case 'aceita': 
      return { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-200', icon: CheckCircle2 };
    case 'em_progresso': 
      return { bg: 'bg-purple-100', text: 'text-purple-700', border: 'border-purple-200', icon: Bike };
    case 'finalizada': 
      return { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-200', icon: Award };
    case 'cancelada': 
      return { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-200', icon: XCircle };
    default: 
      return { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-200', icon: AlertTriangle };
  }
};

const getStatusLabel = (status: string) => {
  const map: Record<string, string> = {
    'solicitada': 'Aguardando',
    'aceita': 'Motorista a Caminho',
    'em_progresso': 'Em Rota',
    'finalizada': 'Concluída',
    'cancelada': 'Cancelada'
  };
  return map[status] || status;
};

const getPaymentMethodLabel = (method?: string) => {
  const map: Record<string, string> = {
    'pix': 'PIX',
    'dinheiro': 'Dinheiro',
    'cartao_credito': 'Cartão de Crédito',
    'cartao_debito': 'Cartão de Débito'
  };
  return map[method || ''] || method || 'Não informado';
};

const getPaymentIcon = (method?: string) => {
  switch (method) {
    case 'pix': return <Smartphone className="text-emerald-600" size={16} />;
    case 'dinheiro': return <Banknote className="text-emerald-600" size={16} />;
    case 'cartao_credito':
    case 'cartao_debito': return <CreditCard className="text-blue-600" size={16} />;
    default: return <DollarSign className="text-slate-600" size={16} />;
  }
};

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export const CorridaList: React.FC<CorridaListProps> = ({ 
  pedidos, 
  onUpdateStatus, 
  onCancelOrder,
  onRefresh,
  loading = false 
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState<Corrida | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [loadingChat, setLoadingChat] = useState(false);

  // Filtro de pesquisa
  const filteredPedidos = useMemo(() => {
    return pedidos.filter(pedido => {
      const term = searchTerm.toLowerCase();
      const matchesSearch = 
        pedido.id.toLowerCase().includes(term) ||
        pedido.passageiro?.nome_completo?.toLowerCase().includes(term) ||
        pedido.motorista?.nome_completo?.toLowerCase().includes(term) ||
        pedido.origem_endereco?.toLowerCase().includes(term) ||
        pedido.destino_endereco?.toLowerCase().includes(term);
        
      const matchesStatus = statusFilter === 'all' || pedido.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [pedidos, searchTerm, statusFilter]);

  // Carregar mensagens do chat
  const loadChatMessages = useCallback(async (corridaId: string) => {
    setLoadingChat(true);
    try {
      const { data, error } = await supabase
        .from('mensagens_chat')
        .select(`
          *,
          remetente:remetente_id(
            nome_completo,
            foto_perfil_url
          )
        `)
        .eq('corrida_id', corridaId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      
      setChatMessages((data || []).map((msg: any) => ({
        id: msg.id,
        remetente_tipo: msg.tipo_remetente === 'motorista' ? 'motorista' : 'passageiro',
        remetente_nome: msg.remetente?.nome_completo || (msg.tipo_remetente === 'motorista' ? 'Motorista' : 'Passageiro'),
        texto: msg.mensagem,
        created_at: msg.created_at,
      })));
    } catch (error) {
      console.error('Erro ao carregar mensagens:', error);
    } finally {
      setLoadingChat(false);
    }
  }, []);

  const openDetails = async (pedido: Corrida) => {
    setSelectedOrder(pedido);
    setShowDetailModal(true);
    await loadChatMessages(pedido.id);
  };

  const toggleRowExpand = (id: string) => {
    setExpandedRows(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  // ============================================================
  // MODAL DE DETALHES (PADRONIZADO COM O CLIENTLIST)
  // ============================================================
  const DetailModal = ({ pedido, onClose }: { pedido: Corrida; onClose: () => void }) => {
    const statusColor = getStatusColor(pedido.status);
    const StatusIcon = statusColor.icon;
    
    const [motoristaLocation, setMotoristaLocation] = useState<{lat: number, lng: number} | null>(null);
    const [loadingLocation, setLoadingLocation] = useState(false);
    const [activeTab, setActiveTab] = useState<'rota' | 'chat' | 'itens'>('rota');
    const [lostItems, setLostItems] = useState<any[]>([]);

    useEffect(() => {
      // Carregar itens perdidos
      const loadLostItems = async () => {
        try {
          const { data, error } = await supabase
            .from('objetos_perdidos')
            .select(`
              *,
              passageiro:passageiro_id(
                usuario_id,
                usuarios:usuario_id(
                  nome_completo
                )
              ),
              motorista:motorista_id(
                usuario_id,
                usuarios:usuario_id(
                  nome_completo
                )
              )
            `)
            .eq('corrida_id', pedido.id)
            .order('criado_em', { ascending: false });

          if (error) throw error;
          setLostItems(data || []);
        } catch (error) {
          console.error('Erro ao carregar itens perdidos:', error);
        }
      };
      loadLostItems();

      // Carregar localização do motorista
      if (pedido.motorista?.id && pedido.status !== 'cancelada') {
        const loadLocation = async () => {
          setLoadingLocation(true);
          try {
            const { data, error } = await supabase
              .from('localizacao_motorista_atual')
              .select('latitude, longitude, ultima_atualizacao')
              .eq('motorista_id', pedido.motorista!.id)
              .single();

            if (error && error.code !== 'PGRST116') throw error;
            
            if (data) {
              setMotoristaLocation({
                lat: Number(data.latitude),
                lng: Number(data.longitude),
              });
            }
          } catch (error) {
            console.error('Erro ao carregar localização:', error);
          } finally {
            setLoadingLocation(false);
          }
        };
        loadLocation();
        
        const interval = setInterval(loadLocation, 30000);
        return () => clearInterval(interval);
      }
    }, [pedido.id, pedido.motorista?.id, pedido.status]);

    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 animate-fadeIn">
        <div className="bg-white rounded-2xl max-w-5xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl relative">
          
          {/* BOTÃO FECHAR - IGUAL AO CLIENTLIST */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X size={24} className="text-slate-400" />
          </button>

          {/* HEADER - IGUAL AO CLIENTLIST */}
          <div className="flex items-center gap-4 mb-6">
            <div className={`p-3 rounded-2xl ${statusColor.bg} ${statusColor.text}`}>
              <StatusIcon size={28} />
            </div>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h3 className="text-xl font-bold text-slate-800">
                  Corrida #{pedido.id.slice(0, 8).toUpperCase()}
                </h3>
                <span className={`px-3 py-1 rounded-full text-xs font-bold border ${statusColor.bg} ${statusColor.text} ${statusColor.border}`}>
                  {getStatusLabel(pedido.status)}
                </span>
              </div>
              <p className="text-sm text-slate-500 mt-1">
                <Calendar size={14} className="inline mr-1" />
                {format(parseISO(pedido.created_at), "dd 'de' MMMM 'às' HH:mm", { locale: ptBR })}
              </p>
            </div>
          </div>

          {/* CORPO DO MODAL */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* COLUNA ESQUERDA: Mapa e Tabs */}
            <div className="lg:col-span-2 space-y-4">
              
              {/* MAPA */}
              <div className="bg-slate-50 rounded-xl overflow-hidden border border-slate-200">
                <div className="h-64 w-full relative">
                  <MapaInterativo 
                    pickupCoords={pedido.origem_latitude ? { 
                      lat: Number(pedido.origem_latitude), 
                      lng: Number(pedido.origem_longitude) 
                    } : undefined}
                    deliveryCoords={pedido.destino_latitude ? { 
                      lat: Number(pedido.destino_latitude), 
                      lng: Number(pedido.destino_longitude) 
                    } : undefined}
                    motoristaCoords={motoristaLocation}
                    showMotorista={pedido.status !== 'cancelada' && pedido.status !== 'finalizada'}
                  />
                </div>
              </div>

              {/* TABS: CHAT E ITENS */}
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="border-b border-slate-100 flex">
                  <button
                    onClick={() => setActiveTab('chat')}
                    className={`px-4 py-2 text-sm font-bold transition-colors ${
                      activeTab === 'chat' 
                        ? 'text-blue-600 border-b-2 border-blue-600' 
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    <MessageSquare size={16} className="inline mr-2" />
                    Chat ({chatMessages.length})
                  </button>
                  <button
                    onClick={() => setActiveTab('itens')}
                    className={`px-4 py-2 text-sm font-bold transition-colors ${
                      activeTab === 'itens' 
                        ? 'text-blue-600 border-b-2 border-blue-600' 
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    <Package size={16} className="inline mr-2" />
                    Itens Perdidos
                  </button>
                </div>

                <div className="p-4 max-h-64 overflow-y-auto">
                  {activeTab === 'chat' && (
                    <>
                      {loadingChat ? (
                        <div className="flex justify-center py-8">
                          <RefreshCw size={24} className="animate-spin text-slate-400" />
                        </div>
                      ) : chatMessages.length === 0 ? (
                        <div className="text-center py-8 text-slate-400">
                          <MessageSquare size={32} className="mx-auto mb-2 opacity-50" />
                          <p>Nenhuma mensagem trocada</p>
                        </div>
                      ) : (
                        chatMessages.map((msg) => {
                          const isDriver = msg.remetente_tipo === 'motorista';
                          
                          return (
                            <div key={msg.id} className={`flex flex-col ${isDriver ? 'items-end' : 'items-start'} mb-3`}>
                              <span className="text-[10px] font-bold text-slate-400 mb-1">
                                {msg.remetente_nome}
                              </span>
                              <div className={`max-w-[80%] p-3 rounded-2xl ${
                                isDriver 
                                  ? 'bg-purple-600 text-white rounded-tr-sm' 
                                  : 'bg-white border border-slate-200 text-slate-700 rounded-tl-sm shadow-sm'
                              }`}>
                                <p className="text-sm whitespace-pre-wrap">{msg.texto}</p>
                              </div>
                              <span className="text-[10px] text-slate-400 mt-1">
                                {format(parseISO(msg.created_at), "HH:mm")}
                              </span>
                            </div>
                          );
                        })
                      )}
                    </>
                  )}

                  {activeTab === 'itens' && (
                    <>
                      {lostItems.length === 0 ? (
                        <div className="text-center py-8 text-slate-400">
                          <Package size={32} className="mx-auto mb-2 opacity-50" />
                          <p>Nenhum item perdido registrado</p>
                        </div>
                      ) : (
                        lostItems.map((item: any) => (
                          <div key={item.id} className="p-3 bg-amber-50 border border-amber-200 rounded-xl mb-2">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-800">{item.nome_objeto}</span>
                              <span className={`text-xs px-2 py-1 rounded-full ${
                                item.status === 'resolvido' ? 'bg-emerald-100 text-emerald-700' :
                                item.status === 'pendente' ? 'bg-amber-100 text-amber-700' :
                                'bg-red-100 text-red-700'
                              }`}>
                                {item.status}
                              </span>
                            </div>
                            {item.descricao && (
                              <p className="text-sm text-slate-600 mt-1">{item.descricao}</p>
                            )}
                          </div>
                        ))
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* COLUNA DIREITA: DETALHES (PADRONIZADO COM CLIENTLIST) */}
            <div className="space-y-4">
              
              {/* FINANCEIRO */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500 font-semibold uppercase flex items-center gap-1">
                  <DollarSign size={14} /> Resumo Financeiro
                </p>
                <div className="mt-2 space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Estimado</span>
                    <span className="font-bold">{formatCurrency(pedido.valor_estimado || 0)}</span>
                  </div>
                  {pedido.valor_final && (
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Final</span>
                      <span className="font-bold text-emerald-600">{formatCurrency(pedido.valor_final)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm pt-2 border-t border-slate-200">
                    <span className="text-slate-500">Pagamento</span>
                    <span className="font-bold flex items-center gap-1">
                      {getPaymentIcon(pedido.metodo_pagamento)}
                      {getPaymentMethodLabel(pedido.metodo_pagamento)}
                    </span>
                  </div>
                </div>
              </div>

              {/* MOTORISTA */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500 font-semibold uppercase flex items-center gap-1">
                  <Bike size={14} /> Motorista
                </p>
                {pedido.motorista ? (
                  <div className="mt-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
                        <UserCircle2 size={20} className="text-orange-600" />
                      </div>
                      <div>
                        <p className="font-semibold text-sm">{pedido.motorista.nome_completo}</p>
                        <div className="flex items-center gap-1 text-xs text-slate-500">
                          <Phone size={12} /> {pedido.motorista.telefone || 'N/A'}
                        </div>
                      </div>
                    </div>
                    {pedido.motorista.avaliacao_media && (
                      <div className="mt-1">
                        {renderStars(pedido.motorista.avaliacao_media)}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 italic mt-2">Aguardando motorista</p>
                )}
              </div>

              {/* PASSAGEIRO */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500 font-semibold uppercase flex items-center gap-1">
                  <User size={14} /> Passageiro
                </p>
                {pedido.passageiro ? (
                  <div className="mt-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                        <UserCircle2 size={20} className="text-blue-600" />
                      </div>
                      <div>
                        <p className="font-semibold text-sm">{pedido.passageiro.nome_completo}</p>
                        <div className="flex items-center gap-1 text-xs text-slate-500">
                          <Phone size={12} /> {pedido.passageiro.telefone || 'N/A'}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 italic mt-2">Dados indisponíveis</p>
                )}
              </div>

              {/* ROTAS */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500 font-semibold uppercase flex items-center gap-1">
                  <Route size={14} /> Rotas
                </p>
                <div className="mt-2 space-y-2 text-sm">
                  <div>
                    <span className="text-xs text-green-600 font-bold">ORIGEM</span>
                    <p className="text-slate-700">{pedido.origem_endereco}</p>
                  </div>
                  <div>
                    <span className="text-xs text-red-600 font-bold">DESTINO</span>
                    <p className="text-slate-700">{pedido.destino_endereco}</p>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500 pt-2 border-t border-slate-200">
                    <span>Distância: {pedido.distancia_km?.toFixed(1) || 'N/A'} km</span>
                    <span>Categoria: {pedido.categoria || 'Comum'}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ============================================================
  // RENDER PRINCIPAL (PADRONIZADO COM CLIENTLIST)
  // ============================================================
  return (
    <>
      <div className="bg-white rounded-xl shadow border">
        
        {/* HEADER - IGUAL AO CLIENTLIST */}
        <header className="p-6 border-b flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Layers size={24} className="text-blue-600" />
              Central de Corridas
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {pedidos.length} corridas encontradas
            </p>
          </div>

          <div className="flex gap-3 w-full sm:w-auto">
            <div className="relative flex-1">
              <Search size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar corrida..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2 border rounded-lg w-full sm:w-64 focus:ring-2 focus:ring-blue-500 outline-none text-sm"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 border rounded-lg bg-white text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            >
              <option value="all">Todos</option>
              <option value="solicitada">Aguardando</option>
              <option value="aceita">Aceita</option>
              <option value="em_progresso">Em Rota</option>
              <option value="finalizada">Concluída</option>
              <option value="cancelada">Cancelada</option>
            </select>
            <button
              onClick={onRefresh}
              className="px-3 py-2 border rounded-lg hover:bg-slate-50 transition-colors"
              disabled={loading}
            >
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </header>

        {/* LISTA - IGUAL AO CLIENTLIST */}
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin h-8 w-8 border-b-2 border-blue-600 rounded-full" />
          </div>
        ) : filteredPedidos.length === 0 ? (
          <div className="text-center py-16 text-slate-500">
            <Package size={48} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm">Nenhuma corrida encontrada</p>
            <p className="text-xs text-slate-400 mt-1">Ajuste os filtros ou aguarde novas solicitações</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Corrida
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Passageiro
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Motorista
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Valor
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {filteredPedidos.map((pedido) => {
                  const statusColor = getStatusColor(pedido.status);
                  const StatusIcon = statusColor.icon;
                  const isExpanded = expandedRows.has(pedido.id);
                  
                  return (
                    <React.Fragment key={pedido.id}>
                      <tr className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4">
                          <div>
                            <span className="font-mono font-bold text-slate-800 text-xs">
                              #{pedido.id.slice(0, 8).toUpperCase()}
                            </span>
                            <div className="text-xs text-slate-500 mt-0.5">
                              {formatDateTime(pedido.created_at)}
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold ${statusColor.bg} ${statusColor.text}`}>
                            <StatusIcon size={12} />
                            {getStatusLabel(pedido.status)}
                          </span>
                        </td>

                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <UserCircle2 size={16} className="text-blue-500" />
                            <span className="font-medium text-slate-700">
                              {pedido.passageiro?.nome_completo || 'N/A'}
                            </span>
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          {pedido.motorista ? (
                            <div className="flex items-center gap-2">
                              <Bike size={16} className="text-orange-500" />
                              <span className="font-medium text-slate-700">
                                {pedido.motorista.nome_completo}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400 text-xs">Aguardando</span>
                          )}
                        </td>

                        <td className="px-6 py-4">
                          <span className="font-bold text-emerald-600">
                            {formatCurrency(pedido.valor_estimado || 0)}
                          </span>
                        </td>

                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => openDetails(pedido)}
                              className="inline-flex items-center gap-1 px-3 py-2 border rounded-lg text-xs hover:bg-slate-50 transition-colors"
                            >
                              <Eye size={14} /> Ver
                            </button>
                            <button
                              onClick={() => toggleRowExpand(pedido.id)}
                              className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                            >
                              {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* LINHA EXPANDIDA */}
                      {isExpanded && (
                        <tr className="bg-slate-50/50">
                          <td colSpan={6} className="px-6 py-3">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                              <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase">Origem</p>
                                <p className="text-slate-700 truncate">{pedido.origem_endereco}</p>
                              </div>
                              <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase">Destino</p>
                                <p className="text-slate-700 truncate">{pedido.destino_endereco}</p>
                              </div>
                              <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase">Pagamento</p>
                                <p className="text-slate-700 capitalize flex items-center gap-1">
                                  {getPaymentIcon(pedido.metodo_pagamento)}
                                  {getPaymentMethodLabel(pedido.metodo_pagamento)}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase">Distância</p>
                                <p className="text-slate-700">{pedido.distancia_km?.toFixed(1) || 'N/A'} km</p>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL DE DETALHES */}
      {showDetailModal && selectedOrder && (
        <DetailModal pedido={selectedOrder} onClose={() => setShowDetailModal(false)} />
      )}
    </>
  );
};

export default CorridaList;