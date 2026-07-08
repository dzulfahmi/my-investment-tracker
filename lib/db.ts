// lib/db.ts
import Dexie, { Table } from 'dexie';
import { Stock, Transaction, CashJournal, DailyPrice } from '@/types';

class InvestmentDB extends Dexie {
  stocks!: Table<Stock, number>;
  transactions!: Table<Transaction, number>;
  cashJournals!: Table<CashJournal, number>;
  dailyPrices!: Table<DailyPrice, number>;

  constructor() {
    super('InvestmentTrackerDB');
    this.version(2).stores({
      stocks: '++id, &symbol, name, isSharia, sector',
      transactions: '++id, date, type, stockId, quantity, price, fee, total, dividendAmount, notes',
      cashJournals: '++id, date, type, amount, balanceAfter, transactionId',
      dailyPrices: '++id, [stockId+date], stockId, date'
    });
  }
}

export const db = new InvestmentDB();