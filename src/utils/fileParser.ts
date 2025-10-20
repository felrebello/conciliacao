export type ParsedTransaction = {
  data: string;
  hora: string | null;
  valor_bruto: number;
  taxa: number;
  valor_liquido: number;
  forma: string | null;
  bandeira: string | null;
  nsu: string | null;
  autorizacao: string | null;
  operadora: string | null;
  identificador_caixa: string | null;
  descricao: string | null;
  txid: string | null;
};

export async function parseCSV(file: File): Promise<ParsedTransaction[]> {
  const text = await file.text();
  const lines = text.split('\n').filter(line => line.trim());

  if (lines.length === 0) return [];

  const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
  const transactions: ParsedTransaction[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',').map(v => v.trim());

    const row: Record<string, string> = {};
    headers.forEach((header, idx) => {
      row[header] = values[idx] || '';
    });

    transactions.push(normalizeTransaction(row));
  }

  return transactions;
}

export async function parseXLSX(file: File): Promise<ParsedTransaction[]> {
  const arrayBuffer = await file.arrayBuffer();
  const data = new Uint8Array(arrayBuffer);

  console.warn('XLSX parsing requires library - returning empty for now');
  return [];
}

function normalizeTransaction(row: Record<string, string>): ParsedTransaction {
  const parseNumber = (val: string): number => {
    if (!val) return 0;
    const cleaned = val.replace(/[^\d.,-]/g, '').replace(',', '.');
    return parseFloat(cleaned) || 0;
  };

  const parseDate = (val: string): string => {
    if (!val) return new Date().toISOString().split('T')[0];

    const parts = val.split(/[\/\-]/);
    if (parts.length === 3) {
      const [d, m, y] = parts;
      return `${y.padStart(4, '20')}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }

    return new Date().toISOString().split('T')[0];
  };

  const parseTime = (val: string): string | null => {
    if (!val) return null;

    const timeMatch = val.match(/(\d{1,2}):(\d{2})/);
    if (timeMatch) {
      return `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}:00`;
    }

    return null;
  };

  const data = parseDate(row['data'] || row['date'] || row['dt_transacao'] || row['dt']);
  const hora = parseTime(row['hora'] || row['time'] || row['hr_transacao'] || row['horario'] || '');
  const valor_bruto = parseNumber(row['valor_bruto'] || row['valor'] || row['vlr_bruto'] || row['gross_value'] || '0');
  const taxa = parseNumber(row['taxa'] || row['fee'] || row['vlr_taxa'] || '0');
  const valor_liquido = parseNumber(row['valor_liquido'] || row['net_value'] || row['vlr_liquido'] || '0') || (valor_bruto - taxa);

  return {
    data,
    hora,
    valor_bruto,
    taxa,
    valor_liquido,
    forma: row['forma'] || row['payment_method'] || row['tipo_pagamento'] || null,
    bandeira: row['bandeira'] || row['card_brand'] || row['brand'] || null,
    nsu: row['nsu'] || row['numero_sequencial'] || null,
    autorizacao: row['autorizacao'] || row['authorization'] || row['cod_autorizacao'] || null,
    operadora: row['operadora'] || row['operator'] || row['adquirente'] || null,
    identificador_caixa: row['caixa'] || row['cashier'] || row['id_caixa'] || null,
    descricao: row['descricao'] || row['description'] || row['desc'] || null,
    txid: row['txid'] || row['id_transacao'] || row['transaction_id'] || null,
  };
}
