import React, { useState } from 'react';
import { Search, Filter, Download } from 'lucide-react';
import { Transaction } from '../lib/supabase';
import { exportToCSV, exportToPDF } from '../utils/export';

type TransactionsTableProps = {
  transactions: Transaction[];
  dateFilter: string;
  statusFilter: string;
  onDateFilterChange: (date: string) => void;
  onStatusFilterChange: (status: string) => void;
};

export default function TransactionsTable({
  transactions,
  dateFilter,
  statusFilter,
  onDateFilterChange,
  onStatusFilterChange
}: TransactionsTableProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortField, setSortField] = useState<keyof Transaction>('transaction_date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const filteredTransactions = transactions.filter(t => {
    if (dateFilter && t.transaction_date !== dateFilter) return false;

    if (statusFilter && statusFilter !== 'todos' && t.reconciliation_status !== statusFilter) {
      return false;
    }

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        t.nsu?.toLowerCase().includes(term) ||
        t.authorization_code?.toLowerCase().includes(term) ||
        t.description?.toLowerCase().includes(term) ||
        t.operator_name?.toLowerCase().includes(term)
      );
    }

    return true;
  });

  const sortedTransactions = [...filteredTransactions].sort((a, b) => {
    const aVal = a[sortField];
    const bVal = b[sortField];

    if (aVal === null || aVal === undefined) return 1;
    if (bVal === null || bVal === undefined) return -1;

    if (typeof aVal === 'string' && typeof bVal === 'string') {
      return sortDirection === 'asc'
        ? aVal.localeCompare(bVal)
        : bVal.localeCompare(aVal);
    }

    if (typeof aVal === 'number' && typeof bVal === 'number') {
      return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
    }

    return 0;
  });

  const handleSort = (field: keyof Transaction) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const handleExportCSV = () => {
    const kpis = calculateKPIs(filteredTransactions);
    exportToCSV(sortedTransactions);
  };

  const handleExportPDF = () => {
    const kpis = calculateKPIs(filteredTransactions);
    exportToPDF(sortedTransactions, kpis);
  };

  const calculateKPIs = (txns: Transaction[]) => {
    const total = txns.length;
    const reconciled = txns.filter(t => t.reconciliation_status === 'conciliado').length;
    const totalValue = txns.reduce((sum, t) => sum + t.gross_value, 0);
    const divergentValue = txns.filter(t => t.reconciliation_status === 'divergente').reduce((sum, t) => sum + t.gross_value, 0);
    const totalFees = txns.reduce((sum, t) => sum + t.fee_value, 0);
    const averageFee = totalValue > 0 ? (totalFees / totalValue) * 100 : 0;

    return {
      totalTransactions: total,
      totalValue,
      reconciledPercent: total > 0 ? (reconciled / total) * 100 : 0,
      divergentValue,
      averageFee
    };
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex-1 flex gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por NSU, autorização, descrição..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => onDateFilterChange(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />

          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="todos">Todos Status</option>
            <option value="conciliado">Conciliado</option>
            <option value="pendente">Pendente</option>
            <option value="divergente">Divergente</option>
          </select>
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm font-medium"
          >
            <Download className="h-4 w-4" />
            CSV
          </button>
          <button
            onClick={handleExportPDF}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm font-medium"
          >
            <Download className="h-4 w-4" />
            PDF
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th
                  onClick={() => handleSort('transaction_date')}
                  className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                >
                  Data
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Forma
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Operadora
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  NSU/Auth
                </th>
                <th
                  onClick={() => handleSort('gross_value')}
                  className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                >
                  Valor Bruto
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Taxa
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Valor Líquido
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {sortedTransactions.map(t => (
                <tr key={t.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm text-gray-900">
                    {new Date(t.transaction_date).toLocaleDateString('pt-BR')}
                    {t.transaction_time && (
                      <span className="text-gray-500 text-xs ml-1">
                        {t.transaction_time.substring(0, 5)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-900">
                    <div>{t.payment_method || '-'}</div>
                    {t.card_brand && (
                      <div className="text-xs text-gray-500">{t.card_brand}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-900">
                    {t.operator_name || '-'}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-900">
                    {t.nsu && <div className="text-xs">NSU: {t.nsu}</div>}
                    {t.authorization_code && (
                      <div className="text-xs text-gray-500">Auth: {t.authorization_code}</div>
                    )}
                    {!t.nsu && !t.authorization_code && '-'}
                  </td>
                  <td className="px-4 py-3 text-sm text-right text-gray-900">
                    R$ {t.gross_value.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-sm text-right text-gray-900">
                    R$ {t.fee_value.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-sm text-right font-medium text-gray-900">
                    R$ {t.net_value.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <StatusBadge status={t.reconciliation_status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {sortedTransactions.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              Nenhuma transação encontrada
            </div>
          )}
        </div>
      </div>

      <div className="text-sm text-gray-500">
        Mostrando {sortedTransactions.length} de {transactions.length} transações
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles = {
    conciliado: 'bg-green-100 text-green-800',
    pendente: 'bg-amber-100 text-amber-800',
    divergente: 'bg-red-100 text-red-800'
  };

  const labels = {
    conciliado: 'Conciliado',
    pendente: 'Pendente',
    divergente: 'Divergente'
  };

  return (
    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${styles[status as keyof typeof styles] || 'bg-gray-100 text-gray-800'}`}>
      {labels[status as keyof typeof labels] || status}
    </span>
  );
}
