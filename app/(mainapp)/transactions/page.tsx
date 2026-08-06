// app/transactions/page.tsx
'use client';
import React, { useState, useEffect, useMemo } from 'react';
import { getTransactions, addTransaction, deleteTransaction, TransactionWithStock } from '@/services/transactionService';
import TransactionList from '@/components/TransactionList';
import TransactionForm from '@/components/TransactionForm';
import { TransactionFormData } from '@/types';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { toast } from 'react-hot-toast/headless';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<TransactionWithStock[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  // State untuk filter
  const [filterSymbol, setFilterSymbol] = useState<string>('ALL');
  const [filterType, setFilterType] = useState<string>('ALL');

  const handleDeleteRequest = (id: number) => {
    setDeleteId(id);
    setShowDeleteDialog(true);
  };

  const executeDelete = async () => {
    if (deleteId === null) return;
    try {
      await deleteTransaction(deleteId);
      toast.success('Transaksi berhasil dihapus');
      fetchData();
    } catch (error) {
      toast.error('Gagal menghapus transaksi');
    }
  };
  
  const fetchData = async () => {
    setLoading(true);
    const data = await getTransactions();
    setTransactions(data);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAdd = async (formData: TransactionFormData) => {
    await addTransaction(formData);
    setShowForm(false);
    fetchData();
  };

  // Mendapatkan daftar emiten unik dari transaksi yang ada
  const uniqueSymbols = useMemo(() => {
    const symbols = new Set(transactions.map((t) => t.stockSymbol));
    return Array.from(symbols).sort();
  }, [transactions]);

  // Terapkan filter pada daftar transaksi
  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      const matchSymbol = filterSymbol === 'ALL' || t.stockSymbol === filterSymbol;
      const matchType = filterType === 'ALL' || t.type === filterType;
      return matchSymbol && matchType;
    });
  }, [transactions, filterSymbol, filterType]);

  return (
    <>
      <div className="p-6">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold">Transaksi Saham</h1>
          <Button onClick={() => setShowForm(true)}>+ Tambah Transaksi</Button>
        </div>

        {/* Filter Section */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6 bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Emiten
            </label>
            <select
              value={filterSymbol}
              onChange={(e) => setFilterSymbol(e.target.value)}
              className="w-full border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg shadow-sm focus:ring-green-500 focus:border-green-500 sm:text-sm p-2.5 border"
            >
              <option value="ALL">Semua Emiten</option>
              {uniqueSymbols.map((sym) => (
                <option key={sym} value={sym}>
                  {sym}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Jenis Transaksi
            </label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-full border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg shadow-sm focus:ring-green-500 focus:border-green-500 sm:text-sm p-2.5 border"
            >
              <option value="ALL">Semua Jenis</option>
              <option value="BUY">Beli</option>
              <option value="SELL">Jual</option>
              <option value="DIVIDEND">Dividen</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p className="text-gray-500">Memuat data...</p>
        ) : (
          <TransactionList transactions={filteredTransactions} onDelete={handleDeleteRequest} />
        )}

        {showForm && (
          <Modal onClose={() => setShowForm(false)}>
            <TransactionForm onSubmit={handleAdd} onCancel={() => setShowForm(false)} />
          </Modal>
        )}
      </div>
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Hapus Transaksi"
        message="Apakah Anda yakin ingin menghapus transaksi ini? Tindakan ini tidak dapat dibatalkan."
        confirmLabel="Hapus"
        variant="danger"
        onConfirm={executeDelete}
      />
    </>
  );
}