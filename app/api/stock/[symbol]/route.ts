// app/api/stock/[symbol]/route.ts
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest, { params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = await params;
  try {
    const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${symbol}.JK`);
    if (!res.ok) throw new Error('Yahoo Finance not available');
    const data = await res.json();
    const result = data.chart?.result?.[0];
    if (!result) return NextResponse.json({ error: 'Data tidak ditemukan' }, { status: 404 });

    const meta = result.meta;
    return NextResponse.json({
      symbol: meta.symbol.replace('.JK', ''),
      regularMarketPrice: meta.regularMarketPrice,
      previousClose: meta.previousClose,
      change: meta.regularMarketPrice - meta.previousClose,
      changePercent: ((meta.regularMarketPrice - meta.previousClose) / meta.previousClose) * 100,
    });
  } catch (err) {
    return NextResponse.json({ error: 'Gagal mengambil data' }, { status: 500 });
  }
}