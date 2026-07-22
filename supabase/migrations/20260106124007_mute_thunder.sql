/*
  # Correção do Sistema de Autenticação

  ## Resumo
  Este arquivo corrige o sistema de autenticação e alinha com a estrutura do Supabase Auth.
  Remove a tabela users customizada e usa auth.users do Supabase.

  ## 1. Correções
  - Remove tabela users customizada
  - Cria tabela user_profiles para dados adicionais
  - Ajusta todas as foreign keys
  - Corrige triggers e funções
  - Mantém RLS funcionando corretamente

  ## 2. Estrutura Final
  - auth.users (nativa do Supabase)
  - user_profiles (dados adicionais como role)
  - clientes, motoboys, pedidos (ajustados)
  - Triggers para criar perfil automaticamente

  ## 3. Segurança
  - RLS mantido em todas as tabelas
  - Políticas ajustadas para usar auth.uid()
  - Admin identificado por role em user_profiles
*/

-- Remover tabela users customizada se existir
DROP TABLE IF EXISTS users CASCADE;

-- Criar tabela de perfis de usuário
CREATE TABLE IF NOT EXISTS user_profiles (
    id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('admin', 'motoboy', 'cliente')),
    is_active boolean DEFAULT true,
    last_login timestamptz,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

-- Recriar tabela de clientes com referência correta
DROP TABLE IF EXISTS clientes CASCADE;
CREATE TABLE IF NOT EXISTS clientes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    name text NOT NULL,
    phone text NOT NULL,
    address text NOT NULL,
    total_orders integer DEFAULT 0,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

-- Recriar tabela de motoboys com referência correta
DROP TABLE IF EXISTS motoboys CASCADE;
CREATE TABLE IF NOT EXISTS motoboys (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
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

-- Recriar tabela de pedidos
DROP TABLE IF EXISTS pedidos CASCADE;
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

-- Recriar tabela de notificações
DROP TABLE IF EXISTS notifications CASCADE;
CREATE TABLE IF NOT EXISTS notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    type text NOT NULL CHECK (type IN ('new_order', 'order_accepted', 'order_completed', 'fee_pending', 'order_cancelled')),
    title text NOT NULL,
    message text NOT NULL,
    is_read boolean DEFAULT false,
    created_at timestamptz DEFAULT now(),
    related_order_id uuid REFERENCES pedidos(id) ON DELETE CASCADE
);

-- Função para criar perfil automaticamente
CREATE OR REPLACE FUNCTION create_user_profile()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO user_profiles (id, role, created_at)
    VALUES (NEW.id, 'cliente', now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger para criar perfil automaticamente
DROP TRIGGER IF EXISTS create_user_profile_trigger ON auth.users;
CREATE TRIGGER create_user_profile_trigger
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION create_user_profile();

-- Triggers para updated_at
CREATE TRIGGER update_user_profiles_updated_at BEFORE UPDATE ON user_profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_clientes_updated_at BEFORE UPDATE ON clientes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_motoboys_updated_at BEFORE UPDATE ON motoboys
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_pedidos_updated_at BEFORE UPDATE ON pedidos
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Recriar função para atualizar estatísticas
CREATE OR REPLACE FUNCTION update_motoboy_stats()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'finalizado' AND (OLD.status IS NULL OR OLD.status != 'finalizado') THEN
        UPDATE motoboys 
        SET 
            total_deliveries = total_deliveries + 1,
            monthly_fee_total = monthly_fee_total + NEW.platform_fee
        WHERE id = NEW.motoboy_id;
        
        INSERT INTO notifications (type, title, message, related_order_id)
        VALUES (
            'order_completed',
            'Pedido Finalizado',
            'Pedido #' || LEFT(NEW.id::text, 8) || ' foi finalizado com sucesso.',
            NEW.id
        );
    END IF;
    
    IF NEW.status = 'finalizado' AND (OLD.status IS NULL OR OLD.status != 'finalizado') THEN
        UPDATE clientes 
        SET total_orders = total_orders + 1
        WHERE id = NEW.customer_id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_motoboy_stats_trigger
    AFTER UPDATE ON pedidos
    FOR EACH ROW
    EXECUTE FUNCTION update_motoboy_stats();

-- Recriar função para notificações
CREATE OR REPLACE FUNCTION create_order_notifications()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO notifications (type, title, message, related_order_id)
        VALUES (
            'new_order',
            'Novo Pedido Criado',
            'Novo pedido #' || LEFT(NEW.id::text, 8) || ' foi criado.',
            NEW.id
        );
    END IF;
    
    IF TG_OP = 'UPDATE' AND NEW.status = 'aceito' AND OLD.status = 'criado' THEN
        INSERT INTO notifications (type, title, message, related_order_id)
        VALUES (
            'order_accepted',
            'Pedido Aceito',
            'Pedido #' || LEFT(NEW.id::text, 8) || ' foi aceito por um motoboy.',
            NEW.id
        );
    END IF;
    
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

CREATE TRIGGER create_order_notifications_trigger
    AFTER INSERT OR UPDATE ON pedidos
    FOR EACH ROW
    EXECUTE FUNCTION create_order_notifications();

-- Índices
CREATE INDEX IF NOT EXISTS idx_user_profiles_role ON user_profiles(role);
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

-- RLS
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE motoboys ENABLE ROW LEVEL SECURITY;
ALTER TABLE pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_config ENABLE ROW LEVEL SECURITY;

-- Políticas para user_profiles
CREATE POLICY "Admin can manage all profiles"
    ON user_profiles
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Users can read own profile"
    ON user_profiles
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
            SELECT 1 FROM user_profiles 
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
            SELECT 1 FROM user_profiles 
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
            SELECT 1 FROM user_profiles 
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
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Admin can update notifications"
    ON notifications
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM user_profiles 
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
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

-- Criar usuário admin de exemplo
DO $$
DECLARE
    admin_user_id uuid;
BEGIN
    -- Inserir usuário admin no auth.users (simulado - na prática será criado via Supabase Auth)
    -- Este é apenas um exemplo de como o perfil será criado
    
    -- Criar alguns dados de exemplo
    INSERT INTO clientes (user_id, name, phone, address)
    SELECT 
        gen_random_uuid(),
        'Cliente ' || generate_series,
        '(11) 9999-' || LPAD(generate_series::text, 4, '0'),
        'Endereço do Cliente ' || generate_series || ', São Paulo'
    FROM generate_series(1, 5)
    ON CONFLICT DO NOTHING;
    
    INSERT INTO motoboys (user_id, name, phone, vehicle_type, license_plate, is_active)
    SELECT 
        gen_random_uuid(),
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