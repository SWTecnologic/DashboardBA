// =====================================================
// USUÁRIOS E PERFIS
// =====================================================
export interface UserProfile {
  id: string;
  role: 'admin' | 'motorista' | 'passageiro' | 'pendente';
  is_active: boolean;
  last_login?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Usuario {
  id: string;
  email: string;
  nome_completo: string;
  telefone: string;
  cpf: string;
  data_nascimento: string;
  tipo_usuario: 'motorista' | 'passageiro' | 'admin';
  status: 'ativo' | 'inativo' | 'bloqueado';
  foto_perfil_url?: string | null;
  push_token?: string | null;
  push_token_updated_at?: string | null;
  push_token_status?: string | null;
  push_token_platform?: string | null;
  push_token_environment?: string | null;
  created_at: string;
  updated_at: string;
}

// =====================================================
// PASSAGEIROS (era "clientes")
// =====================================================
export interface Passageiro {
  id: string;
  usuario_id: string;
  avaliacao_media: number;
  total_corridas: number;
  saldo_cashback: number;
  created_at: string;
  updated_at: string;
  
  // Relacionamentos
  usuario?: Usuario;
}

// =====================================================
// MOTORISTAS (era "motoboys")
// =====================================================
export interface Motorista {
  id: string;
  usuario_id: string;
  cnh?: string | null;
  veiculo_modelo: string;
  veiculo_cor: string;
  veiculo_placa: string;
  avaliacao_media: number;
  total_corridas: number;
  status_aprovacao: 'pendente' | 'aprovado' | 'reprovado';
  disponivel: boolean;
  online: boolean;
  taxa_mensal_paga: boolean;
  data_vencimento_taxa?: string | null;
  bloqueado: boolean;
  motivo_bloqueio?: string | null;
  valor_taxa_mensal: number;
  ultima_atividade?: string | null;
  categoria?: string;
  aceita_pet?: boolean;
  total_corridas_recebidas?: number;
  total_corridas_aceitas?: number;
  taxa_aceitacao?: number;
  metodos_pagamento_aceitos?: any;
  configuracoes_operacao?: any;
  created_at: string;
  updated_at: string;
  
  // Relacionamentos
  usuario?: Usuario;
}

// =====================================================
// CORRIDAS (era "pedidos") - VERSÃO COMPLETA
// =====================================================
export interface Corrida {
  id: string;
  passageiro_id: string;
  motorista_id?: string | null;
  
  origem_endereco: string;
  origem_latitude: number;
  origem_longitude: number;
  
  destino_endereco: string;
  destino_latitude: number;
  destino_longitude: number;
  
  distancia_km: number;
  duracao_estimada: number;
  valor_estimado: number;
  valor_final?: number | null;
  multiplicador_tarifa: number;
  
  status: 
    | 'solicitada'
    | 'aceita'
    | 'em_andamento'
    | 'finalizada'
    | 'cancelada'
    | 'aguardando_pagamento';
  
  data_solicitacao: string;
  data_aceite?: string | null;
  data_inicio?: string | null;
  data_finalizacao?: string | null;
  
  avaliacao_passageiro?: number | null;
  avaliacao_motorista?: number | null;
  comentario_passageiro?: string | null;
  comentario_motorista?: string | null;
  
  metodo_pagamento: 'pix' | 'debito' | 'credito' | 'dinheiro';
  cashback_ganho: number;
  cashback_usado: number;
  
  categoria: 'comum' | 'pet' | 'prime' | 'executivo';
  
  // Campos extras
  motorista_latitude?: number | null;
  motorista_longitude?: number | null;
  multa_cancelamento?: number;
  tempo_pausado?: number;
  valor_pausa?: number;
  pausas?: any[];
  data_ultima_pausa?: string | null;
  tentativas_distribuicao?: number;
  motoristas_recusaram?: string[];
  tempo_resposta_aceite?: number | null;
  distancia_motorista_origem?: number | null;
  rota_otimizada?: any;
  tempo_estimado_chegada?: number | null;
  cancelado_por?: 'passageiro' | 'motorista' | 'sistema' | null;
  distribuicao_expandida?: boolean;
  tem_parada?: boolean;
  parada_endereco?: string | null;
  parada_latitude?: number | null;
  parada_longitude?: number | null;
  rota_com_parada?: any;
  valor_taxa_parada?: number;
  
  created_at: string;
  updated_at: string;
  
  // Relacionamentos
  passageiro?: Passageiro & { usuario?: Usuario };
  motorista?: Motorista & { usuario?: Usuario };
}

// =====================================================
// NOTIFICAÇÕES (era "notifications")
// =====================================================
export interface Notificacao {
  id: string;
  usuario_id: string;
  titulo: string;
  mensagem: string;
  tipo: 'corrida' | 'pagamento' | 'sistema' | 'taxa' | 'nova_corrida' | 'corrida_aceita' | 'corrida_finalizada' | 'corrida_cancelada';
  dados_extras?: any;
  lida: boolean;
  enviada: boolean;
  created_at: string;
  
  // Relacionamentos
  usuario?: Usuario;
}

// =====================================================
// CONFIGURAÇÕES DO SISTEMA
// =====================================================
export interface ConfiguracaoTarifa {
  id: string;
  tarifa_base_km: number;
  valor_minimo: number;
  multiplicador_noturno: number;
  multiplicador_fim_semana_dia: number;
  multiplicador_fim_semana_noite: number;
  multiplicador_alta_demanda: number;
  threshold_alta_demanda: number;
  taxa_categoria_comum: number;
  taxa_categoria_pet: number;
  taxa_categoria_prime: number;
  taxa_categoria_executivo: number;
  categorias_ativas: string[];
  valor_taxa_parada: number;
  created_at: string;
  updated_at: string;
}

// =====================================================
// CHAT
// =====================================================
export interface MensagemChat {
  id: string;
  corrida_id: string;
  remetente_id: string;
  tipo_remetente: 'passageiro' | 'motorista';
  mensagem?: string | null;
  lida: boolean;
  created_at: string;
  tipo_mensagem: 'texto' | 'audio';
  audio_url?: string | null;
  audio_duracao?: number | null;
}

// =====================================================
// PAGAMENTOS
// =====================================================
export interface Pagamento {
  id: string;
  corrida_id: string;
  motorista_id: string;
  valor_corrida: number;
  metodo_pagamento: 'pix' | 'debito' | 'credito' | 'dinheiro';
  status_pagamento: 'pendente' | 'processado' | 'falhou' | 'reembolsado';
  data_pagamento: string;
  created_at: string;
  updated_at: string;
}

// =====================================================
// AVALIAÇÕES
// =====================================================
export interface Avaliacao {
  id: string;
  corrida_id: string;
  avaliador_id: string;
  avaliado_id: string;
  tipo_avaliador: 'passageiro' | 'motorista';
  nota: number;
  comentario?: string | null;
  created_at: string;
}

// =====================================================
// LOCALIZAÇÃO
// =====================================================
export interface LocalizacaoMotorista {
  motorista_id: string;
  latitude: number;
  longitude: number;
  ultima_atualizacao: string;
  precisao?: number | null;
  velocidade?: number;
  direcao?: number | null;
  em_movimento?: boolean;
  endereco_atual?: string | null;
}

// =====================================================
// BAIRROS (para preço fixo)
// =====================================================
export interface Bairro {
  id: string;
  name: string;
  fixed_price: number;
  active?: boolean;
  created_at?: string;
}

// =====================================================
// BANNERS PARCEIROS
// =====================================================
export interface PartnerBanner {
  id: string;
  title: string;
  image_url: string;
  target_url: string;
  is_active: boolean;
  sort_order: number;
  start_at?: string | null;
  end_at?: string | null;
  created_at?: string;
}

// =====================================================
// MÉTRICAS E ESTATÍSTICAS
// =====================================================
export interface MetricasMotorista {
  id: string;
  motorista_id: string;
  data_referencia: string;
  tempo_online_segundos: number;
  corridas_aceitas: number;
  corridas_finalizadas: number;
  corridas_canceladas: number;
  ganhos_brutos: number;
  km_percorridos: number;
  created_at: string;
  updated_at: string;
}

// =====================================================
// SESSÃO DO MOTORISTA
// =====================================================
export interface SessaoMotorista {
  id: string;
  motorista_id: string;
  data_inicio: string;
  data_fim?: string | null;
  corridas_aceitas: number;
  corridas_recusadas: number;
  ganhos_sessao: number;
  ativa: boolean;
  duracao_segundos?: number | null;
  km_percorridos?: number;
  created_at: string;
}