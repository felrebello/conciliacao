
// Firebase-backed shim that preserves the original import path './lib/supabase'
// so the rest of the app doesn't need to change imports.
//
// Replace Supabase functionality with Firestore/Auth/Storage equivalents.

import { initializeApp } from "firebase/app";
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp,
} from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";

// ---- Types (mirror the original project) ----
export type Company = {
  id: string;
  name: string;
  cnpj?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type OperatorConfig = {
  id: string;
  company_id: string;
  operator_name: string;
  card_brand?: string | null;
  payment_method: string;
  expected_fee_percent: number;
  settlement_days: number;
  created_at?: string;
};

export type Transaction = {
  id: string;
  company_id: string;
  batch_id: string;
  transaction_date: string; // ISO
  gross_value: number;
  fee_value: number;
  net_value: number;
  payment_method: string;
  card_brand?: string | null;
  nsu?: string | null;
  authorization?: string | null;
  operator?: string | null;
  description?: string | null;
  txid?: string | null;
  reconciliation_status: string; // "pendente" | "conciliado" | "divergente" | etc.
  notes?: string | null;
  created_at?: string;
};

export type ReconciliationConfig = {
  id: string;
  company_id: string;
  card_date_tolerance_days: number;
  pix_date_tolerance_days: number;
  cash_tolerance_percent: number;
  auto_reconcile: boolean;
  created_at?: string;
  updated_at?: string;
};

// ---- Firebase initialization (expects VITE_ vars in .env) ----
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Basic validation
for (const [k, v] of Object.entries(firebaseConfig)) {
  if (!v) {
    console.error("Missing Firebase env var:", k);
  }
}

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);

// ---- Collections ----
const COMPANIES = "companies";
const TRANSACTIONS = "transactions";
const OPERATOR_CONFIGS = "operator_configs";
const RECONCILIATION_CONFIGS = "reconciliation_configs";

// ---- Helper to add timestamps ----
const nowISO = () => new Date().toISOString();

// ---- API: Companies ----
export async function listCompanies(): Promise<Company[]> {
  const snap = await getDocs(collection(db, COMPANIES));
  return snap.docs.map(d => ({ id: d.id, ...(d.data() as any) }));
}

export async function getCompany(id: string): Promise<Company | null> {
  const ref = doc(db, COMPANIES, id);
  const s = await getDoc(ref);
  return s.exists() ? ({ id: s.id, ...(s.data() as any) } as Company) : null;
}

export async function upsertCompany(company: Partial<Company> & { id?: string }): Promise<string> {
  if (company.id) {
    const ref = doc(db, COMPANIES, company.id);
    await setDoc(ref, { ...company, updated_at: nowISO() }, { merge: true });
    return company.id;
  } else {
    const ref = await addDoc(collection(db, COMPANIES), { ...company, created_at: nowISO(), updated_at: nowISO() });
    return ref.id;
  }
}

export async function deleteCompany(id: string): Promise<void> {
  await deleteDoc(doc(db, COMPANIES, id));
}

// ---- API: Operator Configs ----
export async function listOperatorConfigs(companyId: string): Promise<OperatorConfig[]> {
  const q = query(collection(db, OPERATOR_CONFIGS), where("company_id", "==", companyId));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...(d.data() as any) }));
}

export async function upsertOperatorConfig(config: Partial<OperatorConfig> & { id?: string }): Promise<string> {
  if (config.id) {
    const ref = doc(db, OPERATOR_CONFIGS, config.id);
    await setDoc(ref, { ...config, created_at: config.created_at ?? nowISO() }, { merge: true });
    return config.id;
  } else {
    const ref = await addDoc(collection(db, OPERATOR_CONFIGS), { ...config, created_at: nowISO() });
    return ref.id;
  }
}

export async function deleteOperatorConfig(id: string): Promise<void> {
  await deleteDoc(doc(db, OPERATOR_CONFIGS, id));
}

// ---- API: Reconciliation Config ----
export async function getReconciliationConfig(companyId: string): Promise<ReconciliationConfig | null> {
  const q = query(collection(db, RECONCILIATION_CONFIGS), where("company_id", "==", companyId));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const d = snap.docs[0];
  return { id: d.id, ...(d.data() as any) } as ReconciliationConfig;
}

export async function upsertReconciliationConfig(config: Partial<ReconciliationConfig> & { id?: string }): Promise<string> {
  if (config.id) {
    const ref = doc(db, RECONCILIATION_CONFIGS, config.id);
    await setDoc(ref, { ...config, updated_at: nowISO() }, { merge: true });
    return config.id;
  } else {
    const ref = await addDoc(collection(db, RECONCILIATION_CONFIGS), { ...config, created_at: nowISO(), updated_at: nowISO() });
    return ref.id;
  }
}

// ---- API: Transactions ----
export async function listTransactions(params: {
  companyId: string;
  fromDate?: string;
  toDate?: string;
  status?: string; // "pendente" | "conciliado" | "divergente"
}): Promise<Transaction[]> {
  let qRef: any = query(collection(db, TRANSACTIONS), where("company_id", "==", params.companyId));
  // Optional filters (Firestore requires composite indexes for some combinations)
  // You may need to create indexes if filtering by multiple fields.
  if (params.status && params.status !== "todos") {
    qRef = query(qRef, where("reconciliation_status", "==", params.status));
  }
  // For date range, we store ISO strings "YYYY-MM-DD" or full ISO; here we assume full ISO
  if (params.fromDate) {
    qRef = query(qRef, where("transaction_date", ">=", params.fromDate));
  }
  if (params.toDate) {
    qRef = query(qRef, where("transaction_date", "<=", params.toDate));
  }
  // orderBy must match an indexed field; adjust as needed
  // Remove orderBy if an index is not available
  const snap = await getDocs(qRef);
  const items = snap.docs.map(d => ({ id: d.id, ...(d.data() as any) } as Transaction));
  // Client-side sort by date desc
  items.sort((a, b) => (a.transaction_date < b.transaction_date ? 1 : -1));
  return items;
}

export async function upsertTransaction(tx: Partial<Transaction> & { id?: string }): Promise<string> {
  if (tx.id) {
    const ref = doc(db, TRANSACTIONS, tx.id);
    await setDoc(ref, { ...tx, updated_at: nowISO() }, { merge: true });
    return tx.id;
  } else {
    const ref = await addDoc(collection(db, TRANSACTIONS), { ...tx, created_at: nowISO(), updated_at: nowISO() });
    return ref.id;
  }
}

export async function deleteTransaction(id: string): Promise<void> {
  await deleteDoc(doc(db, TRANSACTIONS, id));
}

// ---- Default export shape (for minimal changes) ----
export const supabase = {
  // These names let you do: import { supabase } and call our functions similarly
  // Adjust your existing calls to map onto these if needed.
  listCompanies,
  getCompany,
  upsertCompany,
  deleteCompany,
  listOperatorConfigs,
  upsertOperatorConfig,
  deleteOperatorConfig,
  getReconciliationConfig,
  upsertReconciliationConfig,
  listTransactions,
  upsertTransaction,
  deleteTransaction,
};

export default supabase;
