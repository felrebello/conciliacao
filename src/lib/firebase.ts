import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  doc, 
  getDocs, 
  getDoc,
  addDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  orderBy, 
  Timestamp,
  QueryConstraint
} from 'firebase/firestore';

// Configuração do Firebase - substitua com suas credenciais
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

// TEMPORÁRIO - para debug
console.log('🔥 Firebase Config:', {
  apiKey: firebaseConfig.apiKey?.slice(0, 10) + '...',
  authDomain: firebaseConfig.authDomain,
  projectId: firebaseConfig.projectId,
  storageBucket: firebaseConfig.storageBucket,
  messagingSenderId: firebaseConfig.messagingSenderId,
  appId: firebaseConfig.appId?.slice(0, 15) + '...'
});

// Inicializar Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// Tipos TypeScript (mantidos do código original)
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

export type OperatorConfig = {
  id: string;
  company_id: string;
  operator_name: string;
  card_brand?: string;
  payment_method: string;
  expected_fee_percent: number;
  settlement_days: number;
  created_at: string;
};

// Funções utilitárias para Firestore
export const firestoreService = {
  // Companies
  async getAllCompanies(): Promise<Company[]> {
    const companiesRef = collection(db, 'companies');
    const q = query(companiesRef, orderBy('created_at', 'asc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Company[];
  },

  async createCompany(name: string): Promise<Company> {
    const companiesRef = collection(db, 'companies');
    const newCompany = {
      name,
      created_at: new Date().toISOString()
    };
    const docRef = await addDoc(companiesRef, newCompany);
    return {
      id: docRef.id,
      ...newCompany
    };
  },

  // Transactions
  async getTransactions(
    companyId: string, 
    dateFilter?: string, 
    statusFilter?: string
  ): Promise<Transaction[]> {
    const transactionsRef = collection(db, 'transactions');
    const constraints: QueryConstraint[] = [
      where('company_id', '==', companyId)
    ];

    if (dateFilter) {
      constraints.push(where('transaction_date', '==', dateFilter));
    }

    if (statusFilter && statusFilter !== 'todos') {
      constraints.push(where('reconciliation_status', '==', statusFilter));
    }

    constraints.push(orderBy('transaction_date', 'desc'));

    const q = query(transactionsRef, ...constraints);
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Transaction[];
  },

  async createTransaction(transaction: Omit<Transaction, 'id'>): Promise<string> {
    const transactionsRef = collection(db, 'transactions');
    const docRef = await addDoc(transactionsRef, transaction);
    return docRef.id;
  },

  async updateTransaction(id: string, data: Partial<Transaction>): Promise<void> {
    const transactionRef = doc(db, 'transactions', id);
    await updateDoc(transactionRef, data);
  },

  // Batches
  async createBatch(batch: Omit<Batch, 'id'>): Promise<Batch> {
    const batchesRef = collection(db, 'batches');
    const docRef = await addDoc(batchesRef, batch);
    return {
      id: docRef.id,
      ...batch
    };
  },

  async updateBatch(id: string, data: Partial<Batch>): Promise<void> {
    const batchRef = doc(db, 'batches', id);
    await updateDoc(batchRef, data);
  },

  // Reconciliation Config
  async getReconciliationConfig(companyId: string): Promise<ReconciliationConfig | null> {
    const configRef = collection(db, 'reconciliation_configs');
    const q = query(configRef, where('company_id', '==', companyId));
    const snapshot = await getDocs(q);
    
    if (snapshot.empty) return null;
    
    const doc = snapshot.docs[0];
    return {
      id: doc.id,
      ...doc.data()
    } as ReconciliationConfig;
  },

  async createReconciliationConfig(
    config: Omit<ReconciliationConfig, 'id'>
  ): Promise<ReconciliationConfig> {
    const configRef = collection(db, 'reconciliation_configs');
    const docRef = await addDoc(configRef, config);
    return {
      id: docRef.id,
      ...config
    };
  },

  async updateReconciliationConfig(
    id: string, 
    data: Partial<ReconciliationConfig>
  ): Promise<void> {
    const configRef = doc(db, 'reconciliation_configs', id);
    await updateDoc(configRef, data);
  },

  // Operator Configs
  async getOperatorConfigs(companyId: string): Promise<OperatorConfig[]> {
    const configRef = collection(db, 'operator_configs');
    const q = query(configRef, where('company_id', '==', companyId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as OperatorConfig[];
  },

  async createOperatorConfig(
    config: Omit<OperatorConfig, 'id'>
  ): Promise<OperatorConfig> {
    const configRef = collection(db, 'operator_configs');
    const docRef = await addDoc(configRef, config);
    return {
      id: docRef.id,
      ...config
    };
  },

  async deleteOperatorConfig(id: string): Promise<void> {
    const configRef = doc(db, 'operator_configs', id);
    await deleteDoc(configRef);
  }
};