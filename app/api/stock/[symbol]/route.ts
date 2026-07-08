// app/api/stock/[symbol]/route.ts
import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  request: NextRequest,
  { params }: { params: { symbol: string } }
) {
  const { symbol } = params;
  try {
    const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${symbol}.JK`);
    if (!res.ok) throw new Error('Yahoo Finance not available');
    const data = await res.json();
    const result = data.chart?.result?.[0];
    if (!result) return NextResponse.json({ error: 'Data tidak ditemukan' }, { status: 404 });

    const meta = result.meta;
    return NextResponse.json({
      symbol: meta.symbol,
      regularMarketPrice: meta.regularMarketPrice,
      previousClose: meta.previousClose,
      change: meta.regularMarketPrice - meta.previousClose,
      changePercent: ((meta.regularMarketPrice - meta.previousClose) / meta.previousClose) * 100,
    });
  } catch (err) {
    return NextResponse.json({ error: 'Gagal mengambil data' }, { status: 500 });
  }
}