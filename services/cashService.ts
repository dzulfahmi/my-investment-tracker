// services/cashService.ts
import { db } from '@/lib/db';
import { CashJournal } from '@/types';

// Ambil semua jurnal kas
export async function getCashJournals(): Promise<CashJournal[]> {
  return db.cashJournals.orderBy('date').toArray();
}

// Hitung ulang saldo berjalan untuk semua jurnal (urutkan berdasarkan date, lalu id)
export async function recalculateCashBalances(): Promise<void> {
  const all = await db.cashJournals.orderBy('date').toArray();
  // Urutkan juga berdasarkan id jika tanggal sama, agar konsisten
  all.sort((a, b) => {
    if (a.date.getTime() !== b.date.getTime()) return a.date.getTime() - b.date.getTime();
    return (a.id ?? 0) - (b.id ?? 0);
  });

  let runningBalance = 0;
  for (const journal of all) {
    runningBalance += journal.amount;
    if (journal.balanceAfter !== runningBalance) {
      await db.cashJournals.update(journal.id!, { balanceAfter: runningBalance });
    }
  }
}

// Tambah setoran/penarikan tanpa balanceAfter, lalu hitung ulang
export async function addCashJournal(
  date: Date,
  description: string,
  amount: number, // positif = setoran/bunga, negatif = penarikan
  type: 'DEPOSIT' | 'WITHDRAWAL' | 'INTEREST'
): Promise<number> {
  const id = await db.cashJournals.add({
    date,
    description,
    amount,
    type,
    balanceAfter: 0, // sementara, akan dihitung ulang
    createdAt: new Date(),
  });
  await recalculateCashBalances();
  return id;
}

// Ambil saldo terkini (setelah recalculate)
export async function getCurrentBalance(): Promise<number> {
  const all = await db.cashJournals.orderBy('date').toArray();
  if (all.length === 0) return 0;
  // Karena sudah terurut, ambil balanceAfter terakhir
  return all[all.length - 1].balanceAfter;
}

// services/cashService.ts (tambahkan)
export async function deleteCashJournal(id: number): Promise<void> {
  await db.cashJournals.delete(id);
  await recalculateCashBalances();
}