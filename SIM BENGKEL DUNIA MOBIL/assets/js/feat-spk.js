/* ============================================================
   CRM Bengkel - Surat Perintah Kerja (SPK)
   ============================================================ */
(function () {
  "use strict";
  const S = window.Store;
  const A = window.App;
  const esc = A.esc, icon = A.icon;

  const SPK_STATUS = ["Draft", "Menunggu Persetujuan", "Disetujui", "Ditolak", "Dikerjakan", "Selesai"];

  function spkBadgeClass(status) {
    return {
      "Draft": "badge-gray",
      "Menunggu Persetujuan": "badge-amber",
      "Disetujui": "badge-blue",
      "Ditolak": "badge-red",
      "Dikerjakan": "badge-violet",
      "Selesai": "badge-green"
    }[status] || "badge-gray";
  }

  function spkBadge(status) {
    return A.badge(status, spkBadgeClass(status));
  }

  function waLinkTo(phone, text) {
    let digits = String(phone || "").replace(/\D/g, "");
    if (!digits) return "";
    if (digits.indexOf("62") === 0) { /* sudah 62 */ }
    else if (digits.indexOf("0") === 0) digits = "62" + digits.slice(1);
    else if (digits.indexOf("8") === 0) digits = "62" + digits;
    return "https://wa.me/" + digits + "?text=" + encodeURIComponent(text || "");
  }

  function spkMessage(spk) {
    const c = S.customerById(spk.customerId) || {};
    const v = S.vehicleById(spk.vehicleId) || {};
    const items = spk.items || [];
    let msg = "Halo " + (c.name || "Pelanggan") + ",\n" +
      "Berikut Surat Perintah Kerja (SPK) untuk kendaraan " + (v.plate || "-") + " (" + (v.brand || "") + " " + (v.model || "") + "):\n\n" +
      "*" + spk.number + "*\n";
    if (spk.diagnosis) msg += "Diagnosis: " + spk.diagnosis + "\n";
    if (spk.findings) msg += "Temuan tambahan: " + spk.findings + "\n";
    if (items.length) {
      msg += "\nRincian pekerjaan:\n" + items.map((i) =>
        "- " + i.name + " x" + i.qty + " = " + S.fmtIDR(Number(i.qty) * Number(i.price))
      ).join("\n") + "\n";
    }
    msg += "\nEstimasi total: *" + S.fmtIDR(S.spkTotal(spk)) + "*\n\n";
    msg += "Mohon konfirmasi persetujuan perbaikan. Terima kasih.";
    return msg;
  }

  /* ---------------- Item rows ---------------- */
  function spkItemRow(item) {
    item = item || { type: "Jasa", name: "", qty: 1, price: 0 };
    const type = item.type === "Sparepart" ? "Sparepart" : "Jasa";
    return '<div class="spk-item-row" style="display:grid;grid-template-columns:100px 1fr 64px 110px 100px 32px;gap:8px;align-items:center;margin-bottom:8px">' +
      '<select class="spk-item-type">' +
      '<option value="Jasa"' + (type === "Jasa" ? " selected" : "") + '>Jasa</option>' +
      '<option value="Sparepart"' + (type === "Sparepart" ? " selected" : "") + '>Sparepart</option>' +
      '</select>' +
      '<input type="text" class="spk-item-name" placeholder="Nama jasa / sparepart" value="' + esc(item.name || "") + '" />' +
      '<input type="number" class="spk-item-qty" min="1" step="1" value="' + esc(item.qty || 1) + '" oninput="App.spkRecalc()" />' +
      '<input type="number" class="spk-item-price" min="0" step="1000" value="' + esc(item.price || 0) + '" oninput="App.spkRecalc()" />' +
      '<span class="spk-item-line" style="text-align:right;font-variant-numeric:tabular-nums">' + S.fmtIDR((Number(item.qty) || 0) * (Number(item.price) || 0)) + '</span>' +
      '<button type="button" class="icon-btn danger" title="Hapus item" onclick="this.parentElement.remove();App.spkRecalc()">' + icon("trash", 13) + '</button>' +
      '</div>';
  }

  A.spkAddItem = function (type) {
    const wrap = document.getElementById("spkItems");
    if (!wrap) return;
    wrap.insertAdjacentHTML("beforeend", spkItemRow({ type: type || "Jasa", name: "", qty: 1, price: 0 }));
    A.spkRecalc();
  };

  A.spkRecalc = function () {
    let total = 0;
    Array.from(document.querySelectorAll("#spkItems .spk-item-row")).forEach((row) => {
      const qty = Number((row.querySelector(".spk-item-qty") || {}).value) || 0;
      const price = Number((row.querySelector(".spk-item-price") || {}).value) || 0;
      const amount = qty * price;
      total += amount;
      const line = row.querySelector(".spk-item-line");
      if (line) line.textContent = S.fmtIDR(amount);
    });
    const el = document.getElementById("spkTotal");
    if (el) el.textContent = S.fmtIDR(total);
  };

  function readSpkItems() {
    return Array.from(document.querySelectorAll("#spkItems .spk-item-row")).map((row) => ({
      type: (row.querySelector(".spk-item-type") || {}).value || "Jasa",
      name: String((row.querySelector(".spk-item-name") || {}).value || "").trim(),
      qty: Number((row.querySelector(".spk-item-qty") || {}).value) || 0,
      price: Number((row.querySelector(".spk-item-price") || {}).value) || 0
    })).filter((i) => i.name && i.qty > 0);
  }

  /* ---------------- Create / Edit ---------------- */
  A.openSpkCreate = function (reservationId, spkId) {
    const d = S.get();
    const spk = spkId ? (d.spk || []).find((s) => s.id === spkId) : null;
    const r = d.reservations.find((x) => x.id === (spk ? spk.reservationId : reservationId));
    if (!r) { A.toast("Reservasi tidak ditemukan.", "error"); return; }
    if (!spk) {
      const existing = S.spkOfReservation(r.id);
      if (existing) {
        A.toast("Reservasi ini sudah memiliki SPK.", "info");
        A.openSpkDetail(existing.id);
        return;
      }
    }

    let items;
    if (spk && spk.items && spk.items.length) {
      items = spk.items;
    } else {
      items = (r.serviceIds || []).map((id) => S.serviceById(id)).filter(Boolean)
        .map((s) => ({ type: "Jasa", name: s.name, qty: 1, price: Number(s.price) || 0 }));
      if (!items.length) items = [{ type: "Jasa", name: "", qty: 1, price: 0 }];
    }

    const body = '<form id="modalForm">' +
      '<div class="inv-note" style="margin:0 0 14px">Reservasi <b>' + esc(r.code) + '</b> · ' + esc(S.customerName(r.customerId)) + ' · ' + esc(S.vehicleLabel(r.vehicleId)) + '</div>' +
      '<div class="field full"><label>Keluhan pelanggan</label><input type="text" readonly value="' + esc(r.complaint || "-") + '" style="background:#f1f5f9;color:#475569" /></div>' +
      '<div class="form-grid">' +
      '<div class="field"><label>Mekanik</label><input type="text" name="mechanic" value="' + esc(spk ? (spk.mechanicName || "") : "") + '" placeholder="Nama mekanik" /></div>' +
      '<div class="field"><label>Diagnosis kerusakan *</label><input type="text" name="diagnosis" required value="' + esc(spk ? (spk.diagnosis || "") : "") + '" placeholder="Hasil pemeriksaan mekanik" /></div>' +
      '</div>' +
      '<div class="field"><label>Temuan tambahan</label><textarea name="findings" placeholder="Kerusakan / pekerjaan tambahan yang ditemukan">' + esc(spk ? (spk.findings || "") : "") + '</textarea></div>' +
      '<div class="section-title">Rincian Pekerjaan &amp; Biaya</div>' +
      '<div style="display:grid;grid-template-columns:100px 1fr 64px 110px 100px 32px;gap:8px;font-size:11.5px;color:#64748b;margin-bottom:6px">' +
      '<span>Jenis</span><span>Nama</span><span>Qty</span><span>Harga</span><span style="text-align:right">Jumlah</span><span></span></div>' +
      '<div id="spkItems">' + items.map(spkItemRow).join("") + '</div>' +
      '<div style="display:flex;gap:8px;margin-top:8px">' +
      '<button type="button" class="btn btn-soft btn-sm" onclick="App.spkAddItem(\'Jasa\')">' + icon("plus", 13) + 'Jasa</button>' +
      '<button type="button" class="btn btn-soft btn-sm" onclick="App.spkAddItem(\'Sparepart\')">' + icon("plus", 13) + 'Sparepart</button>' +
      '</div>' +
      '<div class="tx-sum-row" style="margin-top:12px"><span>Estimasi total</span><b id="spkTotal">Rp 0</b></div>' +
      '<div class="field" style="margin-top:14px"><label>Catatan</label><textarea name="notes" placeholder="Catatan tambahan (opsional)">' + esc(spk ? (spk.notes || "") : "") + '</textarea></div>' +
      '</form>';

    A.modal({
      title: spk ? "Edit SPK" : "Buat SPK",
      subtitle: r.code + " · " + S.customerName(r.customerId),
      wide: true,
      submitLabel: spk ? "Simpan Perubahan" : "Simpan Draft SPK",
      body: body,
      onSubmit: function (fd) {
        const diagnosis = String(fd.get("diagnosis") || "").trim();
        const mechanicName = String(fd.get("mechanic") || "").trim();
        const findings = String(fd.get("findings") || "").trim();
        const notes = String(fd.get("notes") || "").trim();
        const list = readSpkItems();
        if (!diagnosis) { A.toast("Diagnosis wajib diisi.", "error"); return; }
        if (!list.length) { A.toast("Tambahkan minimal satu item pekerjaan.", "error"); return; }
        const total = S.spkTotal({ items: list });

        if (spk) {
          Object.assign(spk, { mechanicName: mechanicName, diagnosis: diagnosis, findings: findings, notes: notes, items: list, total: total });
          spk.history = spk.history || [];
          spk.history.push({ at: S.nowISO(), status: spk.status, note: "SPK diperbarui.", by: A.user.name });
          S.save();
          S.log("SPK", "Memperbarui SPK " + spk.number + ".", A.user);
          A.closeModal();
          A.toast("SPK diperbarui.", "success");
          A.refresh();
          setTimeout(() => A.openSpkDetail(spk.id), 200);
        } else {
          const number = S.nextSpkNumber(S.todayISO());
          const rec = {
            id: S.uid("spk"), number: number, reservationId: r.id, customerId: r.customerId, vehicleId: r.vehicleId,
            mechanicName: mechanicName, diagnosis: diagnosis, findings: findings, notes: notes,
            items: list, total: total, status: "Draft", rejectOutcome: "",
            createdAt: S.nowISO(), createdBy: A.user.id,
            history: [{ at: S.nowISO(), status: "Draft", note: "SPK dibuat.", by: A.user.name }]
          };
          d.spk = d.spk || [];
          d.spk.push(rec);
          S.save();
          S.log("SPK", "Membuat SPK " + number + " untuk reservasi " + r.code + ".", A.user);
          A.closeModal();
          A.toast("SPK " + number + " dibuat (Draft).", "success");
          A.refresh();
          setTimeout(() => A.openSpkDetail(rec.id), 200);
        }
      }
    });
    setTimeout(() => { try { A.spkRecalc(); } catch (e) { } }, 60);
  };

  /* ---------------- Pick reservation ---------------- */
  A.openSpkPick = function () {
    const d = S.get();
    const cand = d.reservations.filter((r) => r.status === "Dikonfirmasi" && !(d.spk || []).some((s) => s.reservationId === r.id))
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    if (!cand.length) { A.toast("Tidak ada reservasi terkonfirmasi yang belum punya SPK.", "info"); return; }
    A.modal({
      title: "Buat SPK",
      subtitle: "Pilih reservasi terkonfirmasi",
      submitLabel: "Lanjut",
      body: '<form id="modalForm"><div class="field"><label>Reservasi *</label>' +
        '<select name="reservationId" required><option value="">Pilih reservasi</option>' +
        cand.map((r) => '<option value="' + r.id + '">' + esc(r.code + " · " + S.customerName(r.customerId) + " · " + S.vehicleLabel(r.vehicleId)) + '</option>').join("") +
        '</select></div></form>',
      onSubmit: function (fd) {
        const rid = String(fd.get("reservationId") || "");
        if (!rid) { A.toast("Pilih reservasi terlebih dahulu.", "error"); return; }
        A.closeModal();
        setTimeout(() => A.openSpkCreate(rid), 150);
      }
    });
  };

  /* ---------------- Detail ---------------- */
  A.openSpkDetail = function (id) {
    const d = S.get();
    const spk = (d.spk || []).find((s) => s.id === id);
    if (!spk) return;
    const r = d.reservations.find((x) => x.id === spk.reservationId);
    const c = S.customerById(spk.customerId) || {};
    const v = S.vehicleById(spk.vehicleId);
    const items = spk.items || [];
    const rows = items.length ? items.map((i) =>
      '<tr><td>' + esc(i.type) + '</td><td class="t-main">' + esc(i.name) + '</td>' +
      '<td class="num">' + i.qty + '</td><td class="num">' + S.fmtIDR(i.price) + '</td>' +
      '<td class="num">' + S.fmtIDR(Number(i.qty) * Number(i.price)) + '</td></tr>'
    ).join("") : '<tr><td colspan="5" class="text-muted">Belum ada item.</td></tr>';
    const hist = (spk.history || []).slice().reverse();

    let actions = "";
    if (spk.status === "Draft") {
      actions += '<button class="btn" onclick="App.openSpkCreate(null,\'' + spk.id + '\')">Edit</button>';
      actions += '<button class="btn btn-primary" onclick="App.spkAction(\'' + spk.id + '\',\'ajukan\')">Ajukan ke Pelanggan</button>';
    } else if (spk.status === "Menunggu Persetujuan") {
      actions += '<button class="btn btn-success" onclick="App.spkAction(\'' + spk.id + '\',\'approve\')">Pelanggan Setuju</button>';
      actions += '<button class="btn btn-danger" onclick="App.spkAction(\'' + spk.id + '\',\'reject\')">Pelanggan Tolak</button>';
    } else if (spk.status === "Disetujui") {
      actions += '<button class="btn btn-primary" onclick="App.spkAction(\'' + spk.id + '\',\'start\')">Mulai Kerjakan</button>';
    } else if (spk.status === "Dikerjakan") {
      actions += '<button class="btn btn-success" onclick="App.spkAction(\'' + spk.id + '\',\'complete\')">Tandai Selesai</button>';
    } else if (spk.status === "Selesai") {
      const inv = d.transactions.find((t) => t.reservationId === spk.reservationId || t.spkId === spk.id);
      if (inv) actions += '<button class="btn" onclick="App.openTxDetail(\'' + inv.id + '\')">Lihat Invoice</button>';
      else actions += '<button class="btn btn-success" onclick="App.spkCreateInvoice(\'' + spk.id + '\')">Buat Invoice</button>';
    }
    if (c.phone) actions += '<button class="btn btn-wa" onclick="App.spkAction(\'' + spk.id + '\',\'wa\')">' + icon("whatsapp", 14) + 'Kirim WA</button>';

    const body = '<div class="info-grid" style="margin-bottom:16px">' +
      '<div class="info-item"><span>Reservasi</span><b>' + esc(r ? r.code : "-") + '</b></div>' +
      '<div class="info-item"><span>Status</span><b>' + spkBadge(spk.status) + '</b></div>' +
      '<div class="info-item"><span>Pelanggan</span><b>' + esc(c.name || "-") + '</b></div>' +
      '<div class="info-item"><span>Kendaraan</span><b>' + esc(v ? (v.brand + " " + v.model + " · " + v.plate) : "-") + '</b></div>' +
      '<div class="info-item"><span>Mekanik</span><b>' + esc(spk.mechanicName || "-") + '</b></div>' +
      '<div class="info-item"><span>Dibuat</span><b>' + S.fmtDateTime(spk.createdAt) + '</b></div>' +
      '<div class="info-item" style="grid-column:1/-1"><span>Keluhan</span><b>' + esc(r ? (r.complaint || "-") : "-") + '</b></div>' +
      '<div class="info-item" style="grid-column:1/-1"><span>Diagnosis</span><b>' + esc(spk.diagnosis || "-") + '</b></div>' +
      (spk.findings ? '<div class="info-item" style="grid-column:1/-1"><span>Temuan tambahan</span><b>' + esc(spk.findings) + '</b></div>' : "") +
      (spk.notes ? '<div class="info-item" style="grid-column:1/-1"><span>Catatan</span><b>' + esc(spk.notes) + '</b></div>' : "") +
      '</div>' +
      '<div class="section-title">Rincian Pekerjaan</div>' +
      '<div class="table-wrap"><table class="tbl" style="min-width:520px"><thead><tr><th>Jenis</th><th>Item</th><th class="num">Qty</th><th class="num">Harga</th><th class="num">Jumlah</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="tx-sum-row" style="margin-top:12px"><span>Estimasi total</span><b>' + S.fmtIDR(S.spkTotal(spk)) + '</b></div>' +
      '<div class="divider"></div><div class="section-title">Riwayat SPK</div>' +
      '<div class="list">' + hist.map((h) =>
        '<div class="list-item"><div class="li-main"><b>' + esc(h.status) + '</b><span>' + esc(h.note || "-") + '</span></div>' +
        '<div class="li-right"><b style="font-size:11px">' + S.fmtDateTime(h.at) + '</b><span>' + esc(h.by) + '</span></div></div>'
      ).join("") + '</div>' +
      (actions ? '<div class="divider"></div><div style="display:flex;gap:8px;flex-wrap:wrap">' + actions + '</div>' : "");

    A.modal({ title: "SPK " + spk.number, subtitle: "Surat Perintah Kerja", wide: true, body: body, submitLabel: null });
  };

  /* ---------------- Actions ---------------- */
  A.spkAction = function (id, action) {
    const d = S.get();
    const spk = (d.spk || []).find((s) => s.id === id);
    if (!spk) return;
    const r = d.reservations.find((x) => x.id === spk.reservationId);
    const reopen = function (msg) {
      A.closeModal();
      if (msg) A.toast(msg, "success");
      A.refresh();
      setTimeout(() => A.openSpkDetail(id), 200);
    };

    if (action === "ajukan") {
      spk.status = "Menunggu Persetujuan";
      S.save();
      S.log("SPK", "Mengajukan SPK " + spk.number + ".", A.user);
      reopen(null);
    } else if (action === "approve") {
      spk.status = "Disetujui";
      spk.approvedAt = S.nowISO();
      spk.history = spk.history || [];
      spk.history.push({ at: S.nowISO(), status: spk.status, note: "Pelanggan menyetujui perbaikan.", by: A.user.name });
      if (r) S.setReservationStatus(r.id, "Sedang Dilayani", "SPK " + spk.number + " disetujui pelanggan.", A.user);
      S.save();
      S.log("SPK", "SPK " + spk.number + " disetujui. Reservasi mulai dilayani.", A.user);
      reopen("SPK disetujui. Status reservasi menjadi Sedang Dilayani.");
    } else if (action === "start") {
      spk.status = "Dikerjakan";
      spk.history = spk.history || [];
      spk.history.push({ at: S.nowISO(), status: spk.status, note: "Pengerjaan dimulai.", by: A.user.name });
      S.save();
      S.log("SPK", "Pengerjaan SPK " + spk.number + " dimulai.", A.user);
      reopen("SPK mulai dikerjakan.");
    } else if (action === "complete") {
      spk.status = "Selesai";
      spk.history = spk.history || [];
      spk.history.push({ at: S.nowISO(), status: spk.status, note: "Pekerjaan selesai.", by: A.user.name });
      if (r) S.setReservationStatus(r.id, "Selesai", "SPK " + spk.number + " selesai dikerjakan.", A.user);
      S.save();
      S.log("SPK", "SPK " + spk.number + " selesai.", A.user);
      reopen("SPK ditandai selesai.");
    } else if (action === "reject") {
      A.modal({
        title: "Pelanggan Tolak SPK",
        subtitle: spk.number,
        danger: true,
        submitLabel: "Tolak SPK",
        body: '<form id="modalForm">' +
          '<div class="field"><label>Hasil untuk reservasi *</label><select name="outcome">' +
          '<option value="Dikonfirmasi">Tetap lanjut (Dikonfirmasi)</option>' +
          '<option value="Dibatalkan">Batalkan reservasi</option>' +
          '</select><span class="hint">Pilih sesuai keputusan pelanggan.</span></div>' +
          '<div class="field"><label>Alasan penolakan *</label><textarea name="reason" required placeholder="Alasan pelanggan menolak perbaikan tambahan..."></textarea></div>' +
          '</form>',
        onSubmit: function (fd) {
          const outcome = String(fd.get("outcome") || "Dikonfirmasi");
          const reason = String(fd.get("reason") || "").trim();
          spk.status = "Ditolak";
          spk.rejectOutcome = outcome;
          spk.history = spk.history || [];
          spk.history.push({ at: S.nowISO(), status: spk.status, note: "Pelanggan menolak. " + reason, by: A.user.name });
          if (r) {
            if (outcome === "Dibatalkan") {
              S.setReservationStatus(r.id, "Dibatalkan", "SPK ditolak: " + reason, A.user);
            } else {
              S.setReservationStatus(r.id, "Dikonfirmasi", "SPK ditolak; lanjut tanpa perbaikan tambahan: " + reason, A.user);
            }
          }
          S.save();
          S.log("SPK", "SPK " + spk.number + " ditolak. Reservasi: " + outcome + ".", A.user);
          A.closeModal();
          A.toast("SPK ditolak.", "success");
          A.refresh();
        }
      });
    } else if (action === "wa") {
      const c = S.customerById(spk.customerId) || {};
      const link = waLinkTo(c.phone, spkMessage(spk));
      if (!link) { A.toast("Nomor telepon pelanggan belum tersedia.", "error"); return; }
      window.open(link, "_blank", "noopener");
    }
  };

  /* ---------------- Auto invoice from SPK ---------------- */
  A.spkCreateInvoice = function (id) {
    const d = S.get();
    const spk = (d.spk || []).find((s) => s.id === id);
    if (!spk) return;
    if (spk.status !== "Selesai") { A.toast("Invoice hanya bisa dibuat saat SPK berstatus Selesai.", "error"); return; }
    const existing = d.transactions.find((t) => t.reservationId === spk.reservationId || t.spkId === spk.id);
    if (existing) {
      A.toast("Invoice untuk SPK ini sudah ada.", "info");
      A.closeModal();
      setTimeout(() => A.openTxDetail(existing.id), 150);
      return;
    }
    const items = spk.items || [];
    if (!items.length) { A.toast("SPK belum memiliki item pekerjaan.", "error"); return; }
    const c = S.customerById(spk.customerId) || {};
    const v = S.vehicleById(spk.vehicleId);
    const r = d.reservations.find((x) => x.id === spk.reservationId);
    const total = S.spkTotal(spk);
    const rows = items.map((i) =>
      '<tr><td class="t-main">' + esc(i.name) + '</td><td>' + esc(i.type) + '</td>' +
      '<td class="num">' + i.qty + '</td><td class="num">' + S.fmtIDR(i.price) + '</td>' +
      '<td class="num">' + S.fmtIDR(Number(i.qty) * Number(i.price)) + '</td></tr>'
    ).join("");

    const body = '<form id="modalForm">' +
      '<div class="info-grid" style="margin-bottom:16px">' +
      '<div class="info-item"><span>SPK</span><b>' + esc(spk.number) + '</b></div>' +
      '<div class="info-item"><span>Reservasi</span><b>' + esc(r ? r.code : "-") + '</b></div>' +
      '<div class="info-item"><span>Pelanggan</span><b>' + esc(c.name || "-") + '</b></div>' +
      '<div class="info-item"><span>Kendaraan</span><b>' + esc(v ? (v.brand + " " + v.model + " · " + v.plate) : "-") + '</b></div>' +
      '</div>' +
      '<div class="table-wrap"><table class="tbl" style="min-width:520px"><thead><tr><th>Item</th><th>Jenis</th><th class="num">Qty</th><th class="num">Harga</th><th class="num">Jumlah</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="tx-sum-row" style="margin-top:12px"><span>Total tagihan</span><b>' + S.fmtIDR(total) + '</b></div>' +
      '<div class="hint" style="margin-top:10px">Invoice akan dibuat otomatis dari SPK ini. Pembayaran dicatat terpisah (status awal Belum Lunas).</div>' +
      '</form>';

    A.modal({
      title: "Buat Invoice dari SPK",
      subtitle: spk.number + " · " + (c.name || "-"),
      wide: true,
      submitLabel: "Buat Invoice",
      body: body,
      onSubmit: function () {
        const date = S.todayISO();
        let number = S.nextInvoiceNumber(date);
        while (d.transactions.some((t) => t.number === number)) {
          const p = number.split("-");
          p[p.length - 1] = String(Number(p[p.length - 1]) + 1).padStart(3, "0");
          number = p.join("-");
        }
        const pad2 = (n) => String(n).padStart(2, "0");
        let jasaNo = 0, partNo = 0;
        const txItems = items.map((i) => {
          let code = i.code || "";
          if (!code) {
            if (i.type === "Sparepart") { partNo++; code = "SPR-" + pad2(partNo); }
            else { jasaNo++; code = "JSA-" + pad2(jasaNo); }
          }
          return { type: i.type, code: code, name: i.name, qty: Number(i.qty) || 0, price: Number(i.price) || 0 };
        });
        const tx = {
          id: S.uid("t"), number: number, customerId: spk.customerId, vehicleId: spk.vehicleId,
          reservationId: spk.reservationId, spkId: spk.id, spkNumber: spk.number,
          date: date, items: txItems, fee: 0, notes: "Dibuat otomatis dari " + spk.number,
          payments: [], cancelled: false, cancelReason: "", createdAt: S.nowISO()
        };
        d.transactions.push(tx);

        if (r && r.status !== "Selesai") {
          r.status = "Selesai";
          r.history = r.history || [];
          r.history.push({ at: S.nowISO(), status: "Selesai", note: "Invoice " + number + " dibuat dari SPK.", by: A.user.name });
        }
        spk.history = spk.history || [];
        spk.history.push({ at: S.nowISO(), status: spk.status, note: "Invoice " + number + " dibuat.", by: A.user.name });

        d.serviceHistory.push({
          id: S.uid("sh"), vehicleId: spk.vehicleId, customerId: spk.customerId, transactionId: tx.id,
          date: date, complaint: (r ? r.complaint : "") || "Servis",
          work: items.map((i) => i.name).join(", ") || "Servis",
          mechanic: spk.mechanicName || "Tim Bengkel", odometer: 0
        });

        S.save();
        S.log("Transaksi", "Membuat invoice " + number + " dari " + spk.number + ".", A.user);
        A.closeModal();
        A.toast("Invoice " + number + " dibuat dari " + spk.number + ".", "success");
        A.refresh();
        setTimeout(() => A.openTxDetail(tx.id), 200);
      }
    });
  };

  /* ---------------- View (list) ---------------- */
  A.views.spk = function (user) {
    const d = S.get();
    const f = A.filters.spk || (A.filters.spk = { status: "" });
    let list = (d.spk || []).slice().sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    if (f.status) list = list.filter((s) => s.status === f.status);

    const rows = list.map((s) => {
      const r = d.reservations.find((x) => x.id === s.reservationId);
      return '<tr>' +
        '<td><div class="t-main">' + esc(s.number) + '</div><div class="t-sub">' + S.fmtDateTime(s.createdAt) + '</div></td>' +
        '<td><div class="t-main">' + esc(r ? r.code : "-") + '</div><div class="t-sub">' + esc(S.customerName(s.customerId)) + ' · ' + esc(S.vehicleLabel(s.vehicleId)) + '</div></td>' +
        '<td>' + esc(s.mechanicName || "-") + '</td>' +
        '<td class="num">' + S.fmtIDR(S.spkTotal(s)) + '</td>' +
        '<td>' + spkBadge(s.status) + '</td>' +
        '<td class="text-right"><button class="btn btn-sm" onclick="App.openSpkDetail(\'' + s.id + '\')">Detail</button></td>' +
        '</tr>';
    }).join("");

    return A.pageHead("Surat Perintah Kerja", "Buat SPK, catat diagnosis mekanik, dan kelola persetujuan pelanggan.",
      '<button class="btn btn-primary" onclick="App.openSpkPick()">' + icon("plus", 15) + 'Buat SPK</button>') +
      '<div class="card"><div class="card-head"><div><h3>Daftar SPK</h3><p>' + list.length + ' SPK ditemukan</p></div></div>' +
      '<div class="card-body"><div class="toolbar">' +
      '<select onchange="App.setFilter(\'spk\',\'status\',this.value)"><option value="">Semua status</option>' +
      SPK_STATUS.map((s) => '<option value="' + s + '"' + (f.status === s ? " selected" : "") + '>' + s + '</option>').join("") +
      '</select>' +
      (f.status ? '<button class="btn btn-sm" onclick="App.setFilter(\'spk\',\'status\',\'\')">Reset</button>' : "") +
      '</div></div>' +
      (list.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>No. SPK</th><th>Reservasi / Pelanggan</th><th>Mekanik</th><th class="num">Estimasi</th><th>Status</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        : A.empty("Belum ada SPK", "Buat SPK dari reservasi yang sudah dikonfirmasi.", "wrench")) +
      '</div>';
  };
})();
