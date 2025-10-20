import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  addDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp,
} from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { getStorage } from 'firebase/storage';

// ==================== TIPOS ====================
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

// ==================== CONFIGURAÇÃO ====================
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Validação
Object.entries(firebaseConfig).forEach(([key, value]) => {
  if (!value) {
    console.error(`❌ Variável Firebase ausente: ${key}`);
  }
});

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);

console.log('✅ Firebase inicializado com sucesso!');

// ==================== HELPER ====================
const nowISO = () => new Date().toISOString();

// ==================== QUERY BUILDER ====================
class FirestoreQueryBuilder {
  private tableName: string;
  private constraints: any[] = [];
  private orderConstraint: { field: string; dir: 'asc' | 'desc' } | null = null;
  private shouldSelect: boolean = false;

  constructor(tableName: string) {
    this.tableName = tableName;
  }

  eq(field: string, value: any) {
    this.constraints.push(where(field, '==', value));
    return this;
  }

  select(columns = '*') {
    this.shouldSelect = true;
    // Retorna um PromiseLike que pode ser awaited
    return {
      order: (field: string, options?: { ascending?: boolean }) => {
        this.orderConstraint = {
          field,
          dir: options?.ascending === false ? 'desc' : 'asc',
        };
        return this.executeSelect();
      },
      then: (resolve: any, reject: any) => {
        return this.executeSelect().then(resolve, reject);
      },
      catch: (reject: any) => {
        return this.executeSelect().catch(reject);
      }
    };
  }

  private async executeSelect(): Promise<{ data: any[] | null; error: any }> {
    try {
      const collectionRef = collection(db, this.tableName);
      let q = query(collectionRef, ...this.constraints);

      if (this.orderConstraint) {
        q = query(q, orderBy(this.orderConstraint.field, this.orderConstraint.dir));
      }

      const snapshot = await getDocs(q);
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      return { data, error: null };
    } catch (error: any) {
      console.error('Erro no select:', error);
      return { data: null, error };
    }
  }

  insert(payload: any | any[]) {
    const items = Array.isArray(payload) ? payload : [payload];
    
    const executeInsert = async () => {
      const collectionRef = collection(db, this.tableName);
      const results = [];

      try {
        for (const item of items) {
          const docData = {
            ...item,
            created_at: item.created_at || nowISO(),
            updated_at: nowISO(),
          };
          const docRef = await addDoc(collectionRef, docData);
          results.push({ id: docRef.id, ...docData });
        }

        return { data: results, error: null };
      } catch (error: any) {
        console.error('Erro no insert:', error);
        return { data: null, error };
      }
    };

    return {
      select: (columns = '*') => {
        return {
          single: async () => {
            const result = await executeInsert();
            return {
              data: result.data && result.data[0] ? result.data[0] : null,
              error: result.error,
            };
          },
          then: async (resolve: any, reject: any) => {
            try {
              const result = await executeInsert();
              resolve(result);
            } catch (error) {
              reject(error);
            }
          },
        };
      },
      then: async (resolve: any, reject: any) => {
        try {
          const result = await executeInsert();
          resolve(result);
        } catch (error) {
          reject(error);
        }
      },
    };
  }

  update(payload: any) {
    return {
      eq: (field: string, value: any) => {
        this.constraints.push(where(field, '==', value));
        return this.executeUpdate(payload);
      },
      then: (resolve: any, reject: any) => {
        return this.executeUpdate(payload).then(resolve, reject);
      },
    };
  }

  private async executeUpdate(payload: any): Promise<{ data: any[] | null; error: any }> {
    try {
      // Busca pelo constraint de ID
      let docId: string | null = null;

      for (const constraint of this.constraints) {
        if (constraint._queryConstraints?.[0]?.field?.segments?.[0] === 'id') {
          docId = constraint._queryConstraints[0].value;
          break;
        }
      }

      if (!docId) {
        throw new Error('ID não encontrado para update');
      }

      const docRef = doc(db, this.tableName, docId);
      const updateData = {
        ...payload,
        updated_at: nowISO(),
      };

      await setDoc(docRef, updateData, { merge: true });

      const updatedDoc = await getDoc(docRef);
      return {
        data: [{ id: updatedDoc.id, ...updatedDoc.data() }],
        error: null,
      };
    } catch (error: any) {
      console.error('Erro no update:', error);
      return { data: null, error };
    }
  }

  delete() {
    return {
      eq: (field: string, value: any) => {
        this.constraints.push(where(field, '==', value));
        return this.executeDelete();
      },
      then: (resolve: any, reject: any) => {
        return this.executeDelete().then(resolve, reject);
      },
    };
  }

  private async executeDelete(): Promise<{ data: any[] | null; error: any }> {
    try {
      let docId: string | null = null;

      for (const constraint of this.constraints) {
        if (constraint._queryConstraints?.[0]?.field?.segments?.[0] === 'id') {
          docId = constraint._queryConstraints[0].value;
          break;
        }
      }

      if (!docId) {
        throw new Error('ID não encontrado para delete');
      }

      const docRef = doc(db, this.tableName, docId);
      await deleteDoc(docRef);

      return { data: [{ id: docId }], error: null };
    } catch (error: any) {
      console.error('Erro no delete:', error);
      return { data: null, error };
    }
  }
}

// ==================== SUPABASE INTERFACE ====================
export const supabase = {
  from(tableName: string) {
    return new FirestoreQueryBuilder(tableName);
  },
};

export default supabase;