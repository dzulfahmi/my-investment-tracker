// components/TransactionForm.tsx
'use client';
import React, { useState, useMemo } from 'react';
import { TransactionFormData } from '@/types';
import Select from './ui/Select';
import Input from './ui/Input';
import Button from './ui/Button';
import toast from 'react-hot-toast';
import SymbolAutocomplete from './SymbolAutoComplete';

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
  const [dividendAmount, setDividendAmount] = useState<number>(initialData?.dividendAmount || 0);
  const [date, setDate] = useState(initialData?.date || new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState(initialData?.notes || '');

  // Kalkulasi total otomatis
  const total = useMemo(() => {
    if (type === 'DIVIDEND') {
      return dividendAmount;
    }
    if (quantity > 0 && price >= 0 && fee >= 0) {
      const gross = quantity * price;
      return type === 'BUY' ? gross + fee : gross - fee;
    }
    return 0;
  }, [type, quantity, price, fee, dividendAmount]);

  const formatReview = (val: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(val);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!symbol.trim()) {
      toast.error('Kode saham harus diisi');
      return;
    }
    if (type === 'DIVIDEND') {
      if (dividendAmount <= 0) {
        toast.error('Jumlah dividen harus lebih dari 0');
        return;
      }
    } else {
      if (quantity <= 0 || price <= 0) {
        toast.error('Jumlah dan harga harus diisi');
        return;
      }
    }

    onSubmit({
      type,
      symbol: symbol.toUpperCase(),
      quantity: type !== 'DIVIDEND' ? quantity : 0,
      price: type !== 'DIVIDEND' ? price : 0,
      fee: type !== 'DIVIDEND' ? fee : 0,
      dividendAmount: type === 'DIVIDEND' ? dividendAmount : undefined,
      date,
      notes,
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

      <SymbolAutocomplete
        value={symbol}
        onChange={setSymbol}
        required
      />

      {type !== 'DIVIDEND' ? (
        <>
          <Input
            label="Jumlah (lembar)"
            type="number"
            value={quantity}
            onChange={e => setQuantity(e.target.valueAsNumber || 0)}
            required
          />
          <Input
            label="Harga per lembar"
            type="number"
            value={price}
            onChange={e => setPrice(e.target.valueAsNumber || 0)}
            required
          />
          <Input
            label="Biaya (fee)"
            type="number"
            value={fee}
            onChange={e => setFee(e.target.valueAsNumber || 0)}
          />
        </>
      ) : (
        <Input
          label="Jumlah Dividen Bersih"
          type="number"
          value={dividendAmount}
          onChange={e => setDividendAmount(e.target.valueAsNumber || 0)}
          required
        />
      )}

      <Input
        label="Tanggal"
        type="date"
        value={date}
        onChange={e => setDate(e.target.value)}
        required
      />
      <Input
        label="Catatan"
        value={notes}
        onChange={e => setNotes(e.target.value)}
      />

      {total > 0 && (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <div className="flex justify-between items-center">
            <span className="text-gray-600 font-medium">
              {type === 'BUY' ? 'Total Dana Keluar' : type === 'SELL' ? 'Total Dana Masuk' : 'Total Dividen'}
            </span>
            <span className="text-xl font-bold text-green-700">
              {formatReview(total)}
            </span>
          </div>
          {type !== 'DIVIDEND' && (
            <div className="mt-2 text-sm text-gray-500 space-y-1">
              <div className="flex justify-between">
                <span>Nilai Transaksi ({quantity} × {price})</span>
                <span>{formatReview(quantity * price)}</span>
              </div>
              <div className="flex justify-between">
                <span>Biaya (fee)</span>
                <span>{formatReview(fee)}</span>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex gap-2 justify-end pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit">Simpan</Button>
      </div>
    </form>
  );
}