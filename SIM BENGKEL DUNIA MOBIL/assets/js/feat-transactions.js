/* ============================================================
   CRM Bengkel — Transaksi, Invoice, Pembayaran
   ============================================================ */
(function () {
  "use strict";
  const S = window.Store;
  const A = window.App;
  const esc = A.esc, icon = A.icon;

  function statusOptions(selected) {
    return ["Lunas", "Belum Lunas", "Dibatalkan"]
      .map((s) => '<option value="' + s + '"' + (selected === s ? " selected" : "") + '>' + s + '</option>').join("");
  }

  function money(n) { return S.fmtIDR(n); }

  function itemRow(item) {
    item = item || { type: "Jasa", code: "", name: "", qty: 1, price: 0 };
    const canPrice = A.user && (A.user.role === "owner" || A.user.role === "admin");
    const priceAttr = canPrice ? "" : ' readonly title="Hanya staf yang dapat mengisi atau mengubah harga" style="background:#f8fafc;color:#64748b"';
    return '<div class="tx-item">' +
      '<input type="text" name="itemCode" placeholder="Kode produk" value="' + esc(item.code || "") + '" />' +
      '<select name="itemType" onchange="App.txRecalc()">' +
      ["Jasa", "Sparepart"].map((t) => '<option' + (item.type === t ? " selected" : "") + '>' + t + '</option>').join("") + '</select>' +
      '<input type="text" name="itemName" placeholder="Nama jasa / sparepart" value="' + esc(item.name) + '" />' +
      '<input type="number" name="itemQty" min="1" step="1" value="' + esc(item.qty) + '" onchange="App.txRecalc()" oninput="App.txRecalc()" />' +
      '<input type="number" name="itemPrice" min="0" step="1000" value="' + esc(item.price) + '" onchange="App.txRecalc()" oninput="App.txRecalc()"' + priceAttr + ' />' +
      '<button type="button" class="icon-btn danger" title="Hapus item" onclick="this.parentNode.remove();App.txRecalc()">' + icon("trash", 14) + '</button>' +
      '</div>';
  }

  function gatherItems() {
    return Array.from(document.querySelectorAll("#txItemRows .tx-item")).map((row) => ({
      type: row.querySelector('[name="itemType"]').value,
      code: String(row.querySelector('[name="itemCode"]').value || "").trim().toUpperCase(),
      name: String(row.querySelector('[name="itemName"]').value || "").trim(),
      qty: Number(row.querySelector('[name="itemQty"]').value) || 0,
      price: Number(row.querySelector('[name="itemPrice"]').value) || 0
    })).filter((i) => i.name && i.qty > 0);
  }

  A.txRecalc = function () {
    const items = gatherItems();
    const subtotal = items.reduce((s, i) => s + i.qty * i.price, 0);
    const fee = Number((document.querySelector('[name="fee"]') || {}).value) || 0;
    const total = Math.max(0, subtotal + fee);
    const el = document.getElementById("txTotals");
    if (!el) return;
    el.innerHTML = '<div class="inv-total-row"><span>Subtotal (' + items.length + ' item)</span><b>' + money(subtotal) + '</b></div>' +
      '<div class="inv-total-row"><span>Biaya tambahan</span><b>' + money(fee) + '</b></div>' +
      '<div class="inv-total-row grand"><span>Total</span><b>' + money(total) + '</b></div>';
  };

  A.txAddRow = function (item) {
    const wrap = document.getElementById("txItemRows");
    if (!wrap) return;
    wrap.insertAdjacentHTML("beforeend", itemRow(item));
    A.txRecalc();
  };

  A.txAddService = function (id) {
    const s = S.serviceById(id);
    if (!s) return;
    const picker = document.getElementById("svcPicker");
    if (picker) picker.value = "";
    Array.from(document.querySelectorAll("#txItemRows .tx-item")).forEach((row) => {
      const nameEl = row.querySelector('[name="itemName"]');
      if (nameEl && !String(nameEl.value || "").trim()) row.remove();
    });
    A.txAddRow({ type: "Jasa", code: s.code || "", name: s.name, qty: 1, price: s.price });
  };

  A.onTxCustomerChange = function (customerId) {
    const sel = document.getElementById("txVehicle");
    if (!sel) return;
    const list = customerId ? S.vehiclesOf(customerId) : [];
    sel.innerHTML = list.length
      ? list.map((v) => '<option value="' + v.id + '">' + esc(v.plate + " · " + v.brand + " " + v.model) + '</option>').join("")
      : '<option value="">Belum ada kendaraan</option>';
  };

  /* ================= LIST ================= */
  A.views.transactions = function (user) {
    if (A.state.txForm) return txFormPage(user);
    const d = S.get();
    const f = A.filters.transactions;
    const isCustomer = user.role === "customer";
    const me = isCustomer ? S.customerOfUser(user.id) : null;
    let list = d.transactions.slice();
    if (isCustomer) list = me ? list.filter((t) => t.customerId === me.id) : [];
    if (f.status) list = list.filter((t) => S.txStatus(t) === f.status);
    if (f.from) list = list.filter((t) => t.date >= f.from);
    if (f.to) list = list.filter((t) => t.date <= f.to);
    if (f.q.trim()) {
      const q = f.q.trim().toLowerCase();
      list = list.filter((t) => t.number.toLowerCase().includes(q) || S.customerName(t.customerId).toLowerCase().includes(q) || S.vehicleLabel(t.vehicleId).toLowerCase().includes(q));
    }
    list.sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));

    const grand = list.filter((t) => !t.cancelled).reduce((s, t) => s + S.txTotal(t), 0);
    const paid = list.filter((t) => !t.cancelled).reduce((s, t) => s + S.txPaid(t), 0);
    const showSummary = user.role === "owner";

    const rows = list.map((t) => {
      const st = S.txStatus(t);
      const total = S.txTotal(t), dibayar = S.txPaid(t);
      return '<tr>' +
        '<td><div class="t-main">' + esc(t.number) + '</div><div class="t-sub">' + (t.reservationId ? "Dari reservasi" : "Servis langsung") + '</div></td>' +
        (isCustomer ? "" : '<td><div class="t-main">' + esc(S.customerName(t.customerId)) + '</div><div class="t-sub">' + esc(S.vehicleLabel(t.vehicleId)) + '</div></td>') +
        '<td>' + S.fmtDate(t.date) + '</td>' +
        '<td class="num"><div class="t-main">' + money(total) + '</div><div class="t-sub">Dibayar ' + money(dibayar) + '</div></td>' +
        '<td>' + A.payBadge(st) + '</td>' +
        '<td><div class="row-actions">' +
        '<button class="btn btn-sm" onclick="App.openTxDetail(\'' + t.id + '\')">Detail</button>' +
        (!isCustomer && !t.cancelled && st !== "Lunas" ? '<button class="btn btn-sm btn-primary" onclick="App.openPaymentModal(\'' + t.id + '\')">Bayar</button>' : '') +
        '</div></td></tr>';
    }).join("");

    const toolbar = '<div class="toolbar">' +
      '<div class="search">' + icon("search", 15) + '<input type="search" value="' + esc(f.q) + '" placeholder="Cari invoice / pelanggan..." onchange="App.setFilter(\'transactions\',\'q\',this.value)" onkeydown="if(event.key===\'Enter\'){this.blur()}" /></div>' +
      '<select onchange="App.setFilter(\'transactions\',\'status\',this.value)"><option value="">Semua status</option>' + statusOptions(f.status) + '</select>' +
      '<input type="date" value="' + esc(f.from) + '" onchange="App.setFilter(\'transactions\',\'from\',this.value)" title="Dari tanggal" />' +
      '<input type="date" value="' + esc(f.to) + '" onchange="App.setFilter(\'transactions\',\'to\',this.value)" title="Sampai tanggal" />' +
      (f.q || f.status || f.from || f.to ? '<button class="btn btn-sm" onclick="App.resetFilters(\'transactions\')">Reset</button>' : "") +
      '</div>';

    return A.pageHead(isCustomer ? "Invoice Saya" : "Transaksi & Invoice",
      isCustomer ? "Lihat tagihan, status pembayaran, dan invoice Anda." : "Catat tagihan servis, pembayaran, dan invoice pelanggan.",
      isCustomer ? "" : '<button class="btn btn-primary" onclick="App.openTxModal()">' + icon("plus", 15) + 'Buat Transaksi</button>') +
      (showSummary ? '<div class="stats" style="grid-template-columns:repeat(3,1fr)">' +
        A.stat("Total Tagihan", money(grand), "receipt", "", list.length + " transaksi") +
        A.stat("Sudah Dibayar", money(paid), "wallet", "green", "Termasuk pembayaran sebagian") +
        A.stat("Sisa Tagihan", money(grand - paid), "clock", grand - paid > 0 ? "red" : "green", "Belum diterima") +
        '</div>' : "") +
      '<div class="card"><div class="card-head"><div><h3>' + (isCustomer ? "Daftar Invoice" : "Daftar Transaksi") + '</h3><p>' + list.length + ' data ditemukan</p></div></div>' +
      '<div class="card-body">' + toolbar + '</div>' +
      (list.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Invoice</th>' + (isCustomer ? "" : '<th>Pelanggan</th>') + '<th>Tanggal</th><th class="num">Tagihan</th><th>Status</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        : A.empty("Belum ada transaksi", isCustomer ? "Invoice servis Anda akan tampil di sini." : "Buat transaksi dari reservasi atau servis langsung.", "receipt")) +
      '</div>';
  };

  /* ================= CREATE (full page) ================= */
  function txNewState(reservationId) {
    const d = S.get();
    const r = reservationId ? d.reservations.find((x) => x.id === reservationId) : null;
    const c = r ? S.customerById(r.customerId) : null;
    const v = r ? S.vehicleById(r.vehicleId) : null;
    let works = r ? (r.serviceIds || []).map((id) => S.serviceById(id)).filter(Boolean).map((s) => ({ name: s.name, price: Number(s.price) || 0 })) : [];
    let parts = [{ name: "", qty: 1, price: 0 }, { name: "", qty: 1, price: 0 }];
    let spkNumber = "";
    const spk = r ? S.spkOfReservation(r.id) : null;
    if (spk && (spk.items || []).length && ["Disetujui", "Dikerjakan", "Selesai"].includes(spk.status)) {
      const jasa = spk.items.filter((i) => i.type === "Jasa");
      const prt = spk.items.filter((i) => i.type === "Sparepart");
      works = jasa.map((i) => ({ name: i.name, price: Number(i.price) || 0 }));
      if (prt.length) parts = prt.map((i) => ({ name: i.name, qty: Number(i.qty) || 1, price: Number(i.price) || 0 }));
      spkNumber = spk.number;
    }
    if (!works.length) works = [{ name: "", price: 0 }, { name: "", price: 0 }];
    return {
      reservationId: r ? r.id : null,
      reservationCode: r ? r.code : "",
      reservationComplaint: r ? r.complaint : "",
      spkNumber: spkNumber,
      date: r ? r.date : S.todayISO(),
      client: { name: c ? c.name : "", phone: c ? c.phone : "", address: c ? c.address : "" },
      vehicle: { plate: v ? v.plate : "", model: v ? v.model : "", brand: v ? v.brand : "" },
      works: works,
      parts: parts
    };
  }

  function txWorkRow(w) {
    w = w || { name: "", price: 0 };
    return '<div class="tx-work-row">' +
      '<input type="text" class="tx-work-name" placeholder="Contoh: Ganti oli" value="' + esc(w.name) + '" oninput="App.txNewRecalc()" />' +
      '<input type="number" class="tx-work-price" min="0" step="1000" placeholder="0" value="' + esc(w.price) + '" oninput="App.txNewRecalc()" />' +
      '<button type="button" class="icon-btn danger" title="Hapus pekerjaan" onclick="this.parentElement.remove();App.txNewRecalc()">' + icon("trash", 14) + '</button>' +
      '</div>';
  }

  function txPartRow(p) {
    p = p || { name: "", qty: 1, price: 0 };
    return '<div class="tx-part-row">' +
      '<input type="text" class="tx-part-name" placeholder="Contoh: Filter oli" value="' + esc(p.name) + '" oninput="App.txNewRecalc()" />' +
      '<input type="number" class="tx-part-qty" min="0" step="1" value="' + esc(p.qty) + '" oninput="App.txNewRecalc()" />' +
      '<input type="number" class="tx-part-price" min="0" step="1000" value="' + esc(p.price) + '" oninput="App.txNewRecalc()" />' +
      '<span class="tx-part-line">Rp 0</span>' +
      '<button type="button" class="icon-btn danger" title="Hapus spare part" onclick="this.parentElement.remove();App.txNewRecalc()">' + icon("trash", 14) + '</button>' +
      '</div>';
  }

  function txFormPage() {
    const f = A.state.txForm || (A.state.txForm = txNewState());
    A.onRender(function () { try { A.txNewRecalc(); } catch (e) { } });
    return A.pageHead("Pencatatan Transaksi", "Input servis dan spare part, lalu simpan dan cetak nota.", '<button class="btn" onclick="App.txCancelForm()">Kembali</button>') +
      '<form id="txFormPage" onsubmit="event.preventDefault();App.txSavePage();">' +
      '<input type="hidden" name="date" value="' + esc(f.date) + '" />' +
      (f.reservationId ? '<div class="inv-note" style="margin:0 0 16px">Dibuat dari reservasi <b>' + esc(f.reservationCode) + '</b>' + (f.spkNumber ? ' · mengacu pada <b>' + esc(f.spkNumber) + '</b>' : '') + '</div>' : "") +

      '<section class="card tx-form-card">' +
      '<div class="card-head"><h3>1. Identitas klien</h3></div>' +
      '<div class="card-body"><div class="tx-form-grid-3">' +
      '<div class="field"><label>Nama</label><input type="text" name="clientName" placeholder="Nama" value="' + esc(f.client.name) + '" required /></div>' +
      '<div class="field"><label>No. telepon</label><input type="tel" name="clientPhone" placeholder="No. telepon" value="' + esc(f.client.phone) + '" required /></div>' +
      '<div class="field"><label>Alamat</label><input type="text" name="clientAddress" placeholder="Alamat" value="' + esc(f.client.address) + '" /></div>' +
      '</div></div></section>' +

      '<section class="card tx-form-card">' +
      '<div class="card-head"><h3>2. Identitas kendaraan</h3></div>' +
      '<div class="card-body"><div class="tx-form-grid-3">' +
      '<div class="field"><label>No. plat</label><input type="text" name="vehiclePlate" placeholder="No. plat" value="' + esc(f.vehicle.plate) + '" required style="text-transform:uppercase" /></div>' +
      '<div class="field"><label>Nama mobil</label><input type="text" name="vehicleModel" placeholder="Nama mobil" value="' + esc(f.vehicle.model) + '" required /></div>' +
      '<div class="field"><label>Merk mobil</label><input type="text" name="vehicleBrand" placeholder="Merk mobil" value="' + esc(f.vehicle.brand) + '" required /></div>' +
      '</div></div></section>' +

      '<section class="card tx-form-card">' +
      '<div class="card-head"><h3>3. Uraian pengerjaan</h3></div>' +
      '<div class="card-body">' +
      '<div class="tx-line-head"><span>Pekerjaan</span><span>Harga (Rp)</span><span></span></div>' +
      '<div id="txWorkRows">' + f.works.map(txWorkRow).join("") + '</div>' +
      '<div class="tx-sum-row"><span>Jumlah harga</span><b id="txWorkSum">Rp 0</b></div>' +
      '<div style="margin-top:12px"><button type="button" class="btn btn-soft" onclick="App.txAddWorkRow()">' + icon("plus", 14) + ' Tambah pekerjaan</button></div>' +
      '</div></section>' +

      '<section class="card tx-form-card">' +
      '<div class="card-head"><h3>4. Spare part</h3></div>' +
      '<div class="card-body">' +
      '<div class="tx-line-head tx-part-head"><span>Nama spare part</span><span>Qty</span><span>Harga satuan (Rp)</span><span style="text-align:right">Jumlah (Rp)</span><span></span></div>' +
      '<div id="txPartRows">' + f.parts.map(txPartRow).join("") + '</div>' +
      '<div style="margin-top:12px"><button type="button" class="btn btn-soft" onclick="App.txAddPartRow()">' + icon("plus", 14) + ' Tambah spare part</button></div>' +
      '</div></section>' +

      '<section class="card tx-form-card">' +
      '<div class="card-head"><h3>5. Total</h3></div>' +
      '<div class="card-body">' +
      '<div class="tx-total-lines"><span>Jasa: <b id="txWorkTotal">Rp 0</b></span><span>Spare part: <b id="txPartTotal">Rp 0</b></span></div>' +
      '<div class="tx-grand">Total: <b id="txGrandTotal">Rp 0</b></div>' +
      '<button type="submit" class="btn btn-success" style="margin-top:16px">Simpan &amp; cetak nota</button>' +
      '</div></section>' +
      '</form>';
  }

  function setTxText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  A.txNewRecalc = function () {
    const workRows = Array.from(document.querySelectorAll("#txWorkRows .tx-work-row"));
    let workTotal = 0;
    workRows.forEach((row) => {
      workTotal += Number((row.querySelector(".tx-work-price") || {}).value) || 0;
    });
    let partTotal = 0;
    Array.from(document.querySelectorAll("#txPartRows .tx-part-row")).forEach((row) => {
      const qty = Number((row.querySelector(".tx-part-qty") || {}).value) || 0;
      const price = Number((row.querySelector(".tx-part-price") || {}).value) || 0;
      const amount = qty * price;
      partTotal += amount;
      const line = row.querySelector(".tx-part-line");
      if (line) line.textContent = money(amount);
    });
    setTxText("txWorkSum", money(workTotal));
    setTxText("txWorkTotal", money(workTotal));
    setTxText("txPartTotal", money(partTotal));
    setTxText("txGrandTotal", money(workTotal + partTotal));
  };

  A.txAddWorkRow = function () {
    const wrap = document.getElementById("txWorkRows");
    if (!wrap) return;
    wrap.insertAdjacentHTML("beforeend", txWorkRow());
    A.txNewRecalc();
  };

  A.txAddPartRow = function () {
    const wrap = document.getElementById("txPartRows");
    if (!wrap) return;
    wrap.insertAdjacentHTML("beforeend", txPartRow());
    A.txNewRecalc();
  };

  A.txCancelForm = function () {
    A.state.txForm = null;
    A.refresh();
  };

  A.txSavePage = function () {
    const root = document.getElementById("txFormPage");
    if (!root) return;
    const val = (sel) => String((root.querySelector(sel) || {}).value || "").trim();
    const clientName = val('[name="clientName"]');
    const clientPhone = val('[name="clientPhone"]');
    const clientAddress = val('[name="clientAddress"]');
    const plate = val('[name="vehiclePlate"]').toUpperCase();
    const model = val('[name="vehicleModel"]');
    const brand = val('[name="vehicleBrand"]');
    const date = val('[name="date"]') || S.todayISO();

    if (!clientName || !clientPhone || !plate || !model || !brand) {
      A.toast("Lengkapi identitas klien dan kendaraan.", "error");
      return;
    }

    const works = Array.from(root.querySelectorAll("#txWorkRows .tx-work-row")).map((row) => ({
      name: String((row.querySelector(".tx-work-name") || {}).value || "").trim(),
      price: Number((row.querySelector(".tx-work-price") || {}).value) || 0
    })).filter((w) => w.name);
    const parts = Array.from(root.querySelectorAll("#txPartRows .tx-part-row")).map((row) => ({
      name: String((row.querySelector(".tx-part-name") || {}).value || "").trim(),
      qty: Number((row.querySelector(".tx-part-qty") || {}).value) || 0,
      price: Number((row.querySelector(".tx-part-price") || {}).value) || 0
    })).filter((p) => p.name && p.qty > 0);

    if (!works.length && !parts.length) {
      A.toast("Tambahkan minimal satu pekerjaan atau spare part.", "error");
      return;
    }

    const workTotal = works.reduce((s, w) => s + w.price, 0);
    const partTotal = parts.reduce((s, p) => s + p.qty * p.price, 0);
    if (workTotal + partTotal <= 0) {
      A.toast("Isi harga pekerjaan atau spare part terlebih dahulu.", "error");
      return;
    }

    const d = S.get();
    const digits = (s) => String(s || "").replace(/\D/g, "");
    const phoneDigits = digits(clientPhone);
    let customer = (phoneDigits ? d.customers.find((c) => digits(c.phone) === phoneDigits) : null) ||
      d.customers.find((c) => String(c.name || "").toLowerCase() === clientName.toLowerCase());
    if (!customer) {
      customer = { id: S.uid("c"), userId: null, name: clientName, phone: clientPhone, email: "", address: clientAddress, createdAt: S.nowISO() };
      d.customers.push(customer);
    } else {
      customer.name = clientName;
      customer.phone = clientPhone;
      if (clientAddress) customer.address = clientAddress;
    }

    let vehicle = d.vehicles.find((v) => v.customerId === customer.id && String(v.plate || "").toUpperCase() === plate) ||
      d.vehicles.find((v) => String(v.plate || "").toUpperCase() === plate);
    if (!vehicle) {
      vehicle = { id: S.uid("v"), customerId: customer.id, plate: plate, brand: brand, model: model, year: new Date().getFullYear(), type: "Mobil", color: "", createdAt: S.nowISO() };
      d.vehicles.push(vehicle);
    } else {
      vehicle.customerId = customer.id;
      vehicle.plate = plate;
      vehicle.brand = brand;
      vehicle.model = model;
      vehicle.type = "Mobil";
    }

    const pad2 = (n) => String(n).padStart(2, "0");
    const items = works.map((w, i) => ({ type: "Jasa", code: "JSA-" + pad2(i + 1), name: w.name, qty: 1, price: w.price }))
      .concat(parts.map((p, i) => ({ type: "Sparepart", code: "SPR-" + pad2(i + 1), name: p.name, qty: p.qty, price: p.price })));

    let number = S.nextInvoiceNumber(date);
    while (d.transactions.some((t) => t.number === number)) {
      const partsNo = number.split("-");
      partsNo[partsNo.length - 1] = String(Number(partsNo[partsNo.length - 1]) + 1).padStart(3, "0");
      number = partsNo.join("-");
    }

    const f = A.state.txForm || {};
    const tx = {
      id: S.uid("t"), number: number, customerId: customer.id, vehicleId: vehicle.id,
      reservationId: f.reservationId || null, date: date, items: items,
      fee: 0, notes: "", payments: [], cancelled: false, cancelReason: "", createdAt: S.nowISO()
    };
    d.transactions.push(tx);

    const r = f.reservationId ? d.reservations.find((x) => x.id === f.reservationId) : null;
    if (r && !["Selesai", "Dibatalkan", "Ditolak"].includes(r.status)) {
      r.status = "Selesai";
      r.history = r.history || [];
      r.history.push({ at: S.nowISO(), status: "Selesai", note: "Transaksi " + number + " dibuat.", by: A.user.name });
    }

    const spkRec = f.reservationId ? (d.spk || []).find((s) => s.reservationId === f.reservationId) : null;
    if (spkRec && spkRec.status !== "Ditolak") {
      spkRec.status = "Selesai";
      spkRec.history = spkRec.history || [];
      spkRec.history.push({ at: S.nowISO(), status: "Selesai", note: "Invoice " + number + " dibuat dari SPK.", by: A.user.name });
    }

    d.serviceHistory.push({
      id: S.uid("sh"), vehicleId: vehicle.id, customerId: customer.id, transactionId: tx.id,
      date: date, complaint: (r ? r.complaint : "") || "Servis langsung",
      work: works.map((w) => w.name).join(", ") || "Servis spare part",
      mechanic: "Tim Bengkel", odometer: 0
    });

    S.save();
    S.log("Transaksi", "Membuat transaksi " + number + " sebesar " + money(S.txTotal(tx)) + ".", A.user);
    A.state.txForm = null;
    A.toast("Transaksi " + number + " berhasil disimpan.", "success");
    A.refresh();
    setTimeout(() => A.openTxDetail(tx.id), 250);
  };

  A.openTxModal = function (reservationId) {
    A.state.txForm = txNewState(reservationId);
    const hash = "#/transactions";
    if (location.hash === hash) A.refresh();
    else location.hash = hash;
  };


  /* ================= DETAIL ================= */
  function invoiceContent(tx, detailed, audience) {
    const d = S.get();
    const st = d.settings;
    const c = S.customerById(tx.customerId) || {};
    const v = S.vehicleById(tx.vehicleId);
    const subtitle = v ? (v.brand + " " + v.model + " · " + v.plate) : "-";
    const isCustomer = audience === "customer";
    const items = (tx.items || []).filter((i) => !isCustomer || i.type === "Jasa");
    const visibleSubtotal = items.reduce((s, i) => s + Number(i.qty) * Number(i.price), 0);
    const subtotal = S.txSubtotal(tx);
    const total = S.txTotal(tx);
    const paid = S.txPaid(tx);
    const sisa = Math.max(0, total - paid);
    const stStatus = S.txStatus(tx);
    const stampColor = stStatus === "Lunas" ? "#15803d" : stStatus === "Dibatalkan" ? "#64748b" : "#b91c1c";
    const itemRows = items.length ? items.map((i) => {
      if (isCustomer) {
        return '<tr><td class="t-sub">' + esc(i.code || "-") + '</td>' +
          '<td class="t-main">' + esc(i.name) + '</td><td class="num">' + i.qty + '</td>' +
          '<td class="num">' + money(i.price) + '</td><td class="num strong">' + money(i.qty * i.price) + '</td></tr>';
      }
      return '<tr><td class="t-sub">' + esc(i.code || "-") + '</td>' +
        '<td><span class="badge ' + (i.type === "Jasa" ? "badge-blue" : "badge-violet") + '">' + esc(i.type) + '</span></td>' +
        '<td class="t-main">' + esc(i.name) + '</td><td class="num">' + i.qty + '</td><td class="num">' + money(i.price) + '</td><td class="num strong">' + money(i.qty * i.price) + '</td></tr>';
    }).join("") : '<tr><td colspan="' + (isCustomer ? "5" : "6") + '" class="text-muted">Tidak ada rincian servis.</td></tr>';

    return '<div class="inv-head"><div>' +
      '<h2>' + esc(st.workshopName) + '</h2>' +
      '<div class="muted">' + esc(st.address) + '<br/>' + esc(st.phone) + '</div>' +
      '</div><div class="inv-meta"><b>' + (isCustomer ? "INVOICE CUSTOMER" : "INVOICE INTERNAL") + '</b>' + esc(tx.number) + '<br/>' + S.fmtDate(tx.date) +
      '<div><span class="inv-stamp" style="color:' + stampColor + ';border-color:' + stampColor + '">' + esc(stStatus).toUpperCase() + '</span></div></div></div>' +
      '<div class="inv-parties"><div><span>Ditagihkan Kepada</span><b>' + esc(c.name || "-") + '</b>' +
      '<p>' + esc(c.phone || "") + (c.email ? " · " + esc(c.email) : "") + '</p><p>' + esc(c.address || "") + '</p></div>' +
      '<div><span>Kendaraan</span><b>' + esc(subtitle) + '</b><p>' + (v ? esc(v.type + " · " + v.year + " · " + (v.color || "-")) : "") + '</p></div></div>' +
      '<div class="table-wrap"><table class="tbl" style="min-width:600px"><thead><tr>' +
      (isCustomer
        ? '<th>Kode</th><th>Servis</th><th class="num">Qty</th><th class="num">Harga</th><th class="num">Subtotal</th>'
        : '<th>Kode</th><th>Jenis</th><th>Item</th><th class="num">Qty</th><th class="num">Harga</th><th class="num">Subtotal</th>') +
      '</tr></thead><tbody>' + itemRows + '</tbody></table></div>' +
      '<div class="inv-totals">' +
      '<div class="inv-total-row"><span>' + (isCustomer ? "Subtotal Servis" : "Subtotal") + '</span><b>' + money(isCustomer ? visibleSubtotal : subtotal) + '</b></div>' +
      (tx.fee ? '<div class="inv-total-row"><span>Biaya tambahan</span><b>' + money(tx.fee) + '</b></div>' : "") +
      '<div class="inv-total-row grand"><span>Total Tagihan</span><b>' + money(total) + '</b></div>' +
      (detailed ? '<div class="inv-total-row"><span>Dibayar</span><b>' + money(paid) + '</b></div>' +
        '<div class="inv-total-row"><span>Sisa Tagihan</span><b class="' + (sisa ? "text-red" : "text-green") + '">' + money(sisa) + '</b></div>' : "") +
      '</div>' +
      (isCustomer ? '<div class="inv-note">Total tagihan mencakup seluruh pekerjaan servis dan material yang digunakan.</div>' : '<div class="inv-note">Dokumen internal — memuat rincian servis dan sparepart.</div>') +
      '<div class="inv-note"><b>Note:</b> Garansi 3 bulan</div>' +
      (tx.notes ? '<div class="inv-note">Catatan: ' + esc(tx.notes) + '</div>' : "") +
      (tx.cancelled ? '<div class="inv-note" style="background:#fef2f2;color:#b91c1c">Transaksi dibatalkan. Alasan: ' + esc(tx.cancelReason || "-") + '</div>' : "") +
      (tx.reservationId ? '<div class="inv-note">Terhubung dengan reservasi ' + esc((S.get().reservations.find((r) => r.id === tx.reservationId) || {}).code || "-") + '.</div>' : "");
  }

  A.openTxDetail = function (txId) {
    const d = S.get();
    const tx = d.transactions.find((t) => t.id === txId);
    if (!tx) return;
    const st = S.txStatus(tx);
    const isStaff = A.user.role !== "customer";
    const canPay = isStaff && !tx.cancelled && st !== "Lunas";
    const pending = (tx.payments || []).filter((p) => p.status === "Menunggu Verifikasi");

    const paymentsHTML = (tx.payments && tx.payments.length) ?
      '<div class="table-wrap" style="margin-top:8px"><table class="tbl"><thead><tr><th>Tanggal</th><th>Metode</th><th class="num">Nominal</th><th>Verifikasi</th><th></th></tr></thead><tbody>' +
      tx.payments.map((p) => '<tr><td>' + S.fmtDate(p.date) + '</td><td>' + esc(p.method) + '<div class="t-sub">' + esc(p.note || "") + '</div></td>' +
        '<td class="num strong">' + money(p.amount) + '</td><td>' + (p.status === "Diterima" ? '<span class="badge badge-green">Diterima</span>' : '<span class="badge badge-blue">Menunggu Verifikasi</span>') + '</td>' +
        '<td class="text-right">' + (p.status === "Menunggu Verifikasi" && isStaff ? '<button class="btn btn-sm btn-success" onclick="App.verifyPayment(\'' + tx.id + '\',\'' + p.id + '\')">Verifikasi</button>' : '') + '</td></tr>').join("") +
      '</tbody></table></div>' : '<p class="text-muted mt-8">Belum ada pembayaran tercatat.</p>';

    const actions = '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px">' +
      (canPay ? '<button class="btn btn-primary" onclick="App.openPaymentModal(\'' + tx.id + '\')">' + icon("plus", 14) + 'Catat Pembayaran</button>' : "") +
      (isStaff
        ? '<button class="btn" onclick="App.downloadInvoicePDF(\'' + tx.id + '\',\'customer\')">' + icon("download", 14) + 'Cetak Customer (PDF)</button>' +
          '<button class="btn" onclick="App.downloadInvoicePDF(\'' + tx.id + '\',\'internal\')">' + icon("download", 14) + 'Cetak Internal (PDF)</button>'
        : '<button class="btn" onclick="App.downloadInvoicePDF(\'' + tx.id + '\',\'customer\')">' + icon("download", 14) + 'Cetak Invoice (PDF)</button>') +
      (A.user.role === "owner" && !tx.cancelled ? '<button class="btn btn-danger" onclick="App.cancelTx(\'' + tx.id + '\')">Batalkan Transaksi</button>' : "") +
      '</div>' +
      '<div class="hint" style="margin-top:8px">Cetak Customer dan Cetak Internal menghasilkan file PDF yang diunduh otomatis.</div>';

    const body = '<div class="invoice-box">' + invoiceContent(tx, true, isStaff ? "internal" : "customer") + '</div>' +
      '<div class="divider"></div><div class="section-title">Riwayat Pembayaran</div>' + paymentsHTML +
      (pending.length ? '<div class="inv-note" style="background:#e7f3ec;color:#1b4c3b">Ada ' + pending.length + ' pembayaran menunggu verifikasi. Verifikasi untuk mengakui pemasukan.</div>' : "") +
      actions;

    A.modal({ title: "Detail Transaksi", subtitle: tx.number + " · " + S.customerName(tx.customerId), wide: true, body: body, submitLabel: null });
  };

  /* ================= PAYMENT ================= */
  A.openPaymentModal = function (txId) {
    const tx = S.get().transactions.find((t) => t.id === txId);
    if (!tx) return;
    const remaining = Math.max(0, S.txTotal(tx) - S.txPaid(tx));
    A.modal({
      title: "Catat Pembayaran", subtitle: tx.number + " · Sisa tagihan " + money(remaining),
      body: '<form id="modalForm"><div class="form-grid">' +
        '<div class="field"><label>Nominal (Rp) *</label><input type="number" name="amount" min="0" step="1" required value="' + remaining + '" /></div>' +
        '<div class="field"><label>Tanggal *</label><input type="date" name="date" required value="' + S.todayISO() + '" /></div>' +
        '<div class="field"><label>Metode pembayaran *</label><select name="method">' +
        ["Tunai", "Transfer Bank", "QRIS", "Kartu Debit/Kredit"].map((m) => '<option>' + m + '</option>').join("") + '</select></div>' +
        '<div class="field"><label>Status verifikasi *</label><select name="status"><option value="Diterima">Diterima (langsung tercatat)</option><option value="Menunggu Verifikasi">Menunggu Verifikasi</option></select></div>' +
        '<div class="field full"><label>Catatan</label><input type="text" name="note" placeholder="Nomor referensi / keterangan (opsional)" /></div>' +
        '</div><div class="inv-note">Pembayaran berstatus <b>Diterima</b> otomatis dicatat sebagai pemasukan. Status <b>Menunggu Verifikasi</b> belum dihitung lunas.</div>' +
        '</form>',
      submitLabel: "Simpan Pembayaran",
      onSubmit: function (fd) {
        const amount = Number(fd.get("amount")) || 0;
        const status = String(fd.get("status") || "Diterima");
        if (amount <= 0) { A.toast("Nominal pembayaran harus lebih dari 0.", "error"); return; }
        if (amount > remaining + 0.5) { A.toast("Nominal melebihi sisa tagihan (" + money(remaining) + ").", "error"); return; }
        const payment = {
          id: S.uid("p"), date: String(fd.get("date") || S.todayISO()), amount: amount,
          method: String(fd.get("method") || "Tunai"), status: status,
          note: String(fd.get("note") || "").trim(), by: A.user.name, createdAt: S.nowISO()
        };
        tx.payments = tx.payments || [];
        tx.payments.push(payment);
        S.save();
        if (status === "Diterima") S.addIncomeFromPayment(tx, payment, A.user);
        S.log("Pembayaran", "Mencatat pembayaran " + money(amount) + " (" + status + ") untuk " + tx.number + ".", A.user);
        A.closeModal();
        A.toast("Pembayaran berhasil dicatat.", "success");
        A.refresh();
        setTimeout(() => A.openTxDetail(tx.id), 250);
      }
    });
  };

  A.verifyPayment = function (txId, paymentId) {
    const tx = S.get().transactions.find((t) => t.id === txId);
    if (!tx) return;
    const p = (tx.payments || []).find((x) => x.id === paymentId);
    if (!p) return;
    p.status = "Diterima";
    S.save();
    S.addIncomeFromPayment(tx, p, A.user);
    S.log("Pembayaran", "Memverifikasi pembayaran " + money(p.amount) + " untuk " + tx.number + ".", A.user);
    A.toast("Pembayaran diverifikasi dan dicatat sebagai pemasukan.", "success");
    A.closeModal();
    A.refresh();
    setTimeout(() => A.openTxDetail(txId), 250);
  };

  A.cancelTx = function (txId) {
    const tx = S.get().transactions.find((t) => t.id === txId);
    if (!tx) return;
    A.askReason({
      title: "Batalkan Transaksi", subtitle: tx.number, label: "Alasan pembatalan", danger: true, submitLabel: "Batalkan Transaksi",
      onSubmit: function (reason) {
        tx.cancelled = true;
        tx.cancelReason = reason;
        const paid = S.txPaid(tx);
        if (paid > 0) {
          const d = S.get();
          d.financial.push({
            id: S.uid("f"), type: "expense", category: "Refund/Pembatalan",
            date: S.todayISO(), amount: paid,
            note: "Pengembalian dana " + tx.number + " — " + reason,
            transactionId: tx.id, createdBy: A.user.id, createdAt: S.nowISO(), audit: []
          });
        }
        S.save();
        S.log("Transaksi", "Membatalkan transaksi " + tx.number + ". Alasan: " + reason, A.user);
        A.closeModal();
        A.toast("Transaksi dibatalkan.", "success");
        A.refresh();
      }
    });
  };

  /* ================= PDF ================= */
  A.downloadInvoicePDF = function (txId, audience) {
    const tx = S.get().transactions.find((t) => t.id === txId);
    if (!tx) return;
    const JsPDF = window.jspdf && window.jspdf.jsPDF;
    if (!JsPDF) {
      A.toast("Library PDF tidak tersedia. Membuka dialog cetak.", "error");
      A.printInvoice(txId, audience);
      return;
    }

    const isCustomer = audience === "customer";
    const d = S.get();
    const st = d.settings || {};
    const c = S.customerById(tx.customerId) || {};
    const v = S.vehicleById(tx.vehicleId);
    const items = (tx.items || []).filter((i) => !isCustomer || i.type === "Jasa");
    const visibleSubtotal = items.reduce((s, i) => s + Number(i.qty) * Number(i.price), 0);
    const subtotal = S.txSubtotal(tx);
    const total = S.txTotal(tx);
    const paid = S.txPaid(tx);
    const sisa = Math.max(0, total - paid);
    const status = S.txStatus(tx);
    const doc = new JsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    const M = 14, RIGHT = 196, W = RIGHT - M;
    let y = 0;

    const setColor = (rgb) => doc.setTextColor(rgb[0], rgb[1], rgb[2]);
    const text = (value, x, yy, opts) => doc.text(String(value == null ? "" : value), x, yy, opts || {});

    doc.setProperties({
      title: tx.number + (isCustomer ? " - Customer" : " - Internal"),
      subject: "Invoice " + tx.number,
      author: st.workshopName || "Bengkel Dunia Mobil"
    });

    /* Header */
    doc.setFont("helvetica", "bold"); doc.setFontSize(16); setColor([11, 15, 13]);
    text(st.workshopName || "-", M, 18);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); setColor([100, 116, 139]);
    let hy = 23;
    const addrLines = doc.splitTextToSize(String(st.address || "-"), 108);
    doc.text(addrLines, M, hy); hy += addrLines.length * 3.8;
    text(String(st.phone || "-"), M, hy);

    doc.setFont("helvetica", "bold"); doc.setFontSize(13); setColor([39, 127, 83]);
    text(isCustomer ? "INVOICE CUSTOMER" : "INVOICE INTERNAL", RIGHT, 18, { align: "right" });
    doc.setFontSize(9.5); setColor([11, 15, 13]);
    text(tx.number, RIGHT, 23, { align: "right" });
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); setColor([100, 116, 139]);
    text(S.fmtDate(tx.date), RIGHT, 27.5, { align: "right" });
    doc.setFont("helvetica", "bold"); doc.setFontSize(8.5);
    setColor(status === "Lunas" ? [21, 128, 61] : status === "Dibatalkan" ? [100, 116, 139] : [185, 28, 28]);
    text(status.toUpperCase(), RIGHT, 32, { align: "right" });

    y = 37;
    doc.setDrawColor(39, 127, 83); doc.setLineWidth(0.6);
    doc.line(M, y, RIGHT, y);

    /* Parties */
    y = 44;
    doc.setFont("helvetica", "bold"); doc.setFontSize(7.5); setColor([100, 116, 139]);
    text("DITAGIHKAN KEPADA", M, y);
    doc.setFontSize(9.5); setColor([11, 15, 13]);
    text(c.name || "-", M, y + 5);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.3); setColor([100, 116, 139]);
    let ly = y + 9.5;
    const contact = [c.phone, c.email].filter(Boolean).join(" · ");
    if (contact) { text(contact, M, ly); ly += 4; }
    if (c.address) {
      const cAddr = doc.splitTextToSize(String(c.address), 82);
      doc.text(cAddr, M, ly); ly += cAddr.length * 3.7;
    }

    doc.setFont("helvetica", "bold"); doc.setFontSize(7.5); setColor([100, 116, 139]);
    text("KENDARAAN", 110, y);
    doc.setFontSize(9.5); setColor([11, 15, 13]);
    text(v ? v.brand + " " + v.model + " · " + v.plate : "-", 110, y + 5);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.3); setColor([100, 116, 139]);
    if (v) text(String(v.type || "Mobil") + " · " + String(v.year || "-") + " · " + String(v.color || "-"), 110, y + 9.5);

    y = Math.max(ly, y + 13) + 6;

    /* Table */
    const cols = isCustomer
      ? [
          { label: "No", w: 8, align: "left" },
          { label: "Kode", w: 28, align: "left" },
          { label: "Servis", w: 86, align: "left", name: true },
          { label: "Qty", w: 12, align: "right" },
          { label: "Harga", w: 24, align: "right" },
          { label: "Subtotal", w: 24, align: "right" }
        ]
      : [
          { label: "No", w: 8, align: "left" },
          { label: "Kode", w: 26, align: "left" },
          { label: "Jenis", w: 18, align: "left" },
          { label: "Item", w: 60, align: "left", name: true },
          { label: "Qty", w: 10, align: "right" },
          { label: "Harga", w: 30, align: "right" },
          { label: "Subtotal", w: 30, align: "right" }
        ];
    const nameCol = isCustomer ? 2 : 3;

    const drawHead = () => {
      doc.setFillColor(241, 245, 249);
      doc.rect(M, y, W, 7, "F");
      doc.setFont("helvetica", "bold"); doc.setFontSize(7.2); setColor([71, 85, 105]);
      let x = M;
      cols.forEach((col) => {
        text(col.label, col.align === "right" ? x + col.w - 1.5 : x + 1.5, y + 4.8, { align: col.align });
        x += col.w;
      });
      y += 7;
    };

    drawHead();
    if (!items.length) {
      doc.setFont("helvetica", "normal"); doc.setFontSize(8); setColor([100, 116, 139]);
      text("Tidak ada rincian servis.", M + 1.5, y + 4.5);
      y += 7;
    } else {
      items.forEach((item, idx) => {
        const cells = isCustomer
          ? [String(idx + 1), item.code || "-", item.name || "-", String(item.qty), money(item.price), money(item.qty * item.price)]
          : [String(idx + 1), item.code || "-", item.type || "-", item.name || "-", String(item.qty), money(item.price), money(item.qty * item.price)];
        const lines = doc.splitTextToSize(String(cells[nameCol]), cols[nameCol].w - 3);
        const rowH = Math.max(6.2, lines.length * 3.4 + 2.6);
        if (y + rowH > 262) {
          doc.addPage();
          y = 18;
          drawHead();
        }
        doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.15);
        doc.line(M, y + rowH, RIGHT, y + rowH);
        doc.setFont("helvetica", "normal"); doc.setFontSize(7.9); setColor([11, 15, 13]);
        let x = M;
        cells.forEach((cell, ci) => {
          const col = cols[ci];
          if (ci === nameCol) {
            doc.text(lines, x + 1.5, y + 4.2);
          } else {
            text(cell, col.align === "right" ? x + col.w - 1.5 : x + 1.5, y + 4.2, { align: col.align });
          }
          x += col.w;
        });
        y += rowH;
      });
    }

    /* Totals */
    if (y + 58 > 284) { doc.addPage(); y = 18; }
    y += 6;
    const boxW = 82, boxX = RIGHT - boxW;
    const totalRows = [
      { label: isCustomer ? "Subtotal Servis" : "Subtotal", value: money(isCustomer ? visibleSubtotal : subtotal) }
    ];
    if (tx.fee) totalRows.push({ label: "Biaya tambahan", value: money(tx.fee) });
    totalRows.push({ label: "Total Tagihan", value: money(total), bold: true, size: 11, line: true });
    totalRows.push({ label: "Dibayar", value: money(paid) });
    totalRows.push({ label: "Sisa Tagihan", value: money(sisa), bold: true, color: sisa ? [185, 28, 28] : [21, 128, 61] });

    totalRows.forEach((row) => {
      if (row.line) {
        doc.setDrawColor(203, 213, 225); doc.setLineWidth(0.3);
        doc.line(boxX, y, RIGHT, y);
        y += 4.5;
      }
      doc.setFont("helvetica", row.bold ? "bold" : "normal");
      doc.setFontSize(row.size || 8.8);
      setColor(row.color || [11, 15, 13]);
      text(row.label, boxX, y);
      text(row.value, RIGHT, y, { align: "right" });
      y += row.size && row.size > 10 ? 6.5 : 5.2;
    });

    /* Notes */
    y += 4;
    const notes = [];
    notes.push(isCustomer
      ? "Total tagihan mencakup seluruh pekerjaan servis dan material yang digunakan."
      : "Dokumen internal - memuat rincian servis dan sparepart.");
    if (tx.notes) notes.push("Catatan: " + tx.notes);
    notes.push("Note: Garansi 3 bulan");
    if (tx.cancelled) notes.push("Transaksi dibatalkan. Alasan: " + (tx.cancelReason || "-"));
    const res = tx.reservationId ? d.reservations.find((r) => r.id === tx.reservationId) : null;
    if (res) notes.push("Terhubung dengan reservasi " + res.code + ".");
    notes.push("Pembayaran diterima: " + (tx.payments && tx.payments.length
      ? tx.payments.map((p) => p.method + " " + money(p.amount)).join(", ")
      : "-"));

    notes.forEach((note) => {
      const lines = doc.splitTextToSize(note, W - 8);
      const h = lines.length * 3.7 + 3.5;
      if (y + h > 278) { doc.addPage(); y = 18; }
      doc.setFillColor(248, 250, 252);
      doc.rect(M, y, W, h, "F");
      doc.setFont("helvetica", "normal"); doc.setFontSize(7.6); setColor([100, 116, 139]);
      doc.text(lines, M + 3, y + 4);
      y += h + 2;
    });

    /* Footer */
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); setColor([100, 116, 139]);
    text("Terima kasih telah mempercayakan kendaraan Anda kepada " + (st.workshopName || "bengkel") + ".", 105, 288, { align: "center" });

    doc.save(tx.number + (isCustomer ? "-Customer" : "-Internal") + ".pdf");
  };

  /* ================= PRINT ================= */
  A.printInvoice = function (txId, audience) {
    const tx = S.get().transactions.find((t) => t.id === txId);
    if (!tx) return;
    const isCustomer = audience === "customer";
    const d = S.get();
    const c = S.customerById(tx.customerId) || {};
    const v = S.vehicleById(tx.vehicleId);
    const items = (tx.items || []).filter((i) => !isCustomer || i.type === "Jasa");
    const visibleSubtotal = items.reduce((s, i) => s + Number(i.qty) * Number(i.price), 0);
    const subtotal = S.txSubtotal(tx);
    const total = S.txTotal(tx), paid = S.txPaid(tx);
    const docLabel = isCustomer ? "INVOICE CUSTOMER" : "INVOICE INTERNAL";
    const rows = items.length ? items.map((i) => isCustomer
      ? '<tr><td>' + esc(i.code || "-") + '</td><td>' + esc(i.name) + '</td><td style="text-align:right">' + i.qty + '</td><td style="text-align:right">' + money(i.price) + '</td><td style="text-align:right">' + money(i.qty * i.price) + '</td></tr>'
      : '<tr><td>' + esc(i.code || "-") + '</td><td>' + esc(i.type) + '</td><td>' + esc(i.name) + '</td><td style="text-align:right">' + i.qty + '</td><td style="text-align:right">' + money(i.price) + '</td><td style="text-align:right">' + money(i.qty * i.price) + '</td></tr>'
    ).join("") : '<tr><td colspan="' + (isCustomer ? "5" : "6") + '" class="muted">Tidak ada rincian servis.</td></tr>';
    const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(tx.number + (isCustomer ? " - Customer" : " - Internal")) + '</title>' +
      '<style>body{font-family:Segoe UI,Arial,sans-serif;color:#0b0f0d;padding:36px;font-size:13px}h1{font-size:22px;margin:0}h2{font-size:15px;margin:24px 0 8px}.muted{color:#64748b;font-size:12px}.head{display:flex;justify-content:space-between;gap:20px;border-bottom:2px solid #277F53;padding-bottom:14px}.meta{text-align:right}.meta b{display:block;font-size:18px;color:#277F53}table{width:100%;border-collapse:collapse;margin-top:14px}th{background:#f1f5f9;text-align:left;padding:8px;font-size:11px;text-transform:uppercase;letter-spacing:.05em}td{padding:8px;border-bottom:1px solid #e2e8f0}.right{text-align:right}.totals{margin-left:auto;width:300px;margin-top:14px}.row{display:flex;justify-content:space-between;padding:5px 0}.grand{border-top:1px solid #cbd5e1;font-weight:700;font-size:15px;padding-top:9px}.note{background:#f8fafc;padding:10px;border-radius:6px;margin-top:18px;font-size:11px;color:#64748b}.stamp{display:inline-block;padding:4px 10px;border:2px solid;border-radius:5px;font-weight:700;font-size:10px;letter-spacing:.08em;margin-top:6px}.thanks{margin-top:26px;text-align:center;color:#64748b;font-size:12px}</style></head><body>' +
      '<div class="head"><div><h1>' + esc(d.settings.workshopName) + '</h1><div class="muted">' + esc(d.settings.address) + '<br/>' + esc(d.settings.phone) + '</div></div>' +
      '<div class="meta"><b>' + docLabel + '</b>' + esc(tx.number) + '<br/>' + S.fmtDate(tx.date) +
      '<div><span class="stamp" style="color:' + (S.txStatus(tx) === "Lunas" ? "#15803d" : "#b45309") + ';border-color:currentColor">' + esc(S.txStatus(tx).toUpperCase()) + '</span></div></div></div>' +
      '<h2>Ditagihkan Kepada</h2><div><b>' + esc(c.name || "-") + '</b><div class="muted">' + esc(c.phone || "") + ' · ' + esc(c.email || "") + '<br/>' + esc(c.address || "") + '</div></div>' +
      '<h2>Kendaraan</h2><div><b>' + esc(v ? v.plate : "-") + '</b><div class="muted">' + esc(v ? v.brand + " " + v.model + " · " + v.year : "") + '</div></div>' +
      '<table><thead><tr>' + (isCustomer
        ? '<th>Kode</th><th>Servis</th><th class="right">Qty</th><th class="right">Harga</th><th class="right">Subtotal</th>'
        : '<th>Kode</th><th>Jenis</th><th>Item</th><th class="right">Qty</th><th class="right">Harga</th><th class="right">Subtotal</th>') +
      '</tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="totals"><div class="row"><span>' + (isCustomer ? "Subtotal Servis" : "Subtotal") + '</span><b>' + money(isCustomer ? visibleSubtotal : subtotal) + '</b></div>' +
      (tx.fee ? '<div class="row"><span>Biaya tambahan</span><b>' + money(tx.fee) + '</b></div>' : "") +
      '<div class="row grand"><span>Total Tagihan</span><b>' + money(total) + '</b></div>' +
      '<div class="row"><span>Dibayar</span><b>' + money(paid) + '</b></div>' +
      '<div class="row"><span>Sisa</span><b>' + money(Math.max(0, total - paid)) + '</b></div></div>' +
      (isCustomer
        ? '<div class="note">Total tagihan mencakup seluruh pekerjaan servis dan material yang digunakan.</div>'
        : '<div class="note">Dokumen internal — memuat rincian servis dan sparepart.</div>') +
      '<div class="note"><b>Note:</b> Garansi 3 bulan</div>' +
      (tx.notes ? '<div class="note">Catatan: ' + esc(tx.notes) + '</div>' : "") +
      '<div class="note">Pembayaran diterima: ' + (tx.payments && tx.payments.length ? tx.payments.map((p) => esc(p.method) + " " + money(p.amount)).join(", ") : "-") + '</div>' +
      '<div class="thanks">Terima kasih telah mempercayakan kendaraan Anda kepada ' + esc(d.settings.workshopName) + '.</div>' +
      '</body></html>';
    A.printWindow(html);
  };
})();
