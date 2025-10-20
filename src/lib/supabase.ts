
// Firebase-backed shim with a Supabase-like interface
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
  query as fsQuery,
  where,
} from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";

// ---- Types (mirror original) ----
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
  reconciliation_status: string;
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

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);

// Helpers
const nowISO = () => new Date().toISOString();
type Rows = Record<string, any>[];

function sortBy<T extends Record<string, any>>(arr: T[], field: string, ascending: boolean) {
  return arr.sort((a, b) => {
    if (a[field] === b[field]) return 0;
    if (a[field] == null) return 1;
    if (b[field] == null) return -1;
    if (a[field] < b[field]) return ascending ? -1 : 1;
    return ascending ? 1 : -1;
  });
}

// ---- Supabase-like Query Builder (subset) ----
class QueryBuilder {
  private _table: string;
  private _filters: { field: string; op: any; value: any }[] = [];
  private _order: { field: string; ascending: boolean } | null = null;

  constructor(table: string) {
    this._table = table;
  }

  // Only equality supported for now
  eq(field: string, value: any) {
    this._filters.push({ field, op: "==", value });
    return this;
  }

  order(field: string, opts?: { ascending?: boolean }) {
    this._order = { field, ascending: opts?.ascending !== false };
    return this;
  }

  async select(_columns = "*"): Promise<{ data: Rows | null; error: any }> {
    try {
      // Build Firestore query
      let q: any = fsQuery(collection(db, this._table));
      for (const f of this._filters) {
        q = fsQuery(q, where(f.field, f.op, f.value));
      }
      const snap = await getDocs(q);
      let rows: Rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));

      if (this._order) {
        rows = sortBy(rows, this._order.field, this._order.ascending);
      }

      return { data: rows, error: null };
    } catch (e) {
      console.error("select error", e);
      return { data: null, error: e };
    }
  }

  async single(): Promise<{ data: Record<string, any> | null; error: any }> {
    const res = await this.select("*");
    const first = res.data && res.data[0] ? res.data[0] : null;
    return { data: first, error: res.error };
  }

  async insert(payload: Rows | Record<string, any>): Promise<{ data: Rows | null; error: any }> {
    try {
      const rows = Array.isArray(payload) ? payload : [payload];
      const inserted: Rows = [];
      for (const row of rows) {
        const docRef = await addDoc(collection(db, this._table), {
          ...row,
          created_at: row.created_at ?? nowISO(),
          updated_at: row.updated_at ?? nowISO(),
        });
        inserted.push({ id: docRef.id, ...row });
      }
      return { data: inserted, error: null };
    } catch (e) {
      console.error("insert error", e);
      return { data: null, error: e };
    }
  }

  async update(payload: Record<string, any>): Promise<{ data: Rows | null; error: any }> {
    try {
      // We only support updating by id equality in filters OR when payload has id
      let ids: string[] = [];
      const idFilter = this._filters.find((f) => f.field === "id" && f.op === "==");
      if (idFilter) {
        ids = [String(idFilter.value)];
      } else if (payload.id) {
        ids = [String(payload.id)];
      } else {
        const sel = await this.select("*");
        ids = (sel.data ?? []).map((r: any) => r.id);
      }
      const updated: Rows = [];
      for (const id of ids) {
        const ref = doc(db, this._table, id);
        await setDoc(ref, { ...payload, updated_at: nowISO() }, { merge: true });
        const snap = await getDoc(ref);
        updated.push({ id, ...(snap.data() as any) });
      }
      return { data: updated, error: null };
    } catch (e) {
      console.error("update error", e);
      return { data: null, error: e };
    }
  }

  async delete(): Promise<{ data: Rows | null; error: any }> {
    try {
      const idFilter = this._filters.find((f) => f.field === "id" && f.op === "==");
      if (!idFilter) throw new Error("Delete requires eq('id', ...)");
      const id = String(idFilter.value);
      await deleteDoc(doc(db, this._table, id));
      return { data: [{ id }], error: null };
    } catch (e) {
      console.error("delete error", e);
      return { data: null, error: e };
    }
  }
}

// ---- High-level helpers (optional) ----
export async function listCompanies() {
  const { data } = await supabase.from("companies").select("*");
  return (data ?? []) as Company[];
}

export async function listTransactions(params: {
  companyId: string;
  fromDate?: string;
  toDate?: string;
  status?: string;
}) {
  let qb = supabase.from("transactions").eq("company_id", params.companyId);
  if (params.status && params.status !== "todos") qb = qb.eq("reconciliation_status", params.status);
  const res = await qb.select("*");
  let items = (res.data ?? []) as Transaction[];
  if (params.fromDate) items = items.filter((i) => i.transaction_date >= params.fromDate!);
  if (params.toDate) items = items.filter((i) => i.transaction_date <= params.toDate!);
  items.sort((a, b) => (a.transaction_date < b.transaction_date ? 1 : -1));
  return items;
}

// ---- Export supabase-like object ----
export const supabase = {
  from(table: string) {
    return new QueryBuilder(table);
  },
};

export default supabase;
