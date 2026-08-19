// lib/db.ts
import Dexie, { Table } from 'dexie';
import { Stock, Transaction, CashJournal, DailyPrice, Analysis, FinancialReportAnalysisRecord } from '@/types';

class InvestmentDB extends Dexie {
  stocks!: Table<Stock, number>;
  transactions!: Table<Transaction, number>;
  cashJournals!: Table<CashJournal, number>;
  dailyPrices!: Table<DailyPrice, number>;
  analyses!: Table<Analysis, number>;
  financialAnalyses!: Table<FinancialReportAnalysisRecord, number>;

  constructor() {
    super('InvestmentTrackerDB');
    this.version(3).stores({
      stocks: '++id, &symbol, name, isSharia, sector',
      transactions: '++id, date, type, stockId, quantity, price, fee, total, dividendAmount, notes',
      cashJournals: '++id, date, type, amount, balanceAfter, transactionId',
      dailyPrices: '++id, [stockId+date], stockId, date',
      analyses: '++id, createdAt',
      financialAnalyses: '++id, createdAt',
    });
  }
}

export const db = new InvestmentDB();