// components/TransactionForm.tsx
'use client';
import React, { useState } from 'react';
import { TransactionFormData } from '@/types';
import Select from './ui/Select';
import Input from './ui/Input';
import Button from './ui/Button';

interface Props {
  onSubmit: (data: TransactionFormData) => void;
  onCancel: () => void;
  initialData?: Partial<TransactionFormData>;
}

const transactionTypes = [
  { value: 'BUY', label: 'Beli' },
  { value: 'SELL', label: 'Jual' },
  { value: 'DIVIDEND', label: 'Dividen' },
] as const; 


export default function TransactionForm({ onSubmit, onCancel, initialData }: Props) {
  const [type, setType] = useState<'BUY' | 'SELL' | 'DIVIDEND'>(initialData?.type || 'BUY');
  const [symbol, setSymbol] = useState(initialData?.symbol || '');
  const [quantity, setQuantity] = useState<number>(initialData?.quantity || 0);
  const [price, setPrice] = useState<number>(initialData?.price || 0);
  const [fee, setFee] = useState<number>(initialData?.fee || 0);
  const [date, setDate] = useState(initialData?.date || new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState(initialData?.notes || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!symbol.trim() || quantity <= 0 || price < 0 || fee < 0) {
      alert('Mohon isi data dengan benar');
      return;
    }
    onSubmit({
      type,
      symbol: symbol.toUpperCase(),
      quantity,
      price,
      fee,
      date,
      notes
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h2 className="text-lg font-semibold">Tambah Transaksi</h2>
      <Select
        label="Tipe"
        value={type}
        onChange={e => setType(e.target.value as 'BUY' | 'SELL' | 'DIVIDEND')}
        options={transactionTypes.map(t => ({ value: t.value, label: t.label }))}
      />

      <Input label="Kode Saham" value={symbol} onChange={e => setSymbol(e.target.value)} placeholder="misal: BBCA" required />
      {type !== 'DIVIDEND' ? (
        <>
          <Input label="Jumlah (lembar)" type="number" value={quantity} onChange={e => setQuantity(e.target.valueAsNumber || 0)} required />
          <Input label="Harga per lembar" type="number" value={price} onChange={e => setPrice(e.target.valueAsNumber || 0)} required />
          <Input label="Biaya (fee)" type="number" value={fee} onChange={e => setFee(e.target.valueAsNumber || 0)} />
        </>
      ) : (
        <Input label="Jumlah Dividen Bersih" type="number" value={quantity} onChange={e => setQuantity(e.target.valueAsNumber || 0)} required />
      )}
      <Input label="Tanggal" type="date" value={date} onChange={e => setDate(e.target.value)} required />
      <Input label="Catatan" value={notes} onChange={e => setNotes(e.target.value)} />
      <div className="flex gap-2 justify-end">
        <Button type="button" variant="secondary" onClick={onCancel}>Batal</Button>
        <Button type="submit">Simpan</Button>
      </div>
    </form>
  );
}