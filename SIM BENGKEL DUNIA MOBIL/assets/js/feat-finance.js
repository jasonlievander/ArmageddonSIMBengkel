/* ============================================================
   CRM Bengkel — Keuangan & Laporan
   ============================================================ */
(function () {
  "use strict";
  const S = window.Store;
  const A = window.App;
  const esc = A.esc, icon = A.icon;

  const INCOME_CATS = ["Pembayaran Servis", "Penjualan Sparepart", "Pendapatan Lain"];
  const EXPENSE_CATS = ["Pembelian Sparepart", "Gaji Karyawan", "Listrik & Air", "Sewa Tempat", "Perlengkapan", "Perawatan Peralatan", "Lain-lain"];
  function money(n) { return S.fmtIDR(n); }

  /* ---- Performa keuangan, omset, dan unit kendaraan masuk ---- */
  function monthKey(date) { return String(date || "").slice(0, 7); }

  function addDays(dateStr, n) {
    const p = String(dateStr).split("-");
    const dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]) + Number(n));
    return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0");
  }

  function diffDays(a, b) {
    const pa = String(a).split("-"), pb = String(b).split("-");
    const da = new Date(Number(pa[0]), Number(pa[1]) - 1, Number(pa[2]));
    const db = new Date(Number(pb[0]), Number(pb[1]) - 1, Number(pb[2]));
    return Math.round((db - da) / 86400000);
  }

  function monthList(from, to, limit) {
    let sy, sm, ey, em;
    if (from) { const p = from.split("-"); sy = Number(p[0]); sm = Number(p[1]) - 1; }
    else { const n = new Date(); sy = n.getFullYear(); sm = n.getMonth(); }
    if (to) { const p = to.split("-"); ey = Number(p[0]); em = Number(p[1]) - 1; }
    else { const n = new Date(); ey = n.getFullYear(); em = n.getMonth(); }
    const out = [];
    let y = sy, m = sm;
    while ((y < ey) || (y === ey && m <= em)) {
      const key = y + "-" + String(m + 1).padStart(2, "0");
      out.push({ key: key, label: S.MONTHS[m] + " " + String(y).slice(2) });
      m++;
      if (m > 11) { m = 0; y++; }
      if (out.length >= (limit || 24)) break;
    }
    return out;
  }

  function txOmset(tx) { return tx.cancelled ? 0 : S.txTotal(tx); }

  function perfOfRange(from, to) {
    const d = S.get();
    const inRange = (date) => (!from || date >= from) && (!to || date <= to);
    const txs = d.transactions.filter((t) => !t.cancelled && inRange(t.date));
    const fin = d.financial.filter((x) => inRange(x.date));
    const omset = txs.reduce((s, t) => s + txOmset(t), 0);
    const paid = txs.reduce((s, t) => s + S.txPaid(t), 0);
    const income = fin.filter((x) => x.type === "income").reduce((s, x) => s + Number(x.amount), 0);
    const expense = fin.filter((x) => x.type === "expense").reduce((s, x) => s + Number(x.amount), 0);
    const units = new Set();
    d.reservations.forEach((r) => {
      if (inRange(r.date) && !["Ditolak", "Dibatalkan"].includes(r.status)) units.add(r.vehicleId);
    });
    txs.forEach((t) => { if (t.vehicleId) units.add(t.vehicleId); });
    return { omset: omset, paid: paid, income: income, expense: expense, units: units.size, txCount: txs.length };
  }

  function monthlyPerf(months) {
    const d = S.get();
    return months.map((m) => {
      const txs = d.transactions.filter((t) => !t.cancelled && monthKey(t.date) === m.key);
      const omset = txs.reduce((s, t) => s + txOmset(t), 0);
      const expense = d.financial.filter((x) => x.type === "expense" && monthKey(x.date) === m.key).reduce((s, x) => s + Number(x.amount), 0);
      const units = new Set();
      d.reservations.forEach((r) => {
        if (monthKey(r.date) === m.key && !["Ditolak", "Dibatalkan"].includes(r.status)) units.add(r.vehicleId);
      });
      txs.forEach((t) => { if (t.vehicleId) units.add(t.vehicleId); });
      return { key: m.key, label: m.label, omset: omset, expense: expense, profit: omset - expense, units: units.size, txCount: txs.length };
    });
  }

  function growthText(now, prev) {
    if (!prev) return now > 0 ? "Baru" : "—";
    const pct = ((now - prev) / prev) * 100;
    return (pct >= 0 ? "+" : "") + pct.toFixed(1) + "%";
  }

  /* ============================================================
     KEUANGAN
     ============================================================ */
  A.views.finance = function (user) {
    const d = S.get();
    const f = A.filters.finance;
    let list = d.financial.slice();
    if (f.type) list = list.filter((x) => x.type === f.type);
    if (f.from) list = list.filter((x) => x.date >= f.from);
    if (f.to) list = list.filter((x) => x.date <= f.to);
    list.sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));

    const income = list.filter((x) => x.type === "income").reduce((s, x) => s + Number(x.amount), 0);
    const expense = list.filter((x) => x.type === "expense").reduce((s, x) => s + Number(x.amount), 0);
    const isOwner = user.role === "owner";
    const months = monthList(null, null, 6);
    const mperf = monthlyPerf(months);
    const cur = mperf[mperf.length - 1] || { omset: 0, expense: 0, profit: 0, units: 0, txCount: 0 };
    const prev = mperf[mperf.length - 2] || null;
    const growth = growthText(cur.omset, prev ? prev.omset : 0);

    const rows = list.map((x) =>
      '<tr><td class="t-main">' + S.fmtDate(x.date) + '</td>' +
      '<td>' + (x.type === "income" ? '<span class="badge badge-green">Pemasukan</span>' : '<span class="badge badge-red">Pengeluaran</span>') + '</td>' +
      '<td><div class="t-main">' + esc(x.category) + '</div><div class="t-sub">' + esc(x.note || "-") + '</div>' +
      (x.audit && x.audit.length ? '<div class="t-sub">' + x.audit.length + ' catatan audit</div>' : "") + '</td>' +
      '<td class="num strong ' + (x.type === "income" ? "text-green" : "text-red") + '">' + (x.type === "income" ? "+" : "-") + money(x.amount) + '</td>' +
      '<td>' + (x.transactionId ? '<span class="badge badge-blue">Transaksi</span>' : '<span class="badge badge-gray">Manual</span>') + '</td>' +
      '<td><div class="row-actions">' +
      (isOwner ? '<button class="icon-btn" title="Ubah" onclick="App.openFinanceModal(\'' + x.type + '\',\'' + x.id + '\')">' + icon("edit", 14) + '</button>' +
        '<button class="icon-btn danger" title="Hapus" onclick="App.deleteFinance(\'' + x.id + '\')">' + icon("trash", 14) + '</button>' : "") +
      '</div></td></tr>'
    ).join("");

    A.onRender(function () {
      A.drawBars("finChart", mperf.map((m) => m.label), [
        { name: "Omset", color: "#277F53", data: mperf.map((m) => m.omset) },
        { name: "Pengeluaran", color: "#f59e0b", data: mperf.map((m) => m.expense) }
      ]);
    });

    return A.pageHead("Keuangan", "Catat dan pantau arus pemasukan serta pengeluaran bengkel.",
      '<button class="btn" onclick="App.openFinanceModal(\'income\')">' + icon("plus", 15) + 'Pemasukan</button>' +
      '<button class="btn btn-primary" onclick="App.openFinanceModal(\'expense\')">' + icon("plus", 15) + 'Pengeluaran</button>') +
      '<div class="perf-stats" style="margin-bottom:18px">' +
      A.stat("Total Pemasukan", money(income), "wallet", "green", "Penerimaan tercatat") +
      A.stat("Total Pengeluaran", money(expense), "receipt", "red", "Biaya operasional") +
      A.stat("Saldo / Laba", money(income - expense), "chart", income - expense >= 0 ? "green" : "red", income - expense >= 0 ? "Surplus" : "Defisit") +
      '</div>' +
      '<div class="grid-2" style="margin-bottom:16px">' +
      '<div class="card"><div class="card-head"><div><h3>Performa Keuangan & Omset</h3><p>Enam bulan terakhir</p></div>' +
      '<span class="badge ' + (cur.omset >= (prev ? prev.omset : 0) ? "badge-green" : "badge-red") + '">' + growth + ' vs bulan lalu</span></div>' +
      '<div class="card-body">' +
      '<div class="perf-stats" style="margin-bottom:0">' +
      A.stat("Omset Bulan Ini", money(cur.omset), "wallet", "green", cur.txCount + " transaksi") +
      A.stat("Pengeluaran", money(cur.expense), "receipt", "red", "Bulan berjalan") +
      A.stat("Laba / Rugi", money(cur.profit), "chart", cur.profit >= 0 ? "green" : "red", cur.profit >= 0 ? "Surplus" : "Defisit") +
      '</div>' +
      '<div class="chart-wrap mt-16"><canvas id="finChart" height="220"></canvas></div>' +
      '<div class="legend"><span><i style="background:#277F53"></i>Omset</span><span><i style="background:#f59e0b"></i>Pengeluaran</span></div>' +
      '</div></div>' +
      '<div class="card"><div class="card-head"><div><h3>Jumlah Unit Kendaraan Masuk</h3><p>Enam bulan terakhir</p></div>' +
      '<span class="badge badge-violet">' + cur.units + ' unit bulan ini</span></div>' +
      '<div class="card-body"><div class="stat-value sm">' + mperf.reduce((s, m) => s + m.units, 0) + ' unit</div>' +
      '<div class="stat-foot">Total unit kendaraan masuk dalam 6 bulan</div><div class="divider"></div>' +
      '<div class="list">' + mperf.map((m) =>
        '<div class="list-item" style="padding:9px 0"><div class="li-main"><b>' + esc(m.label) + '</b><span>' + m.txCount + ' transaksi</span></div>' +
        '<div class="li-right"><b>' + m.units + ' unit</b><span>' + money(m.omset) + '</span></div></div>'
      ).join("") + '</div></div></div>' +
      '</div>' +
      '<div class="card"><div class="card-head"><div><h3>Catatan Keuangan</h3><p>' + list.length + ' catatan</p></div></div>' +
      '<div class="card-body"><div class="toolbar">' +
      '<select onchange="App.setFilter(\'finance\',\'type\',this.value)"><option value="">Semua jenis</option>' +
      '<option value="income"' + (f.type === "income" ? " selected" : "") + '>Pemasukan</option>' +
      '<option value="expense"' + (f.type === "expense" ? " selected" : "") + '>Pengeluaran</option></select>' +
      '<input type="date" value="' + esc(f.from) + '" onchange="App.setFilter(\'finance\',\'from\',this.value)" title="Dari tanggal" />' +
      '<input type="date" value="' + esc(f.to) + '" onchange="App.setFilter(\'finance\',\'to\',this.value)" title="Sampai tanggal" />' +
      (f.type || f.from || f.to ? '<button class="btn btn-sm" onclick="App.resetFilters(\'finance\')">Reset</button>' : "") +
      '<div class="spacer"></div>' +
      '<button class="btn btn-sm" onclick="App.exportFinance()">' + icon("download", 14) + 'Ekspor CSV</button>' +
      '</div></div>' +
      (list.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Tanggal</th><th>Jenis</th><th>Kategori / Keterangan</th><th class="num">Nominal</th><th>Sumber</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        : A.empty("Belum ada catatan keuangan", "Tambahkan pemasukan atau pengeluaran pertama.", "wallet")) +
      '</div>';
  };

  A.openFinanceModal = function (type, id) {
    const d = S.get();
    const rec = id ? d.financial.find((x) => x.id === id) : null;
    const isEdit = !!rec;
    const t = rec ? rec.type : (type || "expense");
    const cats = t === "income" ? INCOME_CATS : EXPENSE_CATS;
    const body = '<form id="modalForm"><div class="form-grid">' +
      '<div class="field"><label>Jenis *</label><select name="type" required onchange="App.onFinTypeChange(this.value)">' +
      '<option value="income"' + (t === "income" ? " selected" : "") + '>Pemasukan</option>' +
      '<option value="expense"' + (t === "expense" ? " selected" : "") + '>Pengeluaran</option></select></div>' +
      '<div class="field"><label>Tanggal *</label><input type="date" name="date" required value="' + (rec ? rec.date : S.todayISO()) + '" /></div>' +
      '<div class="field"><label>Kategori *</label><select name="category" id="finCategory" required>' +
      cats.map((c) => '<option' + (rec && rec.category === c ? " selected" : "") + '>' + c + '</option>').join("") + '</select></div>' +
      '<div class="field"><label>Nominal (Rp) *</label><input type="number" name="amount" min="0" step="1" required value="' + (rec ? rec.amount : "") + '" /></div>' +
      '<div class="field full"><label>Keterangan *</label><textarea name="note" required placeholder="Contoh: pembelian oli dan filter">' + esc(rec ? rec.note : "") + '</textarea></div>' +
      (isEdit ? '<div class="field full"><label>Alasan koreksi *</label><input type="text" name="reason" required placeholder="Jelaskan alasan perubahan untuk jejak audit" /></div>' : "") +
      '</div></form>';
    A.modal({
      title: isEdit ? "Koreksi Catatan Keuangan" : (t === "income" ? "Catat Pemasukan" : "Catat Pengeluaran"),
      subtitle: isEdit ? "Perubahan akan tercatat pada jejak audit" : "Pencatatan manual arus kas bengkel",
      body: body,
      submitLabel: isEdit ? "Simpan Koreksi" : "Simpan Catatan",
      onSubmit: function (fd) {
        const data = {
          type: String(fd.get("type") || "expense"),
          date: String(fd.get("date") || S.todayISO()),
          category: String(fd.get("category") || "Lain-lain"),
          amount: Number(fd.get("amount")) || 0,
          note: String(fd.get("note") || "").trim()
        };
        if (!data.amount || data.amount <= 0) { A.toast("Nominal harus lebih dari 0.", "error"); return; }
        if (!data.note) { A.toast("Keterangan wajib diisi.", "error"); return; }
        if (isEdit) {
          const reason = String(fd.get("reason") || "").trim();
          if (!reason) { A.toast("Alasan koreksi wajib diisi.", "error"); return; }
          rec.audit = rec.audit || [];
          rec.audit.push({ at: S.nowISO(), by: A.user.name, reason: reason, before: { type: rec.type, category: rec.category, amount: rec.amount, date: rec.date, note: rec.note } });
          Object.assign(rec, data);
          S.log("Keuangan", "Mengoreksi catatan " + rec.category + " (" + money(rec.amount) + "). Alasan: " + reason, A.user);
          A.toast("Catatan keuangan dikoreksi.", "success");
        } else {
          S.get().financial.push(Object.assign({ id: S.uid("f"), transactionId: null, createdBy: A.user.id, createdAt: S.nowISO(), audit: [] }, data));
          S.log("Keuangan", (data.type === "income" ? "Mencatat pemasukan " : "Mencatat pengeluaran ") + money(data.amount) + " — " + data.note + ".", A.user);
          A.toast("Catatan keuangan disimpan.", "success");
        }
        S.save();
        A.closeModal();
        A.refresh();
      }
    });
  };

  A.onFinTypeChange = function (type) {
    const sel = document.getElementById("finCategory");
    if (!sel) return;
    const cats = type === "income" ? INCOME_CATS : EXPENSE_CATS;
    sel.innerHTML = cats.map((c) => '<option>' + c + '</option>').join("");
  };

  A.deleteFinance = function (id) {
    const d = S.get();
    const rec = d.financial.find((x) => x.id === id);
    if (!rec) return;
    if (A.user.role !== "owner") { A.toast("Hanya Owner yang dapat menghapus catatan.", "error"); return; }
    A.askReason({
      title: "Hapus Catatan Keuangan", subtitle: rec.category + " · " + money(rec.amount), label: "Alasan penghapusan", danger: true, submitLabel: "Hapus",
      onSubmit: function (reason) {
        S.get().financial = S.get().financial.filter((x) => x.id !== id);
        S.save();
        S.log("Keuangan", "Menghapus catatan " + rec.category + " (" + money(rec.amount) + "). Alasan: " + reason, A.user);
        A.closeModal();
        A.toast("Catatan keuangan dihapus.", "success");
        A.refresh();
      }
    });
  };

  A.exportFinance = function () {
    const d = S.get();
    const f = A.filters.finance;
    let list = d.financial.slice();
    if (f.type) list = list.filter((x) => x.type === f.type);
    if (f.from) list = list.filter((x) => x.date >= f.from);
    if (f.to) list = list.filter((x) => x.date <= f.to);
    const rows = [["Tanggal", "Jenis", "Kategori", "Keterangan", "Nominal", "Sumber"]];
    list.forEach((x) => rows.push([x.date, x.type === "income" ? "Pemasukan" : "Pengeluaran", x.category, x.note, x.amount, x.transactionId ? "Transaksi" : "Manual"]));
    const income = list.filter((x) => x.type === "income").reduce((s, x) => s + Number(x.amount), 0);
    const expense = list.filter((x) => x.type === "expense").reduce((s, x) => s + Number(x.amount), 0);
    rows.push([], ["Total Pemasukan", income], ["Total Pengeluaran", expense], ["Saldo", income - expense]);
    A.exportCSV("laporan-keuangan-" + S.todayISO() + ".csv", rows);
    A.toast("Laporan keuangan diekspor.", "success");
  };

  /* ============================================================
     LAPORAN
     ============================================================ */
  const TABS = {
    customers: { label: "Pelanggan", roles: ["owner"] },
    reservations: { label: "Reservasi", roles: ["owner", "admin"] },
    service: { label: "Servis", roles: ["owner", "admin"] },
    transactions: { label: "Transaksi", roles: ["owner"] },
    performance: { label: "Performa", roles: ["owner"] },
    finance: { label: "Keuangan", roles: ["owner"] }
  };

  A.reportTab = function (tab) {
    A.filters.reports.tab = tab;
    A.filters.reports.status = "";
    A.render();
  };

  function fmtRange() {
    const f = A.filters.reports;
    return (f.from ? S.fmtDate(f.from) : "awal") + " — " + (f.to ? S.fmtDate(f.to) : "sekarang");
  }

  function inRange(date) {
    const f = A.filters.reports;
    if (f.from && date < f.from) return false;
    if (f.to && date > f.to) return false;
    return true;
  }

  function buildReport(tab) {
    const d = S.get();
    const f = A.filters.reports;
    const out = { headers: [], rows: [], html: "", stats: [] };

    if (tab === "customers") {
      out.headers = ["Nama", "Telepon", "Email", "Kendaraan", "Reservasi", "Transaksi", "Total Belanja"];
      const list = d.customers.slice().sort((a, b) => a.name.localeCompare(b.name));
      out.rows = list.map((c) => {
        const v = S.vehiclesOf(c.id).length;
        const r = d.reservations.filter((x) => x.customerId === c.id).length;
        const txs = d.transactions.filter((x) => x.customerId === c.id && !x.cancelled);
        const spent = txs.reduce((s, x) => s + S.txPaid(x), 0);
        return [c.name, c.phone, c.email || "-", v, r, txs.length, spent];
      });
      out.html = '<div class="table-wrap"><table class="tbl"><thead><tr><th>Pelanggan</th><th>Kontak</th><th>Kendaraan</th><th>Reservasi</th><th>Transaksi</th><th class="num">Total Belanja</th></tr></thead><tbody>' +
        list.map((c) => {
          const v = S.vehiclesOf(c.id).length;
          const r = d.reservations.filter((x) => x.customerId === c.id).length;
          const txs = d.transactions.filter((x) => x.customerId === c.id && !x.cancelled);
          const spent = txs.reduce((s, x) => s + S.txPaid(x), 0);
          return '<tr><td><div class="t-main">' + esc(c.name) + '</div><div class="t-sub">' + esc(c.address || "-") + '</div></td>' +
            '<td><div class="t-main">' + esc(c.phone) + '</div><div class="t-sub">' + esc(c.email || "-") + '</div></td>' +
            '<td>' + v + '</td><td>' + r + '</td><td>' + txs.length + '</td><td class="num strong">' + money(spent) + '</td></tr>';
        }).join("") + '</tbody></table></div>';
      out.stats = [
        ["Total Pelanggan", d.customers.length, "users", ""],
        ["Kendaraan Terdaftar", d.vehicles.length, "car", "violet"],
        ["Total Reservasi", d.reservations.length, "calendar", "amber"]
      ];
      return out;
    }

    if (tab === "reservations") {
      let list = d.reservations.filter((r) => inRange(r.date));
      if (f.status) list = list.filter((r) => r.status === f.status);
      list.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
      out.headers = ["Kode", "Tanggal", "Jam", "Pelanggan", "Kendaraan", "Layanan", "Status"];
      out.rows = list.map((r) => [r.code, r.date, r.time, S.customerName(r.customerId), S.vehicleLabel(r.vehicleId), (r.serviceIds || []).map((id) => (S.serviceById(id) || {}).name).filter(Boolean).join(", "), r.status]);
      out.html = '<div class="table-wrap"><table class="tbl"><thead><tr><th>Kode</th><th>Jadwal</th><th>Pelanggan</th><th>Kendaraan</th><th>Layanan</th><th>Status</th></tr></thead><tbody>' +
        list.map((r) => '<tr><td class="t-main">' + esc(r.code) + '</td><td><div class="t-main">' + S.fmtDate(r.date) + '</div><div class="t-sub">' + esc(r.time) + ' WIB</div></td>' +
          '<td>' + esc(S.customerName(r.customerId)) + '</td><td>' + esc(S.vehicleLabel(r.vehicleId)) + '</td>' +
          '<td><div class="t-sub">' + esc((r.serviceIds || []).map((id) => (S.serviceById(id) || {}).name).filter(Boolean).join(", ") || "-") + '</div></td>' +
          '<td>' + A.statusBadge(r.status) + '</td></tr>').join("") + '</tbody></table></div>';
      out.stats = [
        ["Total Reservasi", list.length, "calendar", ""],
        ["Menunggu", list.filter((r) => r.status === "Menunggu Konfirmasi").length, "clock", "amber"],
        ["Selesai", list.filter((r) => r.status === "Selesai").length, "check", "green"]
      ];
      return out;
    }

    if (tab === "service") {
      const list = d.serviceHistory.filter((h) => inRange(h.date)).sort((a, b) => b.date.localeCompare(a.date));
      out.headers = ["Tanggal", "Pelanggan", "Kendaraan", "Keluhan", "Pekerjaan", "Mekanik", "Odometer"];
      out.rows = list.map((h) => [h.date, S.customerName(h.customerId), S.vehicleLabel(h.vehicleId), h.complaint, h.work, h.mechanic, h.odometer]);
      out.html = '<div class="table-wrap"><table class="tbl"><thead><tr><th>Tanggal</th><th>Kendaraan</th><th>Keluhan / Pekerjaan</th><th>Mekanik</th><th class="num">Odometer</th></tr></thead><tbody>' +
        list.map((h) => '<tr><td>' + S.fmtDate(h.date) + '</td><td><div class="t-main">' + esc(S.vehicleLabel(h.vehicleId)) + '</div><div class="t-sub">' + esc(S.customerName(h.customerId)) + '</div></td>' +
          '<td><div class="t-main">' + esc(h.work) + '</div><div class="t-sub">Keluhan: ' + esc(h.complaint || "-") + '</div></td>' +
          '<td>' + esc(h.mechanic) + '</td><td class="num">' + S.fmtNumber(h.odometer) + ' km</td></tr>').join("") + '</tbody></table></div>';
      out.stats = [
        ["Total Pekerjaan", list.length, "wrench", ""],
        ["Kendaraan Ditangani", new Set(list.map((h) => h.vehicleId)).size, "car", "violet"],
        ["Pelanggan Dilayani", new Set(list.map((h) => h.customerId)).size, "users", "green"]
      ];
      return out;
    }

    if (tab === "transactions") {
      let list = d.transactions.filter((t) => inRange(t.date));
      if (f.status) list = list.filter((t) => S.txStatus(t) === f.status);
      list.sort((a, b) => b.date.localeCompare(a.date));
      out.headers = ["Invoice", "Tanggal", "Pelanggan", "Kendaraan", "Total", "Dibayar", "Sisa", "Status"];
      out.rows = list.map((t) => [t.number, t.date, S.customerName(t.customerId), S.vehicleLabel(t.vehicleId), S.txTotal(t), S.txPaid(t), Math.max(0, S.txTotal(t) - S.txPaid(t)), S.txStatus(t)]);
      out.html = '<div class="table-wrap"><table class="tbl"><thead><tr><th>Invoice</th><th>Pelanggan</th><th class="num">Total</th><th class="num">Dibayar</th><th class="num">Sisa</th><th>Status</th></tr></thead><tbody>' +
        list.map((t) => '<tr><td><div class="t-main">' + esc(t.number) + '</div><div class="t-sub">' + S.fmtDate(t.date) + '</div></td>' +
          '<td><div class="t-main">' + esc(S.customerName(t.customerId)) + '</div><div class="t-sub">' + esc(S.vehicleLabel(t.vehicleId)) + '</div></td>' +
          '<td class="num">' + money(S.txTotal(t)) + '</td><td class="num text-green">' + money(S.txPaid(t)) + '</td>' +
          '<td class="num ' + (S.txTotal(t) - S.txPaid(t) > 0 ? "text-red" : "") + '">' + money(Math.max(0, S.txTotal(t) - S.txPaid(t))) + '</td>' +
          '<td>' + A.payBadge(S.txStatus(t)) + '</td></tr>').join("") + '</tbody></table></div>';
      const active = list.filter((t) => !t.cancelled);
      out.stats = [
        ["Total Tagihan", money(active.reduce((s, t) => s + S.txTotal(t), 0)), "receipt", ""],
        ["Diterima", money(active.reduce((s, t) => s + S.txPaid(t), 0)), "wallet", "green"],
        ["Belum Lunas", active.filter((t) => S.txStatus(t) !== "Lunas").length, "clock", "red"]
      ];
      return out;
    }

    if (tab === "performance") {
      const months = monthList(f.from, f.to, 24);
      const mp = monthlyPerf(months);
      const totals = perfOfRange(f.from, f.to);
      let prevText = "—";
      if (f.from && f.to) {
        const days = diffDays(f.from, f.to) + 1;
        const prevTo = addDays(f.from, -1);
        const prevFrom = addDays(prevTo, -(days - 1));
        prevText = growthText(totals.omset, perfOfRange(prevFrom, prevTo).omset);
      }
      out.headers = ["Bulan", "Omset", "Pengeluaran", "Laba/Rugi", "Unit Kendaraan", "Transaksi"];
      out.rows = mp.map((m) => [m.label, m.omset, m.expense, m.profit, m.units, m.txCount]);
      out.html = '<div class="chart-wrap" style="padding:10px 16px 0"><canvas id="perfChart" height="260"></canvas></div>' +
        '<div class="legend" style="padding:0 16px 12px"><span><i style="background:#277F53"></i>Omset</span><span><i style="background:#f59e0b"></i>Pengeluaran</span></div>' +
        '<div class="table-wrap"><table class="tbl"><thead><tr><th>Bulan</th><th class="num">Omset</th><th class="num">Pengeluaran</th><th class="num">Laba/Rugi</th><th class="num">Unit Kendaraan</th><th class="num">Transaksi</th></tr></thead><tbody>' +
        mp.map((m) => '<tr><td class="t-main">' + esc(m.label) + '</td>' +
          '<td class="num strong text-green">' + money(m.omset) + '</td>' +
          '<td class="num text-red">' + money(m.expense) + '</td>' +
          '<td class="num ' + (m.profit >= 0 ? "text-green" : "text-red") + '">' + money(m.profit) + '</td>' +
          '<td class="num"><span class="badge badge-violet">' + m.units + ' unit</span></td>' +
          '<td class="num">' + m.txCount + '</td></tr>').join("") +
        '</tbody><tfoot><tr><td class="text-right strong">Total</td><td class="num strong text-green">' + money(totals.omset) + '</td>' +
        '<td class="num strong text-red">' + money(totals.expense) + '</td>' +
        '<td class="num strong ' + (totals.omset - totals.expense >= 0 ? "text-green" : "text-red") + '">' + money(totals.omset - totals.expense) + '</td>' +
        '<td class="num strong">' + totals.units + ' unit</td><td class="num strong">' + totals.txCount + '</td></tr></tfoot></table></div>';
      out.stats = [
        ["Omset Periode", money(totals.omset), "wallet", "green"],
        ["Unit Kendaraan Masuk", totals.units + " unit", "car", "violet"],
        ["Laba / Rugi", money(totals.omset - totals.expense), "chart", totals.omset - totals.expense >= 0 ? "green" : "red"]
      ];
      out.perfNote = prevText + " vs periode sebelumnya";
      return out;
    }

    let flist = d.financial.filter((x) => inRange(x.date));
    if (f.status) flist = flist.filter((x) => x.type === (f.status === "income" ? "income" : "expense"));
    flist.sort((a, b) => b.date.localeCompare(a.date));
    const income = flist.filter((x) => x.type === "income").reduce((s, x) => s + Number(x.amount), 0);
    const expense = flist.filter((x) => x.type === "expense").reduce((s, x) => s + Number(x.amount), 0);
    out.headers = ["Tanggal", "Jenis", "Kategori", "Keterangan", "Nominal"];
    out.rows = flist.map((x) => [x.date, x.type === "income" ? "Pemasukan" : "Pengeluaran", x.category, x.note, x.amount]);
    out.rows.push(["", "", "", "Total Pemasukan", income]);
    out.rows.push(["", "", "", "Total Pengeluaran", expense]);
    out.rows.push(["", "", "", "Laba/Rugi", income - expense]);
    out.html = '<div class="table-wrap"><table class="tbl"><thead><tr><th>Tanggal</th><th>Jenis</th><th>Kategori / Keterangan</th><th class="num">Nominal</th></tr></thead><tbody>' +
      flist.map((x) => '<tr><td>' + S.fmtDate(x.date) + '</td><td>' + (x.type === "income" ? '<span class="badge badge-green">Pemasukan</span>' : '<span class="badge badge-red">Pengeluaran</span>') + '</td>' +
        '<td><div class="t-main">' + esc(x.category) + '</div><div class="t-sub">' + esc(x.note) + '</div></td>' +
        '<td class="num strong ' + (x.type === "income" ? "text-green" : "text-red") + '">' + (x.type === "income" ? "+" : "-") + money(x.amount) + '</td></tr>').join("") +
      '</tbody><tfoot><tr><td colspan="3" class="text-right strong">Total Pemasukan</td><td class="num strong text-green">' + money(income) + '</td></tr>' +
      '<tr><td colspan="3" class="text-right strong">Total Pengeluaran</td><td class="num strong text-red">' + money(expense) + '</td></tr>' +
      '<tr><td colspan="3" class="text-right strong">Laba / Rugi</td><td class="num strong">' + money(income - expense) + '</td></tr></tfoot></table></div>';
    out.stats = [
      ["Pemasukan", money(income), "wallet", "green"],
      ["Pengeluaran", money(expense), "receipt", "red"],
      ["Laba / Rugi", money(income - expense), "chart", income - expense >= 0 ? "green" : "red"]
    ];
    return out;
  }

  A.views.reports = function (user) {
    const f = A.filters.reports;
    if (!f.from && !f.to) {
      const now = new Date();
      f.from = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-01";
      f.to = S.todayISO();
    }
    const allowed = Object.keys(TABS).filter((k) => TABS[k].roles.includes(user.role));
    if (!allowed.includes(f.tab)) f.tab = allowed[0];
    const rep = buildReport(f.tab);
    if (f.tab === "performance") {
      const months = monthList(f.from, f.to, 24);
      const mp = monthlyPerf(months);
      A.onRender(function () {
        A.drawBars("perfChart", mp.map((m) => m.label), [
          { name: "Omset", color: "#277F53", data: mp.map((m) => m.omset) },
          { name: "Pengeluaran", color: "#f59e0b", data: mp.map((m) => m.expense) }
        ]);
      });
    }
    const showStatus = f.tab === "reservations" || f.tab === "transactions" || f.tab === "finance";

    return A.pageHead("Laporan", "Rekap operasional dan keuangan berdasarkan periode.", "") +
      '<div class="tabs">' + allowed.map((k) =>
        '<button class="' + (f.tab === k ? "active" : "") + '" onclick="App.reportTab(\'' + k + '\')">' + TABS[k].label + '</button>'
      ).join("") + '</div>' +
      '<div class="stats" style="grid-template-columns:repeat(3,1fr)">' +
      rep.stats.map((s) => A.stat(s[0], s[1], s[2], s[3], "")).join("") +
      '</div>' +
      '<div class="card"><div class="card-head"><div><h3>Laporan ' + TABS[f.tab].label + '</h3><p>Periode ' + fmtRange() + '</p></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button class="btn btn-sm" onclick="App.exportReport(\'' + f.tab + '\')">' + icon("download", 14) + 'Ekspor CSV</button>' +
      '<button class="btn btn-sm" onclick="window.print()">' + icon("printer", 14) + 'Cetak</button>' +
      '</div></div>' +
      '<div class="card-body"><div class="toolbar">' +
      '<span class="t-sub">Dari</span><input type="date" value="' + esc(f.from) + '" onchange="App.setFilter(\'reports\',\'from\',this.value)" />' +
      '<span class="t-sub">Sampai</span><input type="date" value="' + esc(f.to) + '" onchange="App.setFilter(\'reports\',\'to\',this.value)" />' +
      (showStatus ? '<select onchange="App.setFilter(\'reports\',\'status\',this.value)"><option value="">Semua status</option>' +
        (f.tab === "finance"
          ? '<option value="income"' + (f.status === "income" ? " selected" : "") + '>Pemasukan</option><option value="expense"' + (f.status === "expense" ? " selected" : "") + '>Pengeluaran</option>'
          : (f.tab === "reservations" ? S.RES_STATUS : ["Lunas", "Belum Lunas", "Dibatalkan"]).map((s) => '<option value="' + s + '"' + (f.status === s ? " selected" : "") + '>' + s + '</option>').join("")) +
        '</select>' : "") +
      '<button class="btn btn-sm" onclick="App.resetFilters(\'reports\')">Reset</button>' +
      '<div class="spacer"></div><span class="t-sub">' + rep.rows.length + ' baris data</span>' +
      '</div></div>' +
      (rep.rows.length ? rep.html : A.empty("Tidak ada data pada periode ini", "Ubah rentang tanggal atau filter status.", "chart")) +
      '</div>';
  };

  A.exportReport = function (tab) {
    const rep = buildReport(tab);
    const rows = [rep.headers].concat(rep.rows);
    A.exportCSV("laporan-" + tab + "-" + S.todayISO() + ".csv", rows);
    A.toast("Laporan diekspor ke CSV.", "success");
  };
})();
