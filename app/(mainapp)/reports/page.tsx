// app/reports/page.tsx
'use client';
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  getBalanceSheet,
  getIncomeStatement,
  getCashFlow,
  BalanceSheet,
  IncomeStatement,
  CashFlow,
} from '@/services/reportService';
import { db } from '@/lib/db';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Button from '@/components/ui/Button';

export default function ReportsPage() {
  const [balance, setBalance] = useState<BalanceSheet | null>(null);
  const [income, setIncome] = useState<IncomeStatement | null>(null);
  const [cashFlow, setCashFlow] = useState<CashFlow | null>(null);
  const [loading, setLoading] = useState(false);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [availableYears, setAvailableYears] = useState<string[]>([]);

  useEffect(() => {
    const fetchYears = async () => {
      const transactions = await db.transactions.toArray();
      const journals = await db.cashJournals.toArray();
      const yearsSet = new Set<string>();
      [...transactions, ...journals].forEach(item => {
        const year = new Date(item.date).getFullYear().toString();
        yearsSet.add(year);
      });
      setAvailableYears(Array.from(yearsSet).sort());
    };
    fetchYears();
  }, []);

  const loadReports = useCallback(async (start?: Date, end?: Date) => {
    setLoading(true);
    const [b, inc, cf] = await Promise.all([
      getBalanceSheet(start, end),
      getIncomeStatement(start, end),
      getCashFlow(start, end),
    ]);
    setBalance(b);
    setIncome(inc);
    setCashFlow(cf);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleApplyFilter = () => {
    const start = startDate ? new Date(startDate) : undefined;
    const end = endDate ? new Date(endDate) : undefined;
    if (start && end && start > end) {
      alert('Tanggal mulai tidak boleh lebih besar dari tanggal akhir');
      return;
    }
    loadReports(start, end);
  };

  const handleReset = () => {
    setStartDate('');
    setEndDate('');
    setSelectedYear('');
    loadReports();
  };

  const handleYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const year = e.target.value;
    setSelectedYear(year);
    if (year === '') {
      setStartDate('');
      setEndDate('');
      loadReports();
    } else {
      const start = `${year}-01-01`;
      const end = `${year}-12-31`;
      setStartDate(start);
      setEndDate(end);
      loadReports(new Date(start), new Date(end));
    }
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(val);

  // Kesimpulan otomatis berdasarkan data laporan
  const conclusion = useMemo(() => {
    if (!balance || !income || !cashFlow) return '';

    const totalAset = balance.aset.totalAset;
    const ekuitas = balance.ekuitas;
    const labaBersih = income.labaBersih;
    const arusBersih = cashFlow.arusMasuk.total - cashFlow.arusKeluar.total;

    const kondisi =
      totalAset > 0 && ekuitas > 0 ? 'Portofolio Anda memiliki aset bersih positif.' : 'Portofolio Anda masih kecil atau belum memiliki aset.';
    const laba =
      labaBersih >= 0
        ? `Performa investasi menghasilkan laba bersih sebesar ${formatCurrency(labaBersih)}.`
        : `Anda mengalami rugi bersih sebesar ${formatCurrency(Math.abs(labaBersih))}. Evaluasi biaya transaksi dan kinerja saham.`;
    const kas =
      arusBersih >= 0
        ? 'Arus kas Anda positif, menunjukkan likuiditas yang sehat.'
        : 'Arus kas negatif, pastikan Anda memiliki cadangan dana yang cukup.';

    let saran = '';
    if (labaBersih < 0) saran += ' Pertimbangkan untuk mengurangi frekuensi trading atau mencari saham dengan dividen lebih tinggi.';
    if (arusBersih < 0) saran += ' Perhatikan pengeluaran pembelian saham agar tidak menguras kas.';

    return `${kondisi} ${laba} ${kas}${saran}`;
  }, [balance, income, cashFlow]);

  const yearOptions = [
    { value: '', label: 'Semua Tahun' },
    ...availableYears.map(y => ({ value: y, label: y })),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-3xl font-bold text-gray-800">Laporan Keuangan</h1>
      </div>

      {/* Filter Periode + Tahun */}
      <div className="bg-white rounded-xl shadow p-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-full sm:w-auto">
            <Select
              label="Pilih Tahun"
              value={selectedYear}
              onChange={handleYearChange}
              options={yearOptions}
            />
          </div>
          <Input
            label="Tanggal Mulai"
            type="date"
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
          />
          <Input
            label="Tanggal Akhir"
            type="date"
            value={endDate}
            onChange={e => setEndDate(e.target.value)}
          />
          <Button onClick={handleApplyFilter} variant="primary">
            Terapkan
          </Button>
          <Button onClick={handleReset} variant="secondary">
            Reset
          </Button>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          Pilih tahun untuk mengisi otomatis rentang, atau atur manual.
        </p>
      </div>

      {loading ? (
        <div className="text-center py-10">
          <p className="text-gray-500">Memuat laporan...</p>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Neraca */}
          <section className="bg-white rounded-xl shadow p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-1">📊 Neraca</h2>
            <p className="text-sm text-gray-500 italic mb-4">
              Neraca menunjukkan posisi keuangan Anda pada akhir periode: apa yang Anda miliki (aset), apa yang Anda
              hutang (liabilitas), dan kekayaan bersih (ekuitas).
            </p>
            {balance && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Aset</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Kas</span>
                      <span className="font-medium">{formatCurrency(balance.aset.kas)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Nilai Portofolio (buku)</span>
                      <span className="font-medium">{formatCurrency(balance.aset.nilaiPortofolio)}</span>
                    </div>
                    <div className="flex justify-between border-t pt-2 mt-2">
                      <span className="font-semibold text-gray-800">Total Aset</span>
                      <span className="font-semibold">{formatCurrency(balance.aset.totalAset)}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Liabilitas</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Utang</span>
                      <span className="font-medium">{formatCurrency(balance.liabilitas)}</span>
                    </div>
                    <p className="text-xs text-gray-400 mt-2">
                      Saat ini aplikasi belum mencatat utang investasi. Anda dapat menambahkannya secara manual jika
                      diperlukan.
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Ekuitas</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Ekuitas</span>
                      <span className="font-medium">{formatCurrency(balance.ekuitas)}</span>
                    </div>
                    <p className="text-xs text-gray-400 mt-2">
                      Ekuitas adalah kekayaan bersih Anda, yaitu total aset dikurangi liabilitas.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Laporan Laba Rugi */}
          <section className="bg-white rounded-xl shadow p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-1">📈 Laporan Laba Rugi</h2>
            <p className="text-sm text-gray-500 italic mb-4">
              Laporan ini memperlihatkan pendapatan dan beban Anda selama periode tertentu, sehingga Anda tahu apakah
              investasi Anda menghasilkan laba atau rugi.
            </p>
            {income && (
              <div className="max-w-md">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Pendapatan Dividen</span>
                    <span className="font-medium">{formatCurrency(income.pendapatanDividen)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Keuntungan Realisasi</span>
                    <span className={`font-medium ${income.keuntunganRealisasi >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {formatCurrency(income.keuntunganRealisasi)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t pt-2 mt-2">
                    <span className="font-semibold text-gray-800">Total Pendapatan</span>
                    <span className="font-semibold">{formatCurrency(income.totalPendapatan)}</span>
                  </div>

                  <div className="flex justify-between mt-4">
                    <span className="text-gray-600">Beban Fee Transaksi</span>
                    <span className="font-medium text-red-600">({formatCurrency(income.bebanFee)})</span>
                  </div>

                  <div className="flex justify-between border-t pt-2 mt-4">
                    <span className="font-semibold text-lg text-gray-800">Laba/Rugi Bersih</span>
                    <span className={`font-bold text-lg ${income.labaBersih >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {formatCurrency(income.labaBersih)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Arus Kas */}
          <section className="bg-white rounded-xl shadow p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-1">💧 Arus Kas</h2>
            <p className="text-sm text-gray-500 italic mb-4">
              Arus kas menunjukkan uang masuk dan keluar dari aktivitas investasi Anda. Penting untuk memastikan Anda
              selalu memiliki likuiditas yang cukup.
            </p>
            {cashFlow && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Arus Masuk</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Setoran</span>
                      <span className="font-medium">{formatCurrency(cashFlow.arusMasuk.setoran)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Penjualan</span>
                      <span className="font-medium">{formatCurrency(cashFlow.arusMasuk.penjualan)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Dividen</span>
                      <span className="font-medium">{formatCurrency(cashFlow.arusMasuk.dividen)}</span>
                    </div>
                    <div className="flex justify-between border-t pt-2 mt-2">
                      <span className="font-semibold text-gray-800">Total Masuk</span>
                      <span className="font-semibold text-green-600">
                        {formatCurrency(cashFlow.arusMasuk.total)}
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Arus Keluar</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Pembelian</span>
                      <span className="font-medium">
                        ({formatCurrency(cashFlow.arusKeluar.pembelian)})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Penarikan</span>
                      <span className="font-medium">
                        ({formatCurrency(cashFlow.arusKeluar.penarikan)})
                      </span>
                    </div>
                    <div className="flex justify-between border-t pt-2 mt-2">
                      <span className="font-semibold text-gray-800">Total Keluar</span>
                      <span className="font-semibold text-red-600">
                        ({formatCurrency(cashFlow.arusKeluar.total)})
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Ringkasan</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Saldo Awal</span>
                      <span className="font-medium">{formatCurrency(cashFlow.saldoAwal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Arus Bersih</span>
                      <span
                        className={`font-medium ${
                          cashFlow.arusMasuk.total - cashFlow.arusKeluar.total >= 0
                            ? 'text-green-600'
                            : 'text-red-600'
                        }`}
                      >
                        {formatCurrency(cashFlow.arusMasuk.total - cashFlow.arusKeluar.total)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t pt-2 mt-2">
                      <span className="font-semibold text-gray-800">Saldo Akhir</span>
                      <span className="font-semibold">{formatCurrency(cashFlow.saldoAkhir)}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Kesimpulan Otomatis */}
          {balance && income && cashFlow && (
            <section className="bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-xl shadow p-6">
              <h2 className="text-xl font-semibold mb-3">📋 Kesimpulan Kesehatan Investasi</h2>
              <p className="text-white/90 leading-relaxed">{conclusion}</p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}