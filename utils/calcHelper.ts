import { Transaction } from '@/types';

export interface StockPosition {
  qty: number;
  avgCost: number;
  realizedGain: number; // Terkumpul secara kronologis
}

export function calculatePositionsChronologically(transactions: Transaction[]) {
  const stockMap = new Map<number, StockPosition>();

  for (const t of transactions) {
    if (t.type === 'DIVIDEND') continue;

    const pos = stockMap.get(t.stockId) || { qty: 0, avgCost: 0, realizedGain: 0 };

    if (t.type === 'BUY') {
      const totalBuyValue = (t.quantity * t.price) + t.fee;
      
      if (pos.qty === 0) {
        // RESET BERLAKU DI SINI: Jika saldo sebelumnya 0, avgCost menjadi murni modal baru
        pos.avgCost = totalBuyValue / t.quantity;
      } else {
        // Jika masih ada saldo, gunakan formula Moving Average
        const currentCapital = pos.qty * pos.avgCost;
        pos.avgCost = (currentCapital + totalBuyValue) / (pos.qty + t.quantity);
      }
      pos.qty += t.quantity;
      
    } else if (t.type === 'SELL') {
      // Hitung realized gain/loss SATUAN pada saat transaksi jual terjadi
      const netSellValue = (t.quantity * t.price) - t.fee;
      const costBasis = t.quantity * pos.avgCost; // Modal barang yang dijual
      
      pos.realizedGain += (netSellValue - costBasis);
      pos.qty -= t.quantity;

      // Pencegahan floating point error & aturan reset mutlak
      if (pos.qty <= 0) {
        pos.qty = 0;
        pos.avgCost = 0; 
      }
    }
    
    stockMap.set(t.stockId, pos);
  }
  
  return stockMap;
}