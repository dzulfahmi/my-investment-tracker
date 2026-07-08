// app/transactions/page.tsx
'use client';
import React, { useState, useEffect } from 'react';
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

  return (
    <>
      <div className="p-6">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold">Transaksi Saham</h1>
          <Button onClick={() => setShowForm(true)}>+ Tambah Transaksi</Button>
        </div>

        {loading ? (
          <p>Memuat data...</p>
        ) : (
          <TransactionList transactions={transactions} onDelete={handleDeleteRequest} />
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