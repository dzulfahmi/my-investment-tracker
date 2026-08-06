// services/dividendService.ts
import { db } from '@/lib/db';
import { calculatePositionsChronologically } from '@/utils/calcHelper';

export interface DividendStockSummary {
  stockId: number;
  symbol: string;
  name: string;
  totalDividend: number;
  count: number;                // jumlah transaksi dividen
  firstDividendDate: Date;
  lastDividendDate: Date;
  // Yield on cost hanya jika saham masih dimiliki
  netQuantity?: number;         // posisi saat ini
  avgCost?: number;             // harga rata‑rata beli
  yieldOnCost?: number;         // persentase (total dividend / (avgCost * netQty)) * 100
}

export interface DividendTransaction {
  id?: number;
  date: Date;
  stockId: number;
  symbol: string;
  name: string;
  dividendAmount: number;
  notes: string;
}

export async function getDividendSummaries(): Promise<DividendStockSummary[]> {
  const allTransactions = await db.transactions.toArray();
  const stocks = await db.stocks.toArray();
  const stockMap = new Map(stocks.map(s => [s.id!, s]));

  const positions = calculatePositionsChronologically(allTransactions);

  // Posisi saat ini (net quantity) untuk menghitung yield
  const posisiMap = new Map<number, { buyQty: number; totalBuyCost: number; sellQty: number }>();
  for (const t of allTransactions) {
    if (t.type === 'DIVIDEND') continue;
    const entry = posisiMap.get(t.stockId) || { buyQty: 0, totalBuyCost: 0, sellQty: 0 };
    if (t.type === 'BUY') {
      entry.buyQty += t.quantity;
      entry.totalBuyCost += t.quantity * t.price + t.fee;
    } else if (t.type === 'SELL') {
      entry.sellQty += t.quantity;
    }
    posisiMap.set(t.stockId, entry);
  }

  // Agregasi dividen per stockId
  const aggrMap = new Map<number, {
    totalDividend: number;
    count: number;
    first: Date;
    last: Date;
  }>();

  for (const t of allTransactions) {
    if (t.type !== 'DIVIDEND') continue;
    const divAmount = t.dividendAmount ?? 0;
    const current = aggrMap.get(t.stockId) || {
      totalDividend: 0,
      count: 0,
      first: t.date,
      last: t.date,
    };
    current.totalDividend += divAmount;
    current.count++;
    if (t.date < current.first) current.first = t.date;
    if (t.date > current.last) current.last = t.date;
    aggrMap.set(t.stockId, current);
  }

  // Build summary list
  const summaries: DividendStockSummary[] = [];
  for (const [stockId, aggr] of aggrMap.entries()) {
    const stock = stockMap.get(stockId);
    const pos = positions.get(stockId);

    let netQuantity: number | undefined;
    let avgCost: number | undefined;
    let yieldOnCost: number | undefined;

    // Jika qty saat ini > 0, hitung yield menggunakan avgCost yang benar
    if (pos && pos.qty > 0) {
      netQuantity = pos.qty;
      avgCost = pos.avgCost;
      yieldOnCost = (aggr.totalDividend / (avgCost * netQuantity)) * 100;
    }

    summaries.push({
      stockId,
      symbol: stock?.symbol ?? '???',
      name: stock?.name ?? '',
      totalDividend: aggr.totalDividend,
      count: aggr.count,
      firstDividendDate: aggr.first,
      lastDividendDate: aggr.last,
      netQuantity,
      avgCost,
      yieldOnCost,
    });
  }
  
  summaries.sort((a, b) => b.totalDividend - a.totalDividend);
  return summaries;
}

export async function getAllDividendTransactions(): Promise<DividendTransaction[]> {
  const tx = await db.transactions
    .where('type')
    .equals('DIVIDEND')
    .sortBy('date');
  const stocks = await db.stocks.toArray();
  const stockMap = new Map(stocks.map(s => [s.id!, s]));

  return tx.reverse().map(t => ({
    id: t.id,
    date: t.date,
    stockId: t.stockId,
    symbol: stockMap.get(t.stockId)?.symbol ?? '???',
    name: stockMap.get(t.stockId)?.name ?? '',
    dividendAmount: t.dividendAmount ?? 0,
    notes: t.notes || '',
  }));
}