import { CircleDollarSign, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import type { RentalApplication, RentalBill, RentalRevenueSummary } from '../types';
import { formatDateId, formatRupiah } from '../utils/formatters';

export function AdminRentalView() {
  const [applications, setApplications] = useState<RentalApplication[]>([]);
  const [bills, setBills] = useState<RentalBill[]>([]);
  const [summary, setSummary] = useState<RentalRevenueSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [proofUrls, setProofUrls] = useState<Record<number, string>>({});
  const proofUrlsRef = useRef<string[]>([]);

  useEffect(() => () => {
    proofUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [applicationData, billData, revenue] = await Promise.all([
        api.rentals.applications(),
        api.rentals.bills(),
        api.rentals.revenueSummary(),
      ]);
      setApplications(applicationData);
      setBills(billData);
      setSummary(revenue);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data sewa dan pembayaran');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const reviewApplication = async (applicationId: number, status: 'APPROVED' | 'REJECTED') => {
    setBusyKey(`application-${applicationId}`);
    setError(null);
    setMessage(null);
    try {
      await api.rentals.reviewApplication(applicationId, status);
      setMessage(status === 'APPROVED' ? 'Pengajuan disetujui dan tagihan dibuat.' : 'Pengajuan ditolak.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal meninjau pengajuan sewa');
    } finally {
      setBusyKey(null);
    }
  };

  const verifyPayment = async (billId: number, status: 'PAID' | 'REJECTED') => {
    setBusyKey(`bill-${billId}`);
    setError(null);
    setMessage(null);
    try {
      await api.rentals.verifyPayment(billId, status);
      setMessage(status === 'PAID' ? 'Pembayaran disahkan.' : 'Pembayaran ditolak.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memverifikasi pembayaran');
    } finally {
      setBusyKey(null);
    }
  };

  const loadPaymentProof = async (billId: number) => {
    setBusyKey(`proof-${billId}`);
    setError(null);
    try {
      const blob = await api.rentals.paymentProof(billId);
      const url = URL.createObjectURL(blob);
      proofUrlsRef.current.push(url);
      setProofUrls((current) => ({ ...current, [billId]: url }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuka bukti pembayaran');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0A1F44]">Pengajuan Sewa &amp; Pembayaran</h2>
          <p className="mt-1 text-sm text-slate-600">
            Tinjau pengajuan, verifikasi pembayaran, dan pantau pendapatan yang sudah lunas.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-[#0A1F44]"
        >
          <RefreshCw className="h-4 w-4" />
          Muat ulang
        </button>
      </div>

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

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-500">Pendapatan Terverifikasi</p>
          <p className="mt-1 text-2xl font-bold text-[#0A1F44]">
            {formatRupiah(summary?.total_revenue || 0)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-500">Tagihan Lunas</p>
          <p className="mt-1 flex items-center gap-2 text-2xl font-bold text-[#0A1F44]">
            <CircleDollarSign className="h-6 w-6 text-emerald-600" />
            {summary?.paid_bills ?? 0}
          </p>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="mb-4 text-lg font-bold text-[#0A1F44]">Pengajuan Sewa</h3>
        {loading ? (
          <p className="text-sm text-slate-500">Memuat data...</p>
        ) : applications.length === 0 ? (
          <p className="text-sm text-slate-600">Belum ada pengajuan sewa.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2 pr-4">Pelaku Usaha</th>
                  <th className="py-2 pr-4">Kios / Zona</th>
                  <th className="py-2 pr-4">Tanggal</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applications.map((application) => (
                  <tr key={application.application_id}>
                    <td className="py-3 pr-4">{application.customer_name}</td>
                    <td className="py-3 pr-4">
                      <strong>{application.spot_code}</strong>
                      <span className="block text-xs text-slate-500">{application.zone_name}</span>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      {formatDateId(application.requested_at)}
                    </td>
                    <td className="py-3 pr-4">{application.application_status}</td>
                    <td className="py-3 text-right whitespace-nowrap">
                      {application.application_status === 'PENDING' ? (
                        <div className="inline-flex gap-2">
                          <button
                            type="button"
                            disabled={busyKey === `application-${application.application_id}`}
                            onClick={() => reviewApplication(application.application_id, 'APPROVED')}
                            className="rounded-md bg-emerald-600 px-2.5 py-1.5 font-semibold text-white disabled:opacity-60"
                          >
                            Setujui
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === `application-${application.application_id}`}
                            onClick={() => reviewApplication(application.application_id, 'REJECTED')}
                            className="rounded-md bg-rose-600 px-2.5 py-1.5 font-semibold text-white disabled:opacity-60"
                          >
                            Tolak
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-500">Sudah ditinjau</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="mb-4 text-lg font-bold text-[#0A1F44]">Verifikasi Pembayaran</h3>
        {bills.filter((bill) => bill.status === 'AWAITING_VERIFICATION').length === 0 ? (
          <p className="text-sm text-slate-600">Tidak ada pembayaran yang menunggu verifikasi.</p>
        ) : (
          <div className="space-y-3">
            {bills
              .filter((bill) => bill.status === 'AWAITING_VERIFICATION')
              .map((bill) => (
                <article
                  key={bill.bill_id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 p-4"
                >
                  <div>
                    <p className="font-semibold text-[#0A1F44]">
                      Tagihan #{bill.bill_id} · {bill.spot_code} · {bill.customer_name}
                    </p>
                    <p className="text-sm text-slate-600">
                      {formatRupiah(bill.amount)} · Ref: {bill.payment_reference || '-'}
                    </p>
                    {proofUrls[bill.bill_id] ? (
                      <a
                        href={proofUrls[bill.bill_id]}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-block text-sm font-semibold text-sky-700 underline"
                      >
                        Buka bukti pembayaran
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled={busyKey === `proof-${bill.bill_id}`}
                        onClick={() => loadPaymentProof(bill.bill_id)}
                        className="mt-2 text-sm font-semibold text-sky-700 underline disabled:opacity-60"
                      >
                        {busyKey === `proof-${bill.bill_id}` ? 'Memuat bukti...' : 'Muat bukti pembayaran'}
                      </button>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busyKey === `bill-${bill.bill_id}`}
                      onClick={() => verifyPayment(bill.bill_id, 'PAID')}
                      className="rounded-md bg-emerald-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      Sahkan
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === `bill-${bill.bill_id}`}
                      onClick={() => verifyPayment(bill.bill_id, 'REJECTED')}
                      className="rounded-md bg-rose-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      Tolak
                    </button>
                  </div>
                </article>
              ))}
          </div>
        )}
      </section>
    </div>
  );
}
