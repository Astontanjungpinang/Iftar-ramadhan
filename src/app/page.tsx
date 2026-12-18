'use client';

import React, { useEffect, useState, useCallback } from 'react';

// --- TYPES ---
type PaymentStatus = 'Paid' | 'DP' | 'Tentative' | 'City Ledger' | 'Compliment';
type PaymentMethod = 'Bank Transfer' | 'Cash' | 'Kartu Kredit';

interface ReservationData {
  id_reservasi: string;
  tanggal_reservasi: string;
  id_meja: string;
  nama_tamu: string;
  no_hp: string;
  pax_dewasa: number;
  pax_anak_bayar: number;
  pax_anak_free: number;
  status_pembayaran: PaymentStatus;
  metode_pembayaran?: string;
  status_booking: 'Active' | 'Cancelled';
  total_tagihan: number;
  nominal_dp?: number;
  input_by: string;
  catatan: string;
  created_at: string;
}

interface TableItem {
  id_meja: string;
  nama_meja: string;
  area: string;
  kapasitas: number;
  is_reserved: boolean;
  reservation: ReservationData | null;
}

interface ReportSummary {
  total_reservasi: number;
  total_compliment_meja: number;
  pax_dewasa: number;
  pax_anak_bayar: number;
  pax_anak_free: number;
  total_pax: number;
  total_revenue: number;
}

interface ForecastItem {
  tanggal: string;
  total_meja_terisi: number;
  sisa_meja: number;
  pax_dewasa: number;
  pax_anak_bayar: number;
  pax_anak_free: number;
  pax_compliment: number;
  estimasi_revenue: number;
}

// Helper Format Rupiah
const formatRupiah = (amount: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(Number(amount) || 0);

// Helper Format Tanggal: YYYY-MM-DD -> DD - MM - YYYY
const formatTanggal = (dateStr: string) => {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const [year, month, day] = parts;
  return `${day} - ${month} - ${year}`;
};

// Helper Badge Status Pembayaran
const getStatusBadgeClass = (status: string) => {
  switch (status) {
    case 'Paid':
      return 'bg-emerald-100 text-emerald-800';
    case 'DP':
      return 'bg-blue-100 text-blue-800';
    case 'Tentative':
      return 'bg-amber-100 text-amber-800';
    case 'City Ledger':
      return 'bg-indigo-100 text-indigo-800';
    case 'Compliment':
      return 'bg-purple-100 text-purple-800';
    default:
      return 'bg-slate-100 text-slate-800';
  }
};

export default function RamadhanReservationPage() {
  const [activeTab, setActiveTab] = useState<'tables' | 'report' | 'forecast'>('tables');

  // State Denah Meja
  const [selectedDate, setSelectedDate] = useState<string>('2027-02-08');
  const [tables, setTables] = useState<TableItem[]>([]);
  const [loadingTables, setLoadingTables] = useState<boolean>(false);

  // State Modal Input Reservasi
  const [modalTable, setModalTable] = useState<TableItem | null>(null);
  const [formState, setFormState] = useState({
    nama_tamu: '',
    no_hp: '',
    pax_dewasa: 2,
    pax_anak_bayar: 0,
    pax_anak_free: 0,
    status_pembayaran: 'DP' as PaymentStatus,
    nominal_dp: 0,
    input_by: '',
    catatan: '',
  });
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [updatingPayment, setUpdatingPayment] = useState<boolean>(false);
  const [settlementMethod, setSettlementMethod] = useState<PaymentMethod>('Bank Transfer');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // State Modal Detail Meja Terisi (untuk lihat / lunasi / cancel)
  const [detailTable, setDetailTable] = useState<TableItem | null>(null);

  // State Modal Detail Baris Report (Remark & Pembayaran)
  const [detailReport, setDetailReport] = useState<ReservationData | null>(null);

  // State Report
  const [reportMode, setReportMode] = useState<'daily' | 'monthly'>('daily');
  const [reportDate, setReportDate] = useState<string>('2027-02-08');
  const [reportMonth, setReportMonth] = useState<string>('2027-02');
  const [reportSummary, setReportSummary] = useState<ReportSummary | null>(null);
  const [reportData, setReportData] = useState<ReservationData[]>([]);
  const [loadingReport, setLoadingReport] = useState<boolean>(false);

  // State Forecast (Filter Dari Tanggal -> Sampai Tanggal)
  const [forecastList, setForecastList] = useState<ForecastItem[]>([]);
  const [totalMejaHotel, setTotalMejaHotel] = useState<number>(0);
  const [loadingForecast, setLoadingForecast] = useState<boolean>(false);
  const [forecastStartDate, setForecastStartDate] = useState<string>('2027-02-01');
  const [forecastEndDate, setForecastEndDate] = useState<string>('2027-03-10');

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  // --- FETCH DATA ---
  const fetchTables = useCallback(async (date: string) => {
    setLoadingTables(true);
    try {
      const res = await fetch(`/api/reservasi?action=tables&date=${date}`);
      const json = await res.json();
      if (json.success) {
        setTables(json.tables || []);
      } else {
        showToast('error', json.message || 'Gagal memuat status meja.');
      }
    } catch {
      showToast('error', 'Koneksi gagal saat memuat data meja.');
    } finally {
      setLoadingTables(false);
    }
  }, []);

  const fetchReport = useCallback(async () => {
    setLoadingReport(true);
    try {
      const query =
        reportMode === 'daily'
          ? `action=report_daily&date=${reportDate}`
          : `action=report_monthly&month=${reportMonth}`;
      const res = await fetch(`/api/reservasi?${query}`);
      const json = await res.json();
      if (json.success) {
        setReportSummary(json.summary);
        setReportData(json.data || []);
      } else {
        showToast('error', json.message || 'Gagal memuat laporan.');
      }
    } catch {
      showToast('error', 'Koneksi gagal saat memuat laporan.');
    } finally {
      setLoadingReport(false);
    }
  }, [reportMode, reportDate, reportMonth]);

  const fetchForecast = useCallback(async () => {
    setLoadingForecast(true);
    try {
      const res = await fetch(`/api/reservasi?action=forecast`);
      const json = await res.json();
      if (json.success) {
        setForecastList(json.forecast || []);
        setTotalMejaHotel(json.total_meja_hotel || 0);
      } else {
        showToast('error', json.message || 'Gagal memuat forecast.');
      }
    } catch {
      showToast('error', 'Koneksi gagal saat memuat forecast.');
    } finally {
      setLoadingForecast(false);
    }
  }, []);

  // Trigger fetch saat tab atau tanggal berubah
  useEffect(() => {
    if (activeTab === 'tables') fetchTables(selectedDate);
  }, [activeTab, selectedDate, fetchTables]);

  useEffect(() => {
    if (activeTab === 'report') fetchReport();
  }, [activeTab, fetchReport]);

  useEffect(() => {
    if (activeTab === 'forecast') fetchForecast();
  }, [activeTab, fetchForecast]);

  // --- SUBMIT RESERVASI BARU ---
  const handleCreateReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalTable) return;
    if (!formState.nama_tamu.trim() || !formState.input_by.trim()) {
      showToast('error', 'Nama tamu dan nama staf penginput wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/reservasi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          tanggal_reservasi: selectedDate,
          id_meja: modalTable.id_meja,
          ...formState,
          nominal_dp: formState.status_pembayaran === 'DP' ? Number(formState.nominal_dp) || 0 : 0,
        }),
      });
      const json = await res.json();

      if (json.success) {
        showToast('success', `Meja ${modalTable.nama_meja} berhasil direservasi!`);
        setModalTable(null);
        setFormState({
          nama_tamu: '',
          no_hp: '',
          pax_dewasa: 2,
          pax_anak_bayar: 0,
          pax_anak_free: 0,
          status_pembayaran: 'DP',
          nominal_dp: 0,
          input_by: formState.input_by,
          catatan: '',
        });
        fetchTables(selectedDate);
      } else {
        showToast('error', json.message || 'Gagal menyimpan reservasi.');
      }
    } catch {
      showToast('error', 'Gagal menghubungi server.');
    } finally {
      setSubmitting(false);
    }
  };

  // --- PELUNASAN (UBAH STATUS KE PAID + METODE PEMBAYARAN) ---
  const handleMarkPaid = async (idReservasi: string) => {
    setUpdatingPayment(true);
    try {
      const res = await fetch('/api/reservasi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'mark_paid',
          id_reservasi: idReservasi,
          metode_pembayaran: settlementMethod,
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast('success', json.message || `Pembayaran dilunasi via ${settlementMethod}!`);
        setDetailTable(null);
        setDetailReport(null);
        if (activeTab === 'tables') fetchTables(selectedDate);
        if (activeTab === 'report') fetchReport();
      } else {
        showToast('error', json.message || 'Gagal memperbarui status pelunasan.');
      }
    } catch {
      showToast('error', 'Terjadi kesalahan saat memproses pelunasan.');
    } finally {
      setUpdatingPayment(false);
    }
  };

  // --- CANCEL RESERVASI ---
  const handleCancelReservation = async (idReservasi: string) => {
    const confirmCancel = window.confirm(
      `Yakin ingin membatalkan reservasi ${idReservasi}? Meja akan kembali tersedia.`
    );
    if (!confirmCancel) return;

    try {
      const res = await fetch('/api/reservasi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel', id_reservasi: idReservasi }),
      });
      const json = await res.json();
      if (json.success) {
        showToast('success', json.message);
        setDetailTable(null);
        fetchTables(selectedDate);
      } else {
        showToast('error', json.message || 'Gagal membatalkan reservasi.');
      }
    } catch {
      showToast('error', 'Terjadi kesalahan saat membatalkan reservasi.');
    }
  };

  // --- EXPORT CSV ---
  const exportToCSV = () => {
    if (reportData.length === 0) {
      showToast('error', 'Tidak ada data untuk diexport.');
      return;
    }
    const headers = [
      'ID Reservasi',
      'Tanggal',
      'ID Meja',
      'Nama Tamu',
      'No HP',
      'Pax Dewasa',
      'Anak Berbayar',
      'Anak Free',
      'Status Bayar',
      'Metode Pelunasan',
      'Nominal DP',
      'Total Tagihan',
      'Input By',
      'Catatan',
    ];
    const rows = reportData.map((r) => [
      r.id_reservasi,
      formatTanggal(r.tanggal_reservasi),
      r.id_meja,
      `"${r.nama_tamu}"`,
      `'${r.no_hp}`,
      r.pax_dewasa,
      r.pax_anak_bayar,
      r.pax_anak_free,
      r.status_pembayaran,
      `"${r.metode_pembayaran || ''}"`,
      Number(r.nominal_dp) || 0,
      r.total_tagihan,
      `"${r.input_by}"`,
      `"${r.catatan || ''}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Report_Ramadhan2027_${reportMode === 'daily' ? reportDate : reportMonth}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Statistik Meja
  const tentativeCount = tables.filter(
    (t) => t.is_reserved && t.reservation?.status_pembayaran === 'Tentative'
  ).length;
  const confirmedCount = tables.filter(
    (t) => t.is_reserved && t.reservation?.status_pembayaran !== 'Tentative'
  ).length;
  const availableCount = tables.length - confirmedCount - tentativeCount;

  // Filter Forecast berdasarkan rentang Dari Tanggal -> Sampai Tanggal
  const filteredForecast = forecastList.filter((f) => {
    if (forecastStartDate && f.tanggal < forecastStartDate) return false;
    if (forecastEndDate && f.tanggal > forecastEndDate) return false;
    return true;
  });

  // Ringkasan kotak-kotak Forecast
  const forecastSummary = filteredForecast.reduce(
    (acc, f) => {
      const dewasa = Number(f.pax_dewasa) || 0;
      const anakBayar = Number(f.pax_anak_bayar) || 0;
      const anakFree = Number(f.pax_anak_free) || 0;
      acc.total_meja_terisi += Number(f.total_meja_terisi) || 0;
      acc.pax_dewasa += dewasa;
      acc.pax_anak_bayar += anakBayar;
      acc.pax_anak_free += anakFree;
      acc.total_pax += dewasa + anakBayar + anakFree;
      acc.pax_compliment += Number(f.pax_compliment) || 0;
      acc.total_revenue += Number(f.estimasi_revenue) || 0;
      return acc;
    },
    {
      total_meja_terisi: 0,
      pax_dewasa: 0,
      pax_anak_bayar: 0,
      pax_anak_free: 0,
      total_pax: 0,
      pax_compliment: 0,
      total_revenue: 0,
    }
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 pb-12">
      {/* TOAST NOTIFICATION */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 px-5 py-3 rounded-lg shadow-lg text-sm font-medium text-white transition-all ${
            toast.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* HEADER */}
      <header className="bg-[#00215b] text-white shadow-md">
        <div className="max-w-[1600px] mx-auto px-4 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Reservasi Iftar Ramadhan 2027
            </h1>
            <p className="text-blue-200 text-xs sm:text-sm mt-0.5">
              Manajemen Meja Real-Time, Anti Double-Booking & Forecast Pendapatan
            </p>
          </div>
          <div className="flex gap-2 bg-white/10 p-1 rounded-lg">
            <button
              onClick={() => setActiveTab('tables')}
              className={`px-4 py-2 rounded-md text-xs sm:text-sm font-medium transition ${
                activeTab === 'tables'
                  ? 'bg-white text-[#00215b] shadow'
                  : 'text-white hover:bg-white/10'
              }`}
            >
              Denah Meja
            </button>
            <button
              onClick={() => setActiveTab('report')}
              className={`px-4 py-2 rounded-md text-xs sm:text-sm font-medium transition ${
                activeTab === 'report'
                  ? 'bg-white text-[#00215b] shadow'
                  : 'text-white hover:bg-white/10'
              }`}
            >
              Report
            </button>
            <button
              onClick={() => setActiveTab('forecast')}
              className={`px-4 py-2 rounded-md text-xs sm:text-sm font-medium transition ${
                activeTab === 'forecast'
                  ? 'bg-white text-[#00215b] shadow'
                  : 'text-white hover:bg-white/10'
              }`}
            >
              Forecast
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto px-4 mt-4">
        {/* ================= TAB 1: DENAH MEJA (COMPACT & FULL WIDTH) ================= */}
        {activeTab === 'tables' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl p-3 shadow-sm border border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div className="flex items-center gap-3">
                <label className="text-sm font-semibold text-slate-700">Pilih Tanggal:</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#00215b]"
                />
                <button
                  onClick={() => fetchTables(selectedDate)}
                  className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-lg font-medium"
                >
                  Refresh
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                  Terisi: {confirmedCount}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 font-semibold border border-amber-200">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                  Tentative: {tentativeCount}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold border border-slate-200">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-400"></span>
                  Tersedia: {availableCount}
                </span>
              </div>
            </div>

            {loadingTables ? (
              <div className="text-center py-16 text-slate-500 text-sm">Memuat status meja...</div>
            ) : tables.length === 0 ? (
              <div className="bg-white rounded-xl p-10 text-center text-slate-500 border border-dashed border-slate-300">
                Belum ada data meja di sheet <code className="font-mono text-xs">Master_Meja</code>.
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 2xl:grid-cols-12 gap-2">
                {tables.map((t) => {
                  const isTentative =
                    t.is_reserved && t.reservation?.status_pembayaran === 'Tentative';
                  const totalPax = t.reservation
                    ? Number(t.reservation.pax_dewasa) +
                      Number(t.reservation.pax_anak_bayar) +
                      Number(t.reservation.pax_anak_free)
                    : 0;

                  const shortStatus =
                    t.reservation?.status_pembayaran === 'Compliment'
                      ? 'Comp'
                      : t.reservation?.status_pembayaran === 'Tentative'
                      ? 'Tent'
                      : t.reservation?.status_pembayaran === 'City Ledger'
                      ? 'CL'
                      : t.reservation?.status_pembayaran;

                  return (
                    <button
                      key={t.id_meja}
                      type="button"
                      onClick={() => {
                        if (t.is_reserved) {
                          setSettlementMethod('Bank Transfer');
                          setDetailTable(t);
                        } else {
                          setModalTable(t);
                        }
                      }}
                      className={`relative rounded-lg p-2 text-left border transition shadow-sm flex flex-col justify-between min-h-[76px] ${
                        isTentative
                          ? 'bg-amber-500 border-amber-600 text-white hover:bg-amber-600'
                          : t.is_reserved
                          ? 'bg-emerald-600 border-emerald-700 text-white hover:bg-emerald-700'
                          : 'bg-white border-slate-200 text-slate-800 hover:border-[#00215b] hover:shadow-md'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1 w-full">
                        <div className="min-w-0">
                          <div className="text-xs font-bold leading-tight truncate">
                            {t.nama_meja}
                          </div>
                          <div
                            className={`text-[10px] leading-tight truncate mt-0.5 ${
                              isTentative
                                ? 'text-amber-100'
                                : t.is_reserved
                                ? 'text-emerald-100'
                                : 'text-slate-500'
                            }`}
                          >
                            {t.area}
                            {t.kapasitas ? ` • ${t.kapasitas}p` : ''}
                          </div>
                        </div>
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 mt-0.5 ${
                            t.is_reserved ? 'bg-white' : 'bg-slate-300'
                          }`}
                          title={
                            isTentative
                              ? 'Tentative'
                              : t.is_reserved
                              ? 'Sudah Direservasi'
                              : 'Tersedia'
                          }
                        />
                      </div>

                      {t.is_reserved && t.reservation ? (
                        <div
                          className={`mt-1.5 pt-1 border-t text-[10px] leading-tight space-y-0.5 ${
                            isTentative ? 'border-amber-400/70' : 'border-emerald-500/60'
                          }`}
                        >
                          <div className="font-semibold truncate">{t.reservation.nama_tamu}</div>
                          <div
                            className={`flex items-center justify-between gap-1 ${
                              isTentative ? 'text-amber-100' : 'text-emerald-100'
                            }`}
                          >
                            <span>{totalPax}p</span>
                            <span
                              className={`px-1 rounded text-[9px] font-bold ${
                                isTentative
                                  ? 'bg-amber-800 text-white'
                                  : t.reservation.status_pembayaran === 'Compliment'
                                  ? 'bg-purple-700 text-white'
                                  : t.reservation.status_pembayaran === 'City Ledger'
                                  ? 'bg-indigo-700 text-white'
                                  : 'bg-emerald-800 text-white'
                              }`}
                            >
                              {shortStatus}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-1.5 pt-1 border-t border-slate-100 text-[10px] font-medium text-[#00215b]">
                          + Pesan
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 2: REPORT HARIAN & BULANAN ================= */}
        {activeTab === 'report' && (
          <div className="space-y-5">
            <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden text-xs font-semibold">
                  <button
                    onClick={() => setReportMode('daily')}
                    className={`px-3 py-2 ${
                      reportMode === 'daily'
                        ? 'bg-[#00215b] text-white'
                        : 'bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Harian
                  </button>
                  <button
                    onClick={() => setReportMode('monthly')}
                    className={`px-3 py-2 ${
                      reportMode === 'monthly'
                        ? 'bg-[#00215b] text-white'
                        : 'bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Bulanan
                  </button>
                </div>

                {reportMode === 'daily' ? (
                  <input
                    type="date"
                    value={reportDate}
                    onChange={(e) => setReportDate(e.target.value)}
                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                ) : (
                  <input
                    type="month"
                    value={reportMonth}
                    onChange={(e) => setReportMonth(e.target.value)}
                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                )}
              </div>

              <button
                onClick={exportToCSV}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-lg shadow-sm"
              >
                Export CSV
              </button>
            </div>

            {reportSummary && (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <div className="text-xs text-slate-500">Total Meja</div>
                  <div className="text-xl font-bold mt-1">{reportSummary.total_reservasi}</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <div className="text-xs text-slate-500">Pax Dewasa</div>
                  <div className="text-xl font-bold mt-1">{reportSummary.pax_dewasa}</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <div className="text-xs text-slate-500">Anak Berbayar</div>
                  <div className="text-xl font-bold mt-1">{reportSummary.pax_anak_bayar}</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <div className="text-xs text-slate-500">Anak Free</div>
                  <div className="text-xl font-bold mt-1">{reportSummary.pax_anak_free}</div>
                </div>
                <div className="bg-amber-50 p-4 rounded-xl border border-amber-200 shadow-sm">
                  <div className="text-xs text-amber-700">Meja Compliment</div>
                  <div className="text-xl font-bold text-amber-800 mt-1">
                    {reportSummary.total_compliment_meja}
                  </div>
                </div>
                <div className="bg-[#00215b] p-4 rounded-xl text-white shadow-sm">
                  <div className="text-xs text-blue-200">Total Revenue</div>
                  <div className="text-lg font-bold mt-1">
                    {formatRupiah(reportSummary.total_revenue)}
                  </div>
                </div>
              </div>
            )}

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
              {loadingReport ? (
                <div className="text-center py-12 text-sm text-slate-500">Memuat laporan...</div>
              ) : reportData.length === 0 ? (
                <div className="text-center py-12 text-sm text-slate-500">
                  Tidak ada reservasi aktif pada periode ini.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead className="bg-slate-100 text-slate-700 uppercase text-[11px]">
                    <tr>
                      <th className="py-3 px-4">Tanggal</th>
                      <th className="py-3 px-4">Meja</th>
                      <th className="py-3 px-4">Nama Tamu</th>
                      <th className="py-3 px-4 text-center">Dewasa</th>
                      <th className="py-3 px-4 text-center">Anak Bayar</th>
                      <th className="py-3 px-4 text-center">Anak Free</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Metode</th>
                      <th className="py-3 px-4 text-right">DP</th>
                      <th className="py-3 px-4 text-right">Tagihan</th>
                      <th className="py-3 px-4">Staf</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reportData.map((r) => (
                      <tr
                        key={r.id_reservasi}
                        onClick={() => {
                          setSettlementMethod('Bank Transfer');
                          setDetailReport(r);
                        }}
                        className="hover:bg-blue-50/70 cursor-pointer transition"
                        title="Klik untuk melihat detail remark & pembayaran"
                      >
                        <td className="py-3 px-4 whitespace-nowrap">
                          {formatTanggal(r.tanggal_reservasi)}
                        </td>
                        <td className="py-3 px-4 font-semibold">{r.id_meja}</td>
                        <td className="py-3 px-4">
                          <div className="font-medium">{r.nama_tamu}</div>
                          <div className="text-[11px] text-slate-500">{r.no_hp}</div>
                        </td>
                        <td className="py-3 px-4 text-center">{r.pax_dewasa}</td>
                        <td className="py-3 px-4 text-center">{r.pax_anak_bayar}</td>
                        <td className="py-3 px-4 text-center">{r.pax_anak_free}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${getStatusBadgeClass(
                              r.status_pembayaran
                            )}`}
                          >
                            {r.status_pembayaran}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {r.metode_pembayaran || '-'}
                        </td>
                        <td className="py-3 px-4 text-right font-medium text-blue-700 whitespace-nowrap">
                          {r.status_pembayaran === 'DP' && Number(r.nominal_dp) > 0
                            ? formatRupiah(Number(r.nominal_dp))
                            : '-'}
                        </td>
                        <td className="py-3 px-4 text-right font-medium whitespace-nowrap">
                          {formatRupiah(r.total_tagihan)}
                        </td>
                        <td className="py-3 px-4 text-slate-600">{r.input_by}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 3: FORECAST RESERVASI ================= */}
        {activeTab === 'forecast' && (
          <div className="space-y-5">
            <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-800">
                  Forecast Okupansi & Revenue Ramadhan 2027
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Total kapasitas hotel: <strong>{totalMejaHotel} meja</strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-slate-600">Dari Tanggal:</label>
                  <input
                    type="date"
                    value={forecastStartDate}
                    onChange={(e) => setForecastStartDate(e.target.value)}
                    className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-slate-600">Sampai Tanggal:</label>
                  <input
                    type="date"
                    value={forecastEndDate}
                    onChange={(e) => setForecastEndDate(e.target.value)}
                    className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm"
                  />
                </div>

                <button
                  onClick={() => {
                    setForecastStartDate('');
                    setForecastEndDate('');
                  }}
                  className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-lg font-medium"
                >
                  Semua
                </button>

                <button
                  onClick={fetchForecast}
                  className="text-xs bg-[#00215b] hover:bg-blue-900 text-white px-3 py-2 rounded-lg font-medium"
                >
                  Refresh
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">Meja Terisi</div>
                <div className="text-xl font-bold mt-1">{forecastSummary.total_meja_terisi}</div>
              </div>
              <div className="bg-blue-50 p-4 rounded-xl border border-blue-200 shadow-sm">
                <div className="text-xs text-blue-700 font-medium">Total Pax</div>
                <div className="text-xl font-bold text-[#00215b] mt-1">
                  {forecastSummary.total_pax}
                </div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">Pax Dewasa</div>
                <div className="text-xl font-bold mt-1">{forecastSummary.pax_dewasa}</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">Anak Berbayar</div>
                <div className="text-xl font-bold mt-1">{forecastSummary.pax_anak_bayar}</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">Anak Free</div>
                <div className="text-xl font-bold mt-1">{forecastSummary.pax_anak_free}</div>
              </div>
              <div className="bg-amber-50 p-4 rounded-xl border border-amber-200 shadow-sm">
                <div className="text-xs text-amber-700">Pax Compliment</div>
                <div className="text-xl font-bold text-amber-800 mt-1">
                  {forecastSummary.pax_compliment}
                </div>
              </div>
              <div className="bg-[#00215b] p-4 rounded-xl text-white shadow-sm col-span-2 md:col-span-1">
                <div className="text-xs text-blue-200">Total Revenue</div>
                <div className="text-lg font-bold mt-1">
                  {formatRupiah(forecastSummary.total_revenue)}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
              {loadingForecast ? (
                <div className="text-center py-12 text-sm text-slate-500">Memuat forecast...</div>
              ) : filteredForecast.length === 0 ? (
                <div className="text-center py-12 text-sm text-slate-500">
                  Tidak ada data reservasi pada rentang tanggal ini.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead className="bg-slate-100 text-slate-700 uppercase text-[11px]">
                    <tr>
                      <th className="py-3 px-4">Tanggal</th>
                      <th className="py-3 px-4 text-center">Meja Terisi</th>
                      <th className="py-3 px-4 text-center">Sisa Meja</th>
                      <th className="py-3 px-4 text-center">Total Pax</th>
                      <th className="py-3 px-4 text-center">Pax Dewasa</th>
                      <th className="py-3 px-4 text-center">Anak Bayar</th>
                      <th className="py-3 px-4 text-center">Anak Free</th>
                      <th className="py-3 px-4 text-center">Pax Compliment</th>
                      <th className="py-3 px-4 text-right">Estimasi Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredForecast.map((f) => {
                      const rowTotalPax =
                        (Number(f.pax_dewasa) || 0) +
                        (Number(f.pax_anak_bayar) || 0) +
                        (Number(f.pax_anak_free) || 0);
                      return (
                        <tr key={f.tanggal} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-semibold whitespace-nowrap">
                            {formatTanggal(f.tanggal)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-semibold">
                              {f.total_meja_terisi}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center font-medium text-slate-600">
                            {f.sisa_meja}
                          </td>
                          <td className="py-3 px-4 text-center font-bold text-[#00215b]">
                            {rowTotalPax}
                          </td>
                          <td className="py-3 px-4 text-center">{f.pax_dewasa}</td>
                          <td className="py-3 px-4 text-center">{f.pax_anak_bayar}</td>
                          <td className="py-3 px-4 text-center">{f.pax_anak_free}</td>
                          <td className="py-3 px-4 text-center text-amber-700 font-medium">
                            {f.pax_compliment}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-[#00215b] whitespace-nowrap">
                            {formatRupiah(f.estimasi_revenue)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ================= MODAL INPUT RESERVASI ================= */}
      {modalTable && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="bg-[#00215b] text-white px-5 py-4 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-base">Reservasi {modalTable.nama_meja}</h3>
                <p className="text-xs text-blue-200">
                  Tanggal: {formatTanggal(selectedDate)} • {modalTable.area}
                </p>
              </div>
              <button
                onClick={() => setModalTable(null)}
                className="text-white/80 hover:text-white text-xl leading-none"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleCreateReservation} className="p-5 space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nama Tamu *
                </label>
                <input
                  type="text"
                  required
                  value={formState.nama_tamu}
                  onChange={(e) => setFormState({ ...formState, nama_tamu: e.target.value })}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-[#00215b] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    No. HP / WA
                  </label>
                  <input
                    type="text"
                    value={formState.no_hp}
                    onChange={(e) => setFormState({ ...formState, no_hp: e.target.value })}
                    placeholder="0812..."
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Status Pembayaran
                  </label>
                  <select
                    value={formState.status_pembayaran}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        status_pembayaran: e.target.value as PaymentStatus,
                      })
                    }
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white outline-none"
                  >
                    <option value="DP">DP (Down Payment)</option>
                    <option value="Paid">Paid (Lunas)</option>
                    <option value="Tentative">Tentative (Belum Pasti)</option>
                    <option value="City Ledger">City Ledger</option>
                    <option value="Compliment">Compliment (Rp 0)</option>
                  </select>
                </div>
              </div>

              {/* Input Nominal DP muncul otomatis saat memilih DP */}
              {formState.status_pembayaran === 'DP' && (
                <div>
                  <label className="block text-xs font-semibold text-blue-700 mb-1">
                    Nominal DP (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={formState.nominal_dp}
                    onChange={(e) =>
                      setFormState({ ...formState, nominal_dp: Number(e.target.value) })
                    }
                    placeholder="Contoh: 200000"
                    className="w-full border border-blue-300 bg-blue-50/40 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Dewasa</label>
                  <input
                    type="number"
                    min={0}
                    value={formState.pax_dewasa}
                    onChange={(e) =>
                      setFormState({ ...formState, pax_dewasa: Number(e.target.value) })
                    }
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-center"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Anak Bayar
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formState.pax_anak_bayar}
                    onChange={(e) =>
                      setFormState({ ...formState, pax_anak_bayar: Number(e.target.value) })
                    }
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-center"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Anak Free
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formState.pax_anak_free}
                    onChange={(e) =>
                      setFormState({ ...formState, pax_anak_free: Number(e.target.value) })
                    }
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-center"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Diinput Oleh (Nama Staf) *
                </label>
                <input
                  type="text"
                  required
                  value={formState.input_by}
                  onChange={(e) => setFormState({ ...formState, input_by: e.target.value })}
                  placeholder="Nama staf F&B / FO"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Catatan</label>
                <textarea
                  rows={2}
                  value={formState.catatan}
                  onChange={(e) => setFormState({ ...formState, catatan: e.target.value })}
                  placeholder="Request baby chair, dekat panggung, dll..."
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalTable(null)}
                  className="px-4 py-2 rounded-lg text-slate-600 bg-slate-100 hover:bg-slate-200 font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Reservasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL DETAIL MEJA (HIJAU / KUNING TENTATIVE) ================= */}
      {detailTable && detailTable.reservation && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl overflow-hidden">
            <div
              className={`${
                detailTable.reservation.status_pembayaran === 'Tentative'
                  ? 'bg-amber-500'
                  : 'bg-emerald-600'
              } text-white px-5 py-4 flex justify-between items-center`}
            >
              <div>
                <h3 className="font-bold text-base">
                  {detailTable.nama_meja} (
                  {detailTable.reservation.status_pembayaran === 'Tentative'
                    ? 'Tentative'
                    : 'Sudah Terisi'}
                  )
                </h3>
                <p className="text-xs text-white/90">{detailTable.reservation.id_reservasi}</p>
              </div>
              <button
                onClick={() => setDetailTable(null)}
                className="text-white/80 hover:text-white text-xl leading-none"
              >
                &times;
              </button>
            </div>
            <div className="p-5 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Nama Tamu</span>
                <span className="font-semibold">{detailTable.reservation.nama_tamu}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">No. HP</span>
                <span>{detailTable.reservation.no_hp || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Pax</span>
                <span className="font-medium">
                  {detailTable.reservation.pax_dewasa} Dewasa,{' '}
                  {detailTable.reservation.pax_anak_bayar} Anak Bayar,{' '}
                  {detailTable.reservation.pax_anak_free} Free
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Status</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-semibold ${getStatusBadgeClass(
                    detailTable.reservation.status_pembayaran
                  )}`}
                >
                  {detailTable.reservation.status_pembayaran}
                </span>
              </div>
              {detailTable.reservation.metode_pembayaran && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Metode Pelunasan</span>
                  <span className="font-semibold text-emerald-700">
                    {detailTable.reservation.metode_pembayaran}
                  </span>
                </div>
              )}
              {detailTable.reservation.status_pembayaran === 'DP' &&
                Number(detailTable.reservation.nominal_dp) > 0 && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Nominal DP</span>
                      <span className="font-semibold text-blue-700">
                        {formatRupiah(Number(detailTable.reservation.nominal_dp))}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Sisa Tagihan</span>
                      <span className="font-semibold text-rose-600">
                        {formatRupiah(
                          Math.max(
                            0,
                            Number(detailTable.reservation.total_tagihan) -
                              Number(detailTable.reservation.nominal_dp)
                          )
                        )}
                      </span>
                    </div>
                  </>
                )}
              <div className="flex justify-between">
                <span className="text-slate-500">Tagihan</span>
                <span className="font-bold text-[#00215b]">
                  {formatRupiah(detailTable.reservation.total_tagihan)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Input By</span>
                <span>{detailTable.reservation.input_by}</span>
              </div>
              {detailTable.reservation.catatan && (
                <div className="bg-slate-50 p-2.5 rounded-lg text-xs text-slate-600 border border-slate-200">
                  <strong>Catatan:</strong> {detailTable.reservation.catatan}
                </div>
              )}

              {/* Pilihan Metode Pelunasan (muncul jika belum Paid / Compliment) */}
              {(detailTable.reservation.status_pembayaran === 'DP' ||
                detailTable.reservation.status_pembayaran === 'Tentative' ||
                detailTable.reservation.status_pembayaran === 'City Ledger') && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 space-y-2 mt-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                    Metode Pelunasan
                  </label>
                  <select
                    value={settlementMethod}
                    onChange={(e) => setSettlementMethod(e.target.value as PaymentMethod)}
                    className="w-full border border-emerald-300 bg-white rounded-lg px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cash">Cash</option>
                    <option value="Kartu Kredit">Kartu Kredit</option>
                  </select>
                </div>
              )}

              <div className="pt-3 flex flex-wrap justify-between gap-2">
                <button
                  onClick={() => handleCancelReservation(detailTable.reservation!.id_reservasi)}
                  className="px-3 py-2 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200"
                >
                  Batalkan
                </button>
                <div className="flex gap-2">
                  {(detailTable.reservation.status_pembayaran === 'DP' ||
                    detailTable.reservation.status_pembayaran === 'Tentative' ||
                    detailTable.reservation.status_pembayaran === 'City Ledger') && (
                    <button
                      disabled={updatingPayment}
                      onClick={() => handleMarkPaid(detailTable.reservation!.id_reservasi)}
                      className="px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {updatingPayment ? 'Memproses...' : 'Lunasi (Paid)'}
                    </button>
                  )}
                  <button
                    onClick={() => setDetailTable(null)}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-800 text-white hover:bg-slate-900"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL DETAIL REPORT (REMARK & PEMBAYARAN) ================= */}
      {detailReport && (
        <div
          className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setDetailReport(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#00215b] text-white px-5 py-4 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-base">Detail Reservasi — {detailReport.id_meja}</h3>
                <p className="text-xs text-blue-200">{detailReport.id_reservasi}</p>
              </div>
              <button
                onClick={() => setDetailReport(null)}
                className="text-white/80 hover:text-white text-xl leading-none"
              >
                &times;
              </button>
            </div>

            <div className="p-5 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Tanggal</span>
                <span className="font-semibold">
                  {formatTanggal(detailReport.tanggal_reservasi)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Nama Tamu</span>
                <span className="font-semibold">{detailReport.nama_tamu}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">No. HP / WA</span>
                <span>{detailReport.no_hp || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Rincian Pax</span>
                <span className="font-medium text-right">
                  {detailReport.pax_dewasa} Dewasa, {detailReport.pax_anak_bayar} Anak Bayar,{' '}
                  {detailReport.pax_anak_free} Free
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Diinput Oleh</span>
                <span>{detailReport.input_by}</span>
              </div>

              {/* Kotak Detail Pembayaran */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Detail Pembayaran
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-600">Status</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusBadgeClass(
                      detailReport.status_pembayaran
                    )}`}
                  >
                    {detailReport.status_pembayaran}
                  </span>
                </div>
                {detailReport.metode_pembayaran && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600">Metode Pelunasan</span>
                    <span className="font-semibold text-emerald-700">
                      {detailReport.metode_pembayaran}
                    </span>
                  </div>
                )}
                {detailReport.status_pembayaran === 'DP' &&
                  Number(detailReport.nominal_dp) > 0 && (
                    <>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-600">Nominal DP</span>
                        <span className="font-semibold text-blue-700">
                          {formatRupiah(Number(detailReport.nominal_dp))}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-600">Sisa Tagihan</span>
                        <span className="font-semibold text-rose-600">
                          {formatRupiah(
                            Math.max(
                              0,
                              Number(detailReport.total_tagihan) - Number(detailReport.nominal_dp)
                            )
                          )}
                        </span>
                      </div>
                    </>
                  )}
                <div className="flex justify-between items-center pt-1 border-t border-slate-200">
                  <span className="text-slate-600 font-medium">Total Tagihan</span>
                  <span className="font-bold text-base text-[#00215b]">
                    {formatRupiah(detailReport.total_tagihan)}
                  </span>
                </div>
              </div>

              {/* Pilihan Metode Pelunasan di Report */}
              {(detailReport.status_pembayaran === 'DP' ||
                detailReport.status_pembayaran === 'Tentative' ||
                detailReport.status_pembayaran === 'City Ledger') && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 space-y-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                    Metode Pelunasan
                  </label>
                  <select
                    value={settlementMethod}
                    onChange={(e) => setSettlementMethod(e.target.value as PaymentMethod)}
                    className="w-full border border-emerald-300 bg-white rounded-lg px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cash">Cash</option>
                    <option value="Kartu Kredit">Kartu Kredit</option>
                  </select>
                </div>
              )}

              {/* Kotak Remark / Catatan */}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800 mb-1">
                  Remark / Catatan
                </div>
                <p className="text-xs text-slate-700 whitespace-pre-wrap">
                  {detailReport.catatan ? detailReport.catatan : 'Tidak ada remark / catatan.'}
                </p>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                {(detailReport.status_pembayaran === 'DP' ||
                  detailReport.status_pembayaran === 'Tentative' ||
                  detailReport.status_pembayaran === 'City Ledger') && (
                  <button
                    disabled={updatingPayment}
                    onClick={() => handleMarkPaid(detailReport.id_reservasi)}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {updatingPayment ? 'Memproses...' : 'Lunasi (Paid)'}
                  </button>
                )}
                <button
                  onClick={() => setDetailReport(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-800 text-white hover:bg-slate-900"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
