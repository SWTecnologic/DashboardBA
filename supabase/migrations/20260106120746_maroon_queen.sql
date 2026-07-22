/*
  # Sistema de Motoboy - Estrutura Completa do Banco de Dados

  ## Resumo
  Este arquivo cria toda a estrutura necessária para o sistema de gestão de motoboy,
  incluindo usuários, clientes, motoboys, pedidos, notificações e configurações.

  ## 1. Novas Tabelas
  - `users`: Usuários do sistema (admin, motoboy, cliente)
  - `clientes`: Perfil dos clientes
  - `motoboys`: Perfil dos motoboys
  - `pedidos`: Pedidos de entrega
  - `notifications`: Sistema de notificações
  - `system_config`: Configurações do sistema

  ## 2. Segurança
  - Row Level Security (RLS) habilitado em todas as tabelas
  - Políticas específicas para cada tipo de usuário
  - Admin tem acesso total
  - Motoboys e clientes têm acesso limitado aos próprios dados

  ## 3. Funcionalidades Automáticas
  - Triggers para cálculo automático de taxas
  - Triggers para criação de notificações
  - Índices para otimização de consultas

  ## 4. Regras de Negócio
  - Controle de atividade dos motoboys
  - Cálculo automático de taxas operacionais
  - Sistema de status dos pedidos
  - Notificações em tempo real
*/

-- Extensões necessárias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Função para atualizar updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 1. TABELA DE USUÁRIOS
CREATE TABLE IF NOT EXISTS users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text UNIQUE NOT NULL,
    role text NOT NULL CHECK (role IN ('admin', 'motoboy', 'cliente')),
    is_active boolean DEFAULT true,
    last_login timestamptz,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

-- 2. TABELA DE CLIENTES
CREATE TABLE IF NOT EXISTS clientes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES users(id) ON DELETE CASCADE,
    name text NOT NULL,
    phone text NOT NULL,
    address text NOT NULL,
    total_orders integer DEFAULT 0,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

-- 3. TABELA DE MOTOBOYS
CREATE TABLE IF NOT EXISTS motoboys (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES users(id) ON DELETE CASCADE,
    name text NOT NULL,
    phone text NOT NULL,
    vehicle_type text NOT NULL CHECK (vehicle_type IN ('moto', 'bicicleta', 'carro')),
    license_plate text NOT NULL,
    is_online boolean DEFAULT false,
    is_active boolean DEFAULT false,
    last_activity timestamptz DEFAULT now(),
    total_deliveries integer DEFAULT 0,
    monthly_fee_total decimal(10,2) DEFAULT 0.00,
    fee_status text DEFAULT 'pending' CHECK (fee_status IN ('pending', 'paid')),
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

-- 4. TABELA DE CONFIGURAÇÕES DO SISTEMA
CREATE TABLE IF NOT EXISTS system_config (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    base_price decimal(10,2) DEFAULT 10.00,
    price_per_km decimal(10,2) DEFAULT 2.50,
    platform_fee decimal(10,2) DEFAULT 1.00,
    pricing_type text DEFAULT 'per_km' CHECK (pricing_type IN ('fixed', 'per_km')),
    updated_at timestamptz DEFAULT now()
);

-- Inserir configuração padrão
INSERT INTO system_config (base_price, price_per_km, platform_fee, pricing_type)
VALUES (10.00, 2.50, 1.00, 'per_km')
ON CONFLICT DO NOTHING;

-- 5. TABELA DE PEDIDOS
CREATE TABLE IF NOT EXISTS pedidos (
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

-- 6. TABELA DE NOTIFICAÇÕES
CREATE TABLE IF NOT EXISTS notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    type text NOT NULL CHECK (type IN ('new_order', 'order_accepted', 'order_completed', 'fee_pending', 'order_cancelled')),
    title text NOT NULL,
    message text NOT NULL,
    is_read boolean DEFAULT false,
    created_at timestamptz DEFAULT now(),
    related_order_id uuid REFERENCES pedidos(id) ON DELETE CASCADE
);

-- TRIGGERS PARA ATUALIZAR updated_at
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_clientes_updated_at BEFORE UPDATE ON clientes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_motoboys_updated_at BEFORE UPDATE ON motoboys
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_pedidos_updated_at BEFORE UPDATE ON pedidos
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_system_config_updated_at BEFORE UPDATE ON system_config
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- FUNÇÃO PARA CALCULAR PREÇO DO PEDIDO
CREATE OR REPLACE FUNCTION calculate_order_price(distance decimal, config_id uuid DEFAULT NULL)
RETURNS TABLE(calculated_price decimal, calculated_fee decimal) AS $$
DECLARE
    config_row system_config%ROWTYPE;
BEGIN
    -- Buscar configuração atual
    SELECT * INTO config_row FROM system_config 
    ORDER BY updated_at DESC LIMIT 1;
    
    IF config_row.pricing_type = 'fixed' THEN
        calculated_price := config_row.base_price;
    ELSE
        calculated_price := config_row.base_price + (distance * config_row.price_per_km);
    END IF;
    
    calculated_fee := config_row.platform_fee;
    
    RETURN NEXT;
END;
$$ LANGUAGE plpgsql;

-- FUNÇÃO PARA ATUALIZAR ESTATÍSTICAS DO MOTOBOY
CREATE OR REPLACE FUNCTION update_motoboy_stats()
RETURNS TRIGGER AS $$
BEGIN
    -- Atualizar total de entregas quando pedido é finalizado
    IF NEW.status = 'finalizado' AND (OLD.status IS NULL OR OLD.status != 'finalizado') THEN
        UPDATE motoboys 
        SET 
            total_deliveries = total_deliveries + 1,
            monthly_fee_total = monthly_fee_total + NEW.platform_fee
        WHERE id = NEW.motoboy_id;
        
        -- Criar notificação de pedido finalizado
        INSERT INTO notifications (type, title, message, related_order_id)
        VALUES (
            'order_completed',
            'Pedido Finalizado',
            'Pedido #' || LEFT(NEW.id::text, 8) || ' foi finalizado com sucesso.',
            NEW.id
        );
    END IF;
    
    -- Atualizar contagem de pedidos do cliente
    IF NEW.status = 'finalizado' AND (OLD.status IS NULL OR OLD.status != 'finalizado') THEN
        UPDATE clientes 
        SET total_orders = total_orders + 1
        WHERE id = NEW.customer_id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- TRIGGER PARA ATUALIZAR ESTATÍSTICAS
CREATE TRIGGER update_motoboy_stats_trigger
    AFTER UPDATE ON pedidos
    FOR EACH ROW
    EXECUTE FUNCTION update_motoboy_stats();

-- FUNÇÃO PARA CRIAR NOTIFICAÇÕES AUTOMÁTICAS
CREATE OR REPLACE FUNCTION create_order_notifications()
RETURNS TRIGGER AS $$
BEGIN
    -- Notificação para novo pedido
    IF TG_OP = 'INSERT' THEN
        INSERT INTO notifications (type, title, message, related_order_id)
        VALUES (
            'new_order',
            'Novo Pedido Criado',
            'Novo pedido #' || LEFT(NEW.id::text, 8) || ' foi criado.',
            NEW.id
        );
    END IF;
    
    -- Notificação quando pedido é aceito
    IF TG_OP = 'UPDATE' AND NEW.status = 'aceito' AND OLD.status = 'criado' THEN
        INSERT INTO notifications (type, title, message, related_order_id)
        VALUES (
            'order_accepted',
            'Pedido Aceito',
            'Pedido #' || LEFT(NEW.id::text, 8) || ' foi aceito por um motoboy.',
            NEW.id
        );
    END IF;
    
    -- Notificação quando pedido é cancelado
    IF TG_OP = 'UPDATE' AND NEW.status = 'cancelado' AND OLD.status != 'cancelado' THEN
        INSERT INTO notifications (type, title, message, related_order_id)
        VALUES (
            'order_cancelled',
            'Pedido Cancelado',
            'Pedido #' || LEFT(NEW.id::text, 8) || ' foi cancelado.',
            NEW.id
        );
    END IF;
    
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- TRIGGER PARA CRIAR NOTIFICAÇÕES
CREATE TRIGGER create_order_notifications_trigger
    AFTER INSERT OR UPDATE ON pedidos
    FOR EACH ROW
    EXECUTE FUNCTION create_order_notifications();

-- FUNÇÃO PARA VERIFICAR ATIVIDADE DOS MOTOBOYS
CREATE OR REPLACE FUNCTION check_motoboy_activity()
RETURNS void AS $$
BEGIN
    -- Desativar motoboys inativos por mais de 7 dias
    UPDATE motoboys 
    SET is_active = false 
    WHERE last_activity < (CURRENT_TIMESTAMP - INTERVAL '7 days') 
    AND is_active = true;
END;
$$ LANGUAGE plpgsql;

-- ÍNDICES PARA OTIMIZAÇÃO
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_clientes_user_id ON clientes(user_id);
CREATE INDEX IF NOT EXISTS idx_motoboys_user_id ON motoboys(user_id);
CREATE INDEX IF NOT EXISTS idx_motoboys_is_online ON motoboys(is_online);
CREATE INDEX IF NOT EXISTS idx_motoboys_is_active ON motoboys(is_active);
CREATE INDEX IF NOT EXISTS idx_pedidos_customer_id ON pedidos(customer_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_motoboy_id ON pedidos(motoboy_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_status ON pedidos(status);
CREATE INDEX IF NOT EXISTS idx_pedidos_created_at ON pedidos(created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at);

-- HABILITAR ROW LEVEL SECURITY
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE motoboys ENABLE ROW LEVEL SECURITY;
ALTER TABLE pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_config ENABLE ROW LEVEL SECURITY;

-- POLÍTICAS DE SEGURANÇA

-- Políticas para users
CREATE POLICY "Admin can manage all users"
    ON users
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM users 
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Users can read own data"
    ON users
    FOR SELECT
    TO authenticated
    USING (id = auth.uid());

-- Políticas para clientes
CREATE POLICY "Admin can manage all clients"
    ON clientes
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM users 
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Clients can read own data"
    ON clientes
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

-- Políticas para motoboys
CREATE POLICY "Admin can manage all motoboys"
    ON motoboys
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM users 
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Motoboys can read own data"
    ON motoboys
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Motoboys can update own status"
    ON motoboys
    FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- Políticas para pedidos
CREATE POLICY "Admin can manage all orders"
    ON pedidos
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM users 
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Clients can read own orders"
    ON pedidos
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM clientes 
            WHERE user_id = auth.uid() AND id = customer_id
        )
    );

CREATE POLICY "Motoboys can read assigned orders"
    ON pedidos
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM motoboys 
            WHERE user_id = auth.uid() AND id = motoboy_id
        )
    );

-- Políticas para notificações
CREATE POLICY "Admin can read all notifications"
    ON notifications
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM users 
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Admin can update notifications"
    ON notifications
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM users 
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

-- Políticas para configurações do sistema
CREATE POLICY "Admin can manage system config"
    ON system_config
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM users 
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

-- DADOS DE EXEMPLO PARA DESENVOLVIMENTO
DO $$
BEGIN
    -- Criar usuário admin de exemplo
    INSERT INTO users (id, email, role, is_active)
    VALUES (
        gen_random_uuid(),
        'admin@motoboy.com',
        'admin',
        true
    ) ON CONFLICT (email) DO NOTHING;
    
    -- Criar alguns clientes de exemplo
    INSERT INTO clientes (user_id, name, phone, address)
    SELECT 
        (SELECT id FROM users WHERE email = 'admin@motoboy.com' LIMIT 1),
        'Cliente ' || generate_series,
        '(11) 9999-' || LPAD(generate_series::text, 4, '0'),
        'Endereço do Cliente ' || generate_series || ', São Paulo'
    FROM generate_series(1, 5)
    ON CONFLICT DO NOTHING;
    
    -- Criar alguns motoboys de exemplo
    INSERT INTO motoboys (user_id, name, phone, vehicle_type, license_plate, is_active)
    SELECT 
        (SELECT id FROM users WHERE email = 'admin@motoboy.com' LIMIT 1),
        'Motoboy ' || generate_series,
        '(11) 8888-' || LPAD(generate_series::text, 4, '0'),
        CASE WHEN generate_series % 3 = 1 THEN 'moto'
             WHEN generate_series % 3 = 2 THEN 'bicicleta'
             ELSE 'carro' END,
        'ABC-' || LPAD(generate_series::text, 4, '0'),
        true
    FROM generate_series(1, 8)
    ON CONFLICT DO NOTHING;
    
END $$;