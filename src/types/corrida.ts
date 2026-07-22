// types/corrida.ts
export interface Parada {
  id: string;
  ordem: number;
  endereco: string;
  bairro?: string;
  concluida?: boolean;
  coords?: { lat: number; lng: number };
}

export interface PausaCorrida {
  id: string;
  motivo: string;
  iniciado_em: string;
  finalizado_em?: string;
  duracao_minutos?: number;
}

export interface MensagemChat {
  id: string;
  remetente_tipo: 'motorista' | 'passageiro' | 'sistema';
  remetente_nome: string;
  texto: string;
  created_at: string;
}

export interface Avaliacao {
  nota: number;
  comentario?: string;
}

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
  
  paradas?: Parada[];
  pausas?: PausaCorrida[];
  chat_mensagens?: MensagemChat[];
  avaliacao_passageiro?: Avaliacao;
  avaliacao_motorista?: Avaliacao;
  objetos_perdidos?: any[];
}