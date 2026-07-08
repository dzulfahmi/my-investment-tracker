// components/TransactionList.tsx
import React from 'react';
import { TransactionWithStock } from '@/services/transactionService';

interface Props {
  transactions: TransactionWithStock[];
  onDelete: (id: number) => void;
}

function formatCurrency(num: number) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' }).format(num);
}
function formatDate(date: Date) {
  return new Date(date).toLocaleDateString('id-ID');
}

export default function TransactionList({ transactions, onDelete }: Props) {
  if (transactions.length === 0) {
    return <p className="text-gray-500">Belum ada transaksi.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full border border-gray-200">
        <thead className="bg-gray-100">
          <tr>
            <th className="p-2 text-left">Tanggal</th>
            <th className="p-2 text-left">Tipe</th>
            <th className="p-2 text-left">Saham</th>
            <th className="p-2 text-right">Jumlah (lbr)</th>
            <th className="p-2 text-right">Harga</th>
            <th className="p-2 text-right">Total</th>
            <th className="p-2">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((t) => (
            <tr key={t.id} className="border-t hover:bg-gray-50">
              <td className="p-2">{formatDate(t.date)}</td>
              <td className="p-2">
                <span className={`px-2 py-1 text-xs font-medium rounded ${t.type === 'BUY' ? 'bg-green-100 text-green-800' : t.type === 'SELL' ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'}`}>
                  {t.type === 'BUY' ? 'Beli' : t.type === 'SELL' ? 'Jual' : 'Dividen'}
                </span>
              </td>
              <td className="p-2 font-medium">{t.stockSymbol}</td>
              <td className="p-2 text-right">{t.quantity}</td>
              <td className="p-2 text-right">{formatCurrency(t.price)}</td>
              <td className="p-2 text-right">{formatCurrency(t.total)}</td>
              <td className="p-2 text-center">
                <button onClick={() => onDelete(t.id!)} className="text-red-600 hover:text-red-800">Hapus</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}