import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import type { ApplicationFeeSettings } from '../types';
import { formatRupiah } from '../utils/formatters';

export function AdminApplicationFeeView() {
  const [fees, setFees] = useState<ApplicationFeeSettings | null>(null);
  const [monthlyAmount, setMonthlyAmount] = useState('');
  const [yearlyAmount, setYearlyAmount] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadFees = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const settings = await api.subscriptions.fees();
      setFees(settings);
      setMonthlyAmount(String(settings.monthly_amount));
      setYearlyAmount(String(settings.yearly_amount));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat biaya aplikasi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFees();
  }, [loadFees]);

  const saveFees = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const saved = await api.subscriptions.updateFees({
        monthly_amount: Number(monthlyAmount),
        yearly_amount: Number(yearlyAmount),
      });
      setFees(saved);
      setMessage('Tarif biaya tayang bulanan dan tahunan berhasil diperbarui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan biaya aplikasi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-[#0A1F44]">Pengaturan Biaya Aplikasi</h1>
        <p className="mt-1 text-base text-slate-600">
          Tetapkan tarif bulanan dan tahunan yang dibayar pemilik untuk menayangkan setiap lapak. Pembayaran diproses lewat Midtrans.
        </p>
      </header>
      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
      {message && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{message}</div>}
      <form onSubmit={saveFees} className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
        <label className="block text-sm font-semibold text-slate-700">
          Biaya bulanan (Rp)
          <input type="number" min="0" step="1000" required value={monthlyAmount} onChange={(event) => setMonthlyAmount(event.target.value)} className="mt-1 h-12 w-full rounded-lg border border-slate-300 px-4 text-base" />
          {fees && <span className="mt-1 block text-xs text-slate-500">Saat ini: {formatRupiah(fees.monthly_amount)}</span>}
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Biaya tahunan (Rp)
          <input type="number" min="0" step="1000" required value={yearlyAmount} onChange={(event) => setYearlyAmount(event.target.value)} className="mt-1 h-12 w-full rounded-lg border border-slate-300 px-4 text-base" />
          {fees && <span className="mt-1 block text-xs text-slate-500">Saat ini: {formatRupiah(fees.yearly_amount)}</span>}
        </label>
        <button type="submit" disabled={saving || loading} className="h-11 rounded-lg bg-[#0A1F44] px-5 text-base font-semibold text-white disabled:opacity-50">
          {saving ? 'Menyimpan...' : 'Simpan biaya'}
        </button>
      </form>
      <p className="text-sm text-slate-500">
        Kunci Midtrans harus disimpan di environment backend sebagai <code>MIDTRANS_SERVER_KEY</code>; jangan memasukkannya di halaman ini.
      </p>
    </div>
  );
}
