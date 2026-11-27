/* ============================================================
   CRM Bengkel — CRM: Pelanggan, Kendaraan, Layanan
   ============================================================ */
(function () {
  "use strict";
  const S = window.Store;
  const A = window.App;
  const esc = A.esc, icon = A.icon;

  A.setFilter = function (route, key, value) {
    if (!A.filters[route]) A.filters[route] = {};
    A.filters[route][key] = value;
    A.render();
  };

  function searchBox(route, key, placeholder) {
    const v = (A.filters[route] && A.filters[route][key]) || "";
    return '<div class="search">' + icon("search", 15) +
      '<input type="search" value="' + esc(v) + '" placeholder="' + esc(placeholder) + '" ' +
      'onchange="App.setFilter(\'' + route + '\',\'' + key + '\',this.value)" ' +
      'onkeydown="if(event.key===\'Enter\'){this.blur()}" /></div>';
  }

  function matches(text, q) {
    return String(text || "").toLowerCase().includes(String(q || "").toLowerCase());
  }

  /* ---- CRM helpers: servis terakhir, harga, poin loyalty ---- */
  function servicePriceOfTx(tx) {
    if (!tx) return null;
    const jasa = (tx.items || []).filter((i) => i.type === "Jasa");
    const sum = jasa.reduce((n, i) => n + Number(i.price || 0) * Number(i.qty || 1), 0);
    if (sum > 0) return sum;
    return S.txTotal(tx);
  }

  function lastServiceOf(customerId) {
    const d = S.get();
    const hist = d.serviceHistory
      .filter((h) => h.customerId === customerId)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (hist.length) {
      const h = hist[0];
      const tx = h.transactionId ? d.transactions.find((t) => t.id === h.transactionId) : null;
      return { work: h.work || "-", date: h.date, price: servicePriceOfTx(tx), mechanic: h.mechanic || "" };
    }
    const res = d.reservations
      .filter((r) => r.customerId === customerId && r.status === "Selesai")
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
    if (res) {
      const tx = d.transactions.find((t) => t.reservationId === res.id);
      return { work: res.complaint || "-", date: res.date, price: servicePriceOfTx(tx), mechanic: "" };
    }
    return null;
  }

  function loyaltyOf(customerId) {
    const paid = S.get().transactions
      .filter((t) => t.customerId === customerId && !t.cancelled)
      .reduce((n, t) => n + S.txPaid(t), 0);
    return Math.floor(paid / 10000);
  }

  /* ============================================================
     PELANGGAN
     ============================================================ */
  A.views.customers = function () {
    const d = S.get();
    const f = A.filters.customers;
    const q = f.q.trim();
    let list = d.customers.slice().sort((a, b) => a.name.localeCompare(b.name));
    if (q) list = list.filter((c) =>
      matches(c.name, q) || matches(c.phone, q) || matches(c.email, q) ||
      S.vehiclesOf(c.id).some((v) => matches(v.plate, q) || matches(v.brand, q) || matches(v.model, q))
    );

    const rows = list.map((c) => {
      const veh = S.vehiclesOf(c.id);
      const svc = lastServiceOf(c.id);
      const pts = loyaltyOf(c.id);
      const vehCell = veh.length
        ? veh.map((v) => '<div class="t-main" style="font-size:12.5px">' + esc(v.plate) + '</div><div class="t-sub">' + esc(v.brand + " " + v.model + " · " + v.year) + '</div>').join('<div style="height:7px"></div>')
        : '<span class="text-muted">-</span>';
      return '<tr>' +
        '<td><div class="t-main">' + esc(c.name) + '</div><div class="t-sub">' + esc(c.email || "Tanpa email") + '</div></td>' +
        '<td><div class="t-main" style="font-size:12.5px">' + esc(c.phone || "-") + '</div><div class="t-sub">' + esc(c.address || "") + '</div></td>' +
        '<td>' + vehCell + '</td>' +
        '<td>' + (svc ? '<div class="t-main" style="font-size:12.5px;white-space:normal">' + esc(svc.work) + '</div>' + (svc.mechanic ? '<div class="t-sub">Mekanik: ' + esc(svc.mechanic) + '</div>' : '') : '<span class="text-muted">Belum ada servis</span>') + '</td>' +
        '<td class="num strong">' + (svc && svc.price ? S.fmtIDR(svc.price) : "-") + '</td>' +
        '<td>' + (svc ? S.fmtDate(svc.date) : "-") + '</td>' +
        '<td><span class="badge badge-green">' + pts + ' poin</span></td>' +
        '<td><div class="row-actions">' +
        '<button class="icon-btn" title="Detail" onclick="App.openCustomerDetail(\'' + c.id + '\')">' + icon("eye", 14) + '</button>' +
        '<button class="icon-btn" title="Ubah" onclick="App.openCustomerModal(\'' + c.id + '\')">' + icon("edit", 14) + '</button>' +
        '<button class="icon-btn danger" title="Hapus" onclick="App.deleteCustomer(\'' + c.id + '\')">' + icon("trash", 14) + '</button>' +
        '</div></td></tr>';
    }).join('');

    return A.pageHead("Pelanggan", "CRM pelanggan, kendaraan, histori servis, dan poin loyalty.",
      '<button class="btn btn-primary" onclick="App.openCustomerModal()">' + icon("plus", 15) + 'Tambah Pelanggan</button>') +
      '<div class="card"><div class="card-head"><div><h3>CRM Pelanggan & Kendaraan</h3><p>' + list.length + ' pelanggan ditemukan</p></div></div>' +
      '<div class="card-body"><div class="toolbar">' + searchBox("customers", "q", "Cari nama, telepon, email, plat, atau mobil...") +
      '<div class="spacer"></div><span class="t-sub">Poin loyalty: 1 poin / Rp10.000 pembayaran · Total ' + d.customers.length + ' pelanggan</span></div></div>' +
      (list.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Pelanggan</th><th>Kontak</th><th>Data Mobil</th><th>Uraian Servis</th><th class="num">Harga Servis</th><th>Terakhir Servis</th><th>Poin Loyalty</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        : A.empty("Pelanggan tidak ditemukan", q ? "Coba kata kunci lain." : "Tambahkan pelanggan pertama Anda.", "users")) +
      '</div>';
  };

  A.openCustomerModal = function (id) {
    const d = S.get();
    const c = id ? S.customerById(id) : null;
    const isEdit = !!c;
    const body = '<form id="modalForm"><div class="form-grid">' +
      '<div class="field"><label>Nama lengkap *</label><input type="text" name="name" required value="' + esc(c ? c.name : "") + '" placeholder="Nama pelanggan" /></div>' +
      '<div class="field"><label>Nomor telepon *</label><input type="tel" name="phone" required value="' + esc(c ? c.phone : "") + '" placeholder="08xx-xxxx-xxxx" /></div>' +
      '<div class="field"><label>Email</label><input type="email" name="email" value="' + esc(c ? c.email : "") + '" placeholder="nama@email.com" /></div>' +
      '<div class="field"><label>Alamat</label><input type="text" name="address" value="' + esc(c ? (c.address || "") : "") + '" placeholder="Alamat pelanggan" /></div>' +
      '<div class="field full"><span class="hint">Akun login customer dibuat melalui halaman registrasi. Data pelanggan di sini dapat ditautkan otomatis bila emailnya sama.</span></div>' +
      '</div></form>';
    A.modal({
      title: isEdit ? "Ubah Pelanggan" : "Tambah Pelanggan",
      subtitle: isEdit ? c.name : "Data pelanggan baru",
      body: body,
      submitLabel: isEdit ? "Simpan Perubahan" : "Tambah Pelanggan",
      onSubmit: function (fd) {
        const data = {
          name: String(fd.get("name") || "").trim(),
          phone: String(fd.get("phone") || "").trim(),
          email: String(fd.get("email") || "").trim(),
          address: String(fd.get("address") || "").trim()
        };
        if (!data.name || !data.phone) { A.toast("Nama dan telepon wajib diisi.", "error"); return; }
        const db = S.get();
        if (isEdit) {
          Object.assign(c, data);
          if (c.userId) {
            const u = db.users.find((x) => x.id === c.userId);
            if (u) { u.name = data.name; u.email = data.email || u.email; u.phone = data.phone; }
          }
          S.log("Pelanggan", "Memperbarui data pelanggan " + data.name + ".", A.user);
          A.toast("Data pelanggan diperbarui.", "success");
        } else {
          let userId = null;
          if (data.email) {
            const u = db.users.find((x) => x.role === "customer" && String(x.email).toLowerCase() === data.email.toLowerCase());
            if (u && !db.customers.some((x) => x.userId === u.id)) userId = u.id;
          }
          db.customers.push({ id: S.uid("c"), userId: userId, name: data.name, phone: data.phone, email: data.email, address: data.address, createdAt: S.nowISO() });
          S.log("Pelanggan", "Menambahkan pelanggan baru " + data.name + ".", A.user);
          A.toast("Pelanggan berhasil ditambahkan.", "success");
        }
        S.save();
        A.closeModal();
        A.refresh();
      }
    });
  };

  A.openCustomerDetail = function (id) {
    const d = S.get();
    const c = S.customerById(id);
    if (!c) return;
    const vehicles = S.vehiclesOf(c.id);
    const txs = d.transactions.filter((t) => t.customerId === c.id).sort((a, b) => b.date.localeCompare(a.date));
    const hist = d.serviceHistory.filter((h) => h.customerId === c.id).sort((a, b) => b.date.localeCompare(a.date));
    const pts = loyaltyOf(c.id);
    const body = '<div class="info-grid" style="margin-bottom:16px">' +
      '<div class="info-item"><span>Telepon</span><b>' + esc(c.phone || "-") + '</b></div>' +
      '<div class="info-item"><span>Email</span><b>' + esc(c.email || "-") + '</b></div>' +
      '<div class="info-item"><span>Alamat</span><b>' + esc(c.address || "-") + '</b></div>' +
      '<div class="info-item"><span>Poin Loyalty</span><b>' + pts + ' poin</b></div>' +
      '<div class="info-item"><span>Terdaftar</span><b>' + S.fmtDate(c.createdAt) + '</b></div>' +
      '</div>' +
      '<div class="section-title">Kendaraan (' + vehicles.length + ')</div>' +
      (vehicles.length ? '<div class="list" style="margin-bottom:16px">' + vehicles.map((v) =>
        '<div class="list-item"><div class="avatar">' + icon("car", 16) + '</div><div class="li-main"><b>' + esc(v.plate) + '</b><span>' + esc(v.brand + " " + v.model + " · " + v.year + " · " + v.type) + '</span></div>' +
        '<div class="li-right"><button class="btn btn-sm" onclick="App.closeModal();App.openVehicleDetail(\'' + v.id + '\')">Riwayat</button></div></div>'
      ).join('') + '</div>' : '<p class="text-muted" style="margin-bottom:16px">Belum ada kendaraan terdaftar.</p>') +
      '<div class="section-title">Transaksi (' + txs.length + ')</div>' +
      (txs.length ? '<div class="table-wrap" style="margin-bottom:16px"><table class="tbl"><thead><tr><th>Invoice</th><th>Tanggal</th><th class="num">Total</th><th>Status</th></tr></thead><tbody>' +
        txs.slice(0, 6).map((t) => '<tr><td class="t-main">' + esc(t.number) + '</td><td>' + S.fmtDate(t.date) + '</td><td class="num">' + S.fmtIDR(S.txTotal(t)) + '</td><td>' + A.payBadge(S.txStatus(t)) + '</td></tr>').join('') +
        '</tbody></table></div>' : '<p class="text-muted" style="margin-bottom:16px">Belum ada transaksi.</p>') +
      '<div class="section-title">Riwayat Servis (' + hist.length + ')</div>' +
      (hist.length ? '<div class="list">' + hist.slice(0, 5).map((h) => {
        const tx = h.transactionId ? d.transactions.find((t) => t.id === h.transactionId) : null;
        const price = servicePriceOfTx(tx);
        return '<div class="list-item"><div class="li-main"><b>' + esc(S.vehicleLabel(h.vehicleId)) + '</b><span>' + esc(h.work) + '</span></div><div class="li-right"><b>' + S.fmtDate(h.date) + '</b><span>' + (price ? S.fmtIDR(price) : "-") + ' · Mekanik: ' + esc(h.mechanic) + '</span></div></div>';
      }).join('') + '</div>' : '<p class="text-muted">Belum ada riwayat servis.</p>');

    A.modal({
      title: c.name,
      subtitle: "Detail pelanggan",
      wide: true,
      body: body,
      submitLabel: null,
      footer: true
    });
  };

  A.deleteCustomer = function (id) {
    const d = S.get();
    const c = S.customerById(id);
    if (!c) return;
    const hasData = d.reservations.some((r) => r.customerId === id) || d.transactions.some((t) => t.customerId === id);
    if (hasData) { A.toast("Pelanggan memiliki reservasi/transaksi dan tidak dapat dihapus.", "error"); return; }
    if (!confirm("Hapus pelanggan " + c.name + "? Tindakan ini tidak dapat dibatalkan.")) return;
    d.customers = d.customers.filter((x) => x.id !== id);
    d.vehicles = d.vehicles.filter((v) => v.customerId !== id);
    S.save();
    S.log("Pelanggan", "Menghapus pelanggan " + c.name + ".", A.user);
    A.toast("Pelanggan dihapus.", "success");
    A.refresh();
  };

  /* ============================================================
     KENDARAAN
     ============================================================ */
  A.views.vehicles = function (user) {
    const d = S.get();
    const f = A.filters.vehicles;
    const q = f.q.trim();
    const isCustomer = user.role === "customer";
    const me = isCustomer ? S.customerOfUser(user.id) : null;
    let list = d.vehicles.slice();
    if (isCustomer) list = me ? list.filter((v) => v.customerId === me.id) : [];
    if (f.customer && !isCustomer) list = list.filter((v) => v.customerId === f.customer);
    if (q) list = list.filter((v) => matches(v.plate, q) || matches(v.brand, q) || matches(v.model, q) || matches(S.customerName(v.customerId), q));
    list.sort((a, b) => a.plate.localeCompare(b.plate));

    const rows = list.map((v) => {
      const histCount = d.serviceHistory.filter((h) => h.vehicleId === v.id).length;
      return '<tr>' +
        '<td><div class="t-main">' + esc(v.plate) + '</div><div class="t-sub">' + esc(v.type) + '</div></td>' +
        '<td><div class="t-main">' + esc(v.brand + " " + v.model) + '</div><div class="t-sub">Tahun ' + esc(v.year) + ' · ' + esc(v.color || "-") + '</div></td>' +
        '<td>' + esc(S.customerName(v.customerId)) + '</td>' +
        '<td>' + histCount + ' riwayat</td>' +
        '<td class="t-sub">' + S.fmtDate(v.createdAt) + '</td>' +
        '<td><div class="row-actions">' +
        '<button class="icon-btn" title="Riwayat servis" onclick="App.openVehicleDetail(\'' + v.id + '\')">' + icon("history", 14) + '</button>' +
        '<button class="icon-btn" title="Ubah" onclick="App.openVehicleModal(\'' + v.id + '\')">' + icon("edit", 14) + '</button>' +
        '<button class="icon-btn danger" title="Hapus" onclick="App.deleteVehicle(\'' + v.id + '\')">' + icon("trash", 14) + '</button>' +
        '</div></td></tr>';
    }).join('');

    let toolbar = '<div class="toolbar">' + searchBox("vehicles", "q", "Cari plat, merek, model, pemilik...");
    if (!isCustomer) {
      toolbar += '<select onchange="App.setFilter(\'vehicles\',\'customer\',this.value)"><option value="">Semua pemilik</option>' +
        d.customers.map((c) => '<option value="' + c.id + '"' + (f.customer === c.id ? " selected" : "") + '>' + esc(c.name) + '</option>').join('') + '</select>';
    }
    toolbar += '<div class="spacer"></div><span class="t-sub">' + list.length + ' kendaraan</span></div>';

    return A.pageHead(isCustomer ? "Kendaraan Saya" : "Kendaraan", isCustomer ? "Kendaraan yang terdaftar pada akun Anda." : "Data kendaraan seluruh pelanggan.",
      '<button class="btn btn-primary" onclick="App.openVehicleModal()">' + icon("plus", 15) + 'Tambah Kendaraan</button>') +
      '<div class="card"><div class="card-head"><div><h3>Daftar Kendaraan</h3><p>Data kendaraan terhubung dengan pemiliknya</p></div></div>' +
      '<div class="card-body">' + toolbar + '</div>' +
      (list.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Nomor Polisi</th><th>Kendaraan</th><th>Pemilik</th><th>Servis</th><th>Terdaftar</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        : A.empty("Belum ada kendaraan", "Tambahkan kendaraan untuk mulai membuat reservasi.", "car")) +
      '</div>';
  };

  A.openVehicleModal = function (id) {
    const d = S.get();
    const v = id ? S.vehicleById(id) : null;
    const isEdit = !!v;
    const isCustomer = A.user.role === "customer";
    const me = isCustomer ? S.customerOfUser(A.user.id) : null;
    let ownerField;
    if (isCustomer) {
      ownerField = '<input type="hidden" name="customerId" value="' + esc(me ? me.id : "") + '" />';
    } else {
      ownerField = '<div class="field"><label>Pemilik *</label><select name="customerId" required>' +
        '<option value="">Pilih pelanggan</option>' +
        d.customers.map((c) => '<option value="' + c.id + '"' + (v && v.customerId === c.id ? " selected" : "") + '>' + esc(c.name) + ' · ' + esc(c.phone) + '</option>').join('') +
        '</select></div>';
    }
    const body = '<form id="modalForm"><div class="form-grid">' +
      '<div class="field"><label>Nomor polisi *</label><input type="text" name="plate" required value="' + esc(v ? v.plate : "") + '" placeholder="B 1234 ABC" /></div>' +
      '<div class="field"><label>Jenis kendaraan *</label><select name="type" required>' +
      '<option value="Mobil" selected>Mobil</option></select></div>' +
      '<div class="field"><label>Merek *</label><input type="text" name="brand" required value="' + esc(v ? v.brand : "") + '" placeholder="Toyota" /></div>' +
      '<div class="field"><label>Model *</label><input type="text" name="model" required value="' + esc(v ? v.model : "") + '" placeholder="Avanza" /></div>' +
      '<div class="field"><label>Tahun *</label><input type="number" name="year" required min="1980" max="2100" value="' + esc(v ? v.year : new Date().getFullYear()) + '" /></div>' +
      '<div class="field"><label>Warna</label><input type="text" name="color" value="' + esc(v ? v.color || "" : "") + '" placeholder="Hitam" /></div>' +
      '<div class="field full">' + (isCustomer ? ownerField : ownerField) + '</div>' +
      '</div></form>';
    A.modal({
      title: isEdit ? "Ubah Kendaraan" : "Tambah Kendaraan",
      subtitle: isEdit ? v.plate : "Daftarkan kendaraan baru",
      body: body,
      submitLabel: isEdit ? "Simpan Perubahan" : "Tambah Kendaraan",
      onSubmit: function (fd) {
        const customerId = String(fd.get("customerId") || "").trim();
        const data = {
          customerId: customerId,
          plate: String(fd.get("plate") || "").trim().toUpperCase(),
          brand: String(fd.get("brand") || "").trim(),
          model: String(fd.get("model") || "").trim(),
          year: Number(fd.get("year")) || new Date().getFullYear(),
          type: "Mobil",
          color: String(fd.get("color") || "").trim()
        };
        if (!customerId) { A.toast("Pilih pemilik kendaraan.", "error"); return; }
        if (!data.plate || !data.brand || !data.model) { A.toast("Lengkapi data kendaraan.", "error"); return; }
        const dup = S.get().vehicles.find((x) => x.plate.toUpperCase() === data.plate && x.id !== id);
        if (dup) { A.toast("Nomor polisi sudah terdaftar.", "error"); return; }
        if (isEdit) {
          Object.assign(v, data);
          S.log("Kendaraan", "Memperbarui kendaraan " + data.plate + ".", A.user);
          A.toast("Data kendaraan diperbarui.", "success");
        } else {
          S.get().vehicles.push(Object.assign({ id: S.uid("v"), createdAt: S.nowISO() }, data));
          S.log("Kendaraan", "Menambahkan kendaraan " + data.plate + ".", A.user);
          A.toast("Kendaraan berhasil ditambahkan.", "success");
        }
        S.save();
        A.closeModal();
        A.refresh();
      }
    });
  };

  A.openVehicleDetail = function (id) {
    const d = S.get();
    const v = S.vehicleById(id);
    if (!v) return;
    const hist = d.serviceHistory.filter((h) => h.vehicleId === v.id).sort((a, b) => b.date.localeCompare(a.date));
    const res = d.reservations.filter((r) => r.vehicleId === v.id).sort((a, b) => b.date.localeCompare(a.date));
    const pts = loyaltyOf(v.customerId);
    const last = hist[0] || null;
    const body = '<div class="info-grid" style="margin-bottom:16px">' +
      '<div class="info-item"><span>Nomor Polisi</span><b>' + esc(v.plate) + '</b></div>' +
      '<div class="info-item"><span>Kendaraan</span><b>' + esc(v.brand + " " + v.model + " · " + v.year) + '</b></div>' +
      '<div class="info-item"><span>Pemilik</span><b>' + esc(S.customerName(v.customerId)) + '</b></div>' +
      '<div class="info-item"><span>Jenis / Warna</span><b>' + esc(v.type + " / " + (v.color || "-")) + '</b></div>' +
      '<div class="info-item"><span>Terakhir Servis</span><b>' + (last ? S.fmtDate(last.date) : "-") + '</b></div>' +
      '<div class="info-item"><span>Poin Loyalty Pemilik</span><b>' + pts + ' poin</b></div>' +
      '</div>' +
      '<div class="section-title">Riwayat Servis (' + hist.length + ')</div>' +
      (hist.length ? '<div class="list" style="margin-bottom:18px">' + hist.map((h) => {
        const tx = h.transactionId ? d.transactions.find((t) => t.id === h.transactionId) : null;
        const price = servicePriceOfTx(tx);
        return '<div class="list-item"><div class="li-main"><b>' + esc(h.work) + '</b><span>Keluhan: ' + esc(h.complaint || "-") + '</span></div>' +
          '<div class="li-right"><b>' + S.fmtDate(h.date) + '</b><span>' + (price ? S.fmtIDR(price) : "-") + ' · ' + esc(h.mechanic) + ' · ' + S.fmtNumber(h.odometer) + ' km</span></div></div>';
      }).join('') + '</div>' : '<p class="text-muted" style="margin-bottom:18px">Belum ada riwayat servis.</p>') +
      '<div class="section-title">Reservasi (' + res.length + ')</div>' +
      (res.length ? '<div class="list">' + res.slice(0, 6).map((r) =>
        '<div class="list-item"><div class="li-main"><b>' + esc(r.code) + ' · ' + S.fmtDate(r.date) + ' ' + esc(r.time) + '</b><span>' + esc(r.complaint || "-") + '</span></div>' +
        '<div class="li-right">' + A.statusBadge(r.status) + '</div></div>'
      ).join('') + '</div>' : '<p class="text-muted">Belum ada reservasi.</p>');
    A.modal({ title: v.plate, subtitle: "Detail kendaraan", wide: true, body: body, submitLabel: null });
  };

  A.deleteVehicle = function (id) {
    const d = S.get();
    const v = S.vehicleById(id);
    if (!v) return;
    const used = d.reservations.some((r) => r.vehicleId === id) || d.transactions.some((t) => t.vehicleId === id) || d.serviceHistory.some((h) => h.vehicleId === id);
    if (used) { A.toast("Kendaraan memiliki riwayat dan tidak dapat dihapus.", "error"); return; }
    if (!confirm("Hapus kendaraan " + v.plate + "?")) return;
    d.vehicles = d.vehicles.filter((x) => x.id !== id);
    S.save();
    S.log("Kendaraan", "Menghapus kendaraan " + v.plate + ".", A.user);
    A.toast("Kendaraan dihapus.", "success");
    A.refresh();
  };

  /* ============================================================
     LAYANAN
     ============================================================ */
  A.views.services = function (user) {
    const d = S.get();
    const f = A.filters.services;
    const q = f.q.trim();
    let list = d.services.slice();
    if (user.role === "customer") list = list.filter((s) => s.active);
    if (q) list = list.filter((s) => matches(s.name, q) || matches(s.category, q));
    list.sort((a, b) => a.name.localeCompare(b.name));

    if (user.role === "customer") {
      return A.pageHead("Layanan & Harga", "Daftar layanan aktif yang tersedia di bengkel.", "") +
        '<div class="toolbar">' + searchBox("services", "q", "Cari layanan...") + '</div>' +
        (list.length ? '<div class="services-grid">' + list.map((s) =>
          '<div class="feature-card"><div class="feature-ico">' + icon("wrench", 19) + '</div>' +
          '<span class="feature-tag">' + esc(s.category || "Layanan") + '</span>' +
          '<h3>' + esc(s.name) + '</h3><p>' + esc(s.description || "-") + '</p>' +
          '<div class="divider"></div><b style="font-size:16px">' + S.fmtIDR(s.price) + '</b>' +
          '<div class="mt-12"><button class="btn btn-sm btn-soft" onclick="App.openReservationCreate()">Reservasi layanan ini</button></div></div>'
        ).join('') + '</div>' : A.empty("Layanan tidak ditemukan", q ? "Coba kata kunci lain." : "Belum ada layanan aktif.", "wrench"));
    }

    const rows = list.map((s) =>
      '<tr><td><div class="t-main">' + esc(s.name) + '</div><div class="t-sub">' + esc(s.description || "-") + '</div></td>' +
      '<td><span class="badge badge-gray">' + esc(s.category || "-") + '</span></td>' +
      '<td class="num strong">' + S.fmtIDR(s.price) + '</td>' +
      '<td>' + (s.active ? '<span class="badge badge-green">Aktif</span>' : '<span class="badge badge-gray">Nonaktif</span>') + '</td>' +
      '<td><div class="row-actions">' +
      '<button class="icon-btn" title="Ubah" onclick="App.openServiceModal(\'' + s.id + '\')">' + icon("edit", 14) + '</button>' +
      '<button class="icon-btn danger" title="Hapus" onclick="App.deleteService(\'' + s.id + '\')">' + icon("trash", 14) + '</button>' +
      '</div></td></tr>'
    ).join('');

    return A.pageHead("Layanan", "Kelola jenis layanan, deskripsi, dan harga.",
      '<button class="btn btn-primary" onclick="App.openServiceModal()">' + icon("plus", 15) + 'Tambah Layanan</button>') +
      '<div class="card"><div class="card-head"><div><h3>Daftar Layanan</h3><p>' + list.length + ' layanan</p></div></div>' +
      '<div class="card-body"><div class="toolbar">' + searchBox("services", "q", "Cari layanan...") + '<div class="spacer"></div>' +
      '<span class="t-sub">' + d.services.filter((s) => s.active).length + ' aktif</span></div></div>' +
      (list.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Layanan</th><th>Kategori</th><th class="num">Harga</th><th>Status</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        : A.empty("Belum ada layanan", "Tambahkan layanan pertama Anda.", "wrench")) +
      '</div>';
  };

  A.openServiceModal = function (id) {
    const d = S.get();
    const s = id ? S.serviceById(id) : null;
    const isEdit = !!s;
    const cats = ["Perawatan", "Perbaikan", "Kaki-kaki", "Kebersihan", "Kelistrikan", "Lainnya"];
    const body = '<form id="modalForm"><div class="form-grid">' +
      '<div class="field"><label>Nama layanan *</label><input type="text" name="name" required value="' + esc(s ? s.name : "") + '" placeholder="Contoh: Ganti Oli Mesin" /></div>' +
      '<div class="field"><label>Kategori</label><select name="category">' +
      cats.map((c) => '<option' + (s && s.category === c ? " selected" : "") + '>' + c + '</option>').join('') + '</select></div>' +
      '<div class="field"><label>Harga (Rp) *</label><input type="number" name="price" min="0" required value="' + esc(s ? s.price : 0) + '" /></div>' +
      '<div class="field"><label>Status</label><select name="active"><option value="1"' + (!s || s.active ? " selected" : "") + '>Aktif</option><option value="0"' + (s && !s.active ? " selected" : "") + '>Nonaktif</option></select></div>' +
      '<div class="field full"><label>Deskripsi</label><textarea name="description" placeholder="Penjelasan singkat layanan">' + esc(s ? s.description || "" : "") + '</textarea></div>' +
      '</div></form>';
    A.modal({
      title: isEdit ? "Ubah Layanan" : "Tambah Layanan",
      subtitle: isEdit ? s.name : "Layanan baru bengkel",
      body: body,
      submitLabel: isEdit ? "Simpan Perubahan" : "Tambah Layanan",
      onSubmit: function (fd) {
        const data = {
          name: String(fd.get("name") || "").trim(),
          category: String(fd.get("category") || "Lainnya"),
          price: Number(fd.get("price")) || 0,
          active: String(fd.get("active")) === "1",
          description: String(fd.get("description") || "").trim()
        };
        if (!data.name) { A.toast("Nama layanan wajib diisi.", "error"); return; }
        if (isEdit) {
          Object.assign(s, data);
          S.log("Layanan", "Memperbarui layanan " + data.name + ".", A.user);
          A.toast("Layanan diperbarui.", "success");
        } else {
          S.get().services.push(Object.assign({ id: S.uid("s") }, data));
          S.log("Layanan", "Menambahkan layanan " + data.name + ".", A.user);
          A.toast("Layanan berhasil ditambahkan.", "success");
        }
        S.save();
        A.closeModal();
        A.refresh();
      }
    });
  };

  A.deleteService = function (id) {
    const d = S.get();
    const s = S.serviceById(id);
    if (!s) return;
    const used = d.reservations.some((r) => (r.serviceIds || []).includes(id));
    if (used) {
      A.toast("Layanan sudah digunakan pada reservasi. Nonaktifkan saja.", "error");
      return;
    }
    if (!confirm("Hapus layanan " + s.name + "?")) return;
    d.services = d.services.filter((x) => x.id !== id);
    S.save();
    S.log("Layanan", "Menghapus layanan " + s.name + ".", A.user);
    A.toast("Layanan dihapus.", "success");
    A.refresh();
  };
})();
