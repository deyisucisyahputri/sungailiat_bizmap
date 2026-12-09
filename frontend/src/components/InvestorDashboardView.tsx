import { CircleDollarSign, MapPin, Pencil, RefreshCw, Store } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { SpotCoordinatePickerMap } from './AdminMapPickers';
import { api } from '../services/api';
import type {
  ApplicationFeeSettings,
  ApplicationSubscription,
  BusinessZone,
  LatLngPoint,
  OwnedBusinessSpot,
  RentalApplication,
  RentalRevenueSummary,
  SpotStatus,
  SubscriptionBillingPeriod,
  SubscriptionPaymentMethod,
} from '../types';
import { formatDateId, formatRupiah } from '../utils/formatters';
import { SpotStatusBadge } from './StatusBadge';

interface InvestorDashboardViewProps {
  zones: BusinessZone[];
  onDataChanged: () => void;
}

const rentalStatusLabel: Record<RentalApplication['application_status'], string> = {
  PENDING: 'Menunggu keputusan Anda',
  APPROVED: 'Menunggu pembayaran',
  REJECTED: 'Ditolak',
  ACTIVE: 'Sedang disewa',
  COMPLETED: 'Sewa selesai',
};

export function InvestorDashboardView({ zones, onDataChanged }: InvestorDashboardViewProps) {
  const [spots, setSpots] = useState<OwnedBusinessSpot[]>([]);
  const [applications, setApplications] = useState<RentalApplication[]>([]);
  const [revenue, setRevenue] = useState<RentalRevenueSummary | null>(null);
  const [fees, setFees] = useState<ApplicationFeeSettings | null>(null);
  const [subscriptions, setSubscriptions] = useState<ApplicationSubscription[] | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<number>(zones[0]?.zone_id || 0);
  const [pickedPoint, setPickedPoint] = useState<LatLngPoint | null>(null);
  const [suggestedPrice, setSuggestedPrice] = useState<number | null>(null);
  const [suggestionError, setSuggestionError] = useState<string | null>(null);
  const [editingSpot, setEditingSpot] = useState<OwnedBusinessSpot | null>(null);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [price, setPrice] = useState('');
  const [size, setSize] = useState('');
  const [description, setDescription] = useState('');
  const [priceEdited, setPriceEdited] = useState(false);
  const [billingPeriod, setBillingPeriod] = useState<SubscriptionBillingPeriod>('MONTHLY');
  const [paymentMethod, setPaymentMethod] = useState<SubscriptionPaymentMethod>('QRIS');
  const [checkoutUrl, setCheckoutUrl] = useState<{ spotId: number; url: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ownedSpots, rentalApplications, revenueSummary, feeSettings, subscriptionRows] =
        await Promise.all([
          api.investors.ownedSpots(),
          api.rentals.applications(),
          api.rentals.ownerRevenueSummary(),
          api.subscriptions.fees(),
          api.subscriptions.mine(),
        ]);
      const invalidLists = [
        !Array.isArray(ownedSpots) && 'tempat milik Anda',
        !Array.isArray(rentalApplications) && 'pengajuan sewa',
        !Array.isArray(subscriptionRows) && 'langganan',
      ].filter(Boolean);
      if (invalidLists.length > 0) {
        throw new Error(`Data ${invalidLists.join(', ')} dari server tidak valid. Muat ulang halaman atau hubungi Admin.`);
      }
      setSpots(ownedSpots);
      setApplications(rentalApplications);
      setRevenue(revenueSummary);
      setFees(feeSettings);
      setSubscriptions(subscriptionRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat dasbor Pemilik Tempat');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const refreshAfterPayment = () => {
      void loadDashboard();
      onDataChanged();
    };
    window.addEventListener('focus', refreshAfterPayment);
    return () => window.removeEventListener('focus', refreshAfterPayment);
  }, [loadDashboard, onDataChanged]);

  useEffect(() => {
    if (zones.length > 0 && !zones.some((zone) => zone.zone_id === selectedZoneId)) {
      setSelectedZoneId(zones[0].zone_id);
    }
  }, [selectedZoneId, zones]);

  useEffect(() => {
    if (!pickedPoint || !Number(size)) {
      setSuggestedPrice(null);
      setSuggestionError(null);
      return;
    }

    let cancelled = false;
    api.spots
      .suggestedPrice(pickedPoint.lat, pickedPoint.lng, Number(size))
      .then((result) => {
        if (cancelled) return;
        setSelectedZoneId(result.zone_id);
        setSuggestedPrice(result.suggested_monthly_price);
        setSuggestionError(null);
        if (!priceEdited) setPrice(String(result.suggested_monthly_price));
      })
      .catch((err) => {
        if (cancelled) return;
        setSuggestedPrice(null);
        setSuggestionError(err instanceof Error ? err.message : 'Titik tidak berada di zona yang valid.');
      });

    return () => {
      cancelled = true;
    };
  }, [pickedPoint, size, priceEdited]);

  const subscriptionBySpot = useMemo(() => {
    const latestBySpot = new Map<number, ApplicationSubscription>();
    for (const subscription of subscriptions || []) {
      if (subscription.spot_id !== null && !latestBySpot.has(subscription.spot_id)) {
        latestBySpot.set(subscription.spot_id, subscription);
      }
    }
    return latestBySpot;
  }, [subscriptions]);
  const feeAmount =
    billingPeriod === 'MONTHLY' ? fees?.monthly_amount || 0 : fees?.yearly_amount || 0;

  const resetSpotForm = () => {
    setEditingSpot(null);
    setName('');
    setAddress('');
    setPrice('');
    setSize('');
    setDescription('');
    setPickedPoint(null);
    setSuggestedPrice(null);
    setSuggestionError(null);
    setPriceEdited(false);
  };

  const editSpot = (spot: OwnedBusinessSpot) => {
    setEditingSpot(spot);
    setName(spot.name || '');
    setAddress(spot.address || '');
    setPrice(String(spot.price || spot.monthly_price || ''));
    setSize(String(spot.size || ''));
    setDescription(spot.description || '');
    setSelectedZoneId(spot.zone_id);
    setPickedPoint(spot.location);
    setPriceEdited(true);
    setError(null);
    setMessage(null);
  };

  const saveSpot = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!pickedPoint || !selectedZoneId || suggestionError) {
      setError('Pilih titik peta di dalam zona bisnis sebelum menyimpan tempat.');
      return;
    }
    setSaving(true);
    setError(null);
    setMessage(null);
    const body = {
      zone_id: selectedZoneId,
      spot_code: editingSpot?.spot_code || `OWN-${Date.now().toString(36).toUpperCase()}`,
      status: editingSpot?.spot_status || ('INACTIVE' as SpotStatus),
      lat: pickedPoint.lat,
      lng: pickedPoint.lng,
      name: name.trim(),
      address: address.trim(),
      price: Number(price),
      size: Number(size),
      description: description.trim(),
    };
    try {
      if (editingSpot) {
        await api.spots.update(editingSpot.spot_id, body);
        setMessage('Tempat milik Anda berhasil diperbarui.');
      } else {
        await api.spots.create(body);
        setMessage('Draf lapak berhasil dibuat. Bayar biaya tayang pada kartu lapak agar dapat ditampilkan.');
      }
      resetSpotForm();
      await loadDashboard();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan tempat.');
    } finally {
      setSaving(false);
    }
  };

  const toggleSpot = async (spot: OwnedBusinessSpot) => {
    const nextStatus: SpotStatus = spot.spot_status === 'INACTIVE' ? 'AVAILABLE' : 'INACTIVE';
    setBusyKey(`spot-${spot.spot_id}`);
    setError(null);
    try {
      await api.spots.updateProperty(spot.spot_id, { status: nextStatus });
      await loadDashboard();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status tempat.');
    } finally {
      setBusyKey(null);
    }
  };

  const reviewApplication = async (
    applicationId: number,
    status: 'APPROVED' | 'REJECTED'
  ) => {
    setBusyKey(`application-${applicationId}`);
    setError(null);
    try {
      await api.rentals.reviewApplication(applicationId, status);
      setMessage(status === 'APPROVED' ? 'Pengajuan sewa disetujui.' : 'Pengajuan sewa ditolak.');
      await loadDashboard();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal meninjau pengajuan sewa.');
    } finally {
      setBusyKey(null);
    }
  };

  const startCheckout = async (spotId: number) => {
    setBusyKey(`subscription-${spotId}`);
    setError(null);
    setMessage(null);
    try {
      const checkout = await api.subscriptions.checkout({
        spot_id: spotId,
        billing_period: billingPeriod,
        payment_method: paymentMethod,
      });
      setCheckoutUrl({ spotId, url: checkout.redirect_url });
      setMessage(`Tagihan biaya tayang ${formatRupiah(checkout.amount)} dibuat. Selesaikan pembayaran di Midtrans.`);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulai pembayaran biaya aplikasi.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-[#0A1F44]">
          Dasbor Pemilik Tempat (Investor)
        </h1>
        <p className="mt-1 text-base text-slate-600">
          Daftarkan dan kelola tempat milik Anda, lalu tinjau pengajuan sewa.
        </p>
      </header>

      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
      {message && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{message}</div>}

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#0A1F44]">Biaya tayang lapak</h2>
            <p className="mt-1 text-sm text-slate-600">
              Tarif bulanan dan tahunan ditetapkan Admin. Bayar untuk setiap lapak yang ingin ditampilkan; pembayaran diproses melalui Midtrans.
            </p>
            <p className="mt-2 text-sm text-slate-600">
              Bulanan: {formatRupiah(fees?.monthly_amount || 0)} · Tahunan: {formatRupiah(fees?.yearly_amount || 0)}
            </p>
          </div>
          <button type="button" onClick={loadDashboard} className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-[#0A1F44]">
            <RefreshCw className="h-4 w-4" /> Muat ulang
          </button>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-4">
          <label className="text-sm font-semibold text-slate-700">
            Periode
            <select value={billingPeriod} onChange={(event) => setBillingPeriod(event.target.value as SubscriptionBillingPeriod)} className="mt-1 h-11 w-full rounded-lg border border-slate-300 bg-white px-3">
              <option value="MONTHLY">Bulanan — {formatRupiah(fees?.monthly_amount || 0)}</option>
              <option value="YEARLY">Tahunan — {formatRupiah(fees?.yearly_amount || 0)}</option>
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-700">
            Metode pembayaran
            <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as SubscriptionPaymentMethod)} className="mt-1 h-11 w-full rounded-lg border border-slate-300 bg-white px-3">
              <option value="DEBIT">Debit / kanal bank</option>
              <option value="CREDIT">Kartu kredit</option>
              <option value="QRIS">QRIS</option>
            </select>
          </label>
          <div className="flex items-end md:col-span-2">
            <p className="text-sm text-slate-600">Pilih lapak di bawah untuk membuat pembayarannya.</p>
          </div>
        </div>
        {feeAmount <= 0 && (
          <p className="mt-2 text-xs text-amber-700">Admin belum menetapkan biaya untuk periode ini.</p>
        )}
        {subscriptions?.slice(0, 5).map((subscription) => (
          <p key={subscription.subscription_id} className="mt-2 text-xs text-slate-500">
            {subscription.spot_name || 'Lapak'} · {subscription.billing_period === 'MONTHLY' ? 'Bulanan' : 'Tahunan'} · {subscription.status} · {formatRupiah(subscription.amount)}
            {subscription.redirect_url && subscription.status === 'PENDING' ? (
              <> · <a className="font-semibold text-sky-700 underline" href={subscription.redirect_url} target="_blank" rel="noreferrer">Lanjutkan pembayaran</a></>
            ) : null}
          </p>
        ))}
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Tempat milik Anda</p>
          <p className="mt-1 text-2xl font-bold text-[#0A1F44]">{spots.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Penyewa aktif</p>
          <p className="mt-1 text-2xl font-bold text-[#0A1F44]">{spots.reduce((sum, spot) => sum + spot.active_rentals, 0)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="flex items-center gap-2 text-sm text-slate-500"><CircleDollarSign className="h-4 w-4" />Pendapatan terverifikasi</p>
          <p className="mt-1 text-2xl font-bold text-[#0A1F44]">{formatRupiah(revenue?.total_revenue || 0)}</p>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={saveSpot} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div>
            <h2 className="text-lg font-bold text-[#0A1F44]">
              {editingSpot ? 'Ubah tempat' : 'Daftarkan tempat'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Klik peta untuk memilih titik. Tarif saran dihitung dari zona dan ukuran, lalu dapat Anda ubah.
            </p>
          </div>
          <label className="block text-sm font-semibold text-slate-700">
            Zona bisnis
            <select value={selectedZoneId} onChange={(event) => { setSelectedZoneId(Number(event.target.value)); setPickedPoint(null); }} required className="mt-1 h-11 w-full rounded-lg border border-slate-300 bg-white px-3">
              {zones.map((zone) => <option key={zone.zone_id} value={zone.zone_id}>{zone.zone_name} · {zone.commercial_type}</option>)}
            </select>
          </label>
          <SpotCoordinatePickerMap
            zones={zones}
            selectedZoneId={selectedZoneId}
            pickedPoint={pickedPoint}
            onPick={(point) => {
              setPickedPoint(point);
              setPriceEdited(false);
            }}
          />
          {pickedPoint && <p className="text-xs text-slate-500">Titik: {pickedPoint.lat.toFixed(6)}, {pickedPoint.lng.toFixed(6)}</p>}
          {suggestedPrice !== null && <p className="text-xs font-semibold text-sky-800">Saran tarif zona: {formatRupiah(suggestedPrice)}/bulan. Tarif dapat diubah.</p>}
          {suggestionError && <p className="text-xs text-rose-700">{suggestionError}</p>}
          <label className="block text-sm font-semibold text-slate-700">
            Nama tempat
            <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3" />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Alamat
            <input value={address} onChange={(event) => setAddress(event.target.value)} required maxLength={255} className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-semibold text-slate-700">
              Ukuran (m²)
              <input type="number" min="0.1" step="0.1" value={size} onChange={(event) => setSize(event.target.value)} required className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3" />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Tarif sewa / bulan (Rp)
              <input type="number" min="1" step="10000" value={price} onChange={(event) => { setPrice(event.target.value); setPriceEdited(true); }} required className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3" />
            </label>
          </div>
          <label className="block text-sm font-semibold text-slate-700">
            Deskripsi
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} rows={3} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={saving || !zones.length} className="h-11 flex-1 rounded-lg bg-[#0A1F44] px-4 text-sm font-semibold text-white disabled:opacity-50">
              {saving ? 'Menyimpan...' : editingSpot ? 'Simpan perubahan' : 'Daftarkan tempat'}
            </button>
            {editingSpot && <button type="button" onClick={resetSpotForm} className="h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700">Batal</button>}
          </div>
        </form>

        <div className="space-y-4 lg:col-span-7">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-[#0A1F44]"><Store className="h-5 w-5" />Tempat milik Anda</h2>
            {loading ? <p className="text-sm text-slate-500">Memuat tempat...</p> : spots.length === 0 ? <p className="text-sm text-slate-600">Belum ada tempat terdaftar.</p> : (
              <div className="space-y-3">
                {spots.map((spot) => {
                  const listingSubscription = subscriptionBySpot.get(spot.spot_id);
                  const listingFeeRequired = Boolean(spot.requires_listing_fee);
                  const listingActive =
                    !listingFeeRequired || listingSubscription?.status === 'ACTIVE';
                  const pendingPayment = listingFeeRequired && (
                    listingSubscription?.status === 'PENDING' ||
                    checkoutUrl?.spotId === spot.spot_id
                  );
                  const listingPaymentUrl =
                    listingSubscription?.redirect_url ||
                    (checkoutUrl?.spotId === spot.spot_id ? checkoutUrl.url : null);
                  return (
                    <article key={spot.spot_id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-[#0A1F44]">{spot.name || spot.spot_code}</p>
                        <p className="text-sm text-slate-600">{spot.address} · {spot.zone_name}</p>
                        <p className="mt-1 text-sm font-semibold text-slate-800">{formatRupiah(spot.price || 0)}/bulan · {spot.size || 0} m²</p>
                      </div>
                      <SpotStatusBadge status={spot.spot_status} />
                    </div>
                    <p className={`mt-2 text-xs font-semibold ${listingActive ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {listingActive && listingFeeRequired
                        ? `Biaya tayang ${listingSubscription?.billing_period === 'YEARLY' ? 'tahunan' : 'bulanan'} aktif sampai ${formatDateId(listingSubscription?.ends_at || '')}`
                        : listingActive
                          ? 'Lapak lama tetap tayang dan tidak dikenakan biaya baru.'
                        : pendingPayment
                          ? 'Pembayaran biaya tayang sedang menunggu.'
                          : 'Lapak belum ditayangkan. Selesaikan pembayaran biaya tayang.'}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">Pengajuan menunggu: {spot.pending_reviews} · Penyewa aktif: {spot.active_rentals} · Pendapatan: {formatRupiah(spot.paid_revenue)}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={() => editSpot(spot)} className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-300 px-3 text-sm font-semibold text-[#0A1F44]"><Pencil className="h-4 w-4" /> Ubah</button>
                      {spot.spot_status === 'AVAILABLE' && (
                        <button type="button" disabled={busyKey === `spot-${spot.spot_id}`} onClick={() => toggleSpot(spot)} className="h-9 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-700 disabled:opacity-50">
                          Nonaktifkan
                        </button>
                      )}
                      {spot.spot_status === 'INACTIVE' && listingActive && (
                        <button type="button" disabled={busyKey === `spot-${spot.spot_id}`} onClick={() => toggleSpot(spot)} className="h-9 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-700 disabled:opacity-50">
                          Aktifkan
                        </button>
                      )}
                      {!listingActive && !pendingPayment && (
                        <button type="button" disabled={busyKey === `subscription-${spot.spot_id}` || feeAmount <= 0} onClick={() => startCheckout(spot.spot_id)} className="h-9 rounded-md bg-[#0A1F44] px-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
                          {busyKey === `subscription-${spot.spot_id}` ? 'Menyiapkan pembayaran...' : `Bayar biaya tayang ${formatRupiah(feeAmount)}`}
                        </button>
                      )}
                      {pendingPayment && listingPaymentUrl && (
                        <a href={listingPaymentUrl} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-md bg-sky-700 px-3 text-sm font-semibold text-white">
                          Lanjutkan pembayaran
                        </a>
                      )}
                      <button type="button" onClick={() => window.open(`https://www.google.com/maps?q=${spot.location.lat},${spot.location.lng}`, '_blank', 'noopener,noreferrer')} className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-700"><MapPin className="h-4 w-4" /> Titik peta</button>
                    </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-lg font-bold text-[#0A1F44]">Pengajuan dan riwayat sewa</h2>
            {applications.length === 0 ? <p className="text-sm text-slate-600">Belum ada pengajuan sewa untuk tempat Anda.</p> : (
              <div className="space-y-3">
                {applications.map((application) => (
                  <article key={application.application_id} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-[#0A1F44]">{application.spot_code} · {application.customer_name}</p>
                        <p className="text-sm text-slate-600">{application.zone_name} · {application.duration_months} bulan · {formatDateId(application.requested_at)}</p>
                      </div>
                      <span className="text-sm font-semibold text-slate-700">{rentalStatusLabel[application.application_status]}</span>
                    </div>
                    {application.application_status === 'PENDING' && (
                      <div className="mt-3 flex gap-2">
                        <button type="button" disabled={busyKey === `application-${application.application_id}`} onClick={() => reviewApplication(application.application_id, 'APPROVED')} className="h-9 rounded-md bg-emerald-700 px-3 text-sm font-semibold text-white disabled:opacity-50">Setujui sewa</button>
                        <button type="button" disabled={busyKey === `application-${application.application_id}`} onClick={() => reviewApplication(application.application_id, 'REJECTED')} className="h-9 rounded-md bg-rose-700 px-3 text-sm font-semibold text-white disabled:opacity-50">Tolak</button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </section>
    </div>
  );
}
