import { Heart, RefreshCw, Store } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import type { BusinessSpot, RentalApplication, RentalBill } from '../types';
import { formatDateId, formatRupiah, resolveKioskInfo } from '../utils/formatters';
import { SpotStatusBadge } from './StatusBadge';

interface CustomerDashboardViewProps {
  spots: BusinessSpot[];
  onFocusOnMap: (spot: BusinessSpot) => void;
}

const rentalStatusLabel: Record<RentalApplication['application_status'], string> = {
  PENDING: 'Menunggu peninjauan',
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak',
  ACTIVE: 'Sedang disewa',
  COMPLETED: 'Sewa selesai',
};

const billStatusLabel: Record<RentalBill['status'], string> = {
  UNPAID: 'Belum dibayar',
  AWAITING_VERIFICATION: 'Menunggu verifikasi',
  PAID: 'Lunas',
  REJECTED: 'Pembayaran perlu diperbaiki',
};

export function CustomerDashboardView({ spots, onFocusOnMap }: CustomerDashboardViewProps) {
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [applications, setApplications] = useState<RentalApplication[]>([]);
  const [bills, setBills] = useState<RentalBill[]>([]);
  const [references, setReferences] = useState<Record<number, string>>({});
  const [paymentProofs, setPaymentProofs] = useState<Record<number, File | undefined>>({});
  const [durations, setDurations] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [favorites, rentalApplications, rentalBills] = await Promise.all([
        api.rentals.favorites(),
        api.rentals.applications(),
        api.rentals.bills(),
      ]);
      setFavoriteIds(favorites.map((spot) => spot.spot_id));
      setApplications(rentalApplications);
      setBills(rentalBills);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat dasbor Pelaku Usaha');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const favoriteSpots = useMemo(
    () => spots.filter((spot) => favoriteIds.includes(spot.spot_id)),
    [favoriteIds, spots]
  );
  const availableSpots = useMemo(
    () => spots.filter((spot) => spot.status === 'AVAILABLE'),
    [spots]
  );

  const toggleFavorite = async (spotId: number) => {
    setBusyKey(`favorite-${spotId}`);
    setError(null);
    setMessage(null);
    try {
      if (favoriteIds.includes(spotId)) {
        await api.rentals.removeFavorite(spotId);
      } else {
        await api.rentals.addFavorite(spotId);
      }
      await loadDashboard();
      setMessage(favoriteIds.includes(spotId) ? 'Favorit dihapus.' : 'Kios disimpan ke favorit.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui favorit');
    } finally {
      setBusyKey(null);
    }
  };

  const submitApplication = async (spotId: number) => {
    setBusyKey(`application-${spotId}`);
    setError(null);
    setMessage(null);
    try {
      await api.rentals.apply(spotId, durations[spotId] || 1);
      await loadDashboard();
      setMessage('Pengajuan sewa berhasil dikirim dan menunggu peninjauan pemilik tempat.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pengajuan sewa');
    } finally {
      setBusyKey(null);
    }
  };

  const submitPayment = async (billId: number) => {
    const reference = references[billId]?.trim();
    const proof = paymentProofs[billId];
    if (!reference || !proof) {
      setError('Masukkan nomor referensi dan lampirkan bukti pembayaran.');
      return;
    }
    if (proof.size > 3_000_000) {
      setError('Ukuran bukti pembayaran maksimal 3 MB.');
      return;
    }
    setBusyKey(`bill-${billId}`);
    setError(null);
    setMessage(null);
    try {
      const proofDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Bukti pembayaran gagal dibaca.'));
        reader.readAsDataURL(proof);
      });
      await api.rentals.submitPayment(billId, reference, proofDataUrl);
      await loadDashboard();
      setMessage('Bukti pembayaran dikirim untuk diverifikasi Admin.');
      setReferences((current) => ({ ...current, [billId]: '' }));
      setPaymentProofs((current) => ({ ...current, [billId]: undefined }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pembayaran');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-[#0A1F44]">Dasbor Pelaku Usaha</h1>
        <p className="mt-1 text-base text-slate-600">
          Kelola kios favorit, pengajuan sewa, tagihan, dan riwayat sewa Anda.
        </p>
      </header>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {message}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center gap-2">
          <Heart className="h-5 w-5 text-rose-600" />
          <h2 className="text-lg font-bold text-[#0A1F44]">Kios Favorit</h2>
        </div>
        {loading ? (
          <p className="text-sm text-slate-500">Memuat daftar favorit...</p>
        ) : favoriteSpots.length === 0 ? (
          <p className="text-sm text-slate-600">Belum ada kios favorit. Simpan dari daftar kios di bawah.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {favoriteSpots.map((spot) => (
              <div key={spot.spot_id} className="rounded-lg border border-slate-200 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono font-bold text-[#0A1F44]">{spot.spot_code}</p>
                    <p className="mt-1 text-sm text-slate-700">{spot.zone_name}</p>
                    <p className="text-sm text-slate-500">{spot.commercial_type}</p>
                  </div>
                  <SpotStatusBadge status={spot.status} />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onFocusOnMap(spot)}
                    className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-semibold text-[#0A1F44]"
                  >
                    Lihat di peta
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === `favorite-${spot.spot_id}`}
                    onClick={() => toggleFavorite(spot.spot_id)}
                    className="rounded-md border border-rose-200 px-3 py-1.5 text-sm font-semibold text-rose-700 disabled:opacity-60"
                  >
                    Hapus favorit
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center gap-2">
          <Store className="h-5 w-5 text-sky-700" />
          <h2 className="text-lg font-bold text-[#0A1F44]">Ajukan Sewa Kios</h2>
        </div>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {availableSpots.map((spot) => {
            const kiosk = resolveKioskInfo(spot);
            return (
              <article key={spot.spot_id} className="rounded-lg border border-slate-200 p-4">
                <p className="font-mono font-bold text-[#0A1F44]">{spot.spot_code}</p>
                <p className="mt-1 font-semibold text-slate-900">{kiosk.unit_type}</p>
                <p className="text-sm text-slate-600">{spot.zone_name} · {spot.commercial_type}</p>
                <p className="mt-1 text-xs text-slate-500">{spot.address}</p>
                <p className="mt-2 text-sm font-semibold text-[#0A1F44]">
                  {formatRupiah(kiosk.monthly_price)}/bulan
                </p>
                {spot.owner_name && (
                  <p className="mt-1 text-sm text-slate-600">
                    Pemilik: {spot.owner_name}{spot.owner_phone ? ` · ${spot.owner_phone}` : ''}
                  </p>
                )}
                <label className="mt-3 block text-xs font-semibold text-slate-600">
                  Durasi sewa
                  <select
                    value={durations[spot.spot_id] || 1}
                    onChange={(event) =>
                      setDurations((current) => ({ ...current, [spot.spot_id]: Number(event.target.value) }))
                    }
                    className="mt-1 h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm"
                  >
                    <option value={1}>1 bulan</option>
                    <option value={3}>3 bulan</option>
                    <option value={6}>6 bulan</option>
                    <option value={12}>12 bulan</option>
                  </select>
                </label>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={busyKey === `favorite-${spot.spot_id}`}
                    onClick={() => toggleFavorite(spot.spot_id)}
                    className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 px-3 text-sm font-semibold text-[#0A1F44] disabled:opacity-60"
                    aria-label={favoriteIds.includes(spot.spot_id) ? 'Hapus favorit' : 'Simpan favorit'}
                  >
                    <Heart className={`h-4 w-4 ${favoriteIds.includes(spot.spot_id) ? 'fill-rose-600 text-rose-600' : ''}`} />
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === `application-${spot.spot_id}`}
                    onClick={() => submitApplication(spot.spot_id)}
                    className="h-10 flex-1 rounded-lg bg-[#0A1F44] px-3 text-sm font-semibold text-white hover:bg-[#132f63] disabled:opacity-60"
                  >
                    Ajukan Sewa
                  </button>
                </div>
              </article>
            );
          })}
        </div>
        {availableSpots.length === 0 && !loading && (
          <p className="text-sm text-slate-600">Saat ini belum ada kios yang tersedia.</p>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-[#0A1F44]">Pengajuan &amp; Riwayat Sewa</h2>
            <button
              type="button"
              onClick={loadDashboard}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700"
            >
              <RefreshCw className="h-4 w-4" />
              Muat ulang
            </button>
          </div>
          {applications.length === 0 ? (
            <p className="text-sm text-slate-600">Belum ada pengajuan sewa.</p>
          ) : (
            <ul className="space-y-3">
              {applications.map((application) => (
                <li key={application.application_id} className="rounded-lg border border-slate-100 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <strong className="font-mono text-[#0A1F44]">{application.spot_code}</strong>
                    <span className="text-sm font-semibold text-slate-700">
                      {rentalStatusLabel[application.application_status]}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{application.zone_name}</p>
                  <p className="mt-1 text-sm text-slate-600">Durasi: {application.duration_months} bulan</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Diajukan {formatDateId(application.requested_at)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-lg font-bold text-[#0A1F44]">Tagihan Sewa</h2>
          {bills.length === 0 ? (
            <p className="text-sm text-slate-600">Belum ada tagihan untuk akun Anda.</p>
          ) : (
            <ul className="space-y-3">
              {bills.map((bill) => (
                <li key={bill.bill_id} className="rounded-lg border border-slate-100 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="font-mono text-[#0A1F44]">{bill.spot_code}</strong>
                    <span className="text-sm font-semibold text-slate-700">
                      {billStatusLabel[bill.status]}
                    </span>
                  </div>
                  <p className="mt-1 font-mono font-bold text-slate-900">{formatRupiah(bill.amount)}</p>
                  <p className="text-xs text-slate-500">Jatuh tempo {formatDateId(bill.due_date)}</p>
                  {['UNPAID', 'REJECTED'].includes(bill.status) && (
                    <div className="mt-3 space-y-2">
                      <input
                        type="text"
                        value={references[bill.bill_id] || ''}
                        onChange={(event) =>
                          setReferences((current) => ({
                            ...current,
                            [bill.bill_id]: event.target.value,
                          }))
                        }
                        maxLength={100}
                        placeholder="Nomor referensi pembayaran"
                        className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                      />
                      <input
                        type="file"
                        accept="image/png,image/jpeg,application/pdf"
                        onChange={(event) =>
                          setPaymentProofs((current) => ({
                            ...current,
                            [bill.bill_id]: event.target.files?.[0],
                          }))
                        }
                        className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:font-semibold"
                        aria-label="Bukti pembayaran PNG, JPG, atau PDF"
                      />
                      <p className="text-xs text-slate-500">PNG, JPG, atau PDF; maksimal 3 MB.</p>
                      <button
                        type="button"
                        disabled={busyKey === `bill-${bill.bill_id}`}
                        onClick={() => submitPayment(bill.bill_id)}
                        className="h-10 rounded-md bg-sky-700 px-3 text-sm font-semibold text-white disabled:opacity-60"
                      >
                        Kirim bukti
                      </button>
                    </div>
                  )}
                  {bill.payment_reference && (
                    <p className="mt-2 text-xs text-slate-500">
                      Referensi: {bill.payment_reference}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
