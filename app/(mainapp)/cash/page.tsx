// app/cash/page.tsx
'use client';
import React, { useEffect, useState, useMemo } from 'react';
import {
  getCashJournals,
  addCashJournal,
  getCurrentBalance,
  recalculateCashBalances,
  deleteCashJournal,
} from '@/services/cashService';
import { CashJournal } from '@/types';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import toast from 'react-hot-toast';
import Modal from '@/components/ui/Modal';
import Select from '@/components/ui/Select';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

export default function CashPage() {
  const [allJournals, setAllJournals] = useState<CashJournal[]>([]);
  const [balance, setBalance] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  // Form state - Tambahkan 'INTEREST' ke union type
  const [formDate, setFormDate] = useState(new Date().toISOString().slice(0, 10));
  const [formDescription, setFormDescription] = useState('Top Up RDN');
  const [formAmount, setFormAmount] = useState<number>(0);
  const [formType, setFormType] = useState<'DEPOSIT' | 'WITHDRAWAL' | 'INTEREST'>('DEPOSIT');

  // Sort & Filter state
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [filterType, setFilterType] = useState<string>('');

  // Hapus state
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  // Tombol rahasia
  const [secretClickCount, setSecretClickCount] = useState(0);
  const [showRecalculateBtn, setShowRecalculateBtn] = useState(false);
  const [recalculating, setRecalculating] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const [j, bal] = await Promise.all([getCashJournals(), getCurrentBalance()]);
    setAllJournals(j);
    setBalance(bal);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredJournals = useMemo(() => {
    let data = [...allJournals];
    if (filterType) {
      data = data.filter(item => item.type === filterType);
    }
    data.sort((a, b) => {
      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      if (dateA !== dateB) return sortOrder === 'asc' ? dateA - dateB : dateB - dateA;
      return sortOrder === 'asc' ? (a.id ?? 0) - (b.id ?? 0) : (b.id ?? 0) - (a.id ?? 0);
    });
    return data;
  }, [allJournals, sortOrder, filterType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Jika DEPOSIT atau INTEREST, nilainya positif. Jika WITHDRAWAL, negatif.
    const amount = (formType === 'DEPOSIT' || formType === 'INTEREST') ? Math.abs(formAmount) : -Math.abs(formAmount);
    
    if (amount === 0) {
      toast.error('Jumlah tidak boleh nol');
      return;
    }
    
    try {
      await addCashJournal(new Date(formDate), formDescription, amount, formType);
      toast.success('Berhasil dicatat');
      setShowForm(false);
      setFormDescription('');
      setFormAmount(0);
      setFormType('DEPOSIT');
      loadData();
    } catch (error) {
      toast.error('Gagal menyimpan');
    }
  };

  // Handler hapus
  const handleDeleteRequest = (id: number) => {
    setDeleteId(id);
    setShowDeleteDialog(true);
  };

  const executeDelete = async () => {
    if (deleteId === null) return;
    try {
      await deleteCashJournal(deleteId);
      toast.success('Transaksi dihapus');
      loadData();
    } catch (error) {
      toast.error('Gagal menghapus');
    }
  };

  const handleSecretClick = () => {
    const newCount = secretClickCount + 1;
    setSecretClickCount(newCount);
    if (newCount >= 5) {
      setShowRecalculateBtn(true);
      setSecretClickCount(0);
    }
    setTimeout(() => {
      setSecretClickCount(0);
    }, 2000);
  };

  const handleRecalculate = async () => {
    setRecalculating(true);
    try {
      await recalculateCashBalances();
      toast.success('Saldo berhasil dihitung ulang!');
      await loadData();
    } catch (error) {
      toast.error('Gagal menghitung ulang saldo');
    } finally {
      setRecalculating(false);
      setShowRecalculateBtn(false);
    }
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(val);

  const formatDate = (date: Date) =>
    new Date(date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

  // Update opsi filter
  const typeOptions = [
    { value: '', label: 'Semua Tipe' },
    { value: 'DEPOSIT', label: 'Setoran' },
    { value: 'WITHDRAWAL', label: 'Penarikan' },
    { value: 'INTEREST', label: 'Imbal Hasil RDN' },
    { value: 'BUY', label: 'Pembelian' },
    { value: 'SELL', label: 'Penjualan' },
    { value: 'DIVIDEND', label: 'Dividen' },
  ];

  // UX Tambahan: Otomatis mengubah deskripsi saat tipe diubah
  const handleTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value as 'DEPOSIT' | 'WITHDRAWAL' | 'INTEREST';
    setFormType(val);
    if (val === 'INTEREST') {
      setFormDescription('Imbal hasil RDN');
    } else if (val === 'DEPOSIT') {
      setFormDescription('Top Up RDN');
    } else if (val === 'WITHDRAWAL') {
      setFormDescription('WD BCA Fitra');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <h1
          className="text-3xl font-bold text-gray-800 cursor-default select-none"
          onClick={handleSecretClick}
          title="Klik 5 kali untuk perbaiki saldo"
        >
          Kelola Kas (RDN)
        </h1>
        <Button onClick={() => setShowForm(true)}>+ Setoran / Penarikan</Button>
      </div>

      {showRecalculateBtn && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 flex items-center justify-between">
          <p className="text-sm text-yellow-800">
            ⚠️ Tombol ini akan mengurutkan ulang saldo berdasarkan tanggal. Gunakan hanya jika saldo tampak tidak sesuai.
          </p>
          <Button variant="warning" onClick={handleRecalculate} disabled={recalculating}>
            {recalculating ? 'Memperbaiki...' : 'Perbaiki Saldo'}
          </Button>
        </div>
      )}

      <div className="bg-gradient-to-r from-emerald-500 to-green-700 text-white rounded-xl shadow p-6">
        <p className="text-sm opacity-90">Saldo Kas Saat Ini</p>
        <p className="text-3xl font-bold">{formatCurrency(balance)}</p>
      </div>

      <section className="bg-white rounded-xl shadow p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 gap-3">
          <div>
            <h2 className="text-xl font-semibold text-gray-800">Riwayat Kas</h2>
            <p className="text-xs text-gray-500 mt-1">
              Jika terdapat kesalahan, hapus transaksi lalu catat ulang.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-36">
              <Select
                label=""
                value={filterType}
                onChange={e => setFilterType(e.target.value)}
                options={typeOptions}
              />
            </div>
            <button
              onClick={() => setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'))}
              className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900 transition-colors px-2 py-1"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" />
              </svg>
              {sortOrder === 'desc' ? 'Terbaru' : 'Terlama'}
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-gray-500">Memuat...</p>
        ) : filteredJournals.length === 0 ? (
          <p className="text-gray-500">Tidak ada catatan kas yang sesuai.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left border-b border-gray-200">
                  <th className="pb-2 font-semibold text-gray-600">Tanggal</th>
                  <th className="pb-2 font-semibold text-gray-600">Keterangan</th>
                  <th className="pb-2 font-semibold text-gray-600 text-right">Jumlah</th>
                  <th className="pb-2 font-semibold text-gray-600 text-right">Saldo Akhir</th>
                  <th className="pb-2 font-semibold text-gray-600 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredJournals.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="py-2">{formatDate(item.date)}</td>
                    <td className="py-2">
                      {item.description}
                      {/* Opsi penanda badge untuk jenis tertentu */}
                      {item.type === 'INTEREST' && (
                        <span className="ml-2 inline-block px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] rounded-full">
                          Yield
                        </span>
                      )}
                    </td>
                    <td className={`py-2 text-right font-medium ${item.amount >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {item.amount >= 0 ? '+' : ''}{formatCurrency(item.amount)}
                    </td>
                    <td className="py-2 text-right font-medium">{formatCurrency(item.balanceAfter)}</td>
                    <td className="py-2 text-center">
                      <button
                        onClick={() => handleDeleteRequest(item.id!)}
                        className="text-red-600 hover:text-red-800 text-xs"
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Form */}
      {showForm && (
        <Modal onClose={() => setShowForm(false)} title="Catat Arus Kas">
          <form onSubmit={handleSubmit} className="space-y-4">
            <Select
              label="Tipe"
              value={formType}
              onChange={handleTypeChange}
              options={[
                { value: 'DEPOSIT', label: 'Setoran (Uang Masuk)' },
                { value: 'WITHDRAWAL', label: 'Penarikan (Uang Keluar)' },
                { value: 'INTEREST', label: 'Imbal Hasil RDN (Uang Masuk)' },
              ]}
            />
            <Input
              label="Jumlah"
              type="number"
              value={formAmount}
              onChange={e => setFormAmount(e.target.valueAsNumber || 0)}
              required
            />
            <Input
              label="Tanggal"
              type="date"
              value={formDate}
              onChange={e => setFormDate(e.target.value)}
              required
            />
            <Input
              label="Keterangan"
              value={formDescription}
              onChange={e => setFormDescription(e.target.value)}
              placeholder="Contoh: Setoran awal, Top up RDN"
            />
            <div className="flex gap-2 justify-end pt-2">
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>
                Batal
              </Button>
              <Button type="submit">Simpan</Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Confirm Dialog Hapus */}
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Hapus Transaksi"
        message="Transaksi yang dihapus tidak dapat dikembalikan. Lanjutkan?"
        confirmLabel="Hapus"
        variant="danger"
        onConfirm={executeDelete}
      />
    </div>
  );
}