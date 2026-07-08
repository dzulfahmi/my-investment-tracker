// services/reportService.ts
import { db } from '@/lib/db';

export interface BalanceSheet {
  aset: {
    kas: number;
    nilaiPortofolio: number;
    totalAset: number;
  };
  liabilitas: number;
  ekuitas: number;
}

export interface IncomeStatement {
  pendapatanDividen: number;
  keuntunganRealisasi: number;
  totalPendapatan: number;
  bebanFee: number;
  labaBersih: number;
}

export interface CashFlow {
  saldoAwal: number;
  arusMasuk: {
    setoran: number;
    penjualan: number;
    dividen: number;
    total: number;
  };
  arusKeluar: {
    pembelian: number;
    penarikan: number;
    total: number;
  };
  saldoAkhir: number;
}

// Helper: filter transaksi / jurnal berdasarkan rentang tanggal
function filterByRange<T extends { date: Date }>(
  items: T[],
  startDate?: Date,
  endDate?: Date
): T[] {
  return items.filter(item => {
    const d = new Date(item.date);
    if (startDate && d < startDate) return false;
    if (endDate && d > endDate) return false;
    return true;
  });
}

// Saldo kas pada akhir periode (tanggal ≤ endDate)
async function getCashBalanceAt(date?: Date): Promise<number> {
  if (!date) {
    const last = await db.cashJournals.orderBy('date').last();
    return last?.balanceAfter ?? 0;
  }
  const allJournals = await db.cashJournals.orderBy('date').toArray();
  const filtered = allJournals.filter(j => new Date(j.date) <= date);
  return filtered.length > 0 ? filtered[filtered.length - 1].balanceAfter : 0;
}

/** NERACA – posisi keuangan pada akhir periode */
export async function getBalanceSheet(
  startDate?: Date,
  endDate?: Date
): Promise<BalanceSheet> {
  const allTransactions = await db.transactions.toArray();

  // Transaksi yang terjadi sampai akhir periode (untuk posisi aset)
  const transUntilEnd = endDate
    ? allTransactions.filter(t => new Date(t.date) <= endDate)
    : allTransactions;

  const kas = await getCashBalanceAt(endDate);

  // Nilai buku portofolio dari transaksi hingga endDate
  const stockMap = new Map<
    number,
    { buyQty: number; totalBuyCost: number; sellQty: number }
  >();
  for (const t of transUntilEnd) {
    if (t.type === 'DIVIDEND') continue;
    const entry = stockMap.get(t.stockId) || {
      buyQty: 0,
      totalBuyCost: 0,
      sellQty: 0,
    };
    if (t.type === 'BUY') {
      entry.buyQty += t.quantity;
      entry.totalBuyCost += t.quantity * t.price + t.fee;
    } else if (t.type === 'SELL') {
      entry.sellQty += t.quantity;
    }
    stockMap.set(t.stockId, entry);
  }

  let nilaiPortofolio = 0;
  for (const [, data] of stockMap.entries()) {
    const netQty = data.buyQty - data.sellQty;
    if (netQty > 0 && data.buyQty > 0) {
      const avgCost = data.totalBuyCost / data.buyQty;
      nilaiPortofolio += avgCost * netQty;
    }
  }

  const totalAset = kas + nilaiPortofolio;
  const liabilitas = 0; // dapat disesuaikan
  const ekuitas = totalAset - liabilitas;

  return { aset: { kas, nilaiPortofolio, totalAset }, liabilitas, ekuitas };
}

/** LABA RUGI – pendapatan & beban dalam periode */
export async function getIncomeStatement(
  startDate?: Date,
  endDate?: Date
): Promise<IncomeStatement> {
  const allTransactions = await db.transactions.toArray();

  // Untuk average cost, gunakan semua pembelian sampai endDate (posisi)
  const transUntilEnd = endDate
    ? allTransactions.filter(t => new Date(t.date) <= endDate)
    : allTransactions;

  const stockMap = new Map<number, { buyQty: number; totalBuyCost: number }>();
  for (const t of transUntilEnd) {
    if (t.type === 'BUY') {
      const entry = stockMap.get(t.stockId) || { buyQty: 0, totalBuyCost: 0 };
      entry.buyQty += t.quantity;
      entry.totalBuyCost += t.quantity * t.price + t.fee;
      stockMap.set(t.stockId, entry);
    }
  }

  // Transaksi dalam rentang
  const inRange = filterByRange(allTransactions, startDate, endDate);

  const pendapatanDividen = inRange
    .filter(t => t.type === 'DIVIDEND')
    .reduce((sum, t) => sum + (t.dividendAmount ?? 0), 0);

  const bebanFee = inRange
    .filter(t => t.type === 'BUY' || t.type === 'SELL')
    .reduce((sum, t) => sum + t.fee, 0);

  let keuntunganRealisasi = 0;
  for (const t of inRange) {
    if (t.type === 'SELL') {
      const stock = stockMap.get(t.stockId);
      if (stock && stock.buyQty > 0) {
        const avgCost = stock.totalBuyCost / stock.buyQty;
        keuntunganRealisasi += (t.quantity * t.price - t.fee) - avgCost * t.quantity;
      }
    }
  }

  const totalPendapatan = pendapatanDividen + keuntunganRealisasi;
  const labaBersih = totalPendapatan - bebanFee;

  return { pendapatanDividen, keuntunganRealisasi, totalPendapatan, bebanFee, labaBersih };
}

/** ARUS KAS – pergerakan kas dalam periode */
export async function getCashFlow(
  startDate?: Date,
  endDate?: Date
): Promise<CashFlow> {
  const allJournals = await db.cashJournals.orderBy('date').toArray();

  // Saldo awal: saldo sebelum startDate
  let saldoAwal = 0;
  if (startDate) {
    const before = allJournals.filter(j => new Date(j.date) < startDate);
    saldoAwal = before.length > 0 ? before[before.length - 1].balanceAfter : 0;
  }

  const journalsInRange = filterByRange(allJournals, startDate, endDate);

  let setoran = 0,
    penarikan = 0,
    pembelian = 0,
    penjualan = 0,
    dividen = 0;
  for (const j of journalsInRange) {
    if (j.type === 'DEPOSIT') setoran += j.amount;
    else if (j.type === 'WITHDRAWAL') penarikan += Math.abs(j.amount);
    else if (j.type === 'BUY') pembelian += Math.abs(j.amount);
    else if (j.type === 'SELL') penjualan += j.amount;
    else if (j.type === 'DIVIDEND') dividen += j.amount;
  }

  const saldoAkhir =
    journalsInRange.length > 0
      ? journalsInRange[journalsInRange.length - 1].balanceAfter
      : saldoAwal;

  return {
    saldoAwal,
    arusMasuk: {
      setoran,
      penjualan,
      dividen,
      total: setoran + penjualan + dividen,
    },
    arusKeluar: {
      pembelian,
      penarikan,
      total: pembelian + penarikan,
    },
    saldoAkhir,
  };
}