// services/transactionService.ts
import { db } from '@/lib/db';
import { TransactionFormData, Transaction } from '@/types';

// Helper: dapatkan saldo kas terbaru
async function getCurrentCashBalance(): Promise<number> {
  const lastCash = await db.cashJournals
    .orderBy('date')
    .reverse()
    .first();
  return lastCash ? lastCash.balanceAfter : 0;
}

// Tambah transaksi baru
export async function addTransaction(data: TransactionFormData): Promise<number> {
  const { date, type, symbol, quantity, price, fee, notes } = data;

  // Hitung total
  let total: number;
  if (type === 'BUY') {
    total = (price * quantity) + fee;
  } else if (type === 'SELL') {
    total = (price * quantity) - fee;
  } else { // DIVIDEND
    total = quantity; // quantity dianggap jumlah dividen bersih
  }

  return db.transaction('rw', db.stocks, db.transactions, db.cashJournals, async () => {
    // 1. Cari atau buat stock
    let stock = await db.stocks.where('symbol').equals(symbol.toUpperCase()).first();
    if (!stock) {
      const id = await db.stocks.add({
        symbol: symbol.toUpperCase(),
        name: symbol.toUpperCase(), // default
        isSharia: false,
        sector: '',
        createdAt: new Date()
      });
      stock = { id, symbol: symbol.toUpperCase(), name: symbol.toUpperCase(), isSharia: false, sector: '', createdAt: new Date() };
    }

    // 2. Tambah transaksi
    const transactionId = await db.transactions.add({
      date: new Date(date),
      type,
      stockId: stock.id!,
      quantity,
      price,
      fee,
      total,
      notes: notes || '',
      createdAt: new Date()
    });

    // 3. Update kas
    const currentBalance = await getCurrentCashBalance();
    let cashAmount: number;
    let description: string;

    if (type === 'BUY') {
      cashAmount = -total;
      description = `Beli ${symbol.toUpperCase()} ${quantity} lbr @ ${price}`;
    } else if (type === 'SELL') {
      cashAmount = total;
      description = `Jual ${symbol.toUpperCase()} ${quantity} lbr @ ${price}`;
    } else {
      cashAmount = total;
      description = `Dividen ${symbol.toUpperCase()} sebesar ${total}`;
    }

    const newBalance = currentBalance + cashAmount;
    await db.cashJournals.add({
      date: new Date(date),
      description,
      amount: cashAmount,
      type: type, // BUY, SELL, DIVIDEND
      balanceAfter: newBalance,
      transactionId,
      createdAt: new Date()
    });

    return transactionId;
  });
}

// Tipe untuk data transaksi yang sudah di-join dengan stockSymbol
export interface TransactionWithStock extends Transaction {
  stockSymbol: string;
  stockName: string;
}

// Dapatkan semua transaksi dengan join simbol saham
export async function getTransactions(): Promise<TransactionWithStock[]> {
  const [txArray, stocks] = await Promise.all([
    db.transactions.orderBy('date').reverse().toArray(),
    db.stocks.toArray()
  ]);
  const stockMap = new Map(stocks.map(s => [s.id!, s]));
  return txArray.map(t => ({
    ...t,
    stockSymbol: stockMap.get(t.stockId)?.symbol ?? '???',
    stockName: stockMap.get(t.stockId)?.name ?? ''
  }));
}

// Hapus transaksi beserta jurnal terkait
export async function deleteTransaction(transactionId: number): Promise<void> {
  await db.transaction('rw', db.transactions, db.cashJournals, async () => {
    const t = await db.transactions.get(transactionId);
    if (!t) throw new Error('Transaksi tidak ditemukan');

    // Hapus jurnal kas yang terkait
    await db.cashJournals.where('transactionId').equals(transactionId).delete();
    // Hapus transaksinya
    await db.transactions.delete(transactionId);
  });
}