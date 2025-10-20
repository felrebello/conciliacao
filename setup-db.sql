-- =====================================================================
-- SISTEMA DE RECONCILIAÇÃO BANCÁRIA
-- =====================================================================
-- INSTRUÇÕES:
-- 1. Acesse: https://supabase.com/dashboard/project/lqzdlvpxxzuufxxshvdq/sql/new
-- 2. Cole TODO este arquivo SQL no editor
-- 3. Clique em "RUN" para executar
-- 4. Aguarde a mensagem de sucesso
-- 5. Volte para a aplicação e clique em "Inicializar Sistema"
-- =====================================================================

-- Criação das tabelas
CREATE TABLE IF NOT EXISTS companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS operator_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES companies(id) ON DELETE CASCADE,
  operator_name text NOT NULL,
  card_brand text,
  payment_method text NOT NULL,
  expected_fee_percent numeric(5,2) DEFAULT 0,
  settlement_days integer DEFAULT 1,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reconciliation_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES companies(id) ON DELETE CASCADE,
  cash_tolerance_percent numeric(5,2) DEFAULT 2.0,
  date_window_days integer DEFAULT 2,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Tabela batches (para compatibilidade com o código)
CREATE TABLE IF NOT EXISTS batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES companies(id) ON DELETE CASCADE,
  filename text NOT NULL,
  file_type text NOT NULL,
  source_type text NOT NULL,
  uploaded_at timestamptz DEFAULT now(),
  status text DEFAULT 'processing'
);

CREATE TABLE IF NOT EXISTS transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid REFERENCES batches(id) ON DELETE CASCADE,
  company_id uuid REFERENCES companies(id) ON DELETE CASCADE,
  transaction_date date NOT NULL,
  transaction_time time,
  gross_value numeric(12,2) DEFAULT 0,
  fee_value numeric(12,2) DEFAULT 0,
  net_value numeric(12,2) DEFAULT 0,
  payment_method text,
  card_brand text,
  nsu text,
  authorization_code text,
  operator_name text,
  cashier_id text,
  description text,
  txid text,
  reconciliation_status text DEFAULT 'pendente',
  notes text,
  created_at timestamptz DEFAULT now()
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_transactions_nsu ON transactions(nsu);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(reconciliation_status);
CREATE INDEX IF NOT EXISTS idx_transactions_company ON transactions(company_id);
CREATE INDEX IF NOT EXISTS idx_transactions_batch ON transactions(batch_id);

-- Habilitar RLS (Row Level Security)
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE operator_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE reconciliation_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;

-- Remover políticas antigas se existirem
DROP POLICY IF EXISTS "Allow anonymous read on companies" ON companies;
DROP POLICY IF EXISTS "Allow anonymous insert on companies" ON companies;
DROP POLICY IF EXISTS "Allow anonymous update on companies" ON companies;
DROP POLICY IF EXISTS "Allow anonymous delete on companies" ON companies;

DROP POLICY IF EXISTS "Allow anonymous read on operator_configs" ON operator_configs;
DROP POLICY IF EXISTS "Allow anonymous insert on operator_configs" ON operator_configs;
DROP POLICY IF EXISTS "Allow anonymous update on operator_configs" ON operator_configs;
DROP POLICY IF EXISTS "Allow anonymous delete on operator_configs" ON operator_configs;

DROP POLICY IF EXISTS "Allow anonymous read on reconciliation_configs" ON reconciliation_configs;
DROP POLICY IF EXISTS "Allow anonymous insert on reconciliation_configs" ON reconciliation_configs;
DROP POLICY IF EXISTS "Allow anonymous update on reconciliation_configs" ON reconciliation_configs;
DROP POLICY IF EXISTS "Allow anonymous delete on reconciliation_configs" ON reconciliation_configs;

DROP POLICY IF EXISTS "Allow anonymous read on batches" ON batches;
DROP POLICY IF EXISTS "Allow anonymous insert on batches" ON batches;
DROP POLICY IF EXISTS "Allow anonymous update on batches" ON batches;
DROP POLICY IF EXISTS "Allow anonymous delete on batches" ON batches;

DROP POLICY IF EXISTS "Allow anonymous read on transactions" ON transactions;
DROP POLICY IF EXISTS "Allow anonymous insert on transactions" ON transactions;
DROP POLICY IF EXISTS "Allow anonymous update on transactions" ON transactions;
DROP POLICY IF EXISTS "Allow anonymous delete on transactions" ON transactions;

-- Políticas RLS para acesso anônimo
-- IMPORTANTE: Políticas permissivas para desenvolvimento/uso interno
-- Em produção com autenticação, substituir por políticas baseadas em auth.uid()

-- Políticas para companies
CREATE POLICY "Allow anonymous read on companies"
  ON companies FOR SELECT TO anon USING (true);
CREATE POLICY "Allow anonymous insert on companies"
  ON companies FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Allow anonymous update on companies"
  ON companies FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow anonymous delete on companies"
  ON companies FOR DELETE TO anon USING (true);

-- Políticas para operator_configs
CREATE POLICY "Allow anonymous read on operator_configs"
  ON operator_configs FOR SELECT TO anon USING (true);
CREATE POLICY "Allow anonymous insert on operator_configs"
  ON operator_configs FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Allow anonymous update on operator_configs"
  ON operator_configs FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow anonymous delete on operator_configs"
  ON operator_configs FOR DELETE TO anon USING (true);

-- Políticas para reconciliation_configs
CREATE POLICY "Allow anonymous read on reconciliation_configs"
  ON reconciliation_configs FOR SELECT TO anon USING (true);
CREATE POLICY "Allow anonymous insert on reconciliation_configs"
  ON reconciliation_configs FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Allow anonymous update on reconciliation_configs"
  ON reconciliation_configs FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow anonymous delete on reconciliation_configs"
  ON reconciliation_configs FOR DELETE TO anon USING (true);

-- Políticas para batches
CREATE POLICY "Allow anonymous read on batches"
  ON batches FOR SELECT TO anon USING (true);
CREATE POLICY "Allow anonymous insert on batches"
  ON batches FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Allow anonymous update on batches"
  ON batches FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow anonymous delete on batches"
  ON batches FOR DELETE TO anon USING (true);

-- Políticas para transactions
CREATE POLICY "Allow anonymous read on transactions"
  ON transactions FOR SELECT TO anon USING (true);
CREATE POLICY "Allow anonymous insert on transactions"
  ON transactions FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Allow anonymous update on transactions"
  ON transactions FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Allow anonymous delete on transactions"
  ON transactions FOR DELETE TO anon USING (true);
