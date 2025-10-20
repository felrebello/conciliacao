import { Transaction } from '../lib/supabase';

export function exportToCSV(transactions: Transaction[], filename: string = 'reconciliacao.csv'): void {
  const headers = [
    'Data',
    'Hora',
    'Valor Bruto',
    'Taxa',
    'Valor Líquido',
    'Forma',
    'Bandeira',
    'NSU',
    'Autorização',
    'Operadora',
    'Status',
    'Observações'
  ];

  const rows = transactions.map(t => [
    t.transaction_date,
    t.transaction_time || '',
    t.gross_value.toFixed(2),
    t.fee_value.toFixed(2),
    t.net_value.toFixed(2),
    t.payment_method || '',
    t.card_brand || '',
    t.nsu || '',
    t.authorization_code || '',
    t.operator_name || '',
    t.reconciliation_status,
    t.notes || ''
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

export function exportToPDF(
  transactions: Transaction[],
  kpis: {
    totalTransactions: number;
    totalValue: number;
    reconciledPercent: number;
    divergentValue: number;
    averageFee: number;
  },
  filename: string = 'reconciliacao.pdf'
): void {
  const doc = generatePDFContent(transactions, kpis);

  const blob = new Blob([doc], { type: 'application/pdf' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function generatePDFContent(
  transactions: Transaction[],
  kpis: {
    totalTransactions: number;
    totalValue: number;
    reconciledPercent: number;
    divergentValue: number;
    averageFee: number;
  }
): string {
  const date = new Date().toLocaleDateString('pt-BR');

  let html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Relatório de Conciliação</title>
      <style>
        body { font-family: Arial, sans-serif; margin: 40px; }
        h1 { color: #1e40af; border-bottom: 3px solid #1e40af; padding-bottom: 10px; }
        .kpis { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; margin: 30px 0; }
        .kpi { background: #f3f4f6; padding: 20px; border-radius: 8px; }
        .kpi-label { font-size: 14px; color: #6b7280; margin-bottom: 5px; }
        .kpi-value { font-size: 24px; font-weight: bold; color: #1e40af; }
        table { width: 100%; border-collapse: collapse; margin-top: 30px; font-size: 12px; }
        th { background: #1e40af; color: white; padding: 12px; text-align: left; }
        td { padding: 10px; border-bottom: 1px solid #e5e7eb; }
        tr:nth-child(even) { background: #f9fafb; }
        .status-conciliado { color: #059669; font-weight: bold; }
        .status-pendente { color: #d97706; font-weight: bold; }
        .status-divergente { color: #dc2626; font-weight: bold; }
      </style>
    </head>
    <body>
      <h1>Relatório de Conciliação Financeira</h1>
      <p><strong>Data do Relatório:</strong> ${date}</p>

      <div class="kpis">
        <div class="kpi">
          <div class="kpi-label">Total de Transações</div>
          <div class="kpi-value">${kpis.totalTransactions}</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Valor Total</div>
          <div class="kpi-value">R$ ${kpis.totalValue.toFixed(2)}</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">% Conciliado</div>
          <div class="kpi-value">${kpis.reconciledPercent.toFixed(1)}%</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Valor Divergente</div>
          <div class="kpi-value">R$ ${kpis.divergentValue.toFixed(2)}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Data</th>
            <th>Forma</th>
            <th>Operadora</th>
            <th>Valor Bruto</th>
            <th>Taxa</th>
            <th>Valor Líquido</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
  `;

  transactions.forEach(t => {
    html += `
      <tr>
        <td>${new Date(t.transaction_date).toLocaleDateString('pt-BR')}</td>
        <td>${t.payment_method || '-'}</td>
        <td>${t.operator_name || '-'}</td>
        <td>R$ ${t.gross_value.toFixed(2)}</td>
        <td>R$ ${t.fee_value.toFixed(2)}</td>
        <td>R$ ${t.net_value.toFixed(2)}</td>
        <td class="status-${t.reconciliation_status}">${t.reconciliation_status}</td>
      </tr>
    `;
  });

  html += `
        </tbody>
      </table>
    </body>
    </html>
  `;

  return html;
}
