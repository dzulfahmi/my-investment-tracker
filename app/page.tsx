// app/page.tsx
'use client';
import React, { useEffect, useState } from 'react';
import { db } from '@/lib/db';
import Link from 'next/link';

export default function Dashboard() {
  const [cash, setCash] = useState<number>(0);
  const [totalInvest, setTotalInvest] = useState<number>(0);

  useEffect(() => {
    async function load() {
      const lastCash = await db.cashJournals.orderBy('date').reverse().first();
      setCash(lastCash?.balanceAfter ?? 0);
      const buyTransactions = await db.transactions.where('type').equals('BUY').toArray();
      const total = buyTransactions.reduce((sum, t) => sum + t.total, 0);
      setTotalInvest(total);
    }
    load();
  }, []);

  return (
    <div>
      <h1 className="text-3xl font-bold mb-4">Dashboard</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded shadow">
          <p className="text-gray-500">Saldo Kas</p>
          <p className="text-2xl font-semibold">
            {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' }).format(cash)}
          </p>
        </div>
        <div className="bg-white p-4 rounded shadow">
          <p className="text-gray-500">Total Investasi (Beli)</p>
          <p className="text-2xl font-semibold">
            {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' }).format(totalInvest)}
          </p>
        </div>
        <div className="bg-white p-4 rounded shadow">
          <p className="text-gray-500">Aksi Cepat</p>
          <Link href="/transactions" className="text-green-600 underline">Tambah Transaksi</Link>
        </div>
      </div>
    </div>
  );
}