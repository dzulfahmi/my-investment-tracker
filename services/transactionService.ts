// services/transactionService.ts
import { db } from '@/lib/db';
import { TransactionFormData, Transaction } from '@/types';
import { recalculateCashBalances } from './cashService';

async function getCurrentCashBalance(): Promise<number> {
  const lastCash = await db.cashJournals
    .orderBy('date')
    .reverse()
    .first();
  return lastCash ? lastCash.balanceAfter : 0;
}

export async function addTransaction(data: TransactionFormData): Promise<number> {
  const { date, type, symbol, quantity, price, fee, dividendAmount, notes } = data;

  let total: number;
  let qtyToSave = quantity;
  let priceToSave = price;
  let feeToSave = fee;
  let divAmount: number | undefined;

  if (type === 'DIVIDEND') {
    const div = dividendAmount ?? 0;
    total = div;
    qtyToSave = 0;
    priceToSave = 0;
    feeToSave = 0;
    divAmount = div;
  } else if (type === 'BUY') {
    total = (price * quantity) + fee;
  } else { // SELL
    total = (price * quantity) - fee;
  }

  return db.transaction('rw', db.stocks, db.transactions, db.cashJournals, async () => {
    // 1. Cari atau buat stock
    let stock = await db.stocks.where('symbol').equals(symbol.toUpperCase()).first();
    if (!stock) {
      const id = await db.stocks.add({
        symbol: symbol.toUpperCase(),
        name: symbol.toUpperCase(),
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
      quantity: qtyToSave,
      price: priceToSave,
      fee: feeToSave,
      dividendAmount: divAmount,
      total,
      notes: notes || '',
      createdAt: new Date()
    });

    // 3. Update kas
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

    // Tambah jurnal tanpa balanceAfter (sementara 0)
    await db.cashJournals.add({
      date: new Date(date),
      description,
      amount: cashAmount,
      type: type,
      balanceAfter: 0, // akan dihitung ulang
      transactionId,   // pastikan field ini ada di schema
      createdAt: new Date()
    });

    // Hitung ulang seluruh saldo setelah transaksi ini
    await recalculateCashBalances();

    return transactionId;
  });
}

export interface TransactionWithStock extends Transaction {
  stockSymbol: string;
  stockName: string;
}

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

export async function deleteTransaction(transactionId: number): Promise<void> {
  await db.transaction('rw', db.transactions, db.cashJournals, async () => {
    const t = await db.transactions.get(transactionId);
    if (!t) throw new Error('Transaksi tidak ditemukan');

    await db.cashJournals.where('transactionId').equals(transactionId).delete();
    await db.transactions.delete(transactionId);
  });
}