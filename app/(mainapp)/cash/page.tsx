// app/cash/page.tsx
'use client';
import React, { useEffect, useState } from 'react';
import { getCashJournals, addCashJournal, getCurrentBalance, recalculateCashBalances } from '@/services/cashService';
import { CashJournal } from '@/types';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import toast from 'react-hot-toast';
import Modal from '@/components/ui/Modal';
import Select from '@/components/ui/Select';

export default function CashPage() {
  const [journals, setJournals] = useState<CashJournal[]>([]);
  const [balance, setBalance] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  // Form state
  const [formDate, setFormDate] = useState(new Date().toISOString().slice(0, 10));
  const [formDescription, setFormDescription] = useState('Top Up RDN');
  const [formAmount, setFormAmount] = useState<number>(0);
  const [formType, setFormType] = useState<'DEPOSIT' | 'WITHDRAWAL'>('DEPOSIT');

  // Sort state: 'desc' = terbaru di atas (default), 'asc' = terlama di atas
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Tombol rahasia
  const [secretClickCount, setSecretClickCount] = useState(0);
  const [showRecalculateBtn, setShowRecalculateBtn] = useState(false);
  const [recalculating, setRecalculating] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const [j, bal] = await Promise.all([getCashJournals(), getCurrentBalance()]);
    // Urutkan sesuai sortOrder
    const sorted = [...j].sort((a, b) => {
      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      if (dateA !== dateB) return sortOrder === 'asc' ? dateA - dateB : dateB - dateA;
      return sortOrder === 'asc' ? (a.id ?? 0) - (b.id ?? 0) : (b.id ?? 0) - (a.id ?? 0);
    });
    setJournals(sorted);
    setBalance(bal);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [sortOrder]); // eslint-disable-line react-hooks/exhaustive-deps

  // Saat sortOrder berubah, muat ulang tanpa loading setLoading agar tidak flicker (opsional, bisa langsung sort state)
  useEffect(() => {
    // Sort langsung tanpa fetch ulang jika data sudah ada
    if (journals.length > 0) {
      setJournals(prev => [...prev].sort((a, b) => {
        const dateA = new Date(a.date).getTime();
        const dateB = new Date(b.date).getTime();
        if (dateA !== dateB) return sortOrder === 'asc' ? dateA - dateB : dateB - dateA;
        return sortOrder === 'asc' ? (a.id ?? 0) - (b.id ?? 0) : (b.id ?? 0) - (a.id ?? 0);
      }));
    }
  }, [sortOrder]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = formType === 'DEPOSIT' ? formAmount : -Math.abs(formAmount);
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

      {/* Tombol rahasia perbaiki saldo */}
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

      {/* Saldo Saat Ini */}
      <div className="bg-gradient-to-r from-emerald-500 to-green-700 text-white rounded-xl shadow p-6">
        <p className="text-sm opacity-90">Saldo Kas Saat Ini</p>
        <p className="text-3xl font-bold">{formatCurrency(balance)}</p>
      </div>

      {/* Riwayat Jurnal Kas */}
      <section className="bg-white rounded-xl shadow p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4">
          <h2 className="text-xl font-semibold text-gray-800">Riwayat Kas</h2>
          <button
            onClick={() => setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'))}
            className="mt-2 sm:mt-0 flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" />
            </svg>
            {sortOrder === 'desc' ? 'Terbaru' : 'Terlama'}
          </button>
        </div>

        {loading ? (
          <p className="text-gray-500">Memuat...</p>
        ) : journals.length === 0 ? (
          <p className="text-gray-500">Belum ada catatan kas.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left border-b border-gray-200">
                  <th className="pb-2 font-semibold text-gray-600">Tanggal</th>
                  <th className="pb-2 font-semibold text-gray-600">Keterangan</th>
                  <th className="pb-2 font-semibold text-gray-600 text-right">Jumlah</th>
                  <th className="pb-2 font-semibold text-gray-600 text-right">Saldo Akhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {journals.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="py-2">{formatDate(item.date)}</td>
                    <td className="py-2">{item.description}</td>
                    <td className={`py-2 text-right font-medium ${item.amount >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {item.amount >= 0 ? '+' : ''}{formatCurrency(item.amount)}
                    </td>
                    <td className="py-2 text-right font-medium">{formatCurrency(item.balanceAfter)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Form */}
      {showForm && (
        <Modal onClose={() => setShowForm(false)} title="Catat Setoran / Penarikan">
          <form onSubmit={handleSubmit} className="space-y-4">
            <Select
              label="Tipe"
              value={formType}
              onChange={e => setFormType(e.target.value as 'DEPOSIT' | 'WITHDRAWAL')}
              options={[
                { value: 'DEPOSIT', label: 'Setoran (Uang Masuk)' },
                { value: 'WITHDRAWAL', label: 'Penarikan (Uang Keluar)' },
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
    </div>
  );
}