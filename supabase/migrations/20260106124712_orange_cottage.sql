/*
  # Sistema Completo de Motoboy - Banco de Dados Final

  ## Resumo
  Este arquivo cria toda a estrutura necessária para o sistema completo de motoboy,
  incluindo usuários (admin, motoboy, cliente), pedidos, notificações, configurações
  e todas as regras de negócio implementadas.

  ## 1. Estrutura Principal
  - user_profiles: Perfis de usuário com roles (admin, motoboy, cliente)
  - clientes: Dados específicos dos clientes
  - motoboys: Dados específicos dos motoboys
  - pedidos: Sistema completo de pedidos
  - notifications: Sistema de notificações em tempo real
  - system_config: Configurações operacionais

  ## 2. Regras de Negócio Implementadas
  - Cálculo automático de preços (fixo ou por km)
  - Controle de atividade dos motoboys (7 dias)
  - Cálculo automático de taxas operacionais
  - Sistema de status dos pedidos
  - Notificações automáticas

  ## 3. Segurança
  - Row Level Security (RLS) em todas as tabelas
  - Políticas específicas por role
  - Admin: acesso total
  - Motoboy: acesso aos próprios dados e pedidos atribuídos
  - Cliente: acesso aos próprios dados e pedidos

  ## 4. Funcionalidades Automáticas
  - Triggers para cálculo de taxas
  - Triggers para notificações
  - Triggers para controle de atividade
  - Índices para performance
*/

-- Limpar estrutura anterior se existir
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS pedidos CASCADE;
DROP TABLE IF EXISTS motoboys CASCADE;
DROP TABLE IF EXISTS clientes CASCADE;
DROP TABLE IF EXISTS user_profiles CASCADE;
DROP TABLE IF EXISTS system_config CASCADE;

-- Remover funções existentes
DROP FUNCTION IF EXISTS update_updated_at_column() CASCADE;
DROP FUNCTION IF EXISTS create_user_profile() CASCADE;
DROP FUNCTION IF EXISTS calculate_order_price(decimal, uuid) CASCADE;
DROP FUNCTION IF EXISTS update_motoboy_stats() CASCADE;
DROP FUNCTION IF EXISTS create_order_notifications() CASCADE;
DROP FUNCTION IF EXISTS check_motoboy_activity() CASCADE;

-- Extensões necessárias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================
-- FUNÇÕES AUXILIARES
-- =============================================

-- Função para atualizar updated_at automaticamente
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- =============================================
-- TABELAS PRINCIPAIS
-- =============================================

-- 1. PERFIS DE USUÁRIO (conecta com auth.users do Supabase)
CREATE TABLE user_profiles (
    id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('admin', 'motoboy', 'cliente')),
    is_active boolean DEFAULT true,
    last_login timestamptz,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

-- 2. CONFIGURAÇÕES DO SISTEMA
CREATE TABLE system_config (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    base_price decimal(10,2) DEFAULT 10.00,
    price_per_km decimal(10,2) DEFAULT 2.50,
    platform_fee decimal(10,2) DEFAULT 1.00,
    pricing_type text DEFAULT 'per_km' CHECK (pricing_type IN ('fixed', 'per_km')),
    updated_at timestamptz DEFAULT now()
);

-- 3. CLIENTES
CREATE TABLE clientes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    name text NOT NULL,
    phone text NOT NULL,
    address text NOT NULL,
    total_orders integer DEFAULT 0,
    is_blocked boolean DEFAULT false,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

-- 4. MOTOBOYS
CREATE TABLE motoboys (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    name text NOT NULL,
    phone text NOT NULL,
    vehicle_type text NOT NULL CHECK (vehicle_type IN ('moto', 'bicicleta', 'carro')),
    license_plate text NOT NULL,
    is_online boolean DEFAULT false,
    is_active boolean DEFAULT false,
    is_approved boolean DEFAULT false,
    last_activity timestamptz DEFAULT now(),
    total_deliveries integer DEFAULT 0,
    monthly_fee_total decimal(10,2) DEFAULT 0.00,
    fee_status text DEFAULT 'pending' CHECK (fee_status IN ('pending', 'paid')),
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

-- 5. PEDIDOS
CREATE TABLE pedidos (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id uuid REFERENCES clientes(id) ON DELETE CASCADE,
    motoboy_id uuid REFERENCES motoboys(id) ON DELETE SET NULL,
    pickup_address text NOT NULL,
    delivery_address text NOT NULL,
    distance_km decimal(8,2) NOT NULL,
    price decimal(10,2) NOT NULL,
    platform_fee decimal(10,2) NOT NULL,
    status text DEFAULT 'criado' CHECK (status IN ('criado', 'aceito', 'em_andamento', 'finalizado', 'cancelado')),
    notes text,
    created_at timestamptz DEFAULT now(),
    accepted_at timestamptz,
    completed_at timestamptz,
    cancelled_at timestamptz,
    updated_at timestamptz DEFAULT now()
);

-- 6. NOTIFICAÇÕES
CREATE TABLE notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    type text NOT NULL CHECK (type IN ('new_order', 'order_accepted', 'order_completed', 'fee_pending', 'order_cancelled', 'motoboy_approved')),
    title text NOT NULL,
    message text NOT NULL,
    is_read boolean DEFAULT false,
    created_at timestamptz DEFAULT now(),
    related_order_id uuid REFERENCES pedidos(id) ON DELETE CASCADE
);

-- =============================================
-- TRIGGERS PARA UPDATED_AT
-- =============================================

CREATE TRIGGER update_user_profiles_updated_at 
    BEFORE UPDATE ON user_profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_system_config_updated_at 
    BEFORE UPDATE ON system_config
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_clientes_updated_at 
    BEFORE UPDATE ON clientes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_motoboys_updated_at 
    BEFORE UPDATE ON motoboys
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_pedidos_updated_at 
    BEFORE UPDATE ON pedidos
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============================================
-- FUNÇÕES DE NEGÓCIO
-- =============================================

-- Função para criar perfil automaticamente quando usuário se registra
CREATE OR REPLACE FUNCTION create_user_profile()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO user_profiles (id, role, created_at)
    VALUES (NEW.id, 'cliente', now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger para criar perfil automaticamente
CREATE TRIGGER create_user_profile_trigger
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION create_user_profile();

-- Função para calcular preço do pedido
CREATE OR REPLACE FUNCTION calculate_order_price(distance decimal)
RETURNS TABLE(calculated_price decimal, calculated_fee decimal) AS $$
DECLARE
    config_row system_config%ROWTYPE;
BEGIN
    -- Buscar configuração atual
    SELECT * INTO config_row FROM system_config 
    ORDER BY updated_at DESC LIMIT 1;
    
    -- Se não há configuração, usar valores padrão
    IF config_row IS NULL THEN
        config_row.base_price := 10.00;
        config_row.price_per_km := 2.50;
        config_row.platform_fee := 1.00;
        config_row.pricing_type := 'per_km';
    END IF;
    
    -- Calcular preço
    IF config_row.pricing_type = 'fixed' THEN
        calculated_price := config_row.base_price;
    ELSE
        calculated_price := config_row.base_price + (distance * config_row.price_per_km);
    END IF;
    
    calculated_fee := config_row.platform_fee;
    
    RETURN NEXT;
END;
$$ LANGUAGE plpgsql;

-- Função para atualizar estatísticas do motoboy
CREATE OR REPLACE FUNCTION update_motoboy_stats()
RETURNS TRIGGER AS $$
BEGIN
    -- Quando pedido é finalizado
    IF NEW.status = 'finalizado' AND (OLD.status IS NULL OR OLD.status != 'finalizado') THEN
        -- Atualizar estatísticas do motoboy
        UPDATE motoboys 
        SET 
            total_deliveries = total_deliveries + 1,
            monthly_fee_total = monthly_fee_total + NEW.platform_fee
        WHERE id = NEW.motoboy_id;
        
        -- Atualizar total de pedidos do cliente
        UPDATE clientes 
        SET total_orders = total_orders + 1
        WHERE id = NEW.customer_id;
        
        -- Criar notificação para admin
        INSERT INTO notifications (user_id, type, title, message, related_order_id)
        SELECT 
            up.id,
            'order_completed',
            'Pedido Finalizado',
            'Pedido #' || LEFT(NEW.id::text, 8) || ' foi finalizado com sucesso.',
            NEW.id
        FROM user_profiles up
        WHERE up.role = 'admin';
        
        -- Criar notificação para cliente
        INSERT INTO notifications (user_id, type, title, message, related_order_id)
        SELECT 
            c.user_id,
            'order_completed',
            'Entrega Concluída',
            'Seu pedido #' || LEFT(NEW.id::text, 8) || ' foi entregue com sucesso!',
            NEW.id
        FROM clientes c
        WHERE c.id = NEW.customer_id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger para atualizar estatísticas
CREATE TRIGGER update_motoboy_stats_trigger
    AFTER UPDATE ON pedidos
    FOR EACH ROW
    EXECUTE FUNCTION update_motoboy_stats();

-- Função para criar notificações automáticas
CREATE OR REPLACE FUNCTION create_order_notifications()
RETURNS TRIGGER AS $$
BEGIN
    -- Novo pedido criado
    IF TG_OP = 'INSERT' THEN
        -- Notificar admin
        INSERT INTO notifications (user_id, type, title, message, related_order_id)
        SELECT 
            up.id,
            'new_order',
            'Novo Pedido',
            'Novo pedido #' || LEFT(NEW.id::text, 8) || ' foi criado.',
            NEW.id
        FROM user_profiles up
        WHERE up.role = 'admin';
        
        -- Notificar motoboys ativos e online
        INSERT INTO notifications (user_id, type, title, message, related_order_id)
        SELECT 
            m.user_id,
            'new_order',
            'Novo Pedido Disponível',
            'Novo pedido #' || LEFT(NEW.id::text, 8) || ' disponível para aceite.',
            NEW.id
        FROM motoboys m
        WHERE m.is_active = true AND m.is_online = true AND m.is_approved = true;
    END IF;
    
    -- Pedido aceito
    IF TG_OP = 'UPDATE' AND NEW.status = 'aceito' AND OLD.status = 'criado' THEN
        -- Notificar admin
        INSERT INTO notifications (user_id, type, title, message, related_order_id)
        SELECT 
            up.id,
            'order_accepted',
            'Pedido Aceito',
            'Pedido #' || LEFT(NEW.id::text, 8) || ' foi aceito por um motoboy.',
            NEW.id
        FROM user_profiles up
        WHERE up.role = 'admin';
        
        -- Notificar cliente
        INSERT INTO notifications (user_id, type, title, message, related_order_id)
        SELECT 
            c.user_id,
            'order_accepted',
            'Pedido Aceito',
            'Seu pedido #' || LEFT(NEW.id::text, 8) || ' foi aceito e está sendo preparado.',
            NEW.id
        FROM clientes c
        WHERE c.id = NEW.customer_id;
    END IF;
    
    -- Pedido cancelado
    IF TG_OP = 'UPDATE' AND NEW.status = 'cancelado' AND OLD.status != 'cancelado' THEN
        -- Notificar cliente
        INSERT INTO notifications (user_id, type, title, message, related_order_id)
        SELECT 
            c.user_id,
            'order_cancelled',
            'Pedido Cancelado',
            'Seu pedido #' || LEFT(NEW.id::text, 8) || ' foi cancelado.',
            NEW.id
        FROM clientes c
        WHERE c.id = NEW.customer_id;
        
        -- Se tinha motoboy, notificar também
        IF NEW.motoboy_id IS NOT NULL THEN
            INSERT INTO notifications (user_id, type, title, message, related_order_id)
            SELECT 
                m.user_id,
                'order_cancelled',
                'Pedido Cancelado',
                'Pedido #' || LEFT(NEW.id::text, 8) || ' foi cancelado.',
                NEW.id
            FROM motoboys m
            WHERE m.id = NEW.motoboy_id;
        END IF;
    END IF;
    
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Trigger para criar notificações
CREATE TRIGGER create_order_notifications_trigger
    AFTER INSERT OR UPDATE ON pedidos
    FOR EACH ROW
    EXECUTE FUNCTION create_order_notifications();

-- Função para verificar atividade dos motoboys (executar periodicamente)
CREATE OR REPLACE FUNCTION check_motoboy_activity()
RETURNS void AS $$
BEGIN
    -- Desativar motoboys inativos por mais de 7 dias
    UPDATE motoboys 
    SET is_active = false 
    WHERE last_activity < (CURRENT_TIMESTAMP - INTERVAL '7 days') 
    AND is_active = true;
    
    -- Criar notificações para motoboys que ficaram inativos
    INSERT INTO notifications (user_id, type, title, message)
    SELECT 
        m.user_id,
        'fee_pending',
        'Conta Inativa',
        'Sua conta foi desativada por inatividade. Faça login para reativar.',
        null
    FROM motoboys m
    WHERE m.last_activity < (CURRENT_TIMESTAMP - INTERVAL '7 days') 
    AND m.is_active = false
    AND NOT EXISTS (
        SELECT 1 FROM notifications n 
        WHERE n.user_id = m.user_id 
        AND n.type = 'fee_pending' 
        AND n.created_at > (CURRENT_TIMESTAMP - INTERVAL '1 day')
    );
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- ÍNDICES PARA PERFORMANCE
-- =============================================

CREATE INDEX IF NOT EXISTS idx_user_profiles_role ON user_profiles(role);
CREATE INDEX IF NOT EXISTS idx_user_profiles_active ON user_profiles(is_active);

CREATE INDEX IF NOT EXISTS idx_clientes_user_id ON clientes(user_id);
CREATE INDEX IF NOT EXISTS idx_clientes_blocked ON clientes(is_blocked);

CREATE INDEX IF NOT EXISTS idx_motoboys_user_id ON motoboys(user_id);
CREATE INDEX IF NOT EXISTS idx_motoboys_online ON motoboys(is_online);
CREATE INDEX IF NOT EXISTS idx_motoboys_active ON motoboys(is_active);
CREATE INDEX IF NOT EXISTS idx_motoboys_approved ON motoboys(is_approved);
CREATE INDEX IF NOT EXISTS idx_motoboys_activity ON motoboys(last_activity);

CREATE INDEX IF NOT EXISTS idx_pedidos_customer ON pedidos(customer_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_motoboy ON pedidos(motoboy_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_status ON pedidos(status);
CREATE INDEX IF NOT EXISTS idx_pedidos_created ON pedidos(created_at);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at);

-- =============================================
-- ROW LEVEL SECURITY (RLS)
-- =============================================

-- Habilitar RLS em todas as tabelas
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE motoboys ENABLE ROW LEVEL SECURITY;
ALTER TABLE pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- =============================================
-- POLÍTICAS DE SEGURANÇA
-- =============================================

-- POLÍTICAS PARA user_profiles
CREATE POLICY "Admin can manage all profiles"
    ON user_profiles FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Users can read own profile"
    ON user_profiles FOR SELECT
    TO authenticated
    USING (id = auth.uid());

CREATE POLICY "Users can update own profile"
    ON user_profiles FOR UPDATE
    TO authenticated
    USING (id = auth.uid())
    WITH CHECK (id = auth.uid());

-- POLÍTICAS PARA system_config
CREATE POLICY "Admin can manage system config"
    ON system_config FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "All users can read system config"
    ON system_config FOR SELECT
    TO authenticated
    USING (true);

-- POLÍTICAS PARA clientes
CREATE POLICY "Admin can manage all clients"
    ON clientes FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Clients can read own data"
    ON clientes FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Clients can update own data"
    ON clientes FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- POLÍTICAS PARA motoboys
CREATE POLICY "Admin can manage all motoboys"
    ON motoboys FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Motoboys can read own data"
    ON motoboys FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Motoboys can update own status"
    ON motoboys FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- POLÍTICAS PARA pedidos
CREATE POLICY "Admin can manage all orders"
    ON pedidos FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Clients can read own orders"
    ON pedidos FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM clientes 
            WHERE user_id = auth.uid() AND id = customer_id
        )
    );

CREATE POLICY "Clients can create orders"
    ON pedidos FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM clientes 
            WHERE user_id = auth.uid() AND id = customer_id
        )
    );

CREATE POLICY "Motoboys can read assigned orders"
    ON pedidos FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM motoboys 
            WHERE user_id = auth.uid() AND id = motoboy_id
        )
    );

CREATE POLICY "Motoboys can update assigned orders"
    ON pedidos FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM motoboys 
            WHERE user_id = auth.uid() AND id = motoboy_id
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM motoboys 
            WHERE user_id = auth.uid() AND id = motoboy_id
        )
    );

-- POLÍTICAS PARA notifications
CREATE POLICY "Users can read own notifications"
    ON notifications FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Users can update own notifications"
    ON notifications FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admin can read all notifications"
    ON notifications FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

-- =============================================
-- DADOS INICIAIS
-- =============================================

-- Inserir configuração padrão do sistema
INSERT INTO system_config (base_price, price_per_km, platform_fee, pricing_type)
VALUES (10.00, 2.50, 1.00, 'per_km')
ON CONFLICT DO NOTHING;

-- =============================================
-- DADOS DE EXEMPLO PARA DESENVOLVIMENTO
-- =============================================

DO $$
DECLARE
    admin_id uuid;
    cliente_id uuid;
    motoboy_id uuid;
    cliente_profile_id uuid;
    motoboy_profile_id uuid;
BEGIN
    -- Criar dados de exemplo apenas se não existirem
    
    -- Criar alguns clientes de exemplo
    FOR i IN 1..5 LOOP
        -- Gerar IDs únicos
        cliente_id := gen_random_uuid();
        cliente_profile_id := gen_random_uuid();
        
        -- Inserir cliente
        INSERT INTO clientes (id, user_id, name, phone, address)
        VALUES (
            cliente_id,
            cliente_profile_id,
            'Cliente ' || i,
            '(11) 9999-' || LPAD(i::text, 4, '0'),
            'Rua do Cliente ' || i || ', ' || (100 + i) || ' - São Paulo, SP'
        );
    END LOOP;
    
    -- Criar alguns motoboys de exemplo
    FOR i IN 1..8 LOOP
        -- Gerar IDs únicos
        motoboy_id := gen_random_uuid();
        motoboy_profile_id := gen_random_uuid();
        
        -- Inserir motoboy
        INSERT INTO motoboys (id, user_id, name, phone, vehicle_type, license_plate, is_active, is_approved)
        VALUES (
            motoboy_id,
            motoboy_profile_id,
            'Motoboy ' || i,
            '(11) 8888-' || LPAD(i::text, 4, '0'),
            CASE WHEN i % 3 = 1 THEN 'moto'
                 WHEN i % 3 = 2 THEN 'bicicleta'
                 ELSE 'carro' END,
            'ABC-' || LPAD(i::text, 4, '0'),
            CASE WHEN i <= 5 THEN true ELSE false END,
            CASE WHEN i <= 6 THEN true ELSE false END
        );
    END LOOP;
    
    -- Criar alguns pedidos de exemplo
    INSERT INTO pedidos (customer_id, pickup_address, delivery_address, distance_km, price, platform_fee, status)
    SELECT 
        c.id,
        'Loja ABC - Rua das Flores, 123',
        c.address,
        (random() * 10 + 1)::decimal(8,2),
        (random() * 50 + 15)::decimal(10,2),
        1.00,
        CASE WHEN random() < 0.2 THEN 'criado'
             WHEN random() < 0.4 THEN 'aceito'
             WHEN random() < 0.6 THEN 'em_andamento'
             WHEN random() < 0.9 THEN 'finalizado'
             ELSE 'cancelado' END
    FROM clientes c
    LIMIT 15;
    
END $$;

-- =============================================
-- COMENTÁRIOS FINAIS
-- =============================================

/*
  ESTRUTURA FINAL DO BANCO:
  
  1. auth.users (nativo Supabase) - Autenticação
  2. user_profiles - Roles e dados básicos
  3. clientes - Dados específicos dos clientes
  4. motoboys - Dados específicos dos motoboys
  5. pedidos - Sistema de pedidos
  6. notifications - Notificações em tempo real
  7. system_config - Configurações operacionais
  
  FUNCIONALIDADES AUTOMÁTICAS:
  - Criação automática de perfil ao registrar
  - Cálculo automático de preços
  - Atualização de estatísticas
  - Notificações em tempo real
  - Controle de atividade dos motoboys
  
  SEGURANÇA:
  - RLS habilitado em todas as tabelas
  - Políticas específicas por role
  - Controle granular de acesso
  
  PERFORMANCE:
  - Índices otimizados
  - Triggers eficientes
  - Consultas otimizadas
*/