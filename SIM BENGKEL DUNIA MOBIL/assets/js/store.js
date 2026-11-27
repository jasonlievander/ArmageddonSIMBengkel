/* ============================================================
   CRM Bengkel — Data Layer (localStorage)
   Semua data demo disimpan di browser, tanpa server.
   ============================================================ */
(function (global) {
  "use strict";

  const DB_KEY = "crm_bengkel_db_v1";
  const SESSION_KEY = "crm_bengkel_session_v1";

  /* ---------------- Utilities ---------------- */
  const pad = (n) => String(n).padStart(2, "0");

  function normalizePhone(p) {
    return String(p === null || p === undefined ? "" : p).replace(/\D/g, "");
  }

  function uid(prefix) {
    return (prefix || "id") + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function nowISO() {
    return new Date().toISOString();
  }

  function dateISO(d) {
    d = d ? new Date(d) : new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function todayISO() {
    return dateISO(new Date());
  }

  function shiftDate(days, base) {
    const d = base ? new Date(base) : new Date();
    d.setDate(d.getDate() + days);
    return dateISO(d);
  }

  function fmtIDR(n) {
    n = Number(n) || 0;
    const sign = n < 0 ? "-" : "";
    return sign + "Rp " + Math.abs(n).toLocaleString("id-ID", { maximumFractionDigits: 0 });
  }

  function fmtNumber(n) {
    return (Number(n) || 0).toLocaleString("id-ID", { maximumFractionDigits: 0 });
  }

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const MONTHS_FULL = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

  function fmtDate(iso, full) {
    if (!iso) return "-";
    const p = String(iso).slice(0, 10).split("-");
    if (p.length < 3) return iso;
    const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    if (isNaN(d.getTime())) return iso;
    return d.getDate() + " " + (full ? MONTHS_FULL[d.getMonth()] : MONTHS[d.getMonth()]) + " " + d.getFullYear();
  }

  function fmtDateTime(iso) {
    if (!iso) return "-";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return fmtDate(dateISO(d)) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function monthKey(iso) {
    return String(iso).slice(0, 7);
  }

  function compactIDR(n) {
    n = Number(n) || 0;
    if (Math.abs(n) >= 1e9) return (n / 1e9).toFixed(1).replace(".", ",") + " M";
    if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(1).replace(".", ",") + " jt";
    if (Math.abs(n) >= 1e3) return Math.round(n / 1e3) + " rb";
    return String(n);
  }

  /* ---------------- Seed ---------------- */
  function seed() {
    const t = todayISO();
    const users = [
      { id: "u_owner", name: "Bapak Samsul", email: "owner@bengkel.id", password: "owner123", role: "owner", phone: "0812-1000-0001", status: "active", createdAt: shiftDate(-240) },
      { id: "u_admin", name: "Sari Wulandari", email: "admin@bengkel.id", password: "admin123", role: "admin", phone: "0812-1000-0002", status: "active", createdAt: shiftDate(-200) },
      { id: "u_cust", name: "Aldo Pratama", email: "customer@bengkel.id", password: "customer123", role: "customer", phone: "0812-3456-7890", status: "active", createdAt: shiftDate(-120) },
      { id: "u_cust2", name: "Rina Marlina", email: "rina@example.com", password: "customer123", role: "customer", phone: "0813-2222-3333", status: "active", createdAt: shiftDate(-90) },
      { id: "u_cust3", name: "Joko Susilo", email: "joko@example.com", password: "customer123", role: "customer", phone: "0857-4444-5555", status: "active", createdAt: shiftDate(-60) }
    ];

    const customers = [
      { id: "c_1", userId: "u_cust", name: "Aldo Pratama", phone: "0812-3456-7890", email: "customer@bengkel.id", address: "Jl. Melati No. 12, Jakarta Timur", createdAt: shiftDate(-120) },
      { id: "c_2", userId: "u_cust2", name: "Rina Marlina", phone: "0813-2222-3333", email: "rina@example.com", address: "Jl. Kenanga No. 5, Bekasi", createdAt: shiftDate(-90) },
      { id: "c_3", userId: "u_cust3", name: "Joko Susilo", phone: "0857-4444-5555", email: "joko@example.com", address: "Jl. Cempaka No. 8, Depok", createdAt: shiftDate(-60) },
      { id: "c_4", userId: null, name: "Hendra Gunawan", phone: "0819-7777-8888", email: "hendra@example.com", address: "Jl. Anggrek No. 21, Jakarta Selatan", createdAt: shiftDate(-30) }
    ];

    const vehicles = [
      { id: "v_1", customerId: "c_1", plate: "B 1234 ABC", brand: "Toyota", model: "Agya", year: 2021, type: "Mobil", color: "Merah", createdAt: shiftDate(-120) },
      { id: "v_2", customerId: "c_1", plate: "B 9876 XYZ", brand: "Toyota", model: "Avanza", year: 2019, type: "Mobil", color: "Putih", createdAt: shiftDate(-110) },
      { id: "v_3", customerId: "c_2", plate: "D 5678 KL", brand: "Honda", model: "Brio", year: 2022, type: "Mobil", color: "Hitam", createdAt: shiftDate(-85) },
      { id: "v_4", customerId: "c_3", plate: "F 9012 PQ", brand: "Mitsubishi", model: "Xpander", year: 2020, type: "Mobil", color: "Silver", createdAt: shiftDate(-55) },
      { id: "v_5", customerId: "c_4", plate: "B 4567 DEF", brand: "Suzuki", model: "Ertiga", year: 2018, type: "Mobil", color: "Abu-abu", createdAt: shiftDate(-25) }
    ];

    const services = [
      { id: "s_1", code: "JSA-OLI", name: "Ganti Oli Mesin", description: "Penggantian oli mesin + pengecekan ringan", price: 85000, active: true, category: "Perawatan" },
      { id: "s_2", code: "JSA-SRV-RGN", name: "Servis Ringan", description: "Pemeriksaan dan penyetelan komponen dasar", price: 150000, active: true, category: "Perawatan" },
      { id: "s_3", code: "JSA-SRV-BSR", name: "Servis Besar", description: "Servis menyeluruh mesin dan kelistrikan", price: 450000, active: true, category: "Perawatan" },
      { id: "s_4", code: "JSA-TUNEUP", name: "Tune Up", description: "Optimasi performa mesin dan pembakaran", price: 300000, active: true, category: "Perawatan" },
      { id: "s_5", code: "JSA-REMPAD", name: "Ganti Kampas Rem", description: "Penggantian kampas rem depan/belakang", price: 200000, active: true, category: "Perbaikan" },
      { id: "s_6", code: "JSA-CUCI", name: "Cuci & Detailing", description: "Cuci kendaraan dan perawatan bodi", price: 75000, active: true, category: "Kebersihan" },
      { id: "s_7", code: "JSA-SPOOR", name: "Spooring & Balancing", description: "Penyelarasan roda dan balancing ban", price: 250000, active: true, category: "Kaki-kaki" },
      { id: "s_8", code: "JSA-PASANG-BAN", name: "Ganti Ban", description: "Jasa pemasangan dan balancing satu ban", price: 100000, active: true, category: "Kaki-kaki" }
    ];

    const reservations = [
      { id: "r_1", code: "RSV-0001", customerId: "c_1", vehicleId: "v_1", serviceIds: ["s_1"], date: t, time: "09:00", complaint: "Suara mesin kasar, ingin ganti oli.", notes: "", status: "Dikonfirmasi", createdAt: shiftDate(-2) + "T09:10:00", history: [{ at: shiftDate(-2) + "T09:10:00", status: "Menunggu Konfirmasi", note: "Reservasi dibuat customer.", by: "Aldo Pratama" }, { at: shiftDate(-1) + "T08:30:00", status: "Dikonfirmasi", note: "Jadwal disetujui admin.", by: "Sari Wulandari" }] },
      { id: "r_2", code: "RSV-0002", customerId: "c_2", vehicleId: "v_3", serviceIds: ["s_2", "s_5"], date: t, time: "10:00", complaint: "Rem belakang terasa kurang pakem.", notes: "Mohon dicek juga lampu rem.", status: "Dikonfirmasi", createdAt: shiftDate(-2) + "T13:40:00", history: [{ at: shiftDate(-2) + "T13:40:00", status: "Menunggu Konfirmasi", note: "Reservasi dibuat customer.", by: "Rina Marlina" }, { at: shiftDate(-1) + "T09:00:00", status: "Dikonfirmasi", note: "Jadwal disetujui admin.", by: "Sari Wulandari" }] },
      { id: "r_3", code: "RSV-0003", customerId: "c_3", vehicleId: "v_4", serviceIds: ["s_4"], date: t, time: "13:00", complaint: "Tarikan gas terasa berat.", notes: "", status: "Menunggu Konfirmasi", createdAt: shiftDate(-1) + "T16:20:00", history: [{ at: shiftDate(-1) + "T16:20:00", status: "Menunggu Konfirmasi", note: "Reservasi dibuat customer.", by: "Joko Susilo" }] },
      { id: "r_4", code: "RSV-0004", customerId: "c_1", vehicleId: "v_2", serviceIds: ["s_3"], date: shiftDate(1), time: "09:00", complaint: "Servis besar rutin sebelum perjalanan jauh.", notes: "", status: "Menunggu Konfirmasi", createdAt: shiftDate(-1) + "T10:05:00", history: [{ at: shiftDate(-1) + "T10:05:00", status: "Menunggu Konfirmasi", note: "Reservasi dibuat customer.", by: "Aldo Pratama" }] },
      { id: "r_5", code: "RSV-0005", customerId: "c_4", vehicleId: "v_5", serviceIds: ["s_7"], date: shiftDate(-1), time: "14:00", complaint: "Setir bergetar saat kecepatan tinggi.", notes: "", status: "Selesai", createdAt: shiftDate(-6) + "T11:30:00", history: [{ at: shiftDate(-6) + "T11:30:00", status: "Menunggu Konfirmasi", note: "Reservasi dibuat admin.", by: "Sari Wulandari" }, { at: shiftDate(-5) + "T09:20:00", status: "Dikonfirmasi", note: "Jadwal disetujui admin.", by: "Sari Wulandari" }, { at: shiftDate(-1) + "T14:05:00", status: "Sedang Dilayani", note: "Kendaraan diterima.", by: "Sari Wulandari" }, { at: shiftDate(-1) + "T16:10:00", status: "Selesai", note: "Pekerjaan selesai.", by: "Sari Wulandari" }] },
      { id: "r_6", code: "RSV-0006", customerId: "c_2", vehicleId: "v_3", serviceIds: ["s_6"], date: shiftDate(-3), time: "11:00", complaint: "Cuci bersih sekalian detailing.", notes: "", status: "Selesai", createdAt: shiftDate(-5) + "T08:00:00", history: [{ at: shiftDate(-5) + "T08:00:00", status: "Menunggu Konfirmasi", note: "Reservasi dibuat customer.", by: "Rina Marlina" }, { at: shiftDate(-4) + "T10:00:00", status: "Dikonfirmasi", note: "Jadwal disetujui admin.", by: "Sari Wulandari" }, { at: shiftDate(-3) + "T11:00:00", status: "Selesai", note: "Pekerjaan selesai.", by: "Sari Wulandari" }] },
      { id: "r_7", code: "RSV-0007", customerId: "c_1", vehicleId: "v_1", serviceIds: ["s_1"], date: shiftDate(-10), time: "10:00", complaint: "Ingin ganti oli.", notes: "", status: "Dibatalkan", createdAt: shiftDate(-12) + "T14:00:00", history: [{ at: shiftDate(-12) + "T14:00:00", status: "Menunggu Konfirmasi", note: "Reservasi dibuat customer.", by: "Aldo Pratama" }, { at: shiftDate(-11) + "T09:00:00", status: "Dibatalkan", note: "Dibatalkan customer.", by: "Aldo Pratama" }] }
    ];

    const transactions = [
      {
        id: "t_1", number: "INV-20261107-001", customerId: "c_4", vehicleId: "v_5", reservationId: "r_5",
        date: shiftDate(-1), items: [
          { type: "Jasa", code: "JSA-SPOOR", name: "Spooring & Balancing", qty: 1, price: 250000 },
          { type: "Sparepart", code: "SPR-BAN-MICH", name: "Ban Michelin 195/65 R15", qty: 1, price: 850000 }
        ],
        fee: 0, notes: "Pembayaran tunai di kasir.",
        payments: [{ id: "p_1", date: shiftDate(-1), amount: 1100000, method: "Tunai", status: "Diterima", note: "Lunas di kasir", by: "Sari Wulandari", createdAt: shiftDate(-1) + "T16:30:00" }],
        cancelled: false, cancelReason: "", createdAt: shiftDate(-1) + "T16:20:00"
      },
      {
        id: "t_2", number: "INV-20261105-001", customerId: "c_2", vehicleId: "v_3", reservationId: "r_6",
        date: shiftDate(-3), items: [
          { type: "Jasa", code: "JSA-CUCI", name: "Cuci & Detailing", qty: 1, price: 75000 },
          { type: "Sparepart", code: "SPR-OLI-35", name: "Oli Mesin 3.5L", qty: 1, price: 85000 }
        ],
        fee: 0, notes: "",
        payments: [{ id: "p_2", date: shiftDate(-3), amount: 160000, method: "QRIS", status: "Diterima", note: "", by: "Sari Wulandari", createdAt: shiftDate(-3) + "T12:10:00" }],
        cancelled: false, cancelReason: "", createdAt: shiftDate(-3) + "T12:00:00"
      },
      {
        id: "t_3", number: "INV-20261103-001", customerId: "c_1", vehicleId: "v_1", reservationId: null,
        date: shiftDate(-5), items: [
          { type: "Jasa", code: "JSA-OLI", name: "Ganti Oli Mesin", qty: 1, price: 85000 },
          { type: "Sparepart", code: "SPR-FLTR-AGYA", name: "Filter Oli Toyota Agya", qty: 1, price: 45000 }
        ],
        fee: 0, notes: "Sisa pembayaran diambil minggu depan.",
        payments: [{ id: "p_3", date: shiftDate(-5), amount: 50000, method: "Tunai", status: "Diterima", note: "DP tunai", by: "Sari Wulandari", createdAt: shiftDate(-5) + "T15:00:00" }],
        cancelled: false, cancelReason: "", createdAt: shiftDate(-5) + "T14:40:00"
      },
      {
        id: "t_4", number: "INV-20261107-002", customerId: "c_3", vehicleId: "v_4", reservationId: null,
        date: shiftDate(-1), items: [
          { type: "Jasa", code: "JSA-SRV-BSR", name: "Servis Besar", qty: 1, price: 450000 },
          { type: "Sparepart", code: "SPR-BUSI-IRD", name: "Busi Iridium (set)", qty: 4, price: 80000 }
        ],
        fee: 0, notes: "",
        payments: [], cancelled: false, cancelReason: "", createdAt: shiftDate(-1) + "T17:05:00"
      },
      {
        id: "t_5", number: "INV-20261019-001", customerId: "c_4", vehicleId: "v_5", reservationId: null,
        date: shiftDate(-20), items: [
          { type: "Jasa", code: "JSA-TUNEUP", name: "Tune Up", qty: 1, price: 300000 }
        ],
        fee: 0, notes: "",
        payments: [{ id: "p_4", date: shiftDate(-20), amount: 300000, method: "Transfer Bank", status: "Diterima", note: "", by: "Sari Wulandari", createdAt: shiftDate(-20) + "T11:20:00" }],
        cancelled: false, cancelReason: "", createdAt: shiftDate(-20) + "T11:00:00"
      }
    ];

    const financial = [
      { id: "f_1", type: "income", category: "Pembayaran Servis", date: shiftDate(-1), amount: 1100000, note: "Pembayaran INV-20261107-001", transactionId: "t_1", createdBy: "u_admin", createdAt: shiftDate(-1) + "T16:30:00", audit: [] },
      { id: "f_2", type: "income", category: "Pembayaran Servis", date: shiftDate(-3), amount: 160000, note: "Pembayaran INV-20261105-001", transactionId: "t_2", createdBy: "u_admin", createdAt: shiftDate(-3) + "T12:10:00", audit: [] },
      { id: "f_3", type: "income", category: "Pembayaran Servis", date: shiftDate(-5), amount: 50000, note: "DP INV-20261103-001", transactionId: "t_3", createdBy: "u_admin", createdAt: shiftDate(-5) + "T15:00:00", audit: [] },
      { id: "f_4", type: "income", category: "Pembayaran Servis", date: shiftDate(-20), amount: 300000, note: "Pembayaran INV-20261019-001", transactionId: "t_5", createdBy: "u_admin", createdAt: shiftDate(-20) + "T11:20:00", audit: [] },
      { id: "f_5", type: "expense", category: "Pembelian Sparepart", date: shiftDate(-12), amount: 750000, note: "Beli oli dan filter stok bengkel", transactionId: null, createdBy: "u_admin", createdAt: shiftDate(-12) + "T09:00:00", audit: [] },
      { id: "f_6", type: "expense", category: "Listrik & Air", date: shiftDate(-8), amount: 350000, note: "Tagihan listrik dan air bulan ini", transactionId: null, createdBy: "u_admin", createdAt: shiftDate(-8) + "T10:00:00", audit: [] },
      { id: "f_7", type: "expense", category: "Gaji Karyawan", date: shiftDate(-6), amount: 3000000, note: "Gaji mekanik dan admin", transactionId: null, createdBy: "u_admin", createdAt: shiftDate(-6) + "T17:00:00", audit: [] },
      { id: "f_8", type: "expense", category: "Sewa Tempat", date: shiftDate(-25), amount: 1500000, note: "Sewa bengkel bulanan", transactionId: null, createdBy: "u_admin", createdAt: shiftDate(-25) + "T08:00:00", audit: [] },
      { id: "f_9", type: "expense", category: "Perlengkapan", date: shiftDate(-2), amount: 200000, note: "Pembelian alat kebersihan", transactionId: null, createdBy: "u_admin", createdAt: shiftDate(-2) + "T13:00:00", audit: [] },
      { id: "f_10", type: "income", category: "Pendapatan Lain", date: shiftDate(-4), amount: 150000, note: "Penjualan sparepart retail", transactionId: null, createdBy: "u_admin", createdAt: shiftDate(-4) + "T15:30:00", audit: [] }
    ];

    const serviceHistory = [
      { id: "sh_1", vehicleId: "v_5", customerId: "c_4", transactionId: "t_1", date: shiftDate(-1), complaint: "Setir bergetar saat kecepatan tinggi.", work: "Spooring & balancing, penggantian ban.", mechanic: "Dedi", odometer: 68400 },
      { id: "sh_2", vehicleId: "v_3", customerId: "c_2", transactionId: "t_2", date: shiftDate(-3), complaint: "Cuci bersih sekalian detailing.", work: "Cuci & detailing, ganti oli.", mechanic: "Andi", odometer: 15200 },
      { id: "sh_3", vehicleId: "v_5", customerId: "c_4", transactionId: "t_5", date: shiftDate(-20), complaint: "Performa mesin menurun.", work: "Tune up mesin.", mechanic: "Dedi", odometer: 67100 },
      { id: "sh_4", vehicleId: "v_1", customerId: "c_1", transactionId: "t_3", date: shiftDate(-5), complaint: "Suara mesin kasar.", work: "Ganti oli mesin dan filter oli.", mechanic: "Andi", odometer: 24800 }
    ];

    const logs = [
      { id: "l_1", at: shiftDate(-1) + "T16:30:00", userId: "u_admin", userName: "Sari Wulandari", action: "Pembayaran", detail: "Mencatat pembayaran Rp 1.050.000 untuk INV-20261107-001." },
      { id: "l_2", at: shiftDate(-1) + "T16:20:00", userId: "u_admin", userName: "Sari Wulandari", action: "Transaksi", detail: "Membuat transaksi INV-20261107-001." },
      { id: "l_3", at: shiftDate(-1) + "T09:00:00", userId: "u_admin", userName: "Sari Wulandari", action: "Reservasi", detail: "Mengonfirmasi reservasi RSV-0002." },
      { id: "l_4", at: shiftDate(-2) + "T16:20:00", userId: "u_cust3", userName: "Joko Susilo", action: "Reservasi", detail: "Membuat reservasi RSV-0003." },
      { id: "l_5", at: shiftDate(-2) + "T09:10:00", userId: "u_cust", userName: "Aldo Pratama", action: "Reservasi", detail: "Membuat reservasi RSV-0001." }
    ];

    return {
      version: 1,
      users,
      customers,
      vehicles,
      services,
      reservations,
      transactions,
      financial,
      serviceHistory,
      logs,
      spk: [],
      settings: {
        workshopName: "Bengkel Dunia Mobil",
        tagline: "Servis cepat, harga jelas, hasil rapi.",
        address: "Jl. Antasura No 179, Denpasar Utara",
        phone: "085333897744",
        email: "halo@bengkelaldo.id",
        openTime: "08:00",
        closeTime: "17:00",
        slotCapacity: 2,
        workDays: "Senin - Sabtu",
        currency: "IDR"
      }
    };
  }

  /* ---------------- Store ---------------- */
  let db = null;

  function load() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        db = JSON.parse(raw);
        if (!db || !db.users) db = seed();
        else if (Array.isArray(db.vehicles)) {
          let changed = false;
          db.vehicles.forEach((v) => {
            if (v.type !== "Mobil") { v.type = "Mobil"; changed = true; }
          });
          if (!Array.isArray(db.spk)) { db.spk = []; changed = true; }
          if (changed) save();
        }
      } else {
        db = seed();
        save();
      }
    } catch (e) {
      console.warn("DB reset:", e);
      db = seed();
      save();
    }
    return db;
  }

  function save() {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch (e) {
      console.error("Gagal menyimpan data:", e);
    }
  }

  function reset() {
    db = seed();
    save();
    return db;
  }

  function get() {
    if (!db) load();
    return db;
  }

  function log(action, detail, user) {
    const d = get();
    const u = user || currentUser();
    d.logs.unshift({
      id: uid("log"),
      at: nowISO(),
      userId: u ? u.id : "system",
      userName: u ? u.name : "Sistem",
      action: action,
      detail: detail
    });
    if (d.logs.length > 300) d.logs.length = 300;
    save();
  }

  /* ---------------- Auth ---------------- */
  function login(email, password) {
    const d = get();
    const user = d.users.find(
      (u) => String(u.email).toLowerCase() === String(email).toLowerCase().trim() && u.password === password
    );
    if (!user) return { ok: false, message: "Email atau password salah." };
    if (user.status !== "active") return { ok: false, message: "Akun Anda sedang dinonaktifkan. Hubungi Owner." };
    localStorage.setItem(SESSION_KEY, user.id);
    return { ok: true, user: user };
  }

  function loginCustomer(name, phone) {
    const d = get();
    const nm = String(name || "").trim();
    const ph = normalizePhone(phone);
    if (!nm) return { ok: false, message: "Nama lengkap wajib diisi." };
    if (!ph) return { ok: false, message: "Nomor telepon wajib diisi." };
    const cust = d.customers.find(
      (c) => String(c.name || "").trim().toLowerCase() === nm.toLowerCase() && normalizePhone(c.phone) === ph
    );
    if (!cust) return { ok: false, message: "Nama lengkap dan nomor telepon tidak cocok. Periksa kembali atau daftar." };
    let user = cust.userId ? d.users.find((u) => u.id === cust.userId) : null;
    if (!user) {
      user = {
        id: uid("u"), name: cust.name, email: cust.email || "", password: "",
        role: "customer", phone: cust.phone || "", status: "active", createdAt: nowISO()
      };
      d.users.push(user);
      cust.userId = user.id;
      save();
    }
    if (user.status !== "active") return { ok: false, message: "Akun Anda sedang dinonaktifkan. Hubungi Owner." };
    localStorage.setItem(SESSION_KEY, user.id);
    return { ok: true, user: user };
  }

  function registerCustomer(data) {
    const d = get();
    const name = String((data && data.name) || "").trim();
    const phone = String((data && data.phone) || "").trim();
    const ph = normalizePhone(phone);
    if (!name) return { ok: false, message: "Nama lengkap wajib diisi." };
    if (!ph) return { ok: false, message: "Nomor telepon wajib diisi." };
    if (d.customers.some((c) => normalizePhone(c.phone) === ph)) {
      return { ok: false, message: "Nomor telepon sudah terdaftar. Silakan masuk." };
    }
    const userId = uid("u");
    const custId = uid("c");
    const email = String((data && data.email) || "").trim();
    const address = String((data && data.address) || "").trim();
    const user = {
      id: userId, name: name, email: email, password: "",
      role: "customer", phone: phone, status: "active", createdAt: nowISO()
    };
    d.users.push(user);
    d.customers.push({ id: custId, userId: userId, name: name, phone: phone, email: email, address: address, createdAt: nowISO() });
    save();
    localStorage.setItem(SESSION_KEY, userId);
    log("Registrasi", "Customer baru terdaftar: " + name + " (" + phone + ").", user);
    return { ok: true, user: user };
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
  }

  function currentUser() {
    const d = get();
    const id = localStorage.getItem(SESSION_KEY);
    if (!id) return null;
    const u = d.users.find((x) => x.id === id);
    if (!u || u.status !== "active") return null;
    return u;
  }

  function register(data) {
    const d = get();
    const exists = d.users.some((u) => String(u.email).toLowerCase() === String(data.email).toLowerCase().trim());
    if (exists) return { ok: false, message: "Email sudah terdaftar. Silakan masuk." };
    const userId = uid("u");
    const custId = uid("c");
    const user = {
      id: userId, name: data.name.trim(), email: data.email.trim(), password: data.password,
      role: "customer", phone: data.phone || "", status: "active", createdAt: nowISO()
    };
    d.users.push(user);
    d.customers.push({
      id: custId, userId: userId, name: data.name.trim(), phone: data.phone || "",
      email: data.email.trim(), address: data.address || "", createdAt: nowISO()
    });
    save();
    localStorage.setItem(SESSION_KEY, userId);
    log("Registrasi", "Akun customer baru terdaftar: " + data.email, user);
    return { ok: true, user: user };
  }

  function updateUser(id, patch) {
    const d = get();
    const u = d.users.find((x) => x.id === id);
    if (!u) return null;
    Object.assign(u, patch);
    save();
    return u;
  }

  /* ---------------- Lookups ---------------- */
  function customerOfUser(userId) {
    return get().customers.find((c) => c.userId === userId) || null;
  }

  function customerById(id) {
    return get().customers.find((c) => c.id === id) || null;
  }

  function vehicleById(id) {
    return get().vehicles.find((v) => v.id === id) || null;
  }

  function serviceById(id) {
    return get().services.find((s) => s.id === id) || null;
  }

  function vehiclesOf(customerId) {
    return get().vehicles.filter((v) => v.customerId === customerId);
  }

  function customerName(id) {
    const c = customerById(id);
    return c ? c.name : "-";
  }

  function vehicleLabel(id) {
    const v = vehicleById(id);
    if (!v) return "-";
    return v.brand + " " + v.model + " · " + v.plate;
  }

  /* ---------------- Reservation ---------------- */
  const RES_STATUS = ["Menunggu Konfirmasi", "Dikonfirmasi", "Sedang Dilayani", "Selesai", "Ditolak", "Dibatalkan"];

  function slotUsage(date, time, excludeId) {
    return get().reservations.filter(
      (r) => r.date === date && r.time === time && r.id !== excludeId &&
        ["Menunggu Konfirmasi", "Dikonfirmasi", "Sedang Dilayani"].includes(r.status)
    ).length;
  }

  function slotRemaining(date, time, excludeId) {
    return Math.max(0, Number(get().settings.slotCapacity || 2) - slotUsage(date, time, excludeId));
  }

  function setReservationStatus(id, status, note, user) {
    const d = get();
    const r = d.reservations.find((x) => x.id === id);
    if (!r) return false;
    r.status = status;
    r.history = r.history || [];
    r.history.push({ at: nowISO(), status: status, note: note || "", by: user ? user.name : "Sistem" });
    save();
    log("Reservasi", (user ? user.name : "Sistem") + " mengubah status " + r.code + " menjadi " + status + ".", user);
    return true;
  }

  function reschedule(id, date, time, note, user) {
    const d = get();
    const r = d.reservations.find((x) => x.id === id);
    if (!r) return false;
    const old = r.date + " " + r.time;
    r.date = date;
    r.time = time;
    r.history.push({ at: nowISO(), status: r.status, note: "Jadwal diubah dari " + old + " ke " + date + " " + time + ". " + (note || ""), by: user ? user.name : "Sistem" });
    save();
    log("Reservasi", (user ? user.name : "Sistem") + " menjadwalkan ulang " + r.code + ".", user);
    return true;
  }

  /* ---------------- Transaction math ---------------- */
  function txSubtotal(tx) {
    return (tx.items || []).reduce((s, i) => s + Number(i.qty) * Number(i.price), 0);
  }

  function txTotal(tx) {
    return Math.max(0, txSubtotal(tx) + Number(tx.fee || 0));
  }

  function txPaid(tx) {
    return (tx.payments || []).filter((p) => p.status === "Diterima").reduce((s, p) => s + Number(p.amount), 0);
  }

  function txPending(tx) {
    return (tx.payments || []).filter((p) => p.status === "Menunggu Verifikasi").reduce((s, p) => s + Number(p.amount), 0);
  }

  function txStatus(tx) {
    if (tx.cancelled) return "Dibatalkan";
    const total = txTotal(tx);
    const paid = txPaid(tx);
    return total > 0 && paid >= total ? "Lunas" : "Belum Lunas";
  }

  function paymentBadgeClass(status) {
    return {
      "Lunas": "badge-green",
      "Belum Lunas": "badge-red",
      "Dibatalkan": "badge-gray"
    }[status] || "badge-gray";
  }

  function resBadgeClass(status) {
    return {
      "Menunggu Konfirmasi": "badge-amber",
      "Dikonfirmasi": "badge-blue",
      "Sedang Dilayani": "badge-violet",
      "Selesai": "badge-green",
      "Ditolak": "badge-red",
      "Dibatalkan": "badge-gray"
    }[status] || "badge-gray";
  }

  function nextInvoiceNumber(date) {
    const d = get();
    const base = "INV-" + String(date || todayISO()).replace(/-/g, "");
    const count = d.transactions.filter((t) => t.number.startsWith(base)).length + 1;
    return base + "-" + String(count).padStart(3, "0");
  }

  function nextReservationCode() {
    const d = get();
    const n = d.reservations.length + 1;
    return "RSV-" + String(n).padStart(4, "0");
  }

  /* ---------------- SPK ---------------- */
  function spkTotal(spk) {
    return (spk.items || []).reduce((s, i) => s + Number(i.qty || 0) * Number(i.price || 0), 0);
  }

  function spkOfReservation(reservationId) {
    return (get().spk || []).find((s) => s.reservationId === reservationId) || null;
  }

  function nextSpkNumber(date) {
    const d = get();
    const base = "SPK-" + String(date || todayISO()).replace(/-/g, "");
    const count = (d.spk || []).filter((s) => String(s.number || "").startsWith(base)).length + 1;
    return base + "-" + String(count).padStart(3, "0");
  }

  /* ---------------- Financial ---------------- */
  function addIncomeFromPayment(tx, payment, user) {
    const d = get();
    if (payment.status !== "Diterima") return;
    const exists = d.financial.some((f) => f.paymentId === payment.id);
    if (exists) return;
    d.financial.push({
      id: uid("f"),
      type: "income",
      category: "Pembayaran Servis",
      date: payment.date || todayISO(),
      amount: Number(payment.amount),
      note: "Pembayaran " + tx.number + (payment.note ? " — " + payment.note : ""),
      transactionId: tx.id,
      paymentId: payment.id,
      createdBy: user ? user.id : null,
      createdAt: nowISO(),
      audit: []
    });
    save();
  }

  function sumFinancial(type, from, to) {
    return get().financial.filter((f) => {
      if (type && f.type !== type) return false;
      if (from && f.date < from) return false;
      if (to && f.date > to) return false;
      return true;
    }).reduce((s, f) => s + Number(f.amount), 0);
  }

  /* ---------------- Export ---------------- */
  function toCSV(rows) {
    return rows.map((row) => row.map((cell) => {
      const s = cell === null || cell === undefined ? "" : String(cell);
      return '"' + s.replace(/"/g, '""') + '"';
    }).join(";")).join("\r\n");
  }

  function downloadCSV(filename, rows) {
    const csv = "\uFEFF" + toCSV(rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  global.Store = {
    DB_KEY, SESSION_KEY,
    load, save, reset, get,
    uid, nowISO, todayISO, dateISO, shiftDate,
    fmtIDR, fmtNumber, fmtDate, fmtDateTime, monthKey, compactIDR,
    MONTHS, MONTHS_FULL, DAYS,
    login, logout, currentUser, register, updateUser, loginCustomer, registerCustomer, normalizePhone,
    customerOfUser, customerById, vehicleById, serviceById, vehiclesOf,
    customerName, vehicleLabel,
    RES_STATUS, slotUsage, slotRemaining, setReservationStatus, reschedule,
    txSubtotal, txTotal, txPaid, txPending, txStatus, paymentBadgeClass, resBadgeClass,
    nextInvoiceNumber, nextReservationCode, spkTotal, spkOfReservation, nextSpkNumber,
    addIncomeFromPayment, sumFinancial,
    log, toCSV, downloadCSV
  };
})(window);
