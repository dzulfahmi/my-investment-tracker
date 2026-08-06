'use client';
import React, { useEffect, useState, useRef } from 'react';
import { db } from '@/lib/db';
import { getPortfolioSnapshot } from '@/services/analysisService';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';
import { ExtendedAnalysisData, StockRecommendation } from '@/types';
import { formatCurrency } from '@/utils/formatHelper';

interface StoredAnalysis {
  id?: number;
  createdAt: Date;
  data: ExtendedAnalysisData;
}

export default function AnalysisPage() {
  const [analyses, setAnalyses] = useState<StoredAnalysis[]>([]);
  const [loading, setLoading] = useState(false);
  const [latestAnalysis, setLatestAnalysis] = useState<StoredAnalysis | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string>('');
  const [freeText, setFreeText] = useState('');

  useEffect(() => {
    const load = async () => {
      const all = await db.analyses.orderBy('createdAt').reverse().toArray();
      setAnalyses(all);
      if (all.length > 0) setLatestAnalysis(all[0]);
    };
    load();
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
  };

  const handleAnalyze = async () => {
    setLoading(true);
    try {
      const snapshot = await getPortfolioSnapshot();
      const formData = new FormData();
      formData.append('portfolioData', JSON.stringify(snapshot));

      const file = fileInputRef.current?.files?.[0];
      if (file) {
        formData.append('file', file);
      }
      if (freeText.trim()) {
        formData.append('freeText', freeText.trim()); // ✅ kirim teks bebas
      }

      const res = await fetch('/api/analyze', {
        method: 'POST',
        body: formData,
      });
      const result = await res.json();
      if (!result.success) throw new Error(result.error);

      const analysis: ExtendedAnalysisData = result.analysis;
      const id = await db.analyses.add({
        createdAt: new Date(),
        data: analysis,
      });
      const newAnalysis: StoredAnalysis = {
        id,
        createdAt: new Date(),
        data: analysis,
      };
      setAnalyses(prev => [newAnalysis, ...prev]);
      setLatestAnalysis(newAnalysis);
      toast.success('Analisis selesai!');
    } catch (error: any) {
      toast.error('Gagal melakukan analisis: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const Infographic = ({ data }: { data: ExtendedAnalysisData }) => (
    <div className="space-y-8">
      {/* Ringkasan & Skor */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-xl font-semibold text-heading mb-2">Ringkasan Portofolio</h2>
          <p className="text-body">{data.ringkasanPortofolio}</p>
        </div>
        <div className="card flex flex-col items-center">
          <h2 className="text-xl font-semibold text-heading mb-4">Skor Kesehatan</h2>
          <div className="relative w-32 h-32">
            <svg className="transform -rotate-90" viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="50" fill="none" stroke="#e5e7eb" strokeWidth="8" />
              <circle
                cx="60" cy="60" r="50" fill="none"
                stroke={data.skorKesehatan >= 70 ? '#22c55e' : data.skorKesehatan >= 50 ? '#eab308' : '#ef4444'}
                strokeWidth="8"
                strokeDasharray={`${(data.skorKesehatan / 100) * 314} 314`}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center text-2xl font-bold">
              {data.skorKesehatan}
            </div>
          </div>
          <p className="text-muted mt-2">dari 100</p>
        </div>
      </div>

      {/* Catatan Syariah */}
      {data.catatanSyariah && (
        <div className="card">
          <h2 className="text-xl font-semibold text-heading mb-2">Status Syariah</h2>
          <p className="text-body">{data.catatanSyariah}</p>
        </div>
      )}

      {/* Rekomendasi Saham */}
      {data.rekomendasiSaham && data.rekomendasiSaham.length > 0 && (
        <div className="card">
          <h2 className="text-xl font-semibold text-heading mb-4">Rekomendasi per Saham</h2>
          <div className="overflow-x-auto">
            <table className="table-main">
              <thead>
                <tr className="table-head">
                  <th className="table-th">Saham</th>
                  <th className="table-th text-center">Aksi</th>
                  <th className="table-th text-right">Target Harga</th>
                  <th className="table-th text-center">Keyakinan</th>
                  <th className="table-th">Alasan</th>
                </tr>
              </thead>
              <tbody className="table-body">
                {data.rekomendasiSaham.map((rec, idx) => (
                  <tr key={idx} className="table-row">
                    <td className="table-td font-medium">{rec.symbol}</td>
                    <td className="table-td text-center">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                        rec.action === 'BUY' ? 'bg-green-100 text-green-800' :
                        rec.action === 'SELL' ? 'bg-red-100 text-red-800' :
                        'bg-yellow-100 text-yellow-800'
                      }`}>
                        {rec.action === 'BUY' ? 'Beli' : rec.action === 'SELL' ? 'Jual' : 'Tahan'}
                      </span>
                    </td>
                    <td className="table-td text-right">{formatCurrency(rec.targetPrice)}</td>
                    <td className="table-td text-center">{rec.confidence}%</td>
                    <td className="table-td text-body">{rec.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Alokasi Aset */}
      <div className="card">
        <h2 className="text-xl font-semibold text-heading mb-4">Alokasi Aset Rekomendasi</h2>
        <div className="space-y-3">
          <div className="flex gap-4 items-center">
            <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-6 overflow-hidden">
              <div className="bg-green-500 h-full flex items-center justify-end pr-2 text-xs text-white font-medium"
                style={{ width: `${data.alokasiAset.saham}%` }}>
                {data.alokasiAset.saham}%
              </div>
            </div>
            <span className="text-sm font-medium w-20">Saham</span>
          </div>
          <div className="flex gap-4 items-center">
            <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-6 overflow-hidden">
              <div className="bg-blue-500 h-full flex items-center justify-end pr-2 text-xs text-white font-medium"
                style={{ width: `${data.alokasiAset.kas}%` }}>
                {data.alokasiAset.kas}%
              </div>
            </div>
            <span className="text-sm font-medium w-20">Kas</span>
          </div>
        </div>
      </div>

      {/* Rekomendasi Umum & Saran */}
      <div className="card">
        <h2 className="text-xl font-semibold text-heading mb-2">Rekomendasi Umum</h2>
        <p className="text-body">{data.rekomendasiUmum}</p>
      </div>

      <div className="card">
        <h2 className="text-xl font-semibold text-heading mb-2">Rekomendasi Diversifikasi</h2>
        <p className="text-body">{data.rekomendasiDiversifikasi}</p>
      </div>

      <div className="card">
        <h2 className="text-xl font-semibold text-heading mb-4">Saran Strategi</h2>
        <ul className="space-y-2">
          {data.saranStrategi.map((saran, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="text-green-600 mt-1">➤</span>
              <span className="text-body">{saran}</span>
            </li>
          ))}
        </ul>
      </div>

      {data.peringatan && (
        <div className="bg-yellow-50 dark:bg-yellow-900/30 border border-yellow-200 dark:border-yellow-700 rounded-xl p-4">
          <h2 className="text-lg font-semibold text-yellow-800 dark:text-yellow-200">⚠️ Peringatan</h2>
          <p className="text-yellow-700 dark:text-yellow-300 mt-1">{data.peringatan}</p>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-3xl font-bold text-heading">Analisis Portofolio (AI)</h1>
        <div className="flex gap-3 mt-4 sm:mt-0">
          {/* Upload file pendukung */}
          <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept=".csv,.txt,.json" />
          <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
            {fileName ? `📄 ${fileName}` : '📎 Upload Data Pendukung'}
          </Button>
          <Button onClick={handleAnalyze} disabled={loading}>
            {loading ? 'Menganalisis...' : '🔍 Analisis Sekarang'}
          </Button>
        </div>
      </div>

      {/* ✅ Textarea bebas */}
      <div className="card">
        <label className="block text-sm font-medium text-heading mb-2">
          Catatan / Data Pendukung (bebas)
        </label>
        <textarea
          value={freeText}
          onChange={(e) => setFreeText(e.target.value)}
          placeholder="Tempelkan data saham syariah, analisis fundamental, atau catatan lainnya di sini..."
          rows={5}
          className="w-full border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-green-500"
        />
      </div>

      {latestAnalysis && <Infographic data={latestAnalysis.data} />}

      {/* Riwayat */}
      <div className="card">
        <h2 className="text-xl font-semibold text-heading mb-4">Riwayat Analisis</h2>
        {analyses.length === 0 ? (
          <p className="text-muted">Belum ada analisis.</p>
        ) : (
          <div className="space-y-2">
            {analyses.map((item) => (
              <div
                key={item.id}
                className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-700 rounded-lg cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-600"
                onClick={() => setLatestAnalysis(item)}
              >
                <span className="text-sm font-medium text-heading">
                  {new Date(item.createdAt).toLocaleDateString('id-ID', {
                    year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit',
                  })}
                </span>
                <span className="text-sm text-muted">Skor: {item.data.skorKesehatan}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}