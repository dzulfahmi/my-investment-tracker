// app/performance/page.tsx
'use client';
import React, { useEffect, useState } from 'react';
import { db } from '@/lib/db';
import desList from '@/data/des-list.json';
import Input from '@/components/ui/Input';

interface StockPrice {
  symbol: string;
  regularMarketPrice: number;
  previousClose: number;
  change: number;
  changePercent: number;
}

interface StockItem {
  symbol: string;
  name: string;
  price?: StockPrice | null;
  loading: boolean;
  error?: string;
  portfolioQty?: number;
  portfolioAvgCost?: number;
  portfolioMarketValue?: number;
}

export default function PerformancePage() {
  const [stocks, setStocks] = useState<StockItem[]>(
    desList.map(item => ({
      symbol: item.symbol,
      name: item.name,
      loading: true,
    }))
  );
  const [search, setSearch] = useState('');
  const [filteredStocks, setFilteredStocks] = useState<StockItem[]>(stocks);
  const [portfolioMap, setPortfolioMap] = useState<
    Map<string, { netQuantity: number; avgCost: number }>
  >(new Map());

  useEffect(() => {
    async function loadPortfolio() {
      const allTransactions = await db.transactions.toArray();
      const map = new Map<number, { buyQty: number; totalBuyCost: number; sellQty: number }>();
      for (const t of allTransactions) {
        if (t.type === 'DIVIDEND') continue;
        const entry = map.get(t.stockId) || { buyQty: 0, totalBuyCost: 0, sellQty: 0 };
        if (t.type === 'BUY') {
          entry.buyQty += t.quantity;
          entry.totalBuyCost += t.quantity * t.price + t.fee;
        } else if (t.type === 'SELL') {
          entry.sellQty += t.quantity;
        }
        map.set(t.stockId, entry);
      }

      const stocksData = await db.stocks.toArray();
      const portfolioMap = new Map<string, { netQuantity: number; avgCost: number }>();
      for (const s of stocksData) {
        const data = map.get(s.id!);
        if (data) {
          const netQty = data.buyQty - data.sellQty;
          if (netQty > 0) {
            const avgCost = data.buyQty > 0 ? data.totalBuyCost / data.buyQty : 0;
            portfolioMap.set(s.symbol.toUpperCase(), { netQuantity: netQty, avgCost });
          }
        }
      }
      setPortfolioMap(portfolioMap);
    }
    loadPortfolio();
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchPrices() {
      const updatedStocks = [...stocks];
      const promises = updatedStocks.map(async (item, index) => {
        try {
          const res = await fetch(`/api/stock/${item.symbol}`);
          if (!res.ok) throw new Error('Gagal fetch');
          const data: StockPrice = await res.json();
          if (!cancelled) {
            updatedStocks[index] = {
              ...item,
              price: data,
              loading: false,
              portfolioQty: portfolioMap.get(item.symbol)?.netQuantity,
              portfolioAvgCost: portfolioMap.get(item.symbol)?.avgCost,
              portfolioMarketValue: portfolioMap.get(item.symbol)
                ? (portfolioMap.get(item.symbol)!.netQuantity * data.regularMarketPrice)
                : undefined,
            };
            setStocks([...updatedStocks]);
          }
        } catch (err) {
          if (!cancelled) {
            updatedStocks[index] = { ...item, loading: false, error: 'Gagal' };
            setStocks([...updatedStocks]);
          }
        }
      });
      await Promise.allSettled(promises);
    }
    fetchPrices();
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const keyword = search.toUpperCase().trim();
    setFilteredStocks(
      stocks.filter(
        s =>
          s.symbol.includes(keyword) ||
          s.name.toUpperCase().includes(keyword)
      )
    );
  }, [search, stocks]);

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(val);

  const formatPercent = (val: number) => val.toFixed(2) + '%';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-800">Performa Saham Syariah</h1>
        <p className="text-gray-500 mt-1">
          Daftar saham dalam Daftar Efek Syariah (DES) beserta harga pasar terkini
        </p>
      </div>

      <div className="max-w-sm">
        <Input
          label="Cari Saham"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Ketik kode atau nama..."
        />
      </div>

      <div className="bg-white rounded-xl shadow overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-left">
              <th className="px-4 py-3 font-semibold text-gray-600">Kode</th>
              <th className="px-4 py-3 font-semibold text-gray-600">Nama</th>
              <th className="px-4 py-3 font-semibold text-gray-600 text-right">Harga</th>
              <th className="px-4 py-3 font-semibold text-gray-600 text-right">Perubahan</th>
              <th className="px-4 py-3 font-semibold text-gray-600 text-center">Portofolio</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredStocks.map((item, idx) => (
              <tr key={idx} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium">{item.symbol}</td>
                <td className="px-4 py-3 text-gray-600">{item.name}</td>
                <td className="px-4 py-3 text-right">
                  {item.loading ? (
                    <span className="text-gray-400">...</span>
                  ) : item.error || !item.price ? (
                    <span className="text-gray-400">—</span>
                  ) : (
                    formatCurrency(item.price.regularMarketPrice)
                  )}
                </td>
                <td className={`px-4 py-3 text-right font-medium ${
                  item.price && item.price.change >= 0 ? 'text-green-600' : 'text-red-600'
                }`}>
                  {item.loading ? (
                    <span className="text-gray-400">...</span>
                  ) : item.error || !item.price ? (
                    <span className="text-gray-400">—</span>
                  ) : (
                    <>
                      {item.price.change >= 0 ? '+' : ''}
                      {formatCurrency(item.price.change)}{' '}
                      ({item.price.changePercent != null ? formatPercent(item.price.changePercent) : 'N/A'})
                    </>
                  )}
                </td>
                <td className="px-4 py-3 text-center">
                  {item.portfolioQty ? (
                    <div className="text-xs">
                      <span className="font-medium">{item.portfolioQty} lbr</span><br />
                      <span className="text-gray-500">{formatCurrency(item.portfolioMarketValue!)}</span>
                    </div>
                  ) : (
                    <span className="text-gray-400">—</span>
                  )}
                </td>
              </tr>
            ))}
            {filteredStocks.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-gray-500">
                  Tidak ada saham ditemukan
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}