import { Transaction } from '../lib/supabase';

export type ReconciliationRule = {
  dateWindowDays: number;
  cashTolerancePercent: number;
};

export type ReconciliationResult = {
  status: 'conciliado' | 'pendente' | 'divergente';
  matchedTransactions: Transaction[];
  notes: string;
};

export function reconcileCardTransactions(
  transaction: Transaction,
  allTransactions: Transaction[],
  rule: ReconciliationRule
): ReconciliationResult {
  const matches = allTransactions.filter(t => {
    if (t.id === transaction.id) return false;

    const dateMatch = isWithinDateWindow(
      transaction.transaction_date,
      t.transaction_date,
      rule.dateWindowDays
    );

    const nsuMatch = transaction.nsu && t.nsu && transaction.nsu === t.nsu;
    const authMatch = transaction.authorization_code && t.authorization_code &&
      transaction.authorization_code === t.authorization_code;

    const valueMatch = Math.abs(transaction.gross_value - t.gross_value) < 0.01;

    return dateMatch && (nsuMatch || authMatch) && valueMatch;
  });

  if (matches.length > 0) {
    return {
      status: 'conciliado',
      matchedTransactions: matches,
      notes: `Conciliado via ${transaction.nsu ? 'NSU' : 'Autorização'} com ${matches.length} transação(ões)`
    };
  }

  return {
    status: 'pendente',
    matchedTransactions: [],
    notes: 'Aguardando conciliação'
  };
}

export function reconcilePixTransactions(
  transaction: Transaction,
  allTransactions: Transaction[],
  rule: ReconciliationRule
): ReconciliationResult {
  const matches = allTransactions.filter(t => {
    if (t.id === transaction.id) return false;

    const dateMatch = isWithinDateWindow(
      transaction.transaction_date,
      t.transaction_date,
      rule.dateWindowDays
    );

    const txidMatch = transaction.txid && t.txid && transaction.txid === t.txid;

    const descriptionMatch = transaction.description && t.description &&
      transaction.description.includes(t.description);

    const exactValueMatch = Math.abs(transaction.gross_value - t.gross_value) < 0.01;

    return dateMatch && (txidMatch || descriptionMatch) && exactValueMatch;
  });

  if (matches.length > 0) {
    return {
      status: 'conciliado',
      matchedTransactions: matches,
      notes: `Conciliado via ${transaction.txid ? 'TXID' : 'Descrição'}`
    };
  }

  return {
    status: 'pendente',
    matchedTransactions: [],
    notes: 'Aguardando conciliação PIX'
  };
}

export function reconcileCashTransactions(
  transactions: Transaction[],
  date: string,
  rule: ReconciliationRule
): ReconciliationResult {
  const cashTransactions = transactions.filter(
    t => t.transaction_date === date &&
    (t.payment_method?.toLowerCase() === 'dinheiro' || t.payment_method?.toLowerCase() === 'cash')
  );

  if (cashTransactions.length === 0) {
    return {
      status: 'pendente',
      matchedTransactions: [],
      notes: 'Sem transações em dinheiro para o dia'
    };
  }

  const totalValue = cashTransactions.reduce((sum, t) => sum + t.gross_value, 0);

  const sources = cashTransactions.filter(t => t.batch_id);
  const uniqueSources = [...new Set(sources.map(t => t.batch_id))];

  if (uniqueSources.length < 2) {
    return {
      status: 'pendente',
      matchedTransactions: cashTransactions,
      notes: 'Necessário múltiplas fontes para conciliação'
    };
  }

  const sourceValues: Record<string, number> = {};
  sources.forEach(t => {
    if (!sourceValues[t.batch_id]) {
      sourceValues[t.batch_id] = 0;
    }
    sourceValues[t.batch_id] += t.gross_value;
  });

  const values = Object.values(sourceValues);
  const maxDiff = Math.max(...values) - Math.min(...values);
  const tolerance = totalValue * (rule.cashTolerancePercent / 100);

  if (maxDiff <= tolerance) {
    return {
      status: 'conciliado',
      matchedTransactions: cashTransactions,
      notes: `Conciliado com tolerância de ${rule.cashTolerancePercent}% (diferença: R$ ${maxDiff.toFixed(2)})`
    };
  }

  return {
    status: 'divergente',
    matchedTransactions: cashTransactions,
    notes: `Divergência além da tolerância (diferença: R$ ${maxDiff.toFixed(2)})`
  };
}

export function reconcileBatchTransactions(
  salesTransactions: Transaction[],
  creditTransaction: Transaction,
  rule: ReconciliationRule
): ReconciliationResult {
  const dateMatch = salesTransactions.every(t =>
    isWithinDateWindow(t.transaction_date, creditTransaction.transaction_date, rule.dateWindowDays)
  );

  if (!dateMatch) {
    return {
      status: 'pendente',
      matchedTransactions: [],
      notes: 'Vendas fora da janela de data'
    };
  }

  const totalSales = salesTransactions.reduce((sum, t) => sum + t.net_value, 0);
  const creditValue = creditTransaction.net_value;

  const diff = Math.abs(totalSales - creditValue);

  if (diff < 0.01) {
    return {
      status: 'conciliado',
      matchedTransactions: [creditTransaction, ...salesTransactions],
      notes: `Lote conciliado: ${salesTransactions.length} vendas = R$ ${totalSales.toFixed(2)}`
    };
  }

  if (diff < totalSales * 0.01) {
    return {
      status: 'conciliado',
      matchedTransactions: [creditTransaction, ...salesTransactions],
      notes: `Lote conciliado com pequena diferença: R$ ${diff.toFixed(2)}`
    };
  }

  return {
    status: 'divergente',
    matchedTransactions: [creditTransaction, ...salesTransactions],
    notes: `Divergência no lote: diferença de R$ ${diff.toFixed(2)}`
  };
}

function isWithinDateWindow(date1: string, date2: string, windowDays: number): boolean {
  const d1 = new Date(date1);
  const d2 = new Date(date2);
  const diffMs = Math.abs(d2.getTime() - d1.getTime());
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  return diffDays <= windowDays;
}

export function calculateFeeDeviation(
  transaction: Transaction,
  expectedFeePercent: number
): number {
  if (transaction.gross_value === 0) return 0;

  const actualFeePercent = (transaction.fee_value / transaction.gross_value) * 100;
  return Math.abs(actualFeePercent - expectedFeePercent);
}
