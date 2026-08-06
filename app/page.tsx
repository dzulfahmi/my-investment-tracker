// app/page.tsx
'use client';
import React, { useEffect, useState } from 'react';
import { db } from '@/lib/db';
import Link from 'next/link';
import StatCard from '@/components/StatCard';

interface PortfolioItem {
  stockId: number;
  symbol: string;
  netQuantity: number;
  totalBuyCost: number;
  avgCost: number;
  bookValue: number;
  allocation: number;
}

export default function Dashboard() {
  const [cash, setCash] = useState<number>(0);
  const [totalInvest, setTotalInvest] = useState<number>(0);
  const [totalDividen, setTotalDividen] = useState<number>(0);
  const [totalFee, setTotalFee] = useState<number>(0);
  const [activeStocks, setActiveStocks] = useState<number>(0);
  const [totalShares, setTotalShares] = useState<number>(0);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);

  const [marketPrices, setMarketPrices] = useState<Record<string, number | null>>({});
  const [marketValueTotal, setMarketValueTotal] = useState<number | null>(null);
  const [unrealizedGain, setUnrealizedGain] = useState<number | null>(null);
  const [marketLoading, setMarketLoading] = useState(false);
  const [marketError, setMarketError] = useState<string | null>(null);

  // Ambil data harga pasar (tetap sama)
  useEffect(() => {
    if (portfolio.length === 0) {
      setMarketValueTotal(null);
      setUnrealizedGain(null);
      setMarketPrices({});
      return;
    }

    const fetchMarketPrices = async () => {
      setMarketLoading(true);
      setMarketError(null);
      const symbols = portfolio.map(item => item.symbol);
      const prices: Record<string, number | null> = {};

      const promises = symbols.map(async (symbol) => {
        try {
          const res = await fetch(`/api/stock/${symbol}`);
          if (!res.ok) throw new Error('Gagal');
          const data = await res.json();
          prices[symbol] = data.regularMarketPrice ?? null;
        } catch {
          prices[symbol] = null;
        }
      });

      await Promise.allSettled(promises);
      setMarketPrices(prices);

      let totalMarketValue = 0;
      let totalBookValue = 0;
      for (const item of portfolio) {
        const price = prices[item.symbol];
        if (price != null) {
          totalMarketValue += item.netQuantity * price;
          totalBookValue += item.bookValue;
        }
      }
      setMarketValueTotal(totalMarketValue);
      if (totalBookValue > 0) {
        setUnrealizedGain(totalMarketValue - totalBookValue);
      } else {
        setUnrealizedGain(null);
      }
      setMarketLoading(false);
    };

    fetchMarketPrices();
  }, [portfolio]);

  // Kalkulasi Portofolio yang Diperbaiki
  useEffect(() => {
    async function load() {
      // 1. Saldo kas terkini
      const lastCash = await db.cashJournals.orderBy('date').reverse().first();
      setCash(lastCash?.balanceAfter ?? 0);

      // 2. Ambil transaksi berurutan (kronologis) sangat penting untuk akurasi Avg Price
      const allTransactions = await db.transactions.orderBy('date').toArray();
      const stocks = await db.stocks.toArray();
      const stockMap = new Map(stocks.map(s => [s.id!, s.symbol]));

      // Map untuk menyimpan running balance per saham
      const stockDataMap = new Map<number, { qty: number; avgCost: number }>();

      let totalDividenCalc = 0;
      let totalFeeCalc = 0;

      // 3. Proses Transaksi
      for (const t of allTransactions) {
        if (t.type === 'DIVIDEND') {
          totalDividenCalc += t.dividendAmount ?? 0;
          continue;
        }

        if (t.type === 'BUY' || t.type === 'SELL') {
          totalFeeCalc += t.fee || 0;
        }

        const pos = stockDataMap.get(t.stockId) || { qty: 0, avgCost: 0 };

        if (t.type === 'BUY') {
          const totalBuyValue = (t.quantity * t.price) + (t.fee || 0);
          
          if (pos.qty === 0) {
            // Logic Reset: Modal murni baru jika sebelumnya habis
            pos.avgCost = totalBuyValue / t.quantity;
          } else {
            // Logic Moving Average
            const currentCapital = pos.qty * pos.avgCost;
            pos.avgCost = (currentCapital + totalBuyValue) / (pos.qty + t.quantity);
          }
          pos.qty += t.quantity;
          
        } else if (t.type === 'SELL') {
          pos.qty -= t.quantity;
          
          // Pencegahan selisih desimal & Reset avgCost jika barang habis
          if (pos.qty <= 0) {
            pos.qty = 0;
            pos.avgCost = 0; 
          }
        }

        stockDataMap.set(t.stockId, pos);
      }

      setTotalDividen(totalDividenCalc);
      setTotalFee(totalFeeCalc);

      // 4. Proses Portofolio Aktif
      const portfolioItems: PortfolioItem[] = [];
      let activeCount = 0;
      let totalLembar = 0;
      let totalInvestCalc = 0; // Total nilai buku modal saat ini

      for (const [stockId, pos] of stockDataMap.entries()) {
        if (pos.qty > 0) {
          activeCount++;
          totalLembar += pos.qty;

          const symbol = stockMap.get(stockId) || '???';
          const bookValue = pos.qty * pos.avgCost;
          totalInvestCalc += bookValue;

          portfolioItems.push({
            stockId,
            symbol,
            netQuantity: pos.qty,
            totalBuyCost: bookValue, // Disesuaikan: memakai bookValue saat ini
            avgCost: pos.avgCost,
            bookValue,
            allocation: 0,
          });
        }
      }

      // 5. Hitung Persentase Alokasi
      const finalPortfolio = portfolioItems
        .map(item => ({
          ...item,
          allocation: totalInvestCalc > 0 ? (item.bookValue / totalInvestCalc) * 100 : 0,
        }))
        .sort((a, b) => b.allocation - a.allocation);

      setTotalInvest(totalInvestCalc);
      setActiveStocks(activeCount);
      setTotalShares(totalLembar);
      setPortfolio(finalPortfolio);
    }

    load();
  }, []);

  // Formatting helpers
  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(val);

  const formatPercent = (val: number) => val.toFixed(1) + '%';
  const formatNumber = (val: number) => new Intl.NumberFormat('id-ID').format(val);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">Dashboard</h1>
          <p className="text-gray-500 mt-1">Ringkasan portofolio investasi Anda</p>
        </div>
        <Link
          href="/transactions"
          className="mt-4 sm:mt-0 inline-flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors shadow"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Tambah Transaksi
        </Link>
      </div>

      {/* Stat Cards - 5 kolom di layar besar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6">
        <StatCard
          title="Saldo Kas"
          value={formatCurrency(cash)}
          subtitle="Saldo tersedia"
          gradient="from-emerald-500 to-green-700"
          icon={
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
        />
        <StatCard
          title="Total Investasi"
          value={formatCurrency(totalInvest)}
          subtitle="Nilai modal aktif berjalan"
          gradient="from-sky-500 to-blue-700"
          icon={
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
          }
        />
        <StatCard
          title="Total Dividen"
          value={formatCurrency(totalDividen)}
          subtitle="Pendapatan pasif diterima"
          gradient="from-amber-500 to-orange-600"
          icon={
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
        />
        <StatCard
          title="Total Fee"
          value={formatCurrency(totalFee)}
          subtitle="Biaya transaksi"
          gradient="from-red-500 to-pink-600"
          icon={
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
            </svg>
          }
        />
        <StatCard
          title="Saham Aktif"
          value={`${activeStocks}`}
          subtitle={`Total ${totalShares} lembar`}
          gradient="from-violet-500 to-purple-700"
          icon={
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2 1 3 3 3h10c2 0 3-1 3-3V7M4 7c0-2 1-3 3-3h10c2 0 3 1 3 3M4 7h16" />
            </svg>
          }
        />
      </div>

      {/* Tabel Portofolio */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow p-6">
        <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-4">Portofolio Saham</h2>
        {portfolio.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left border-b border-gray-200 dark:border-gray-700">
                  <th className="pb-3 font-semibold text-gray-600 dark:text-gray-300">Kode</th>
                  <th className="pb-3 font-semibold text-gray-600 dark:text-gray-300 text-right">Jumlah (lbr)</th>
                  <th className="pb-3 font-semibold text-gray-600 dark:text-gray-300 text-right">Harga Rata‑rata</th>
                  <th className="pb-3 font-semibold text-gray-600 dark:text-gray-300 text-right">Nilai Buku</th>
                  <th className="pb-3 font-semibold text-gray-600 dark:text-gray-300 text-right">Alokasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {portfolio.map((item) => (
                  <tr key={item.stockId} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <td className="py-3 font-medium text-gray-900 dark:text-gray-100">{item.symbol}</td>
                    <td className="py-3 text-right text-gray-900 dark:text-gray-100">{formatNumber(item.netQuantity)}</td>
                    <td className="py-3 text-right text-gray-900 dark:text-gray-100">{formatCurrency(item.avgCost)}</td>
                    <td className="py-3 text-right text-gray-900 dark:text-gray-100">{formatCurrency(item.bookValue)}</td>
                    <td className="py-3 text-right">
                      <span className="inline-block bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 text-xs px-2 py-0.5 rounded-full">
                        {formatPercent(item.allocation)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-gray-500 dark:text-gray-400">Belum ada saham dalam portofolio.</p>
        )}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow p-6">
        <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-4">Nilai Pasar Portofolio</h2>
        {marketLoading ? (
          <div className="flex items-center text-indigo-600 dark:text-indigo-400">
            <svg className="w-5 h-5 mr-2 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Mengambil harga pasar...
          </div>
        ) : marketValueTotal != null ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">Total Nilai Pasar</p>
                <p className="text-2xl font-bold text-indigo-700 dark:text-indigo-400">{formatCurrency(marketValueTotal)}</p>
              </div>
              <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">Unrealized Gain/Loss</p>
                <p className={`text-2xl font-bold ${unrealizedGain != null && unrealizedGain >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                  {unrealizedGain != null ? (unrealizedGain >= 0 ? '+' : '') + formatCurrency(unrealizedGain) : '—'}
                </p>
              </div>
              <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">Persentase</p>
                <p className={`text-2xl font-bold ${unrealizedGain != null && unrealizedGain >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                  {portfolio.reduce((sum, item) => sum + item.bookValue, 0) > 0 && unrealizedGain != null
                    ? (unrealizedGain / portfolio.reduce((sum, item) => sum + item.bookValue, 0) * 100).toFixed(2) + '%'
                    : '—'}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="text-left border-b border-gray-200 dark:border-gray-700">
                    <th className="pb-2 font-semibold text-gray-600 dark:text-gray-300">Kode</th>
                    <th className="pb-2 font-semibold text-gray-600 dark:text-gray-300 text-right">Jumlah</th>
                    <th className="pb-2 font-semibold text-gray-600 dark:text-gray-300 text-right">Harga Pasar</th>
                    <th className="pb-2 font-semibold text-gray-600 dark:text-gray-300 text-right">Nilai Pasar</th>
                    <th className="pb-2 font-semibold text-gray-600 dark:text-gray-300 text-right">Nilai Buku</th>
                    <th className="pb-2 font-semibold text-gray-600 dark:text-gray-300 text-right">Gain/Loss</th>
                    <th className="pb-2 font-semibold text-gray-600 dark:text-gray-300 text-right">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {portfolio.map((item) => {
                    const marketPrice = marketPrices[item.symbol];
                    const marketValue = marketPrice != null ? item.netQuantity * marketPrice : null;
                    const gain = marketValue != null ? marketValue - item.bookValue : null;
                    const gainPercent = item.bookValue > 0 && gain != null ? (gain / item.bookValue) * 100 : null;
                    return (
                      <tr key={item.stockId} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                        <td className="py-2 font-medium text-gray-900 dark:text-gray-100">{item.symbol}</td>
                        <td className="py-2 text-right text-gray-900 dark:text-gray-100">{formatNumber(item.netQuantity)}</td>
                        <td className="py-2 text-right text-gray-900 dark:text-gray-100">{marketPrice != null ? formatCurrency(marketPrice) : '—'}</td>
                        <td className="py-2 text-right text-gray-900 dark:text-gray-100">{marketValue != null ? formatCurrency(marketValue) : '—'}</td>
                        <td className="py-2 text-right text-gray-900 dark:text-gray-100">{formatCurrency(item.bookValue)}</td>
                        <td className={`py-2 text-right font-medium ${gain != null && gain >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                          {gain != null ? (gain >= 0 ? '+' : '') + formatCurrency(gain) : '—'}
                        </td>
                        <td className={`py-2 text-right font-medium ${gainPercent != null && gainPercent >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                          {gainPercent != null ? gainPercent.toFixed(2) + '%' : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-4">Harga pasar berdasarkan data terkini (delay 15 menit)</p>
          </>
        ) : (
          <p className="text-gray-500 dark:text-gray-400 text-sm">Tidak dapat mengambil data harga. Pastikan koneksi internet tersedia.</p>
        )}
      </div>

      {/* Aksi Cepat - Full Width */}
      <div className="bg-white rounded-xl shadow p-6">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Aksi Cepat</h2>
        <div className="flex flex-wrap gap-4">
          <Link href="/transactions" className="flex items-center p-4 bg-gray-50 rounded-lg hover:bg-green-50 transition-colors group">
            <div className="p-3 bg-green-100 rounded-lg group-hover:bg-green-200">
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
            </div>
            <div className="ml-4">
              <p className="font-medium text-gray-800">Catat Transaksi</p>
              <p className="text-sm text-gray-500">Beli, Jual, Dividen</p>
            </div>
          </Link>

          <Link href="/performance" className="flex items-center p-4 bg-gray-50 rounded-lg hover:bg-blue-50 transition-colors group">
            <div className="p-3 bg-blue-100 rounded-lg group-hover:bg-blue-200">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <div className="ml-4">
              <p className="font-medium text-gray-800">Performa Syariah</p>
              <p className="text-sm text-gray-500">Harga & kinerja saham DES</p>
            </div>
          </Link>

          <Link href="/reports" className="flex items-center p-4 bg-gray-50 rounded-lg hover:bg-purple-50 transition-colors group">
            <div className="p-3 bg-purple-100 rounded-lg group-hover:bg-purple-200">
              <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div className="ml-4">
              <p className="font-medium text-gray-800">Laporan Keuangan</p>
              <p className="text-sm text-gray-500">Neraca, Laba Rugi, Arus Kas</p>
            </div>
          </Link>
        </div>
      </div>
      
    </div>
  );
}