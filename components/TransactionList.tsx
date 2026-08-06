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
    return (
      <div className="p-8 text-center bg-white dark:bg-gray-800 rounded-xl border border-dashed border-gray-300 dark:border-gray-700">
        <p className="text-gray-500 dark:text-gray-400">Tidak ada transaksi yang ditemukan.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto bg-white dark:bg-gray-800 rounded-xl shadow border border-gray-100 dark:border-gray-700">
      <table className="min-w-full text-sm">
        <thead className="bg-gray-50 dark:bg-gray-700/50">
          <tr>
            <th className="p-3 text-left font-semibold text-gray-600 dark:text-gray-300">Tanggal</th>
            <th className="p-3 text-left font-semibold text-gray-600 dark:text-gray-300">Tipe</th>
            <th className="p-3 text-left font-semibold text-gray-600 dark:text-gray-300">Saham</th>
            <th className="p-3 text-right font-semibold text-gray-600 dark:text-gray-300">Jumlah (lbr)</th>
            <th className="p-3 text-right font-semibold text-gray-600 dark:text-gray-300">Harga</th>
            <th className="p-3 text-right font-semibold text-gray-600 dark:text-gray-300">Total</th>
            <th className="p-3 text-center font-semibold text-gray-600 dark:text-gray-300">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
          {transactions.map((t) => (
            <tr key={t.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
              <td className="p-3 text-gray-800 dark:text-gray-200">{formatDate(t.date)}</td>
              <td className="p-3">
                <span 
                  className={`px-2.5 py-1 text-xs font-medium rounded-full ${
                    t.type === 'BUY' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' 
                    : t.type === 'SELL' ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' 
                    : 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
                  }`}
                >
                  {t.type === 'BUY' ? 'Beli' : t.type === 'SELL' ? 'Jual' : 'Dividen'}
                </span>
              </td>
              <td className="p-3 font-medium text-gray-900 dark:text-gray-100">{t.stockSymbol}</td>
              <td className="p-3 text-right text-gray-800 dark:text-gray-200">
                {t.type === 'DIVIDEND' ? '—' : t.quantity}
              </td>
              <td className="p-3 text-right text-gray-800 dark:text-gray-200">
                {t.type === 'DIVIDEND' ? '—' : formatCurrency(t.price)}
              </td>
              <td className="p-3 text-right font-medium text-gray-900 dark:text-gray-100">
                {formatCurrency(t.total)}
              </td>
              <td className="p-3 text-center">
                <button 
                  onClick={() => onDelete(t.id!)} 
                  className="text-red-500 hover:text-red-700 dark:hover:text-red-400 transition-colors"
                  title="Hapus Transaksi"
                >
                  <svg className="w-5 h-5 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}