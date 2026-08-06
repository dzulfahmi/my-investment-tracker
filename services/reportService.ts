// services/reportService.ts
import { db } from '@/lib/db';
import { calculatePositionsChronologically } from '@/utils/calcHelper';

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
export async function getBalanceSheet(startDate?: Date, endDate?: Date): Promise<BalanceSheet> {
  // WAJIB orderBy('date')
  const allTransactions = await db.transactions.orderBy('date').toArray();
  const transUntilEnd = endDate ? allTransactions.filter(t => new Date(t.date) <= endDate) : allTransactions;
  
  const kas = await getCashBalanceAt(endDate);
  
  // Gunakan helper
  const positions = calculatePositionsChronologically(transUntilEnd);
  
  let nilaiPortofolio = 0;
  for (const [, pos] of positions.entries()) {
    if (pos.qty > 0) {
      nilaiPortofolio += (pos.qty * pos.avgCost);
    }
  }

  const totalAset = kas + nilaiPortofolio;
  return { aset: { kas, nilaiPortofolio, totalAset }, liabilitas: 0, ekuitas: totalAset };
}

/** LABA RUGI – pendapatan & beban dalam periode */
export async function getIncomeStatement(startDate?: Date, endDate?: Date): Promise<IncomeStatement> {
  const allTransactions = await db.transactions.orderBy('date').toArray();
  
  // Ambil transaksi dalam range untuk dividen & fee
  const inRange = filterByRange(allTransactions, startDate, endDate);
  const pendapatanDividen = inRange
    .filter(t => t.type === 'DIVIDEND')
    .reduce((sum, t) => sum + (t.dividendAmount ?? 0), 0);
  const bebanFee = inRange
    .filter(t => t.type === 'BUY' || t.type === 'SELL')
    .reduce((sum, t) => sum + t.fee, 0);

  // Untuk mencari laba rugi realisasi yang AKURAT di periode tertentu:
  // Kita harus hitung dari awal masa hingga endDate
  const transUntilEnd = endDate ? allTransactions.filter(t => new Date(t.date) <= endDate) : allTransactions;
  const transUntilStart = startDate ? allTransactions.filter(t => new Date(t.date) < startDate) : [];
  
  const posAkhir = calculatePositionsChronologically(transUntilEnd);
  const posAwal = calculatePositionsChronologically(transUntilStart);

  let keuntunganRealisasi = 0;
  // Laba realisasi periode ini = Total Laba Realisasi Akhir - Total Laba Realisasi Awal
  for (const [stockId, pAkhir] of posAkhir.entries()) {
    const labaAwal = posAwal.get(stockId)?.realizedGain || 0;
    keuntunganRealisasi += (pAkhir.realizedGain - labaAwal);
  }

  const totalPendapatan = pendapatanDividen + keuntunganRealisasi;
  return { pendapatanDividen, keuntunganRealisasi, totalPendapatan, bebanFee, labaBersih: totalPendapatan - bebanFee };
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