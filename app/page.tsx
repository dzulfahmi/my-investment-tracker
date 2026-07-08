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

  useEffect(() => {
    async function load() {
      // Saldo kas terkini
      const lastCash = await db.cashJournals.orderBy('date').reverse().first();
      setCash(lastCash?.balanceAfter ?? 0);

      const allTransactions = await db.transactions.toArray();
      const stocks = await db.stocks.toArray();
      const stockMap = new Map(stocks.map(s => [s.id!, s.symbol]));

      const stockDataMap = new Map<
        number,
        { buyQty: number; sellQty: number; totalBuyCost: number }
      >();

      let totalDividenCalc = 0;
      let totalInvestCalc = 0;
      let totalFeeCalc = 0;

      for (const t of allTransactions) {
        if (t.type === 'DIVIDEND') {
          totalDividenCalc += t.dividendAmount ?? 0;
          continue;
        }

        if (t.type === 'BUY' || t.type === 'SELL') {
          totalFeeCalc += t.fee || 0;
        }

        const entry = stockDataMap.get(t.stockId) || {
          buyQty: 0,
          sellQty: 0,
          totalBuyCost: 0,
        };

        if (t.type === 'BUY') {
          entry.buyQty += t.quantity;
          entry.totalBuyCost += t.quantity * t.price + t.fee;
        } else if (t.type === 'SELL') {
          entry.sellQty += t.quantity;
        }

        stockDataMap.set(t.stockId, entry);
      }

      setTotalDividen(totalDividenCalc);
      setTotalFee(totalFeeCalc);

      // Proses portofolio
      const portfolioItems: PortfolioItem[] = [];
      let activeCount = 0;
      let totalLembar = 0;

      for (const [stockId, data] of stockDataMap.entries()) {
        const netQty = data.buyQty - data.sellQty;
        totalInvestCalc += data.totalBuyCost;

        if (netQty > 0) {
          activeCount++;
          totalLembar += netQty;

          const symbol = stockMap.get(stockId) || '???';
          const avgCost = data.buyQty > 0 ? data.totalBuyCost / data.buyQty : 0;
          const bookValue = avgCost * netQty;

          portfolioItems.push({
            stockId,
            symbol,
            netQuantity: netQty,
            totalBuyCost: data.totalBuyCost,
            avgCost,
            bookValue,
            allocation: 0,
          });
        }
      }

      const totalBookValue = portfolioItems.reduce((sum, item) => sum + item.bookValue, 0);

      const finalPortfolio = portfolioItems
        .map(item => ({
          ...item,
          allocation: totalBookValue > 0 ? (item.bookValue / totalBookValue) * 100 : 0,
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
          subtitle="Total pembelian saham"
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
      <div className="bg-white rounded-xl shadow p-6">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Portofolio Saham</h2>
        {portfolio.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left border-b border-gray-200">
                  <th className="pb-3 font-semibold text-gray-600">Kode</th>
                  <th className="pb-3 font-semibold text-gray-600 text-right">Jumlah (lbr)</th>
                  <th className="pb-3 font-semibold text-gray-600 text-right">Harga Rata‑rata</th>
                  <th className="pb-3 font-semibold text-gray-600 text-right">Nilai Buku</th>
                  <th className="pb-3 font-semibold text-gray-600 text-right">Alokasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {portfolio.map((item) => (
                  <tr key={item.stockId} className="hover:bg-gray-50">
                    <td className="py-3 font-medium">{item.symbol}</td>
                    <td className="py-3 text-right">{formatNumber(item.netQuantity)}</td>
                    <td className="py-3 text-right">{formatCurrency(item.avgCost)}</td>
                    <td className="py-3 text-right">{formatCurrency(item.bookValue)}</td>
                    <td className="py-3 text-right">
                      <span className="inline-block bg-green-100 text-green-800 text-xs px-2 py-0.5 rounded-full">
                        {formatPercent(item.allocation)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-gray-500">Belum ada saham dalam portofolio.</p>
        )}
      </div>

      {/* Panel Bawah */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow p-6">
          <h3 className="text-lg font-semibold text-gray-700 mb-4">Nilai Pasar Portofolio</h3>
          <p className="text-gray-500 text-sm">
            Fitur ini akan menampilkan nilai pasar terkini dari saham yang Anda miliki, berdasarkan harga dari Bursa Efek Indonesia.
          </p>
          <div className="mt-4 flex items-center text-indigo-600">
            <svg className="w-5 h-5 mr-2 animate-pulse" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
            </svg>
            Segera hadir
          </div>
        </div>

        <div className="bg-white rounded-xl shadow p-6">
          <h3 className="text-lg font-semibold text-gray-700 mb-4">Aksi Cepat</h3>
          <div className="space-y-3">
            <Link href="/transactions" className="flex items-center p-3 bg-gray-50 rounded-lg hover:bg-green-50 transition-colors group">
              <div className="p-2 bg-green-100 rounded-lg group-hover:bg-green-200">
                <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </div>
              <span className="ml-3 text-gray-700 font-medium">Catat Transaksi Baru</span>
            </Link>
            <Link href="/performance" className="flex items-center p-3 bg-gray-50 rounded-lg hover:bg-blue-50 transition-colors group">
              <div className="p-2 bg-blue-100 rounded-lg group-hover:bg-blue-200">
                <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <span className="ml-3 text-gray-700 font-medium">Lihat Performa Syariah</span>
            </Link>
            <Link href="/reports" className="flex items-center p-3 bg-gray-50 rounded-lg hover:bg-purple-50 transition-colors group">
              <div className="p-2 bg-purple-100 rounded-lg group-hover:bg-purple-200">
                <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <span className="ml-3 text-gray-700 font-medium">Laporan Keuangan</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}