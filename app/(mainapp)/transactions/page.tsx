// app/transactions/page.tsx
'use client';
import React, { useState, useEffect } from 'react';
import { getTransactions, addTransaction, deleteTransaction, TransactionWithStock } from '@/services/transactionService';
import TransactionList from '@/components/TransactionList';
import TransactionForm from '@/components/TransactionForm';
import { TransactionFormData } from '@/types';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<TransactionWithStock[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);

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

  const handleDelete = async (id: number) => {
    if (confirm('Yakin hapus transaksi ini?')) {
      await deleteTransaction(id);
      fetchData();
    }
  };

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Transaksi Saham</h1>
        <Button onClick={() => setShowForm(true)}>+ Tambah Transaksi</Button>
      </div>

      {loading ? (
        <p>Memuat data...</p>
      ) : (
        <TransactionList transactions={transactions} onDelete={handleDelete} />
      )}

      {showForm && (
        <Modal onClose={() => setShowForm(false)}>
          <TransactionForm onSubmit={handleAdd} onCancel={() => setShowForm(false)} />
        </Modal>
      )}
    </div>
  );
}