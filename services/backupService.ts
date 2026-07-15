// services/backupService.ts
import { db } from '@/lib/db';

const BACKUP_KEY = 'investment_tracker_backup';

export async function autoBackupToLocalStorage() {
  try {
    const data = {
      stocks: await db.stocks.toArray(),
      transactions: await db.transactions.toArray(),
      cashJournals: await db.cashJournals.toArray(),
      dailyPrices: await db.dailyPrices.toArray(),
      timestamp: new Date().toISOString(),
    };
    localStorage.setItem(BACKUP_KEY, JSON.stringify(data));
  } catch (e) {
    console.warn('Auto backup gagal (mungkin storage penuh)', e);
  }
}

export function restoreFromLocalStorage(): boolean {
  const raw = localStorage.getItem(BACKUP_KEY);
  if (!raw) return false;
  try {
    const data = JSON.parse(raw);
    if (!data.stocks || !data.transactions || !data.cashJournals) return false;
    
    // Konfirmasi ke pengguna sebelum restore
    if (confirm('Ditemukan backup otomatis. Ingin memulihkan data?')) {
      db.transaction('rw', db.stocks, db.transactions, db.cashJournals, db.dailyPrices, async () => {
        await db.stocks.clear();
        await db.transactions.clear();
        await db.cashJournals.clear();
        await db.dailyPrices.clear();
        await db.stocks.bulkAdd(data.stocks);
        await db.transactions.bulkAdd(data.transactions);
        await db.cashJournals.bulkAdd(data.cashJournals);
        if (data.dailyPrices) await db.dailyPrices.bulkAdd(data.dailyPrices);
      });
      return true;
    }
  } catch (e) {
    console.error('Gagal restore backup', e);
  }
  return false;
}