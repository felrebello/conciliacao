import { useState, useEffect } from 'react';
import { FileUp, BarChart3, Settings as SettingsIcon, Database } from 'lucide-react';
import FileUpload from './components/FileUpload';
import Dashboard from './components/Dashboard';
import TransactionsTable from './components/TransactionsTable';
import ConfigPanel from './components/ConfigPanel';
import { supabase, Company, Transaction } from './lib/supabase';
import { ParsedTransaction } from './utils/fileParser';
import {
  reconcileCardTransactions,
  reconcilePixTransactions,
  ReconciliationRule
} from './utils/reconciliation';

type Tab = 'upload' | 'dashboard' | 'config' | 'setup';

function App() {
  const [activeTab, setActiveTab] = useState<Tab>('setup');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('todos');
  const [loading, setLoading] = useState(true);
  const [setupComplete, setSetupComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    checkSetup();
  }, []);

  useEffect(() => {
    if (selectedCompanyId) {
      loadTransactions();
    }
  }, [selectedCompanyId]);

  const checkSetup = async () => {
    try {
      const { data: companiesData, error: companiesError } = await supabase
        .from('companies')
        .select('*')
        .order('created_at', { ascending: true });

      if (companiesError) throw companiesError;

      if (companiesData && companiesData.length > 0) {
        setCompanies(companiesData);
        setSelectedCompanyId(companiesData[0].id);
        setSetupComplete(true);
        setActiveTab('upload');
        setError(null);
      } else {
        setSetupComplete(false);
        setActiveTab('setup');
        setError(null);
      }
    } catch (error: any) {
      console.error('Erro ao verificar setup:', error);
      setError(error.message || 'Erro inesperado ao conectar ao Firebase');
      setSetupComplete(false);
      setActiveTab('setup');
    } finally {
      setLoading(false);
    }
  };

  const createInitialSetup = async () => {
    try {
      const { data: newCompany, error } = await supabase
        .from('companies')
        .insert([{ name: 'Matriz' }])
        .select()
        .single();

      if (error) {
        console.error('Erro detalhado ao criar empresa:', error);

        let errorMessage = 'Erro ao criar empresa inicial.\n\n';
        errorMessage += `Código: ${error.code}\n`;
        errorMessage += `Mensagem: ${error.message}\n`;

        if (error.code === '42P01') {
          errorMessage += '\n⚠️ A tabela "companies" não existe!\n';
          errorMessage += 'Abra o arquivo debug-supabase.html no navegador e siga as instruções.';
        } else if (error.code === '42501') {
          errorMessage += '\n⚠️ Problema de permissão (RLS)!\n';
          errorMessage += 'As políticas de acesso precisam ser configuradas no Supabase.';
        } else {
          errorMessage += '\n💡 Dica: Abra debug-supabase.html para diagnosticar o problema.';
        }

        alert(errorMessage);
        setError(errorMessage);
        return;
      }

      setCompanies([newCompany]);
      setSelectedCompanyId(newCompany.id);
      setSetupComplete(true);
      setActiveTab('config');
      setError(null);
    } catch (error: any) {
      console.error('Erro ao criar setup:', error);
      const errorMsg = `Erro inesperado: ${error.message || error}`;
      alert(errorMsg);
      setError(errorMsg);
    }
  };

  const loadTransactions = async () => {
    if (!selectedCompanyId) return;

    try {
      let query = supabase
        .from('transactions')
        .select('*')
        .eq('company_id', selectedCompanyId);

      if (dateFilter) {
        query = query.eq('transaction_date', dateFilter);
      }

      if (statusFilter && statusFilter !== 'todos') {
        query = query.eq('reconciliation_status', statusFilter);
      }

      const { data, error } = await query.order('transaction_date', { ascending: false });

      if (error) throw error;

      if (data) {
        setTransactions(data);
      }
    } catch (error) {
      console.error('Erro ao carregar transações:', error);
    }
  };

  const handleFilesProcessed = async (
    parsedTransactions: ParsedTransaction[],
    files: any[]
  ) => {
    if (!selectedCompanyId) {
      alert('Selecione uma empresa primeiro');
      return;
    }

    try {
      for (const file of files) {
        const { data: batch, error: batchError } = await supabase
          .from('batches')
          .insert([{
            company_id: selectedCompanyId,
            filename: file.file.name,
            file_type: file.file.name.endsWith('.csv') ? 'CSV' : 'XLSX',
            source_type: file.sourceType,
            status: 'processing'
          }])
          .select()
          .single();

        if (batchError) throw batchError;

        const transactionsToInsert = parsedTransactions.map(pt => ({
          batch_id: batch.id,
          company_id: selectedCompanyId,
          transaction_date: pt.data,
          transaction_time: pt.hora,
          gross_value: pt.valor_bruto,
          fee_value: pt.taxa,
          net_value: pt.valor_liquido,
          payment_method: pt.forma,
          card_brand: pt.bandeira,
          nsu: pt.nsu,
          authorization_code: pt.autorizacao,
          operator_name: pt.operadora,
          cashier_id: pt.identificador_caixa,
          description: pt.descricao,
          txid: pt.txid,
          reconciliation_status: 'pendente'
        }));

        const { error: transError } = await supabase
          .from('transactions')
          .insert(transactionsToInsert);

        if (transError) throw transError;

        const { error: updateError } = await supabase
          .from('batches')
          .update({ status: 'completed' })
          .eq('id', batch.id);

        if (updateError) throw updateError;
      }

      await loadTransactions();
      performReconciliation();
      setActiveTab('dashboard');

      alert(`${parsedTransactions.length} transações importadas com sucesso!`);
    } catch (error) {
      console.error('Erro ao processar arquivos:', error);
      alert('Erro ao salvar transações no Supabase');
    }
  };

  const performReconciliation = async () => {
    const rule: ReconciliationRule = {
      dateWindowDays: 2,
      cashTolerancePercent: 2.0
    };

    const updatedTransactions = [...transactions];
    const updates: { id: string; data: Partial<Transaction> }[] = [];

    for (let i = 0; i < updatedTransactions.length; i++) {
      const transaction = updatedTransactions[i];

      if (transaction.reconciliation_status !== 'pendente') continue;

      let result;

      if (transaction.payment_method?.toLowerCase().includes('pix')) {
        result = reconcilePixTransactions(transaction, updatedTransactions, rule);
      } else if (
        transaction.payment_method?.toLowerCase().includes('credito') ||
        transaction.payment_method?.toLowerCase().includes('debito')
      ) {
        result = reconcileCardTransactions(transaction, updatedTransactions, rule);
      }

      if (result) {
        updatedTransactions[i] = {
          ...transaction,
          reconciliation_status: result.status,
          notes: result.notes
        };

        updates.push({
          id: transaction.id,
          data: {
            reconciliation_status: result.status,
            notes: result.notes
          }
        });
      }
    }

    if (updates.length > 0) {
      for (const update of updates) {
        await supabase
          .from('transactions')
          .update(update.data)
          .eq('id', update.id);
      }
    }

    setTransactions(updatedTransactions);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!setupComplete) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100 flex items-center justify-center p-4">
        <div className="max-w-2xl w-full bg-white rounded-2xl shadow-xl p-8">
          <div className="text-center mb-8">
            <Database className="h-16 w-16 text-blue-600 mx-auto mb-4" />
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Bem-vindo ao Sistema de Conciliação
            </h1>
            <p className="text-gray-600">
              Configure o sistema antes de começar
            </p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-6 mb-6">
              <h2 className="font-semibold text-red-900 mb-2">Erro de Conexão</h2>
              <p className="text-sm text-red-800 mb-4">{error}</p>
              <div className="text-xs text-red-700 space-y-1">
                <p>Possíveis causas:</p>
                <ul className="list-disc list-inside ml-2">
                  <li>Variáveis de ambiente do Supabase não configuradas</li>
                  <li>Projeto Supabase não inicializado</li>
                  <li>Regras RLS muito restritivas</li>
                </ul>
              </div>
              <button
                onClick={() => { setError(null); checkSetup(); }}
                className="mt-4 text-sm bg-red-100 text-red-800 px-4 py-2 rounded hover:bg-red-200 transition-colors"
              >
                Tentar Novamente
              </button>
            </div>
          )}

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 mb-6">
            <h2 className="font-semibold text-amber-900 mb-3">Instruções de Setup:</h2>
            <ol className="list-decimal list-inside space-y-2 text-sm text-amber-800">
              <li>O banco de dados Supabase já está configurado</li>
              <li>Clique no botão abaixo para criar a empresa inicial</li>
              <li>As tabelas serão criadas automaticamente</li>
            </ol>
          </div>

          <button
            onClick={createInitialSetup}
            className="w-full bg-blue-600 text-white py-4 rounded-lg font-semibold hover:bg-blue-700 transition-colors text-lg"
          >
            Inicializar Sistema
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <BarChart3 className="h-8 w-8 text-blue-600 mr-3" />
              <h1 className="text-xl font-bold text-gray-900">
                Conciliação Financeira
              </h1>
            </div>

            {companies.length > 1 && (
              <select
                value={selectedCompanyId}
                onChange={(e) => setSelectedCompanyId(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                {companies.map(company => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <nav className="flex space-x-4 mb-6">
          <TabButton
            icon={<FileUp className="h-5 w-5" />}
            label="Upload"
            active={activeTab === 'upload'}
            onClick={() => setActiveTab('upload')}
          />
          <TabButton
            icon={<BarChart3 className="h-5 w-5" />}
            label="Dashboard"
            active={activeTab === 'dashboard'}
            onClick={() => setActiveTab('dashboard')}
          />
          <TabButton
            icon={<SettingsIcon className="h-5 w-5" />}
            label="Configurações"
            active={activeTab === 'config'}
            onClick={() => setActiveTab('config')}
          />
        </nav>

        <div>
          {activeTab === 'upload' && (
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">
                Upload de Arquivos
              </h2>
              <FileUpload onFilesProcessed={handleFilesProcessed} />
            </div>
          )}

          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <Dashboard
                transactions={transactions}
                dateFilter={dateFilter}
                statusFilter={statusFilter}
              />

              <TransactionsTable
                transactions={transactions}
                dateFilter={dateFilter}
                statusFilter={statusFilter}
                onDateFilterChange={setDateFilter}
                onStatusFilterChange={setStatusFilter}
              />
            </div>
          )}

          {activeTab === 'config' && (
            <ConfigPanel companyId={selectedCompanyId} />
          )}
        </div>
      </div>
    </div>
  );
}

type TabButtonProps = {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
};

function TabButton({ icon, label, active, onClick }: TabButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
        active
          ? 'bg-blue-600 text-white'
          : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

export default App;
