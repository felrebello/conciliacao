import React, { useMemo } from 'react';
import { TrendingUp, DollarSign, AlertCircle, Percent } from 'lucide-react';
import { Transaction } from '../lib/supabase';

type DashboardProps = {
  transactions: Transaction[];
  dateFilter: string;
  statusFilter: string;
};

export default function Dashboard({ transactions, dateFilter, statusFilter }: DashboardProps) {
  const kpis = useMemo(() => {
    let filteredTransactions = transactions;

    if (dateFilter) {
      filteredTransactions = filteredTransactions.filter(
        t => t.transaction_date === dateFilter
      );
    }

    if (statusFilter && statusFilter !== 'todos') {
      filteredTransactions = filteredTransactions.filter(
        t => t.reconciliation_status === statusFilter
      );
    }

    const total = filteredTransactions.length;
    const reconciled = filteredTransactions.filter(t => t.reconciliation_status === 'conciliado').length;
    const pending = filteredTransactions.filter(t => t.reconciliation_status === 'pendente').length;
    const divergent = filteredTransactions.filter(t => t.reconciliation_status === 'divergente').length;

    const totalValue = filteredTransactions.reduce((sum, t) => sum + t.gross_value, 0);
    const divergentValue = filteredTransactions
      .filter(t => t.reconciliation_status === 'divergente')
      .reduce((sum, t) => sum + t.gross_value, 0);

    const reconciledPercent = total > 0 ? (reconciled / total) * 100 : 0;

    const totalFees = filteredTransactions.reduce((sum, t) => sum + t.fee_value, 0);
    const averageFeePercent = totalValue > 0 ? (totalFees / totalValue) * 100 : 0;

    return {
      total,
      reconciled,
      pending,
      divergent,
      totalValue,
      divergentValue,
      reconciledPercent,
      averageFeePercent
    };
  }, [transactions, dateFilter, statusFilter]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      <KPICard
        icon={<TrendingUp className="h-6 w-6" />}
        label="Taxa de Conciliação"
        value={`${kpis.reconciledPercent.toFixed(1)}%`}
        subtitle={`${kpis.reconciled} de ${kpis.total} transações`}
        color="blue"
      />

      <KPICard
        icon={<DollarSign className="h-6 w-6" />}
        label="Valor Total"
        value={`R$ ${kpis.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
        subtitle={`${kpis.total} transações`}
        color="green"
      />

      <KPICard
        icon={<AlertCircle className="h-6 w-6" />}
        label="Valor Divergente"
        value={`R$ ${kpis.divergentValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
        subtitle={`${kpis.divergent} transações`}
        color="red"
      />

      <KPICard
        icon={<Percent className="h-6 w-6" />}
        label="Taxa Média"
        value={`${kpis.averageFeePercent.toFixed(2)}%`}
        subtitle={`${kpis.pending} pendentes`}
        color="amber"
      />
    </div>
  );
}

type KPICardProps = {
  icon: React.ReactNode;
  label: string;
  value: string;
  subtitle: string;
  color: 'blue' | 'green' | 'red' | 'amber';
};

function KPICard({ icon, label, value, subtitle, color }: KPICardProps) {
  const colorClasses = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    red: 'bg-red-50 text-red-600',
    amber: 'bg-amber-50 text-amber-600'
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-lg transition-shadow">
      <div className="flex items-center justify-between mb-4">
        <div className={`p-3 rounded-lg ${colorClasses[color]}`}>
          {icon}
        </div>
      </div>

      <h3 className="text-sm font-medium text-gray-500 mb-1">{label}</h3>
      <p className="text-2xl font-bold text-gray-900 mb-1">{value}</p>
      <p className="text-xs text-gray-500">{subtitle}</p>
    </div>
  );
}
