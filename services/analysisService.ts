// services/analysisService.ts
import { db } from '@/lib/db';

export interface PortfolioSnapshot {
  totalAset: number;
  kas: number;
  nilaiPortofolio: number;
  saham: {
    symbol: string;
    nama: string;
    jumlahLembar: number;
    avgCost: number;
    nilaiBuku: number;
    alokasi: number; // persen
  }[];
  dividenSetahun: number;
  labaRealisasiSetahun: number;
  feeSetahun: number;
  jumlahTransaksiSetahun: number;
}

export async function getPortfolioSnapshot(): Promise<PortfolioSnapshot> {
  // Ambil saldo kas terakhir
  const lastCash = await db.cashJournals.orderBy('date').reverse().first();
  const kas = lastCash?.balanceAfter ?? 0;

  // WAJIB: Ambil transaksi dan urutkan berdasarkan tanggal (kronologis)
  const allTransactions = await db.transactions.orderBy('date').toArray();
  const stocks = await db.stocks.toArray();
  const stockMap = new Map(stocks.map(s => [s.id!, s]));

  // Tentukan batas waktu setahun terakhir
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

  // Akumulator metrik 1 tahun terakhir
  let dividenSetahun = 0;
  let labaRealisasiSetahun = 0;
  let feeSetahun = 0;
  let jumlahTransaksiSetahun = 0;

  // Posisi berjalan per saham
  const stockDataMap = new Map<number, { qty: number; avgCost: number }>();

  // Iterasi secara kronologis dari transaksi pertama hingga terakhir
  for (const t of allTransactions) {
    const isRecent = new Date(t.date) >= oneYearAgo;

    if (isRecent) {
      jumlahTransaksiSetahun++;
    }

    if (t.type === 'DIVIDEND') {
      if (isRecent) {
        dividenSetahun += t.dividendAmount ?? 0;
      }
      continue;
    }

    if (isRecent && (t.type === 'BUY' || t.type === 'SELL')) {
      feeSetahun += t.fee || 0;
    }

    // Ambil atau inisialisasi saldo saham saat ini
    const pos = stockDataMap.get(t.stockId) || { qty: 0, avgCost: 0 };

    if (t.type === 'BUY') {
      const totalBuyValue = (t.quantity * t.price) + (t.fee || 0);
      
      if (pos.qty === 0) {
        // RESET BERLAKU: Jika saldo nol, harga rata-rata menjadi murni modal transaksi ini
        pos.avgCost = totalBuyValue / t.quantity;
      } else {
        // MOVING AVERAGE: Jika masih ada sisa saham, hitung rata-rata modal lama + modal baru
        const currentCapital = pos.qty * pos.avgCost;
        pos.avgCost = (currentCapital + totalBuyValue) / (pos.qty + t.quantity);
      }
      pos.qty += t.quantity;

    } else if (t.type === 'SELL') {
      const netSellValue = (t.quantity * t.price) - (t.fee || 0);
      const costBasis = t.quantity * pos.avgCost; // Modal barang yang dijual
      const realizedGain = netSellValue - costBasis; // Keuntungan nyata dari transaksi ini

      // Hanya tambahkan ke laporan jika transaksi terjadi setahun terakhir
      if (isRecent) {
        labaRealisasiSetahun += realizedGain;
      }

      pos.qty -= t.quantity;

      // Aturan Mutlak: Cegah floating point error dan reset cost basis jika habis terjual
      if (pos.qty <= 0) {
        pos.qty = 0;
        pos.avgCost = 0; 
      }
    }

    stockDataMap.set(t.stockId, pos);
  }

  // Siapkan data saham untuk output portofolio berjalan
  const saham: PortfolioSnapshot['saham'] = [];
  let totalNilaiBuku = 0;

  for (const [stockId, pos] of stockDataMap.entries()) {
    // Hanya saham yang posisinya tidak kosong (qty > 0)
    if (pos.qty > 0) {
      const nilaiBuku = pos.qty * pos.avgCost;
      totalNilaiBuku += nilaiBuku;
      const stock = stockMap.get(stockId);
      
      saham.push({
        symbol: stock?.symbol ?? '???',
        nama: stock?.name ?? '',
        jumlahLembar: pos.qty,
        avgCost: pos.avgCost,
        nilaiBuku,
        alokasi: 0, // Akan dihitung ulang di langkah berikutnya
      });
    }
  }

  // Hitung persentase alokasi masing-masing saham
  for (const s of saham) {
    s.alokasi = totalNilaiBuku > 0 ? (s.nilaiBuku / totalNilaiBuku) * 100 : 0;
  }

  const totalAset = kas + totalNilaiBuku;

  return {
    totalAset,
    kas,
    nilaiPortofolio: totalNilaiBuku,
    saham,
    dividenSetahun,
    labaRealisasiSetahun,
    feeSetahun,
    jumlahTransaksiSetahun,
  };
}