/* ============================================================
   CRM Bengkel — Reservasi & Riwayat Servis
   ============================================================ */
(function () {
  "use strict";
  const S = window.Store;
  const A = window.App;
  const esc = A.esc, icon = A.icon;

  function timeOptions(selected) {
    const d = S.get();
    const open = d.settings.openTime || "08:00";
    const close = d.settings.closeTime || "17:00";
    const out = [];
    let [h, m] = open.split(":").map(Number);
    const [ch, cm] = close.split(":").map(Number);
    while (h < ch || (h === ch && m <= cm)) {
      const t = String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
      out.push('<option value="' + t + '"' + (selected === t ? " selected" : "") + '>' + t + ' WIB</option>');
      m += 30;
      if (m >= 60) { m = 0; h++; }
    }
    return out.join("");
  }

  function serviceChecks(selected) {
    const d = S.get();
    return d.services.filter((s) => s.active).map((s) =>
      '<label class="checkbox-row" style="padding:7px 0;border-bottom:1px solid var(--line-soft)">' +
      '<input type="checkbox" name="serviceIds" value="' + s.id + '"' + (selected.includes(s.id) ? " checked" : "") + ' />' +
      '<span style="flex:1">' + esc(s.name) + '</span><b style="font-size:12px;color:var(--muted)">' + S.fmtIDR(s.price) + '</b></label>'
    ).join("");
  }

  function timeline(r) {
    const steps = ["Menunggu Konfirmasi", "Dikonfirmasi", "Sedang Dilayani", "Selesai"];
    if (["Ditolak", "Dibatalkan"].includes(r.status)) {
      return '<div class="timeline"><div class="tl-item done"><div class="tl-dot">' + icon("x", 11) + '</div><div class="tl-body"><b>' + esc(r.status) + '</b><span>' + esc(r.history[r.history.length - 1].note || "") + '</span></div></div></div>';
    }
    const idx = steps.indexOf(r.status);
    return '<div class="timeline">' + steps.map((st, i) => {
      const cls = i < idx ? "done" : i === idx ? "active" : "";
      return '<div class="tl-item ' + cls + '"><div class="tl-dot">' + (i < idx ? icon("check", 10) : (i + 1)) + '</div>' +
        '<div class="tl-body"><b>' + st + '</b><span>' + (i === idx ? "Status saat ini" : i < idx ? "Selesai" : "Menunggu") + '</span></div></div>';
    }).join("") + '</div>';
  }

  function svcNames(r) {
    return (r.serviceIds || []).map((id) => (S.serviceById(id) || {}).name).filter(Boolean).join(", ") || "-";
  }

  /* ================= VIEW ================= */
  A.views.reservations = function (user) {
    const d = S.get();
    const f = A.filters.reservations;
    const isCustomer = user.role === "customer";
    const me = isCustomer ? S.customerOfUser(user.id) : null;
    let list = d.reservations.slice();
    if (isCustomer) list = me ? list.filter((r) => r.customerId === me.id) : [];
    if (f.status) list = list.filter((r) => r.status === f.status);
    if (f.date) list = list.filter((r) => r.date === f.date);
    if (f.q.trim()) {
      const q = f.q.trim().toLowerCase();
      list = list.filter((r) => (r.code || "").toLowerCase().includes(q) || S.customerName(r.customerId).toLowerCase().includes(q) || S.vehicleLabel(r.vehicleId).toLowerCase().includes(q));
    }
    list.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));

    const rows = list.map((r) => {
      let primary = "";
      if (!isCustomer) {
        if (r.status === "Menunggu Konfirmasi") primary = '<button class="btn btn-sm btn-success" onclick="App.resAction(\'' + r.id + '\',\'confirm\')">Terima</button>';
        else if (r.status === "Dikonfirmasi") primary = '<button class="btn btn-sm btn-soft" onclick="App.resAction(\'' + r.id + '\',\'start\')">Mulai</button>';
        else if (r.status === "Sedang Dilayani") primary = '<button class="btn btn-sm btn-primary" onclick="App.resAction(\'' + r.id + '\',\'complete\')">Selesai</button>';
        else if (r.status === "Selesai" && !d.transactions.some((t) => t.reservationId === r.id)) primary = '<button class="btn btn-sm btn-soft" onclick="App.openTxModal(\'' + r.id + '\')">Invoice</button>';
      } else if (["Menunggu Konfirmasi", "Dikonfirmasi"].includes(r.status)) {
        primary = '<button class="btn btn-sm" onclick="App.resAction(\'' + r.id + '\',\'cancel\')">Batalkan</button>';
      }

      let spkBtn = "";
      if (!isCustomer && ["Dikonfirmasi", "Sedang Dilayani"].includes(r.status)) {
        const spkRec = S.spkOfReservation(r.id);
        if (spkRec) spkBtn = '<button class="btn btn-sm" onclick="App.openSpkDetail(\'' + spkRec.id + '\')">Lihat SPK</button>';
        else if (r.status === "Dikonfirmasi") spkBtn = '<button class="btn btn-sm btn-soft" onclick="App.openSpkCreate(\'' + r.id + '\')">Buat SPK</button>';
      }

      return '<tr>' +
        '<td><div class="t-main">' + esc(r.code) + '</div><div class="t-sub">' + S.fmtDateTime(r.createdAt) + '</div></td>' +
        (isCustomer ? "" : '<td><div class="t-main">' + esc(S.customerName(r.customerId)) + '</div><div class="t-sub">' + esc((S.customerById(r.customerId) || {}).phone || "") + '</div></td>') +
        '<td><div class="t-main">' + esc(S.vehicleLabel(r.vehicleId)) + '</div><div class="t-sub">' + esc(isCustomer ? (r.complaint || "-") : svcNames(r)) + '</div></td>' +
        '<td><div class="t-main">' + S.fmtDate(r.date) + '</div><div class="t-sub">' + esc(r.time) + ' WIB</div></td>' +
        '<td>' + A.statusBadge(r.status) + '</td>' +
        '<td><div class="row-actions">' + primary + spkBtn +
        '<button class="btn btn-sm" onclick="App.openReservationDetail(\'' + r.id + '\')">Detail</button></div></td></tr>';
    }).join('');

    return A.pageHead(isCustomer ? "Reservasi Saya" : "Reservasi",
      isCustomer ? "Buat dan pantau status reservasi servis Anda." : "Proses permintaan reservasi dan perbarui status servis.",
      '<button class="btn btn-primary" onclick="App.openReservationCreate()">' + icon("plus", 15) + (isCustomer ? "Buat Reservasi" : "Input Reservasi") + '</button>') +
      '<div class="card"><div class="card-head"><div><h3>' + (isCustomer ? "Daftar Reservasi" : "Semua Reservasi") + '</h3><p>' + list.length + ' reservasi ditemukan</p></div></div>' +
      '<div class="card-body"><div class="toolbar">' +
      '<div class="search">' + icon("search", 15) + '<input type="search" value="' + esc(f.q) + '" placeholder="Cari kode, pelanggan, kendaraan..." onchange="App.setFilter(\'reservations\',\'q\',this.value)" onkeydown="if(event.key===\'Enter\'){this.blur()}" /></div>' +
      '<select onchange="App.setFilter(\'reservations\',\'status\',this.value)"><option value="">Semua status</option>' +
      S.RES_STATUS.map((s) => '<option value="' + s + '"' + (f.status === s ? " selected" : "") + '>' + s + '</option>').join("") + '</select>' +
      '<input type="date" value="' + esc(f.date) + '" onchange="App.setFilter(\'reservations\',\'date\',this.value)" title="Filter tanggal" />' +
      (f.status || f.date || f.q ? '<button class="btn btn-sm" onclick="App.resetFilters(\'reservations\')">Reset</button>' : "") +
      '</div></div>' +
      (list.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Kode</th>' + (isCustomer ? "" : '<th>Pelanggan</th>') + '<th>' + (isCustomer ? "Kendaraan / Keluhan" : "Kendaraan / Layanan") + '</th><th>Jadwal</th><th>Status</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        : A.empty("Belum ada reservasi", isCustomer ? "Klik Buat Reservasi untuk menjadwalkan servis." : "Reservasi pelanggan akan tampil di sini.", "calendar")) +
      '</div>';
  };

  A.resetFilters = function (route) {
    const defaults = {
      customers: { q: "" }, vehicles: { q: "", customer: "" }, services: { q: "" },
      reservations: { q: "", status: "", date: "" }, transactions: { q: "", status: "", from: "", to: "" },
      spk: { status: "" },
      finance: { type: "", from: "", to: "" }, reports: { tab: A.filters.reports.tab, from: "", to: "", status: "" },
      users: { q: "" }
    };
    A.filters[route] = defaults[route] || A.filters[route];
    A.render();
  };

  /* ================= CREATE ================= */
  A.openReservationCreate = function (presetCustomerId) {
    const d = S.get();
    const user = A.user;
    const isCustomer = user.role === "customer";
    const me = isCustomer ? S.customerOfUser(user.id) : null;
    if (isCustomer && !me) { A.toast("Profil pelanggan belum tersedia.", "error"); return; }
    const selectedCustomer = presetCustomerId || (isCustomer ? me.id : "");
    const vehicles = isCustomer ? S.vehiclesOf(me.id) : (selectedCustomer ? S.vehiclesOf(selectedCustomer) : []);
    const vehicleOptions = vehicles.map((v) => '<option value="' + v.id + '">' + esc(v.plate + " · " + v.brand + " " + v.model) + '</option>').join("");

    const firstVeh = isCustomer ? (vehicles[0] || null) : null;
    const custName = me ? (me.name || user.name) : user.name;
    const custEmail = me ? (me.email || user.email || "") : (user.email || "");
    const custPhone = me ? (me.phone || user.phone || "") : (user.phone || "");
    const custAddress = me ? (me.address || "") : "";
    const vehOptions = vehicles.map((v) => '<option value="' + v.id + '"' + (firstVeh && firstVeh.id === v.id ? " selected" : "") + '>' + esc(v.plate + " · " + v.brand + " " + v.model) + '</option>').join("");

    const customerSection =
      '<div class="section-title">Identitas Customer</div>' +
      '<div class="form-grid">' +
      '<div class="field full"><label>Nama lengkap *</label><input type="text" name="custName" required readonly value="' + esc(custName) + '" placeholder="Nama Anda" style="background:#f1f5f9;color:#475569;cursor:not-allowed" /><span class="hint">Mengikuti data akun dan tidak dapat diubah.</span></div>' +
      '<div class="field"><label>Email</label><input type="email" name="custEmail" value="' + esc(custEmail) + '" placeholder="nama@email.com" /><span class="hint">Opsional — boleh dikosongkan.</span></div>' +
      '<div class="field"><label>No. telepon *</label><input type="tel" name="custPhone" required readonly value="' + esc(custPhone) + '" placeholder="08xx-xxxx-xxxx" style="background:#f1f5f9;color:#475569;cursor:not-allowed" /><span class="hint">Mengikuti data akun dan tidak dapat diubah.</span></div>' +
      '<div class="field full"><label>Alamat</label><input type="text" name="custAddress" value="' + esc(custAddress) + '" placeholder="Alamat lengkap" /></div>' +
      '</div>';

    const vehicleSection =
      '<div class="section-title">Identitas Kendaraan</div>' +
      (firstVeh ? '<div class="field"><label>Kendaraan tersimpan</label><select onchange="App.resVehiclePick(this.value)"><option value="">Isi manual / kendaraan baru</option>' + vehOptions + '</select><span class="hint">Pilih kendaraan untuk mengisi otomatis, atau ubah data di bawah.</span></div>' : "") +
      '<div class="form-grid">' +
      '<div class="field"><label>Nomor polisi *</label><input type="text" name="plate" required value="' + esc(firstVeh ? firstVeh.plate : "") + '" placeholder="B 1234 ABC" /></div>' +
      '<div class="field"><label>Jenis kendaraan *</label><select name="vehicleType">' +
      '<option value="Mobil" selected>Mobil</option></select></div>' +
      '<div class="field"><label>Merk *</label><input type="text" name="brand" required value="' + esc(firstVeh ? firstVeh.brand : "") + '" placeholder="Toyota" /></div>' +
      '<div class="field"><label>Nama mobil / model *</label><input type="text" name="model" required value="' + esc(firstVeh ? firstVeh.model : "") + '" placeholder="Avanza" /></div>' +
      '<div class="field"><label>Tahun keluaran *</label><input type="number" name="year" required min="1980" max="2100" value="' + esc(firstVeh ? firstVeh.year : new Date().getFullYear()) + '" /></div>' +
      '<div class="field"><label>Warna</label><input type="text" name="color" value="' + esc(firstVeh ? (firstVeh.color || "") : "") + '" placeholder="Putih" /></div>' +
      '</div>';

    const body = '<form id="modalForm">' +
      (isCustomer ? customerSection + vehicleSection :
        '<div class="field"><label>Pelanggan *</label><select name="customerId" required onchange="App.onResCustomerChange(this.value)">' +
        '<option value="">Pilih pelanggan</option>' +
        S.get().customers.map((c) => '<option value="' + c.id + '"' + (selectedCustomer === c.id ? " selected" : "") + '>' + esc(c.name) + ' · ' + esc(c.phone) + '</option>').join("") +
        '</select></div>' +
        '<div class="field"><label>Kendaraan *</label><select name="vehicleId" id="resVehicle" required>' +
        (vehicleOptions || '<option value="">Pilih pelanggan terlebih dahulu</option>') + '</select>' +
        '<span class="hint">Reservasi harus menggunakan kendaraan yang terdaftar.</span></div>' +
        '<div class="field"><label>Layanan *</label><div style="border:1px solid var(--line);border-radius:8px;padding:2px 12px;max-height:190px;overflow-y:auto">' +
        serviceChecks([]) + '</div></div>') +
      '<div class="section-title">Jadwal & Keluhan</div>' +
      '<div class="form-grid">' +
      '<div class="field"><label>Tanggal *</label><input type="date" name="date" id="resDate" required min="' + S.todayISO() + '" value="' + S.todayISO() + '" onchange="App.checkSlot()" /></div>' +
      '<div class="field"><label>Jam *</label><select name="time" id="resTime" required onchange="App.checkSlot()">' + timeOptions("09:00") + '</select></div>' +
      '</div>' +
      '<div id="slotInfo" class="hint" style="margin:-6px 0 12px">Kapasitas slot akan dicek otomatis.</div>' +
      '<div class="field"><label>Keluhan *</label><textarea name="complaint" required placeholder="Jelaskan keluhan kendaraan..."></textarea></div>' +
      '<div class="field"><label>Catatan tambahan</label><textarea name="notes" placeholder="Informasi lain untuk admin (opsional)"></textarea></div>' +
      '</form>';

    A.modal({
      title: "Buat Reservasi",
      subtitle: isCustomer ? "Pilih kendaraan dan jadwal servis" : "Pilih kendaraan, layanan, dan jadwal servis",
      body: body,
      submitLabel: "Kirim Reservasi",
      onSubmit: function (fd) {
        const customerId = isCustomer ? me.id : String(fd.get("customerId") || "");
        const date = String(fd.get("date") || "");
        const time = String(fd.get("time") || "");
        const complaint = String(fd.get("complaint") || "").trim();
        const notes = String(fd.get("notes") || "").trim();
        if (!customerId) { A.toast("Pilih pelanggan.", "error"); return; }
        if (!date || date < S.todayISO()) { A.toast("Tanggal reservasi tidak boleh di masa lalu.", "error"); return; }
        if (!complaint) { A.toast("Keluhan wajib diisi.", "error"); return; }

        const db = S.get();
        let vehicleId = "";
        let serviceIds = [];

        if (isCustomer) {
          /* --- Identitas customer: perbarui profil customer & akun --- */
          const name = String(fd.get("custName") || "").trim();
          const email = String(fd.get("custEmail") || "").trim();
          const phone = String(fd.get("custPhone") || "").trim();
          const address = String(fd.get("custAddress") || "").trim();
          if (!name) { A.toast("Nama customer wajib diisi.", "error"); return; }
          if (!phone) { A.toast("Nomor telepon wajib diisi.", "error"); return; }

          me.name = name;
          me.phone = phone;
          me.email = email || me.email || "";
          me.address = address;

          const userRec = db.users.find((u) => u.id === user.id);
          if (userRec) {
            userRec.name = name;
            userRec.phone = phone;
            if (email) {
              const emailTaken = db.users.some((u) => u.id !== userRec.id && String(u.email).toLowerCase() === email.toLowerCase());
              if (!emailTaken) userRec.email = email;
            }
          }

          /* --- Identitas kendaraan: cari berdasarkan plat milik customer ini --- */
          const plate = String(fd.get("plate") || "").trim().toUpperCase();
          const brand = String(fd.get("brand") || "").trim();
          const model = String(fd.get("model") || "").trim();
          const year = Number(fd.get("year")) || new Date().getFullYear();
          const vType = "Mobil";
          const color = String(fd.get("color") || "").trim();
          if (!plate || !brand || !model) { A.toast("Lengkapi data kendaraan.", "error"); return; }

          const plateOwner = db.vehicles.find((v) => v.plate.toUpperCase() === plate);
          if (plateOwner && plateOwner.customerId !== me.id) {
            A.toast("Nomor polisi sudah terdaftar milik pelanggan lain.", "error");
            return;
          }

          let veh = plateOwner && plateOwner.customerId === me.id ? plateOwner : null;
          if (veh) {
            Object.assign(veh, { brand: brand, model: model, year: year, type: vType, color: color });
          } else {
            veh = {
              id: S.uid("v"), customerId: me.id, plate: plate, brand: brand, model: model,
              year: year, type: vType, color: color, createdAt: S.nowISO()
            };
            db.vehicles.push(veh);
          }
          vehicleId = veh.id;
          serviceIds = [];
          S.log("Customer", "Memperbarui identitas customer & kendaraan " + plate + " saat membuat reservasi.", user);
        } else {
          vehicleId = String(fd.get("vehicleId") || "");
          serviceIds = fd.getAll("serviceIds");
          if (!vehicleId) { A.toast("Pilih kendaraan.", "error"); return; }
          if (!serviceIds.length) { A.toast("Pilih minimal satu layanan.", "error"); return; }
        }

        if (S.slotRemaining(date, time) <= 0) { A.toast("Slot jadwal penuh. Pilih jam atau tanggal lain.", "error"); return; }
        let code = S.nextReservationCode();
        while (db.reservations.some((r) => r.code === code)) code = "RSV-" + String(Number(code.slice(4)) + 1).padStart(4, "0");
        const r = {
          id: S.uid("r"), code: code, customerId: customerId, vehicleId: vehicleId,
          serviceIds: serviceIds, date: date, time: time, complaint: complaint, notes: notes,
          status: "Menunggu Konfirmasi", createdAt: S.nowISO(),
          history: [{ at: S.nowISO(), status: "Menunggu Konfirmasi", note: "Reservasi dibuat " + (isCustomer ? "customer" : "admin") + ".", by: user.name }]
        };
        db.reservations.push(r);
        S.save();
        S.log("Reservasi", "Membuat reservasi " + code + " untuk " + S.customerName(customerId) + ".", user);
        A.closeModal();
        A.toast("Reservasi " + code + " berhasil dibuat.", "success");
        A.refresh();
        setTimeout(() => A.openReservationDetail(r.id), 250);
      }
    });
    setTimeout(() => { try { A.checkSlot(); } catch (e) { } }, 60);
  };

  A.resVehiclePick = function (id) {
    const v = id ? S.vehicleById(id) : null;
    if (!v) return;
    const f = document.getElementById("modalForm");
    if (!f) return;
    const set = (name, val) => { const el = f.querySelector('[name="' + name + '"]'); if (el) el.value = val; };
    set("plate", v.plate);
    set("brand", v.brand);
    set("model", v.model);
    set("year", v.year);
    set("vehicleType", "Mobil");
    set("color", v.color || "");
  };

  A.onResCustomerChange = function (customerId) {
    const sel = document.getElementById("resVehicle");
    if (!sel) return;
    const list = customerId ? S.vehiclesOf(customerId) : [];
    sel.innerHTML = list.length
      ? list.map((v) => '<option value="' + v.id + '">' + esc(v.plate + " · " + v.brand + " " + v.model) + '</option>').join("")
      : '<option value="">Belum ada kendaraan terdaftar</option>';
  };

  A.checkSlot = function () {
    const dateEl = document.getElementById("resDate");
    const timeEl = document.getElementById("resTime");
    const info = document.getElementById("slotInfo");
    if (!dateEl || !timeEl || !info) return;
    const remaining = S.slotRemaining(dateEl.value, timeEl.value);
    const cap = Number(S.get().settings.slotCapacity || 2);
    if (!dateEl.value || !timeEl.value) { info.textContent = "Pilih tanggal dan jam."; return; }
    if (remaining <= 0) {
      info.innerHTML = '<span class="text-red">Slot penuh pada jadwal ini. Silakan pilih jam lain.</span>';
    } else {
      info.innerHTML = '<span class="text-green">Tersedia ' + remaining + ' dari ' + cap + ' slot pada jadwal ini.</span>';
    }
  };

  /* ================= DETAIL ================= */
  A.openReservationDetail = function (id) {
    const d = S.get();
    const r = d.reservations.find((x) => x.id === id);
    if (!r) return;
    const isStaff = A.user.role !== "customer";
    const tx = d.transactions.find((t) => t.reservationId === r.id);
    const history = (r.history || []).slice().reverse();

    let actions = "";
    if (isStaff) {
      if (r.status === "Menunggu Konfirmasi") {
        actions += '<button class="btn btn-success" onclick="App.resAction(\'' + r.id + '\',\'confirm\')">Terima</button>';
        actions += '<button class="btn btn-danger" onclick="App.resAction(\'' + r.id + '\',\'reject\')">Tolak</button>';
      }
      if (["Menunggu Konfirmasi", "Dikonfirmasi"].includes(r.status)) {
        actions += '<button class="btn" onclick="App.openReschedule(\'' + r.id + '\')">Jadwal Ulang</button>';
      }
      if (r.status === "Dikonfirmasi") actions += '<button class="btn btn-soft" onclick="App.resAction(\'' + r.id + '\',\'start\')">Mulai Layani</button>';
      if (r.status === "Sedang Dilayani") actions += '<button class="btn btn-primary" onclick="App.resAction(\'' + r.id + '\',\'complete\')">Selesaikan</button>';
      if (["Dikonfirmasi", "Sedang Dilayani", "Selesai"].includes(r.status) && !tx) {
        actions += '<button class="btn btn-soft" onclick="App.closeModal();App.openTxModal(\'' + r.id + '\')">Buat Transaksi</button>';
      }
      if (tx) actions += '<button class="btn" onclick="App.closeModal();App.openTxDetail(\'' + tx.id + '\')">Lihat Invoice</button>';
      if (["Dikonfirmasi", "Sedang Dilayani"].includes(r.status)) {
        const spkRec = S.spkOfReservation(r.id);
        if (spkRec) actions += '<button class="btn" onclick="App.openSpkDetail(\'' + spkRec.id + '\')">Lihat SPK</button>';
        else if (r.status === "Dikonfirmasi") actions += '<button class="btn btn-soft" onclick="App.closeModal();App.openSpkCreate(\'' + r.id + '\')">Buat SPK</button>';
      }
      if (!["Selesai", "Ditolak", "Dibatalkan"].includes(r.status)) actions += '<button class="btn btn-danger" onclick="App.resAction(\'' + r.id + '\',\'cancel\')">Batalkan</button>';
    } else {
      actions += '<button class="btn btn-wa" onclick="App.openWhatsApp(\'Halo, saya ingin menanyakan reservasi ' + r.code + ' (' + S.vehicleLabel(r.vehicleId).replace(/'/g, "") + ').\')">' + icon("whatsapp", 14) + 'Hubungi via WhatsApp</button>';
      if (["Menunggu Konfirmasi", "Dikonfirmasi"].includes(r.status)) {
        actions += '<button class="btn btn-danger" onclick="App.resAction(\'' + r.id + '\',\'cancel\')">Batalkan Reservasi</button>';
      }
    }

    const body = '<div class="info-grid" style="margin-bottom:16px">' +
      '<div class="info-item"><span>Pelanggan</span><b>' + esc(S.customerName(r.customerId)) + '</b></div>' +
      '<div class="info-item"><span>Kendaraan</span><b>' + esc(S.vehicleLabel(r.vehicleId)) + '</b></div>' +
      '<div class="info-item"><span>Jadwal</span><b>' + S.fmtDate(r.date, true) + ' · ' + esc(r.time) + ' WIB</b></div>' +
      '<div class="info-item"><span>Status</span><b>' + A.statusBadge(r.status) + '</b></div>' +
      ((isStaff || svcNames(r) !== "-") ? '<div class="info-item" style="grid-column:1/-1"><span>Layanan</span><b>' + esc(svcNames(r)) + '</b></div>' : "") +
      '<div class="info-item" style="grid-column:1/-1"><span>Keluhan</span><b>' + esc(r.complaint || "-") + '</b></div>' +
      (r.notes ? '<div class="info-item" style="grid-column:1/-1"><span>Catatan</span><b>' + esc(r.notes) + '</b></div>' : "") +
      '</div>' +
      '<div class="section-title">Progres Reservasi</div>' + timeline(r) +
      '<div class="divider"></div><div class="section-title">Riwayat Perubahan</div>' +
      '<div class="list">' + history.map((h) =>
        '<div class="list-item"><div class="li-main"><b>' + esc(h.status) + '</b><span>' + esc(h.note || "-") + '</span></div>' +
        '<div class="li-right"><b style="font-size:11px">' + S.fmtDateTime(h.at) + '</b><span>' + esc(h.by) + '</span></div></div>'
      ).join("") + '</div>' +
      (actions ? '<div class="divider"></div><div style="display:flex;gap:8px;flex-wrap:wrap">' + actions + '</div>' : "");

    A.modal({ title: "Reservasi " + r.code, subtitle: "Detail dan tindakan reservasi", wide: true, body: body, submitLabel: null });
  };

  /* ================= ACTIONS ================= */
  A.resAction = function (id, action) {
    const d = S.get();
    const r = d.reservations.find((x) => x.id === id);
    if (!r) return;
    const refresh = function (msg) { A.closeModal(); A.toast(msg, "success"); A.refresh(); };

    if (action === "confirm") {
      if (S.slotRemaining(r.date, r.time, r.id) <= 0) { A.toast("Slot jadwal penuh. Jadwalkan ulang terlebih dahulu.", "error"); return; }
      S.setReservationStatus(id, "Dikonfirmasi", "Jadwal disetujui admin.", A.user);
      refresh("Reservasi dikonfirmasi.");
    } else if (action === "start") {
      S.setReservationStatus(id, "Sedang Dilayani", "Kendaraan mulai dikerjakan.", A.user);
      const spkStart = S.spkOfReservation(id);
      if (spkStart && spkStart.status === "Disetujui") {
        spkStart.status = "Dikerjakan";
        spkStart.history = spkStart.history || [];
        spkStart.history.push({ at: S.nowISO(), status: "Dikerjakan", note: "Pengerjaan dimulai dari reservasi.", by: A.user.name });
        S.save();
      }
      refresh("Status diubah ke Sedang Dilayani.");
    } else if (action === "complete") {
      S.setReservationStatus(id, "Selesai", "Pekerjaan servis selesai.", A.user);
      const spkDone = S.spkOfReservation(id);
      if (spkDone && spkDone.status !== "Ditolak") {
        spkDone.status = "Selesai";
        spkDone.history = spkDone.history || [];
        spkDone.history.push({ at: S.nowISO(), status: "Selesai", note: "Pekerjaan selesai dari reservasi.", by: A.user.name });
        S.save();
      }
      refresh("Reservasi selesai.");
    } else if (action === "reject") {
      A.askReason({
        title: "Tolak Reservasi", subtitle: r.code, label: "Alasan penolakan", danger: true, submitLabel: "Tolak Reservasi",
        onSubmit: function (reason) {
          S.setReservationStatus(id, "Ditolak", reason, A.user);
          refresh("Reservasi ditolak.");
        }
      });
    } else if (action === "cancel") {
      A.askReason({
        title: "Batalkan Reservasi", subtitle: r.code, label: "Alasan pembatalan", danger: true, submitLabel: "Batalkan",
        onSubmit: function (reason) {
          S.setReservationStatus(id, "Dibatalkan", reason, A.user);
          refresh("Reservasi dibatalkan.");
        }
      });
    }
  };

  A.openReschedule = function (id) {
    const r = S.get().reservations.find((x) => x.id === id);
    if (!r) return;
    A.modal({
      title: "Jadwal Ulang Reservasi",
      subtitle: r.code + " · saat ini " + S.fmtDate(r.date) + " " + r.time,
      body: '<form id="modalForm"><div class="form-grid">' +
        '<div class="field"><label>Tanggal baru *</label><input type="date" name="date" required min="' + S.todayISO() + '" value="' + r.date + '" /></div>' +
        '<div class="field"><label>Jam baru *</label><select name="time" required>' + timeOptions(r.time) + '</select></div>' +
        '<div class="field full"><label>Catatan perubahan</label><textarea name="note" placeholder="Alasan atau informasi perubahan jadwal"></textarea></div>' +
        '</div></form>',
      submitLabel: "Simpan Jadwal",
      onSubmit: function (fd) {
        const date = String(fd.get("date") || "");
        const time = String(fd.get("time") || "");
        const note = String(fd.get("note") || "").trim();
        if (!date || date < S.todayISO()) { A.toast("Tanggal tidak valid.", "error"); return; }
        if (S.slotRemaining(date, time, r.id) <= 0) { A.toast("Slot pada jadwal baru penuh.", "error"); return; }
        S.reschedule(id, date, time, note, A.user);
        A.closeModal();
        A.toast("Jadwal reservasi diubah.", "success");
        A.refresh();
      }
    });
  };

  /* ================= CUSTOMER HISTORY ================= */
  A.views.history = function (user) {
    const d = S.get();
    const me = S.customerOfUser(user.id);
    let list = d.serviceHistory.slice();
    if (me) list = list.filter((h) => h.customerId === me.id);
    list.sort((a, b) => b.date.localeCompare(a.date));
    const txs = d.transactions;

    const rows = list.map((h) => {
      const tx = txs.find((t) => t.id === h.transactionId);
      return '<tr><td><div class="t-main">' + S.fmtDate(h.date) + '</div><div class="t-sub">' + esc(h.mechanic) + '</div></td>' +
        '<td><div class="t-main">' + esc(S.vehicleLabel(h.vehicleId)) + '</div><div class="t-sub">' + S.fmtNumber(h.odometer) + ' km</div></td>' +
        '<td><div class="t-main">' + esc(h.work) + '</div><div class="t-sub">Keluhan: ' + esc(h.complaint || "-") + '</div></td>' +
        '<td>' + (tx ? '<button class="btn btn-sm" onclick="App.openTxDetail(\'' + tx.id + '\')">' + esc(tx.number) + '</button>' : '<span class="t-sub">-</span>') + '</td></tr>';
    }).join("");

    return A.pageHead("Riwayat Servis", "Catatan pekerjaan servis kendaraan Anda.", "") +
      '<div class="card"><div class="card-head"><div><h3>Riwayat Pekerjaan</h3><p>' + list.length + ' catatan servis</p></div></div>' +
      (list.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Tanggal</th><th>Kendaraan</th><th>Pekerjaan</th><th>Invoice</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        : A.empty("Belum ada riwayat servis", "Riwayat akan muncul setelah servis pertama Anda selesai.", "history")) +
      '</div>';
  };
})();
