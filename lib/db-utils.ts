// lib/db-utils.ts
import { db } from './db';

interface BackupData {
  version: number;
  exportedAt: string;
  stocks: any[];
  transactions: any[];
  cashJournals: any[];
  dailyPrices: any[];
}

export async function exportAllData(): Promise<void> {
  const [stocks, transactions, cashJournals, dailyPrices] = await Promise.all([
    db.stocks.toArray(),
    db.transactions.toArray(),
    db.cashJournals.toArray(),
    db.dailyPrices.toArray(),
  ]);

  const data: BackupData = {
    version: 1,
    exportedAt: new Date().toISOString(),
    stocks,
    transactions,
    cashJournals,
    dailyPrices
  };

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `investment-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importAllData(file: File): Promise<void> {
  const text = await file.text();
  const data: BackupData = JSON.parse(text);

  if (!data.stocks || !data.transactions || !data.cashJournals) {
    throw new Error('Format file tidak valid');
  }

  await db.transaction('rw', db.stocks, db.transactions, db.cashJournals, db.dailyPrices, async () => {
    await db.stocks.clear();
    await db.transactions.clear();
    await db.cashJournals.clear();
    await db.dailyPrices.clear();

    await db.stocks.bulkAdd(data.stocks);
    await db.transactions.bulkAdd(data.transactions);
    await db.cashJournals.bulkAdd(data.cashJournals);
    if (data.dailyPrices) await db.dailyPrices.bulkAdd(data.dailyPrices);
  });
}