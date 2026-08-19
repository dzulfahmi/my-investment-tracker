// components/Layout/Navbar.tsx
'use client';
import React, { useState, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { exportAllData, importAllData } from '@/lib/db-utils';
import { toast } from 'react-hot-toast/headless';
import ConfirmDialog from '../ui/ConfirmDialog';

const navLinks = [
  { href: '/', label: 'Dashboard' },
  { href: '/transactions', label: 'Transaksi' },
  { href: '/cash', label: 'Kas' },
  { href: '/dividends', label: 'Dividen' },
  { href: '/reports', label: 'Laporan' },
  { href: '/performance', label: 'Performa Syariah' },
  { href: '/analysis', label: 'Analisis AI' },
  { href: '/financial-report-analysis', label: 'Analisis Laporan' }, // ← baru
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      await exportAllData();
      toast.success('Data berhasil diekspor');
    } catch (error) {
      toast.error('Gagal mengekspor data');
      console.error(error);
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Simpan file sementara, lalu buka dialog konfirmasi
    (window as any).__importFile = file;
    setImportDialogOpen(true);
    // Reset input agar bisa memilih file yang sama lagi
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const executeImport = async () => {
    const file = (window as any).__importFile as File | undefined;
    if (!file) return;
    setIsImporting(true);
    try {
      await importAllData(file);
      toast.success('Data berhasil diimpor. Halaman akan dimuat ulang.');
      router.refresh();
      window.location.reload();
    } catch (error) {
      toast.error('Gagal mengimpor data. Pastikan file JSON valid.');
      console.error(error);
    } finally {
      setIsImporting(false);
      delete (window as any).__importFile;
    }
  };

  return (
    <>
      <header className="bg-white shadow sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-2 text-green-700 font-bold text-xl">
              <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
              <span className="hidden sm:inline">Investasi Syariah</span>
            </Link>

            {/* Desktop: Navigasi + Tombol Export/Import */}
            <div className="hidden md:flex items-center gap-2">
              <nav className="flex gap-2 mr-4">
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive(link.href)
                        ? 'bg-green-100 text-green-800'
                        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                    }`}
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>

              {/* Tombol Export & Import */}
              <div className="flex gap-1">
                <button
                  onClick={handleExport}
                  disabled={isExporting}
                  className="px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
                  title="Ekspor data ke JSON"
                >
                  {isExporting ? (
                    <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  )}
                </button>
                <button
                  onClick={handleImportClick}
                  disabled={isImporting}
                  className="px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
                  title="Impor data dari JSON"
                >
                  {isImporting ? (
                    <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                  )}
                </button>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".json"
                  className="hidden"
                />
              </div>
            </div>

            {/* Mobile: Hamburger */}
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="md:hidden p-2 rounded-md text-gray-500 hover:bg-gray-100 focus:outline-none"
              aria-label="Buka menu"
            >
              {mobileOpen ? (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>

          {/* Mobile Menu */}
          {mobileOpen && (
            <div className="md:hidden border-t border-gray-200 pb-3 pt-2">
              <nav className="flex flex-col gap-1">
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileOpen(false)}
                    className={`px-4 py-3 rounded-lg text-base font-medium transition-colors ${
                      isActive(link.href)
                        ? 'bg-green-100 text-green-800'
                        : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {link.label}
                  </Link>
                ))}
                {/* Tombol Export/Import di Mobile */}
                <div className="border-t border-gray-200 mt-2 pt-3 flex gap-2 px-4">
                  <button
                    onClick={() => {
                      handleExport();
                      setMobileOpen(false);
                    }}
                    disabled={isExporting}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    {isExporting ? 'Mengekspor...' : 'Ekspor'}
                  </button>
                  <button
                    onClick={() => {
                      handleImportClick();
                      setMobileOpen(false);
                    }}
                    disabled={isImporting}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    {isImporting ? 'Mengimpor...' : 'Impor'}
                  </button>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept=".json"
                    className="hidden"
                  />
                </div>
              </nav>
            </div>
          )}
        </div>
      </header>
      <ConfirmDialog
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
        title="Impor Data"
        message="Import data akan menggantikan semua data yang ada. Lanjutkan?"
        confirmLabel="Impor"
        variant="warning"
        onConfirm={executeImport}
      />
    </>
  );
}