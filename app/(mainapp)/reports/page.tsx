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
import Modal from '@/components/ui/Modal';

export default function ReportsPage() {
  const [balance, setBalance] = useState<BalanceSheet | null>(null);
  const [income, setIncome] = useState<IncomeStatement | null>(null);
  const [cashFlow, setCashFlow] = useState<CashFlow | null>(null);
  const [loading, setLoading] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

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

  // Analisis Lanjutan untuk Cards
  const analysisCards = useMemo(() => {
    if (!balance || !income || !cashFlow) return null;

    const { totalAset, kas } = balance.aset;
    const { labaBersih, bebanFee, totalPendapatan, pendapatanDividen } = income;

    // 1. Rasio Likuiditas Kas (% Uang tunai dari total aset)
    const cashRatio = totalAset > 0 ? (kas / totalAset) * 100 : 0;
    
    // 2. Rasio Efisiensi Transaksi (Berapa % profit yang dimakan oleh fee broker)
    // Hindari pembagian dengan nol atau angka negatif
    const grossProfit = totalPendapatan + bebanFee; 
    const feeRatio = grossProfit > 0 ? (bebanFee / grossProfit) * 100 : 0;

    // 3. Kontribusi Dividen thd Total Laba
    const dividendContribution = labaBersih > 0 ? (pendapatanDividen / labaBersih) * 100 : 0;

    return {
      labaBersih,
      cashRatio,
      feeRatio,
      dividendContribution,
      pendapatanDividen
    };
  }, [balance, income, cashFlow]);

  const yearOptions = [
    { value: '', label: 'Semua Tahun' },
    ...availableYears.map(y => ({ value: y, label: y })),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-3xl font-bold text-gray-800">Laporan Keuangan</h1>
        <Button 
          variant="secondary" 
          onClick={() => setShowGuide(true)}
          className="mt-4 sm:mt-0"
        >
          <svg className="w-5 h-5 inline-block mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Cara Membaca Laporan
        </Button>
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
      </div>

      {loading ? (
        <div className="text-center py-10">
          <p className="text-gray-500">Memuat laporan...</p>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Laporan 1: Neraca */}
          <section className="bg-white rounded-xl shadow p-6 border-l-4 border-indigo-500">
            <h2 className="text-xl font-semibold text-gray-800 mb-1">⚖️ Neraca (Posisi Keuangan)</h2>
            <p className="text-sm text-gray-500 mb-4">
              Nilai kekayaan Anda di bursa pada saat ini (atau pada akhir periode yang dipilih).
            </p>
            {balance && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Aset</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Kas RDN</span>
                      <span className="font-medium">{formatCurrency(balance.aset.kas)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Nilai Buku Saham</span>
                      <span className="font-medium">{formatCurrency(balance.aset.nilaiPortofolio)}</span>
                    </div>
                    <div className="flex justify-between border-t border-gray-200 pt-2 mt-2">
                      <span className="font-semibold text-gray-800">Total Aset</span>
                      <span className="font-semibold">{formatCurrency(balance.aset.totalAset)}</span>
                    </div>
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Ekuitas</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Kekayaan Bersih</span>
                      <span className="font-bold text-indigo-600">{formatCurrency(balance.ekuitas)}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Laporan 2: Laba Rugi */}
          <section className="bg-white rounded-xl shadow p-6 border-l-4 border-green-500">
            <h2 className="text-xl font-semibold text-gray-800 mb-1">📈 Laporan Laba Rugi</h2>
            <p className="text-sm text-gray-500 mb-4">
              Rekap uang nyata yang sudah berhasil Anda cetak (realized) dari dividen dan penjualan saham.
            </p>
            {income && (
              <div className="max-w-md">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Dividen Diterima</span>
                    <span className="font-medium">{formatCurrency(income.pendapatanDividen)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Keuntungan/Kerugian Jual Saham</span>
                    <span className={`font-medium ${income.keuntunganRealisasi >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {income.keuntunganRealisasi >= 0 ? '+' : ''}{formatCurrency(income.keuntunganRealisasi)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-gray-200 pt-2 mt-2">
                    <span className="font-semibold text-gray-800">Laba Kotor</span>
                    <span className="font-semibold">{formatCurrency(income.totalPendapatan)}</span>
                  </div>
                  <div className="flex justify-between mt-4">
                    <span className="text-gray-600">Beban Fee Broker</span>
                    <span className="font-medium text-red-600">({formatCurrency(income.bebanFee)})</span>
                  </div>
                  <div className="flex justify-between border-t border-gray-200 pt-2 mt-4 bg-gray-50 p-2 rounded">
                    <span className="font-semibold text-lg text-gray-800">Laba Bersih Realisasi</span>
                    <span className={`font-bold text-lg ${income.labaBersih >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {formatCurrency(income.labaBersih)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Laporan 3: Arus Kas */}
          <section className="bg-white rounded-xl shadow p-6 border-l-4 border-blue-500">
            <h2 className="text-xl font-semibold text-gray-800 mb-1">💧 Arus Kas (Cash Flow)</h2>
            <p className="text-sm text-gray-500 mb-4">
              Pelacakan perpindahan uang tunai. Berguna untuk melihat apakah Anda lebih banyak memompa uang ke RDN atau menariknya.
            </p>
            {cashFlow && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Arus Masuk (Inflow)</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Top Up RDN</span>
                      <span className="font-medium">{formatCurrency(cashFlow.arusMasuk.setoran)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Hasil Jual Saham</span>
                      <span className="font-medium">{formatCurrency(cashFlow.arusMasuk.penjualan)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Penerimaan Dividen</span>
                      <span className="font-medium">{formatCurrency(cashFlow.arusMasuk.dividen)}</span>
                    </div>
                    <div className="flex justify-between border-t border-gray-200 pt-2 mt-2">
                      <span className="font-semibold text-gray-800">Total Masuk</span>
                      <span className="font-semibold text-green-600">
                        {formatCurrency(cashFlow.arusMasuk.total)}
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Arus Keluar (Outflow)</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Uang Dibelikan Saham</span>
                      <span className="font-medium text-red-600">
                        ({formatCurrency(cashFlow.arusKeluar.pembelian)})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Tarik Dana (WD)</span>
                      <span className="font-medium text-red-600">
                        ({formatCurrency(cashFlow.arusKeluar.penarikan)})
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-gray-200 pt-2 mt-2">
                      <span className="font-semibold text-gray-800">Total Keluar</span>
                      <span className="font-semibold text-red-600">
                        ({formatCurrency(cashFlow.arusKeluar.total)})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-blue-50 p-4 rounded-xl">
                  <h3 className="text-sm font-medium text-blue-800 uppercase tracking-wider mb-3">Perubahan Kas RDN</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-blue-900">Saldo Awal</span>
                      <span className="font-medium text-blue-900">{formatCurrency(cashFlow.saldoAwal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-blue-900">Arus Kas Bersih</span>
                      <span className="font-medium text-blue-900">
                        {formatCurrency(cashFlow.arusMasuk.total - cashFlow.arusKeluar.total)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-blue-200 pt-2 mt-2">
                      <span className="font-bold text-blue-900">Saldo Akhir</span>
                      <span className="font-bold text-blue-900">{formatCurrency(cashFlow.saldoAkhir)}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Section Baru: Analisis Otomatis */}
          {analysisCards && (
            <section>
              <h2 className="text-xl font-semibold text-gray-800 mb-4">💡 Analisis Kinerja Periode Ini</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                
                {/* Metrik 1: Laba Bersih */}
                <div className={`p-5 rounded-xl border ${analysisCards.labaBersih >= 0 ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
                  <h3 className="text-sm font-medium text-gray-600 mb-1">Hasil Operasional (Laba Bersih)</h3>
                  <p className={`text-2xl font-bold ${analysisCards.labaBersih >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                    {analysisCards.labaBersih >= 0 ? 'Profit' : 'Rugi'}
                  </p>
                  <p className="text-xs text-gray-600 mt-2">
                    {analysisCards.labaBersih >= 0 
                      ? 'Strategi Anda sukses menghasilkan uang tunai bersih melebihi biaya transaksi.'
                      : 'Kerugian realisasi atau fee broker menggerus modal Anda. Pertimbangkan untuk hold atau evaluasi cut-loss.'}
                  </p>
                </div>

                {/* Metrik 2: Likuiditas (Cash Ratio) */}
                <div className="p-5 rounded-xl border bg-blue-50 border-blue-200">
                  <h3 className="text-sm font-medium text-gray-600 mb-1">Porsi Uang Tunai (Cash Ratio)</h3>
                  <p className="text-2xl font-bold text-blue-700">
                    {analysisCards.cashRatio.toFixed(1)}%
                  </p>
                  <p className="text-xs text-gray-600 mt-2">
                    {analysisCards.cashRatio < 10 
                      ? 'Porsi kas sangat kecil. Anda nyaris "full invest". Hati-hati jika pasar anjlok mendadak.'
                      : analysisCards.cashRatio > 50
                      ? 'Porsi kas Anda sangat besar (di atas 50%). Banyak dana yang "menganggur" tidak dibelikan saham.'
                      : 'Alokasi likuiditas cukup sehat untuk menampung koreksi pasar.'}
                  </p>
                </div>

                {/* Metrik 3: Efisiensi Biaya Broker */}
                <div className="p-5 rounded-xl border bg-orange-50 border-orange-200">
                  <h3 className="text-sm font-medium text-gray-600 mb-1">Rasio Beban Fee Broker</h3>
                  <p className="text-2xl font-bold text-orange-700">
                    {analysisCards.feeRatio > 0 ? analysisCards.feeRatio.toFixed(1) + '%' : '0%'}
                  </p>
                  <p className="text-xs text-gray-600 mt-2">
                    {analysisCards.feeRatio > 15 
                      ? 'Fee terlalu tinggi! Anda sering jual-beli cepat (overtrading) tapi profitnya tipis.'
                      : 'Efisiensi transaksi sangat baik. Biaya operasional terjaga dengan rendah.'}
                  </p>
                </div>

                {/* Metrik 4: Kekuatan Dividen */}
                <div className="p-5 rounded-xl border bg-purple-50 border-purple-200">
                  <h3 className="text-sm font-medium text-gray-600 mb-1">Passive Income (Dividen)</h3>
                  <p className="text-2xl font-bold text-purple-700">
                    {formatCurrency(analysisCards.pendapatanDividen)}
                  </p>
                  <p className="text-xs text-gray-600 mt-2">
                    Menyumbang <strong>{analysisCards.dividendContribution.toFixed(1)}%</strong> dari total keuntungan realisasi.
                    {analysisCards.dividendContribution > 50 && ' Portofolio Anda tangguh bersandar pada pembagian dividen rutin.'}
                  </p>
                </div>

              </div>
            </section>
          )}
        </div>
      )}

      {/* Modal Guide Membaca Laporan */}
      {showGuide && (
        <Modal onClose={() => setShowGuide(false)} title="Cara Mengukur Keberhasilan Investasi Anda">
          <div className="space-y-4 text-sm text-gray-700">
            <p>
              Terdapat perbedaan yang harus dipahami antara keuntungan yang sudah <strong>cair ke dompet Anda (Realisasi)</strong>, dan keuntungan yang <strong>masih berupa barang (Floating/Unrealized)</strong>.
            </p>
            
            <div className="bg-green-50 p-4 rounded-lg border border-green-200">
              <h4 className="font-bold text-green-800 text-base mb-1">1. Laba Bersih (Di Laporan Laba Rugi)</h4>
              <p className="mb-2"><strong>Ini adalah Uang Tunai Nyata.</strong> Asalnya dari selisih Harga Jual dengan Harga Beli saham yang <u>sudah Anda jual</u>, ditambah Dividen, lalu dikurangi biaya (*fee*) broker.</p>
              <ul className="list-disc pl-5 space-y-1">
                <li><strong>Positif (Laba):</strong> Strategi Anda terbukti berhasil mencetak uang.</li>
                <li><strong>Negatif (Rugi):</strong> Anda lebih sering <em>cut-loss</em> di harga rendah, atau keuntungan dagang Anda habis dimakan *fee* broker karena terlalu sering jual-beli (*overtrading*).</li>
              </ul>
            </div>

            <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-200">
              <h4 className="font-bold text-indigo-800 text-base mb-1">2. Unrealized Gain (Di Halaman Dashboard)</h4>
              <p className="mb-2"><strong>Ini adalah Potensi Masa Depan.</strong> Angka ini membandingkan Harga Modal (Nilai Buku) saham yang masih Anda simpan/<em>hold</em>, dengan Harga Pasar (*Market Price*) saat ini.</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Bila hijau, Anda sedang menunggangi saham yang harganya naik, namun uangnya belum masuk ke RDN selama sahamnya belum Anda jual.</li>
              </ul>
            </div>

            <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
              <h4 className="font-bold text-purple-800 text-base mb-1">3. Ekuitas (Di Laporan Neraca)</h4>
              <p>
                <strong>Ini adalah Indikator Kekayaan Utama Anda.</strong><br/>
                Cara paling mudah menilai keberhasilan jangka panjang adalah dengan menanyakan: <em>"Jika seluruh saham saya saat ini dijual semua menjadi tunai (Kas RDN), apakah totalnya lebih besar dari semua uang jajan yang pernah saya transfer (Setor Tunai) dari ATM?"</em> Jika iya, maka investasi Anda bertumbuh mengalahkan inflasi.
              </p>
            </div>
            
            <div className="flex justify-end pt-4">
              <Button onClick={() => setShowGuide(false)} variant="primary">Saya Mengerti</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}