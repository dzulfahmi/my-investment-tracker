// app/dividends/page.tsx
'use client';
import { DividendStockSummary, DividendTransaction, getAllDividendTransactions, getDividendSummaries } from '@/services/dividendService';
import React, { useEffect, useState, useMemo } from 'react';
import Select from '@/components/ui/Select'; // pastikan komponen Select tersedia

export default function DividendsPage() {
  const [summaries, setSummaries] = useState<DividendStockSummary[]>([]);
  const [transactions, setTransactions] = useState<DividendTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAllTx, setShowAllTx] = useState(false);
  const [selectedSymbol, setSelectedSymbol] = useState<string>(''); // '' berarti semua

  useEffect(() => {
    async function load() {
      const [sum, tx] = await Promise.all([
        getDividendSummaries(),
        getAllDividendTransactions(),
      ]);
      setSummaries(sum);
      setTransactions(tx);
      setLoading(false);
    }
    load();
  }, []);

  // Ambil daftar simbol unik dari transaksi dividen
  const symbolOptions = useMemo(() => {
    const symbols = Array.from(new Set(transactions.map(tx => tx.symbol))).sort();
    return [
      { value: '', label: 'Semua Saham' },
      ...symbols.map(s => ({ value: s, label: s })),
    ];
  }, [transactions]);

  // Filter transaksi berdasarkan simbol yang dipilih
  const filteredTransactions = useMemo(() => {
    if (!selectedSymbol) return transactions;
    return transactions.filter(tx => tx.symbol === selectedSymbol);
  }, [transactions, selectedSymbol]);

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(val);

  const formatPercent = (val: number) => val.toFixed(2) + '%';
  const formatDate = (date: Date) =>
    new Date(date).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

  const totalDividendAll = summaries.reduce((sum, s) => sum + s.totalDividend, 0);

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold text-gray-800">Kinerja Dividen</h1>

      {loading ? (
        <p className="text-gray-500">Memuat data...</p>
      ) : (
        <>
          {/* Ringkasan total */}
          <div className="bg-white rounded-xl shadow p-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="bg-amber-50 rounded-lg p-4">
                <p className="text-sm text-amber-600 font-medium">Total Dividen Diterima</p>
                <p className="text-3xl font-bold text-amber-800 mt-1">{formatCurrency(totalDividendAll)}</p>
              </div>
              <div className="bg-blue-50 rounded-lg p-4">
                <p className="text-sm text-blue-600 font-medium">Jumlah Emiten</p>
                <p className="text-3xl font-bold text-blue-800 mt-1">{summaries.length}</p>
              </div>
              <div className="bg-green-50 rounded-lg p-4">
                <p className="text-sm text-green-600 font-medium">Transaksi Dividen</p>
                <p className="text-3xl font-bold text-green-800 mt-1">{transactions.length}</p>
              </div>
            </div>
          </div>

          {/* Tabel Ringkasan per Saham */}
          <section className="bg-white rounded-xl shadow p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Ringkasan per Saham</h2>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="text-left border-b border-gray-200">
                    <th className="pb-2 font-semibold text-gray-600">Saham</th>
                    <th className="pb-2 font-semibold text-gray-600 text-right">Total Dividen</th>
                    <th className="pb-2 font-semibold text-gray-600 text-right">Jumlah Tx</th>
                    <th className="pb-2 font-semibold text-gray-600 text-right">Dividen Terakhir</th>
                    <th className="pb-2 font-semibold text-gray-600 text-right">Yield on Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {summaries.map((item) => (
                    <tr key={item.stockId} className="hover:bg-gray-50">
                      <td className="py-2 font-medium">
                        <div>{item.symbol}</div>
                        <div className="text-xs text-gray-500">{item.name}</div>
                      </td>
                      <td className="py-2 text-right font-semibold">{formatCurrency(item.totalDividend)}</td>
                      <td className="py-2 text-right">{item.count}</td>
                      <td className="py-2 text-right text-gray-500">{formatDate(item.lastDividendDate)}</td>
                      <td className="py-2 text-right">
                        {item.yieldOnCost != null ? (
                          <span className="inline-block bg-green-100 text-green-800 text-xs px-2 py-0.5 rounded-full">
                            {formatPercent(item.yieldOnCost)}
                          </span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Riwayat Transaksi Dividen dengan filter simbol */}
          <section className="bg-white rounded-xl shadow p-6">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-4 gap-4">
              <h2 className="text-xl font-semibold text-gray-800">Riwayat Dividen</h2>
              <div className="flex items-center gap-3">
                <div className="w-48">
                  <Select
                    label=""
                    value={selectedSymbol}
                    onChange={e => setSelectedSymbol(e.target.value)}
                    options={symbolOptions}
                  />
                </div>
                <button
                  onClick={() => setShowAllTx(!showAllTx)}
                  className="text-green-600 text-sm hover:underline whitespace-nowrap"
                >
                  {showAllTx ? 'Sembunyikan' : 'Lihat Semua'}
                </button>
              </div>
            </div>
            {showAllTx && (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="text-left border-b border-gray-200">
                      <th className="pb-2 font-semibold text-gray-600">Tanggal</th>
                      <th className="pb-2 font-semibold text-gray-600">Saham</th>
                      <th className="pb-2 font-semibold text-gray-600">Jumlah</th>
                      <th className="pb-2 font-semibold text-gray-600">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-4 text-center text-gray-500">
                          Tidak ada transaksi dividen untuk filter ini.
                        </td>
                      </tr>
                    ) : (
                      filteredTransactions.map((tx) => (
                        <tr key={tx.id} className="hover:bg-gray-50">
                          <td className="py-2">{formatDate(tx.date)}</td>
                          <td className="py-2 font-medium">{tx.symbol}</td>
                          <td className="py-2 ">{formatCurrency(tx.dividendAmount)}</td>
                          <td className="py-2 text-gray-500">{tx.notes || '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}