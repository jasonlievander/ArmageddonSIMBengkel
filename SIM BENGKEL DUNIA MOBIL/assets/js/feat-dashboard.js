/* ============================================================
   CRM Bengkel — Dashboard (Owner / Admin / Customer)
   ============================================================ */
(function () {
  "use strict";
  const S = window.Store;
  const A = window.App;
  const esc = A.esc, icon = A.icon;

  function reservedToday() {
    const d = S.get(), t = S.todayISO();
    return d.reservations.filter((r) => r.date === t && !["Ditolak", "Dibatalkan"].includes(r.status))
      .sort((a, b) => a.time.localeCompare(b.time));
  }

  function pendingAmount(list) {
    return list.filter((t) => !t.cancelled).reduce((sum, t) => sum + Math.max(0, S.txTotal(t) - S.txPaid(t)), 0);
  }

  function statusTimeline(r) {
    const steps = ["Menunggu Konfirmasi", "Dikonfirmasi", "Sedang Dilayani", "Selesai"];
    if (r.status === "Ditolak" || r.status === "Dibatalkan") {
      return '<div class="timeline"><div class="tl-item done"><div class="tl-dot">' + icon("x", 11) + '</div><div class="tl-body"><b>' + esc(r.status) + '</b><span>' + esc((r.history && r.history.length ? r.history[r.history.length - 1].note : "") || "Reservasi tidak dilanjutkan.") + '</span></div></div></div>';
    }
    const idx = steps.indexOf(r.status);
    let html = '<div class="timeline">';
    steps.forEach((st, i) => {
      const cls = i < idx ? "done" : i === idx ? "active" : "";
      html += '<div class="tl-item ' + cls + '"><div class="tl-dot">' + (i < idx ? icon("check", 10) : (i + 1)) + '</div>' +
        '<div class="tl-body"><b>' + st + '</b><span>' + (i === idx ? "Status saat ini" : i < idx ? "Selesai" : "Menunggu") + '</span></div></div>';
    });
    return html + '</div>';
  }

  function miniResTable(list, showCustomer) {
    if (!list.length) return A.empty("Belum ada reservasi", "Data reservasi akan muncul di sini.", "calendar");
    return '<div class="table-wrap"><table class="tbl"><thead><tr>' +
      '<th>Kode</th>' + (showCustomer ? '<th>Pelanggan</th>' : '') + '<th>Kendaraan</th><th>Jadwal</th><th>Status</th><th></th></tr></thead><tbody>' +
      list.map((r) => '<tr>' +
        '<td class="strong">' + esc(r.code) + '</td>' +
        (showCustomer ? '<td><div class="t-main">' + esc(S.customerName(r.customerId)) + '</div></td>' : '') +
        '<td><div class="t-main">' + esc(S.vehicleLabel(r.vehicleId)) + '</div></td>' +
        '<td><div class="t-main">' + S.fmtDate(r.date) + '</div><div class="t-sub">' + esc(r.time) + ' WIB</div></td>' +
        '<td>' + A.statusBadge(r.status) + '</td>' +
        '<td class="text-right"><button class="btn btn-sm" onclick="App.openReservationDetail(\'' + r.id + '\')">Detail</button></td>' +
        '</tr>').join('') +
      '</tbody></table></div>';
  }

  function activityList(logs) {
    if (!logs.length) return A.empty("Belum ada aktivitas", "", "history");
    return '<div class="list">' + logs.map((l) =>
      '<div class="list-item"><div class="tl-dot done" style="width:30px;height:30px;border-radius:9px">' + icon("history", 14) + '</div>' +
      '<div class="li-main"><b>' + esc(l.action) + ' · ' + esc(l.userName) + '</b><span>' + esc(l.detail) + '</span></div>' +
      '<div class="li-right"><span>' + S.fmtDateTime(l.at) + '</span></div></div>'
    ).join('') + '</div>';
  }

  /* ================= OWNER ================= */
  const BRAND_COLORS = ["#277F53", "#4a9e75", "#f59e0b", "#6d28d9", "#0ea5e9", "#ef4444", "#14b8a6", "#a855f7", "#eab308", "#64748b"];

  function periodTabs(key, value) {
    const opts = [["day", "Hari"], ["month", "Bulan"], ["year", "Tahun"]];
    return '<div class="tabs">' + opts.map((o) =>
      '<button class="' + (value === o[0] ? "active" : "") + '" onclick="App.setFilter(\'dashboard\',\'' + key + '\',\'' + o[0] + '\')">' + o[1] + '</button>'
    ).join("") + '</div>';
  }

  function barBuckets(period) {
    const d = S.get();
    const now = new Date();
    const buckets = [];
    if (period === "day") {
      for (let i = 6; i >= 0; i--) {
        const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        buckets.push({ key: S.dateISO(dt), label: dt.getDate() + "/" + (dt.getMonth() + 1), count: 0 });
      }
      d.transactions.forEach((t) => { if (t.cancelled) return; const b = buckets.find((x) => x.key === t.date); if (b) b.count++; });
    } else if (period === "year") {
      for (let i = 4; i >= 0; i--) { const y = now.getFullYear() - i; buckets.push({ key: String(y), label: String(y), count: 0 }); }
      d.transactions.forEach((t) => { if (t.cancelled) return; const b = buckets.find((x) => x.key === t.date.slice(0, 4)); if (b) b.count++; });
    } else {
      for (let i = 5; i >= 0; i--) {
        const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
        buckets.push({ key: dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0"), label: S.MONTHS[dt.getMonth()], count: 0 });
      }
      d.transactions.forEach((t) => { if (t.cancelled) return; const b = buckets.find((x) => x.key === t.date.slice(0, 7)); if (b) b.count++; });
    }
    return buckets;
  }

  function brandData(period) {
    const d = S.get();
    const now = new Date();
    let fromKey;
    if (period === "day") {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      fromKey = S.dateISO(dt);
    } else if (period === "year") {
      fromKey = (now.getFullYear() - 4) + "-01-01";
    } else {
      const dt = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      fromKey = dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-01";
    }
    const seen = {};
    d.transactions.forEach((t) => {
      if (t.cancelled || t.date < fromKey) return;
      const v = S.vehicleById(t.vehicleId);
      const brand = v ? v.brand : "Lainnya";
      (seen[brand] || (seen[brand] = new Set())).add(t.vehicleId);
    });
    return Object.keys(seen).map((b) => ({ label: b, value: seen[b].size })).sort((a, b) => b.value - a.value);
  }

  function pieLegend(list) {
    if (!list.length) return '<div class="legend"><span>Belum ada kendaraan pada periode ini.</span></div>';
    const total = list.reduce((s, x) => s + x.value, 0);
    return '<div class="legend">' + list.map((x, i) => {
      const pct = total ? Math.round((x.value / total) * 100) : 0;
      return '<span><i style="background:' + BRAND_COLORS[i % BRAND_COLORS.length] + '"></i>' + esc(x.label) + ' · ' + x.value + ' (' + pct + '%)</span>';
    }).join("") + '</div>';
  }

  function ownerView(user) {
    const d = S.get();
    const f = A.filters.dashboard || (A.filters.dashboard = { bar: "month", pie: "month" });
    const barPeriod = f.bar || "month";
    const piePeriod = f.pie || "month";

    const today = S.todayISO();
    const txToday = d.transactions.filter((t) => !t.cancelled && t.date === today);
    const totalIncome = S.sumFinancial("income");
    const unpaid = pendingAmount(d.transactions);

    const bars = barBuckets(barPeriod);
    const brands = brandData(piePeriod);

    const recent = d.reservations.slice().sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "")).slice(0, 6);
    const logs = d.logs.slice(0, 6);

    const html = A.pageHead("Dashboard Owner", "Pantau seluruh operasional bengkel dalam satu tampilan.", "") +
      '<div class="stats" style="grid-template-columns:repeat(3,1fr)">' +
      A.stat("Jumlah Customer", S.fmtNumber(d.customers.length), "users", "", d.vehicles.length + " kendaraan terdaftar") +
      A.stat("Transaksi Hari Ini", S.fmtNumber(txToday.length), "receipt", "violet", "Total " + S.fmtIDR(txToday.reduce((s, t) => s + S.txTotal(t), 0))) +
      A.stat("Total Pendapatan", S.fmtIDR(totalIncome), "wallet", "green", "Akumulasi pemasukan tercatat") +
      '</div>' +
      '<div class="grid-2-eq" style="margin-bottom:16px">' +
      '<div class="card"><div class="card-head"><div><h3>Jumlah Transaksi</h3><p>Berdasarkan periode</p></div>' +
      periodTabs("bar", barPeriod) + '</div>' +
      '<div class="chart-wrap"><canvas id="dashChart" height="260"></canvas></div>' +
      '<div class="legend"><span><i style="background:#277F53"></i>Jumlah transaksi</span></div></div>' +
      '<div class="card"><div class="card-head"><div><h3>Jumlah Merk Kendaraan</h3><p>Berdasarkan periode</p></div>' +
      periodTabs("pie", piePeriod) + '</div>' +
      '<div class="chart-wrap"><canvas id="dashPie" height="260"></canvas></div>' +
      pieLegend(brands) + '</div>' +
      '</div>' +
      '<div class="grid-2-eq" style="margin-bottom:16px">' +
      '<div class="card"><div class="card-head"><h3>Tagihan Belum Lunas</h3></div><div class="card-body">' +
      '<div class="stat-value sm">' + S.fmtIDR(unpaid) + '</div>' +
      '<div class="stat-foot">' + d.transactions.filter((t) => !t.cancelled && S.txStatus(t) !== "Lunas").length + ' transaksi belum lunas</div>' +
      '<div class="divider"></div><button class="btn btn-soft btn-block" onclick="App.go(\'transactions\')">Kelola transaksi</button>' +
      '</div></div>' +
      '<div class="card"><div class="card-head"><h3>Aksi Cepat</h3></div><div class="card-body">' +
      '<div class="quick-actions">' +
      '<button class="quick-action" onclick="App.openReservationCreate()"><span class="qa-ico">' + icon("calendar", 15) + '</span>Buat reservasi</button>' +
      '<button class="quick-action" onclick="App.openTxModal()"><span class="qa-ico">' + icon("receipt", 15) + '</span>Buat transaksi</button>' +
      '<button class="quick-action" onclick="App.openCustomerModal()"><span class="qa-ico">' + icon("users", 15) + '</span>Tambah pelanggan</button>' +
      '<button class="quick-action" onclick="App.openFinanceModal(\'expense\')"><span class="qa-ico">' + icon("wallet", 15) + '</span>Catat pengeluaran</button>' +
      '</div></div></div>' +
      '</div>' +
      '<div class="grid-2">' +
      '<div class="card"><div class="card-head"><div><h3>Reservasi Terbaru</h3><p>Permintaan terakhir dari pelanggan</p></div>' +
      '<button class="btn btn-sm" onclick="App.go(\'reservations\')">Semua reservasi</button></div>' +
      miniResTable(recent, true) + '</div>' +
      '<div class="card"><div class="card-head"><h3>Aktivitas Terbaru</h3></div><div class="card-body">' + activityList(logs) + '</div></div>' +
      '</div>';

    A.onRender(function () {
      A.drawBars("dashChart", bars.map((b) => b.label), [
        { name: "Jumlah transaksi", color: "#277F53", data: bars.map((b) => b.count) }
      ], { integer: true });
      A.drawPie("dashPie", brands.map((b, i) => ({ label: b.label, value: b.value, color: BRAND_COLORS[i % BRAND_COLORS.length] })), { centerLabel: "kendaraan" });
    });
    return html;
  }

  /* ================= ADMIN ================= */
  function adminView(user) {
    const d = S.get();
    const todayList = reservedToday();
    const pending = d.reservations.filter((r) => r.status === "Menunggu Konfirmasi").sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "") || (b.date + b.time).localeCompare(a.date + a.time));
    const txToday = d.transactions.filter((t) => t.date === S.todayISO());

    const html = A.pageHead("Dashboard Admin", "Aktivitas operasional hari ini.", "") +
      '<div class="stats" style="grid-template-columns:repeat(3,1fr)">' +
      A.stat("Menunggu Konfirmasi", S.fmtNumber(pending.length), "clock", pending.length ? "amber" : "green", pending.length ? "Perlu ditindaklanjuti" : "Semua sudah diproses") +
      A.stat("Jadwal Hari Ini", S.fmtNumber(todayList.length), "calendar", "violet", todayList.length ? "Mulai " + (todayList[0] ? todayList[0].time : "-") + " WIB" : "Belum ada jadwal") +
      A.stat("Transaksi Hari Ini", S.fmtNumber(txToday.length), "receipt", "", "Total " + S.fmtIDR(txToday.reduce((s, t) => s + S.txTotal(t), 0))) +
      '</div>' +
      '<div class="grid-2">' +
      '<div class="card"><div class="card-head"><div><h3>Reservasi Masuk</h3><p>Perlu konfirmasi admin</p></div>' +
      '<button class="btn btn-sm" onclick="App.go(\'reservations\')">Semua</button></div>' +
      (pending.length ? '<div class="list" style="padding:0 16px">' + pending.slice(0, 5).map((r) =>
        '<div class="list-item"><div class="li-main"><b>' + esc(S.customerName(r.customerId)) + ' · ' + esc(r.code) + '</b>' +
        '<span>' + esc(S.vehicleLabel(r.vehicleId)) + ' · ' + S.fmtDate(r.date) + ' ' + esc(r.time) + '</span></div>' +
        '<div class="li-right" style="display:flex;gap:6px">' +
        '<button class="btn btn-sm btn-success" onclick="App.resAction(\'' + r.id + '\',\'confirm\')">Terima</button>' +
        '<button class="btn btn-sm" onclick="App.openReservationDetail(\'' + r.id + '\')">Detail</button></div></div>'
      ).join('') + '</div>' : A.empty("Tidak ada permintaan baru", "Semua reservasi sudah diproses.", "check")) +
      '</div>' +
      '<div class="card"><div class="card-head"><div><h3>Jadwal Hari Ini</h3><p>' + S.fmtDate(S.todayISO(), true) + '</p></div></div>' +
      (todayList.length ? '<div class="card-body"><div class="list">' + todayList.map((r) =>
        '<div class="list-item"><div class="li-right" style="text-align:left;min-width:48px"><b>' + esc(r.time) + '</b><span>WIB</span></div>' +
        '<div class="li-main"><b>' + esc(S.customerName(r.customerId)) + '</b><span>' + esc(S.vehicleLabel(r.vehicleId)) + '</span></div>' +
        '<div class="li-right">' + A.statusBadge(r.status) + '</div></div>'
      ).join('') + '</div></div>' : A.empty("Tidak ada jadwal hari ini", "Jadwal servis hari ini akan tampil di sini.", "calendar")) +
      '</div></div>' +
      '<div class="grid-2" style="margin-top:16px">' +
      '<div class="card"><div class="card-head"><h3>Transaksi Terbaru</h3><button class="btn btn-sm" onclick="App.go(\'transactions\')">Lihat semua</button></div>' +
      (d.transactions.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Invoice</th><th>Pelanggan</th><th class="num">Total</th><th>Status</th><th></th></tr></thead><tbody>' +
        d.transactions.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map((t) =>
          '<tr><td><div class="t-main">' + esc(t.number) + '</div><div class="t-sub">' + S.fmtDate(t.date) + '</div></td>' +
          '<td>' + esc(S.customerName(t.customerId)) + '</td>' +
          '<td class="num">' + S.fmtIDR(S.txTotal(t)) + '</td>' +
          '<td>' + A.payBadge(S.txStatus(t)) + '</td>' +
          '<td class="text-right"><button class="icon-btn" onclick="App.openTxDetail(\'' + t.id + '\')">' + icon("eye", 14) + '</button></td></tr>'
        ).join('') + '</tbody></table></div>' : A.empty("Belum ada transaksi", "", "receipt")) +
      '</div>' +
      '<div class="card"><div class="card-head"><h3>Aksi Cepat</h3></div><div class="card-body"><div class="quick-actions">' +
      '<button class="quick-action" onclick="App.openReservationCreate()"><span class="qa-ico">' + icon("calendar", 15) + '</span>Input reservasi</button>' +
      '<button class="quick-action" onclick="App.openTxModal()"><span class="qa-ico">' + icon("receipt", 15) + '</span>Buat transaksi</button>' +
      '<button class="quick-action" onclick="App.openCustomerModal()"><span class="qa-ico">' + icon("users", 15) + '</span>Tambah pelanggan</button>' +
      '<button class="quick-action" onclick="App.openFinanceModal(\'expense\')"><span class="qa-ico">' + icon("wallet", 15) + '</span>Catat pengeluaran</button>' +
      '</div></div></div></div>';
    return html;
  }

  /* ================= CUSTOMER ================= */
  function customerView(user) {
    const d = S.get();
    const c = S.customerOfUser(user.id);
    if (!c) {
      return A.pageHead("Dashboard", "Selamat datang.", "") +
        '<div class="card card-pad">' + A.empty("Profil pelanggan belum lengkap", "Hubungi admin bengkel untuk melengkapi data pelanggan Anda.", "user") + '</div>';
    }
    const myRes = d.reservations.filter((r) => r.customerId === c.id).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    const active = myRes.filter((r) => ["Menunggu Konfirmasi", "Dikonfirmasi", "Sedang Dilayani"].includes(r.status));
    const myTx = d.transactions.filter((t) => t.customerId === c.id).sort((a, b) => b.date.localeCompare(a.date));
    const myVehicles = S.vehiclesOf(c.id);
    const myServices = d.serviceHistory.filter((h) => h.customerId === c.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);

    const html = A.pageHead("Halo, " + user.name.split(" ")[0], "Pantau reservasi, kendaraan, dan tagihan Anda.", "") +
      '<div class="stats">' +
      A.stat("Reservasi Aktif", S.fmtNumber(active.length), "calendar", "violet", myRes.length + " total reservasi") +
      A.stat("Kendaraan Saya", S.fmtNumber(myVehicles.length), "car", "", "Terdaftar di bengkel") +
      A.stat("Total Transaksi", S.fmtNumber(myTx.length), "receipt", "", "Riwayat servis Anda") +
      '</div>' +
      '<div class="grid-2">' +
      '<div class="stack">' +
      (active.length ? active.slice(0, 2).map((r) => {
        return '<div class="card"><div class="card-head"><div><h3>' + esc(r.code) + '</h3><p>' + esc(S.vehicleLabel(r.vehicleId)) + '</p></div>' + A.statusBadge(r.status) + '</div>' +
          '<div class="card-body"><div class="info-grid" style="margin-bottom:14px">' +
          '<div class="info-item"><span>Jadwal</span><b>' + S.fmtDate(r.date) + ' · ' + esc(r.time) + ' WIB</b></div>' +
          '<div class="info-item"><span>Keluhan</span><b>' + esc(r.complaint || "-") + '</b></div></div>' +
          statusTimeline(r) + '</div></div>';
      }).join('') : '<div class="card card-pad">' + A.empty("Tidak ada reservasi aktif", "Buat reservasi baru untuk menjadwalkan servis.", "calendar") + '</div>') +
      '</div>' +
      '<div class="stack">' +
      '<div class="card"><div class="card-head"><h3>Aksi Cepat</h3></div><div class="card-body"><div class="quick-actions" style="grid-template-columns:1fr">' +
      '<button class="quick-action qa-wa" onclick="App.openWhatsApp()"><span class="qa-ico">' + icon("whatsapp", 15) + '</span>Chat via WhatsApp</button>' +
      '<button class="quick-action" onclick="App.openReservationCreate()"><span class="qa-ico">' + icon("calendar", 15) + '</span>Buat reservasi servis</button>' +
      '<button class="quick-action" onclick="App.openVehicleModal()"><span class="qa-ico">' + icon("car", 15) + '</span>Tambah kendaraan</button>' +
      '<button class="quick-action" onclick="App.go(\'transactions\')"><span class="qa-ico">' + icon("receipt", 15) + '</span>Lihat invoice saya</button>' +
      '</div></div></div>' +
      '<div class="card"><div class="card-head"><h3>Invoice Terbaru</h3><button class="btn btn-sm" onclick="App.go(\'transactions\')">Semua</button></div>' +
      (myTx.length ? '<div class="card-body"><div class="list">' + myTx.slice(0, 4).map((t) =>
        '<div class="list-item"><div class="li-main"><b>' + esc(t.number) + '</b><span>' + S.fmtDate(t.date) + '</span></div>' +
        '<div class="li-right"><b>' + S.fmtIDR(S.txTotal(t)) + '</b><span>' + A.payBadge(S.txStatus(t)) + '</span></div></div>'
      ).join('') + '</div></div>' : A.empty("Belum ada invoice", "", "receipt")) +
      '</div></div></div>' +
      '<div class="grid-2" style="margin-top:16px">' +
      '<div class="card"><div class="card-head"><h3>Riwayat Servis</h3><button class="btn btn-sm" onclick="App.go(\'history\')">Lihat semua</button></div>' +
      (myServices.length ? '<div class="card-body"><div class="list">' + myServices.map((h) =>
        '<div class="list-item"><div class="li-main"><b>' + esc(S.vehicleLabel(h.vehicleId)) + '</b><span>' + esc(h.work) + '</span></div>' +
        '<div class="li-right"><b>' + S.fmtDate(h.date) + '</b><span>' + esc(h.mechanic) + '</span></div></div>'
      ).join('') + '</div></div>' : A.empty("Belum ada riwayat servis", "", "history")) +
      '</div>' +
      '<div class="card"><div class="card-head"><h3>Kendaraan Saya</h3><button class="btn btn-sm" onclick="App.go(\'vehicles\')">Kelola</button></div>' +
      (myVehicles.length ? '<div class="card-body"><div class="list">' + myVehicles.map((v) =>
        '<div class="list-item"><div class="avatar">' + icon("car", 16) + '</div><div class="li-main"><b>' + esc(v.plate) + '</b><span>' + esc(v.brand + " " + v.model + " · " + v.year) + '</span></div>' +
        '<div class="li-right"><span>' + esc(v.type) + '</span></div></div>'
      ).join('') + '</div></div>' : A.empty("Belum ada kendaraan", "Tambahkan kendaraan untuk membuat reservasi.", "car")) +
      '</div></div>';
    return html;
  }

  A.views.dashboard = function (user) {
    if (user.role === "owner") return ownerView(user);
    if (user.role === "admin") return adminView(user);
    return customerView(user);
  };
})();
