import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Log para debug (remover em produção)
console.log('Supabase URL:', supabaseUrl);
console.log('Supabase Key exists:', !!supabaseAnonKey);

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Variáveis de ambiente ausentes:', {
    hasUrl: !!supabaseUrl,
    hasKey: !!supabaseAnonKey
  });
  throw new Error('Variáveis de ambiente do Supabase não configuradas. Verifique VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Company = {
  id: string;
  name: string;
  created_at: string;
};

export type Batch = {
  id: string;
  company_id: string;
  filename: string;
  file_type: string;
  source_type: string;
  status: string;
  uploaded_at: string;
};

export type Transaction = {
  id: string;
  batch_id: string;
  company_id: string;
  transaction_date: string;
  transaction_time: string;
  gross_value: number;
  fee_value: number;
  net_value: number;
  payment_method: string;
  card_brand?: string;
  nsu?: string;
  authorization_code?: string;
  operator_name?: string;
  cashier_id?: string;
  description?: string;
  txid?: string;
  reconciliation_status: string;
  notes?: string;
};

export type ReconciliationConfig = {
  id: string;
  company_id: string;
  card_date_tolerance_days: number;
  pix_date_tolerance_days: number;
  cash_tolerance_percent: number;
  auto_reconcile: boolean;
  created_at: string;
  updated_at: string;
};
