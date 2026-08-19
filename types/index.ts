// types/index.ts
export interface Stock {
  id?: number;
  symbol: string;
  name: string;
  isSharia: boolean;
  sector: string;
  createdAt: Date;
}

export interface Transaction {
  id?: number;
  date: Date;
  type: 'BUY' | 'SELL' | 'DIVIDEND';
  stockId: number;
  quantity: number;
  price: number;
  fee: number;
  total: number;
  dividendAmount?: number;
  notes: string;
  createdAt: Date;
}

export interface CashJournal {
  id?: number;
  date: Date;
  description: string;
  amount: number;
  type: 'DEPOSIT' | 'WITHDRAWAL' | 'BUY' | 'SELL' | 'DIVIDEND' | 'INTEREST' | 'OTHER';
  balanceAfter: number;
  transactionId?: number; // opsional (jika sudah ditambahkan)
  createdAt: Date;
}

export interface DailyPrice {
  id?: number;
  stockId: number;
  date: Date;
  closePrice: number;
  updatedAt: Date;
}

export type TransactionFormData = {
  date: string;        // YYYY-MM-DD
  type: 'BUY' | 'SELL' | 'DIVIDEND';
  symbol: string;
  quantity: number;
  price: number;
  fee: number;
  dividendAmount?: number;
  notes: string;
};

export interface Analysis {
  id?: number;
  createdAt: Date;
  data: {
    ringkasanPortofolio: string;
    skorKesehatan: number;       // 0-100
    rekomendasiUmum: string;
    rekomendasiDiversifikasi: string;
    alokasiAset: { saham: number; kas: number }; // persentase
    saranStrategi: string[];
    peringatan?: string;
  };
}

export interface StockRecommendation {
  symbol: string;
  action: 'BUY' | 'SELL' | 'HOLD';
  confidence: number; // 0-100
  targetPrice: number;
  reason: string;
}

export interface ExtendedAnalysisData {
  ringkasanPortofolio: string;
  skorKesehatan: number;
  rekomendasiUmum: string;
  rekomendasiDiversifikasi: string;
  alokasiAset: { saham: number; kas: number };
  saranStrategi: string[];
  peringatan?: string;
  rekomendasiSaham?: StockRecommendation[];
  catatanSyariah?: string;
}

export interface FinancialReportAnalysis {
  skorKesehatan: number; // ✅ tambahkan
  ringkasan: string;
  profitabilitas: string;
  likuiditas: string;
  solvabilitas: string;
  pertumbuhan: string;
  risiko: string;
  rekomendasi: string;
  poinPenting: string[];
}

export interface FinancialReportAnalysisRecord {
  id?: number;
  createdAt: Date;
  fileName: string;
  model: string;
  data: FinancialReportAnalysis;
}