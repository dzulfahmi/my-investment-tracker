// app/financial-report-analysis/page.tsx
'use client';
import React, { useRef, useState } from 'react';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';
import { FinancialReportAnalysis } from '@/types';

export default function FinancialReportAnalysisPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<FinancialReportAnalysis | null>(null);
  const [error, setError] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
  };

  const handleAnalyze = async () => {
    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      toast.error('Pilih file PDF terlebih dahulu');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/analyze-financial-report', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      setResult(data.analysis);
      toast.success('Analisis selesai!');
    } catch (err: any) {
      setError('Gagal menganalisis: ' + err.message);
      toast.error('Gagal menganalisis laporan');
    } finally {
      setLoading(false);
    }
  };

  // Gabungkan semua hasil menjadi teks rapi untuk disalin
  const generateSummaryText = (analysis: FinancialReportAnalysis): string => {
    const lines: string[] = [];
    lines.push('=== ANALISIS LAPORAN KEUANGAN ===');
    lines.push('');
    lines.push('RINGKASAN:');
    lines.push(analysis.ringkasan);
    lines.push('');
    lines.push('PROFITABILITAS:');
    lines.push(analysis.profitabilitas);
    lines.push('');
    lines.push('LIKUIDITAS:');
    lines.push(analysis.likuiditas);
    lines.push('');
    lines.push('SOLVABILITAS:');
    lines.push(analysis.solvabilitas);
    lines.push('');
    lines.push('PERTUMBUHAN:');
    lines.push(analysis.pertumbuhan);
    lines.push('');
    lines.push('RISIKO:');
    lines.push(analysis.risiko);
    lines.push('');
    lines.push('REKOMENDASI:');
    lines.push(analysis.rekomendasi);
    lines.push('');
    lines.push('POIN PENTING:');
    analysis.poinPenting.forEach((poin, idx) => lines.push(`${idx + 1}. ${poin}`));
    return lines.join('\n');
  };

  const handleCopyResult = async () => {
    if (!result) return;
    const text = generateSummaryText(result);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success('Hasil analisis disalin ke clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      // Fallback untuk browser yang tidak mendukung navigator.clipboard
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      toast.success('Hasil analisis disalin!');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-3xl font-bold text-heading">Analisis Laporan Keuangan Emiten</h1>
        <div className="flex gap-3 mt-4 sm:mt-0">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".pdf"
            className="hidden"
          />
          <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
            {fileName ? `📄 ${fileName}` : '📎 Pilih File PDF'}
          </Button>
          <Button onClick={handleAnalyze} disabled={loading}>
            {loading ? 'Menganalisis...' : '🔍 Analisis Sekarang'}
          </Button>
        </div>
      </div>

      {error && (
        <div className="card bg-red-50 border border-red-200">
          <p className="text-red-700">{error}</p>
        </div>
      )}

      {result && (
        <>
          {/* Tombol Salin Hasil */}
          <div className="flex justify-end">
            <Button variant="secondary" onClick={handleCopyResult}>
              {copied ? '✅ Tersalin!' : '📋 Salin Hasil'}
            </Button>
          </div>

          <div className="space-y-6">
            <div className="card">
              <h2 className="text-xl font-semibold text-heading mb-2">Ringkasan</h2>
              <p className="text-body">{result.ringkasan}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="card">
                <h3 className="font-semibold text-heading mb-2">Profitabilitas</h3>
                <p className="text-body">{result.profitabilitas}</p>
              </div>
              <div className="card">
                <h3 className="font-semibold text-heading mb-2">Likuiditas</h3>
                <p className="text-body">{result.likuiditas}</p>
              </div>
              <div className="card">
                <h3 className="font-semibold text-heading mb-2">Solvabilitas</h3>
                <p className="text-body">{result.solvabilitas}</p>
              </div>
              <div className="card">
                <h3 className="font-semibold text-heading mb-2">Pertumbuhan</h3>
                <p className="text-body">{result.pertumbuhan}</p>
              </div>
            </div>

            <div className="card">
              <h3 className="font-semibold text-heading mb-2">Risiko</h3>
              <p className="text-body">{result.risiko}</p>
            </div>

            <div className="card">
              <h3 className="font-semibold text-heading mb-2">Rekomendasi</h3>
              <p className="text-body">{result.rekomendasi}</p>
            </div>

            <div className="card">
              <h3 className="font-semibold text-heading mb-4">Poin Penting</h3>
              <ul className="space-y-2">
                {result.poinPenting.map((poin, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-green-600 mt-1">✔</span>
                    <span className="text-body">{poin}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
}