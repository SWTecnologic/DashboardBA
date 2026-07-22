/*
  # Adicionar Suporte a Push Notifications

  ## Resumo
  Adiciona campos expo_push_token nas tabelas clientes e motoboys
  para suporte a notificações push via Expo.

  ## 1. Alterações
  - Adiciona campo expo_push_token em clientes
  - Adiciona campo expo_push_token em motoboys
  - Campos opcionais para tokens de push notification

  ## 2. Funcionalidade
  - Permite armazenar tokens do Expo para envio de push notifications
  - Admin pode enviar notificações direcionadas
*/

-- Adicionar campo expo_push_token na tabela clientes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'clientes' AND column_name = 'expo_push_token'
  ) THEN
    ALTER TABLE clientes ADD COLUMN expo_push_token text;
  END IF;
END $$;

-- Adicionar campo expo_push_token na tabela motoboys
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'motoboys' AND column_name = 'expo_push_token'
  ) THEN
    ALTER TABLE motoboys ADD COLUMN expo_push_token text;
  END IF;
END $$;

-- Adicionar alguns tokens de exemplo para desenvolvimento
UPDATE clientes SET expo_push_token = 'ExponentPushToken[cliente_' || id || ']' WHERE expo_push_token IS NULL;
UPDATE motoboys SET expo_push_token = 'ExponentPushToken[motoboy_' || id || ']' WHERE expo_push_token IS NULL;