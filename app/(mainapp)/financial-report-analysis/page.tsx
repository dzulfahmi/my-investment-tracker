// app/financial-report-analysis/page.tsx
'use client';
import React, { useRef, useState, useEffect } from 'react';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';
import { FinancialReportAnalysis, FinancialReportAnalysisRecord } from '@/types';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { addFinancialAnalysis, deleteFinancialAnalysis, getFinancialAnalyses } from '@/services/financialReportService';

export default function FinancialReportAnalysisPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<FinancialReportAnalysis | null>(null);
  const [error, setError] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<FinancialReportAnalysisRecord[]>([]);
  const [selectedHistoryId, setSelectedHistoryId] = useState<number | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);

  // Muat riwayat
  useEffect(() => {
    const loadHistory = async () => {
      const records = await getFinancialAnalyses();
      setHistory(records);
    };
    loadHistory();
  }, []);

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
    setSelectedHistoryId(null);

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

      // Simpan ke Dexie
      const newId = await addFinancialAnalysis(file.name, data.model || 'unknown', data.analysis);
      toast.success('Analisis selesai dan disimpan!');

      // Perbarui riwayat
      setHistory(prev => [
        {
          id: newId,
          createdAt: new Date(),
          fileName: file.name,
          model: data.model || 'unknown', // ✅ tambahkan
          data: data.analysis,
        },
        ...prev,
      ]);
    } catch (err: any) {
      setError('Gagal menganalisis: ' + err.message);
      toast.error('Gagal menganalisis laporan');
    } finally {
      setLoading(false);
    }
  };

  const generateSummaryText = (analysis: FinancialReportAnalysis): string => {
    const lines: string[] = [];
    lines.push('=== ANALISIS LAPORAN KEUANGAN ===');
    lines.push('');
    lines.push('SKOR Kesehatan:');
    lines.push(analysis.skorKesehatan.toString());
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

  const handleLoadHistory = (record: FinancialReportAnalysisRecord) => {
    setResult(record.data);
    setFileName(record.fileName);
    setSelectedHistoryId(record.id ?? null);
    setError('');
    toast.success(`Menampilkan analisis: ${record.fileName}`);
  };

  const handleDeleteRequest = (id: number) => {
    setDeleteTargetId(id);
    setShowDeleteDialog(true);
  };

  const executeDelete = async () => {
    if (deleteTargetId === null) return;
    try {
      await deleteFinancialAnalysis(deleteTargetId);
      toast.success('Riwayat dihapus');
      setHistory(prev => prev.filter(item => item.id !== deleteTargetId));
      if (selectedHistoryId === deleteTargetId) {
        setResult(null);
        setSelectedHistoryId(null);
        setFileName('');
      }
    } catch (error) {
      toast.error('Gagal menghapus riwayat');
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
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold text-heading">
              Hasil Analisis {selectedHistoryId !== null ? '(dari riwayat)' : ''}
            </h2>
            <Button variant="secondary" onClick={handleCopyResult}>
              {copied ? '✅ Tersalin!' : '📋 Salin Hasil'}
            </Button>
            <div className="card flex items-center gap-4">
              <div>
                <span className="text-sm text-muted">Skor Kesehatan Emiten</span>
                <p className="text-3xl font-bold text-heading">{result.skorKesehatan}</p>
              </div>
              <div className="flex-1">
                <div className="bg-gray-200 dark:bg-gray-700 rounded-full h-4">
                  <div
                    className={`h-4 rounded-full ${
                      result.skorKesehatan >= 70 ? 'bg-green-500' : result.skorKesehatan >= 50 ? 'bg-yellow-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${result.skorKesehatan}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="card">
              <h3 className="text-xl font-semibold text-heading mb-2">Ringkasan</h3>
              <p className="text-body">{result.ringkasan}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="card">
                <h4 className="font-semibold text-heading mb-2">Profitabilitas</h4>
                <p className="text-body">{result.profitabilitas}</p>
              </div>
              <div className="card">
                <h4 className="font-semibold text-heading mb-2">Likuiditas</h4>
                <p className="text-body">{result.likuiditas}</p>
              </div>
              <div className="card">
                <h4 className="font-semibold text-heading mb-2">Solvabilitas</h4>
                <p className="text-body">{result.solvabilitas}</p>
              </div>
              <div className="card">
                <h4 className="font-semibold text-heading mb-2">Pertumbuhan</h4>
                <p className="text-body">{result.pertumbuhan}</p>
              </div>
            </div>

            <div className="card">
              <h4 className="font-semibold text-heading mb-2">Risiko</h4>
              <p className="text-body">{result.risiko}</p>
            </div>

            <div className="card">
              <h4 className="font-semibold text-heading mb-2">Rekomendasi</h4>
              <p className="text-body">{result.rekomendasi}</p>
            </div>

            <div className="card">
              <h4 className="font-semibold text-heading mb-4">Poin Penting</h4>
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

      {/* Riwayat Analisis Tersimpan */}
      <div className="card">
        <h2 className="text-xl font-semibold text-heading mb-4">Riwayat Analisis</h2>
        {history.length === 0 ? (
          <p className="text-muted">Belum ada analisis yang disimpan.</p>
        ) : (
          <div className="space-y-2">
            {history.map((item) => (
              <div
                key={item.id}
                className={`flex items-center justify-between p-3 rounded-lg cursor-pointer transition-colors ${
                  selectedHistoryId === item.id
                    ? 'bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-700'
                    : 'bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600'
                }`}
                onClick={() => handleLoadHistory(item)}
              >
                <div>
                  <p className="text-sm font-medium text-heading">{item.fileName}</p>
                  <span className="text-xs text-muted">
                    {item.model}
                  </span>
                  <p className="text-xs text-muted">
                    {new Date(item.createdAt).toLocaleDateString('id-ID', {
                      day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
                    })}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted">Skor: {item.data.skorKesehatan ?? '—'}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteRequest(item.id!);
                    }}
                    className="text-red-600 hover:text-red-800 text-xs"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirm Dialog Hapus */}
      <ConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Hapus Riwayat"
        message="Hapus analisis ini dari riwayat? Tindakan ini tidak dapat dibatalkan."
        confirmLabel="Hapus"
        variant="danger"
        onConfirm={executeDelete}
      />
    </div>
  );
}