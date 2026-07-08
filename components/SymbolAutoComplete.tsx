// components/SymbolAutocomplete.tsx
'use client';
import React, { useState, useEffect, useRef } from 'react';
import { db } from '@/lib/db';
import Input from './ui/Input';

interface SymbolAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}

export default function SymbolAutocomplete({
  value,
  onChange,
  required = false,
}: SymbolAutocompleteProps) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [allSymbols, setAllSymbols] = useState<string[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Ambil semua simbol unik dari tabel stocks
  useEffect(() => {
    const fetchSymbols = async () => {
      const stocks = await db.stocks.toArray();
      const symbols = stocks.map(s => s.symbol).filter(Boolean);
      const unique = Array.from(new Set(symbols)).sort();
      setAllSymbols(unique);
    };
    fetchSymbols();
  }, []);

  // Filter saran berdasarkan value
  useEffect(() => {
    if (!value.trim()) {
      setSuggestions([]);
      setShowDropdown(false);
      return;
    }
    const filtered = allSymbols.filter(s =>
      s.toLowerCase().includes(value.toLowerCase())
    );
    setSuggestions(filtered.slice(0, 10)); // batasi 10
    setShowDropdown(filtered.length > 0);
  }, [value, allSymbols]);

  // Tutup dropdown jika klik di luar
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (symbol: string) => {
    onChange(symbol);
    setShowDropdown(false);
    inputRef.current?.focus();
  };

  return (
    <div ref={wrapperRef} className="relative">
      <Input
        label="Kode Saham"
        ref={inputRef}
        value={value}
        onChange={e => {
          onChange(e.target.value.toUpperCase());
          if (e.target.value.trim()) setShowDropdown(true);
        }}
        placeholder="misal: BBCA"
        required={required}
        onFocus={() => {
          if (suggestions.length > 0) setShowDropdown(true);
        }}
        autoComplete="off"
      />
      {showDropdown && (
        <ul className="absolute z-10 w-full bg-white border border-gray-200 rounded-md mt-1 max-h-48 overflow-y-auto shadow-lg">
          {suggestions.map(symbol => (
            <li
              key={symbol}
              onClick={() => handleSelect(symbol)}
              className="px-4 py-2 cursor-pointer hover:bg-green-50 text-sm"
            >
              {symbol}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}