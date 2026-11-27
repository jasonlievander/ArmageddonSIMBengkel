/* ============================================================
   CRM Bengkel — Akun Admin, Pengaturan, Profil, Notifikasi
   ============================================================ */
(function () {
  "use strict";
  const S = window.Store;
  const A = window.App;
  const esc = A.esc, icon = A.icon;

  /* ============================================================
     AKUN ADMIN (Owner)
     ============================================================ */
  A.views.users = function () {
    const d = S.get();
    const f = A.filters.users;
    const q = f.q.trim().toLowerCase();
    let admins = d.users.filter((u) => u.role === "admin");
    if (q) admins = admins.filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
    const customers = d.users.filter((u) => u.role === "customer");

    const rows = admins.map((u) =>
      '<tr><td><div style="display:flex;align-items:center;gap:10px"><div class="avatar amber">' + A.initials(u.name) + '</div>' +
      '<div><div class="t-main">' + esc(u.name) + (u.id === A.user.id ? ' <span class="badge badge-blue">Anda</span>' : "") + '</div><div class="t-sub">' + esc(u.email) + '</div></div></div></td>' +
      '<td>' + esc(u.phone || "-") + '</td>' +
      '<td>' + (u.status === "active" ? '<span class="badge badge-green">Aktif</span>' : '<span class="badge badge-gray">Nonaktif</span>') + '</td>' +
      '<td class="t-sub">' + S.fmtDate(u.createdAt) + '</td>' +
      '<td><div class="row-actions">' +
      '<button class="icon-btn" title="Ubah" onclick="App.openUserModal(\'' + u.id + '\')">' + icon("edit", 14) + '</button>' +
      '<button class="icon-btn ' + (u.status === "active" ? "danger" : "") + '" title="' + (u.status === "active" ? "Nonaktifkan" : "Aktifkan") + '" onclick="App.toggleUser(\'' + u.id + '\')">' + icon(u.status === "active" ? "eyeoff" : "check", 14) + '</button>' +
      '</div></td></tr>'
    ).join("");

    return A.pageHead("Akun Admin", "Kelola akun pengelola harian bengkel.",
      '<button class="btn btn-primary" onclick="App.openUserModal()">' + icon("plus", 15) + 'Tambah Admin</button>') +
      '<div class="stats" style="grid-template-columns:repeat(3,1fr)">' +
      A.stat("Total Admin", admins.length, "shield", "", "Pengelola operasional") +
      A.stat("Admin Aktif", admins.filter((u) => u.status === "active").length, "check", "green", "Dapat masuk sistem") +
      A.stat("Akun Customer", customers.length, "users", "violet", "Terdaftar mandiri") +
      '</div>' +
      '<div class="card"><div class="card-head"><div><h3>Daftar Admin</h3><p>Hak akses operasional terbatas, tanpa akses pengaturan sistem</p></div></div>' +
      '<div class="card-body"><div class="toolbar">' +
      '<div class="search">' + icon("search", 15) + '<input type="search" value="' + esc(f.q) + '" placeholder="Cari nama atau email..." onchange="App.setFilter(\'users\',\'q\',this.value)" onkeydown="if(event.key===\'Enter\'){this.blur()}" /></div>' +
      '</div></div>' +
      (admins.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Admin</th><th>Telepon</th><th>Status</th><th>Dibuat</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        : A.empty("Belum ada akun admin", "Tambahkan admin untuk membantu operasional bengkel.", "shield")) +
      '</div>' +
      '<div class="card" style="margin-top:16px"><div class="card-head"><div><h3>Akun Customer Terdaftar</h3><p>Dibuat melalui registrasi mandiri</p></div></div>' +
      (customers.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Nama</th><th>Email</th><th>Telepon</th><th>Status</th><th>Terdaftar</th></tr></thead><tbody>' +
        customers.map((u) => '<tr><td class="t-main">' + esc(u.name) + '</td><td>' + esc(u.email) + '</td><td>' + esc(u.phone || "-") + '</td>' +
          '<td>' + (u.status === "active" ? '<span class="badge badge-green">Aktif</span>' : '<span class="badge badge-gray">Nonaktif</span>') + '</td>' +
          '<td class="t-sub">' + S.fmtDate(u.createdAt) + '</td></tr>').join("") + '</tbody></table></div>'
        : '<div class="card-body"><p class="text-muted">Belum ada customer terdaftar.</p></div>') +
      '</div>';
  };

  A.openUserModal = function (id) {
    const d = S.get();
    const u = id ? d.users.find((x) => x.id === id) : null;
    const isEdit = !!u;
    const body = '<form id="modalForm"><div class="form-grid">' +
      '<div class="field"><label>Nama lengkap *</label><input type="text" name="name" required value="' + esc(u ? u.name : "") + '" /></div>' +
      '<div class="field"><label>Email *</label><input type="email" name="email" required value="' + esc(u ? u.email : "") + '" /></div>' +
      '<div class="field"><label>Nomor telepon</label><input type="tel" name="phone" value="' + esc(u ? u.phone || "" : "") + '" /></div>' +
      '<div class="field"><label>Status</label><select name="status"><option value="active"' + (!u || u.status === "active" ? " selected" : "") + '>Aktif</option><option value="inactive"' + (u && u.status !== "active" ? " selected" : "") + '>Nonaktif</option></select></div>' +
      '<div class="field full"><label>' + (isEdit ? "Password baru (kosongkan bila tidak diubah)" : "Password *") + '</label>' +
      '<input type="password" name="password" minlength="6" ' + (isEdit ? "" : "required") + ' placeholder="Minimal 6 karakter" /></div>' +
      '</div></form>';
    A.modal({
      title: isEdit ? "Ubah Akun Admin" : "Tambah Akun Admin",
      subtitle: isEdit ? u.email : "Akun pengelola operasional bengkel",
      body: body,
      submitLabel: isEdit ? "Simpan Perubahan" : "Tambah Admin",
      onSubmit: function (fd) {
        const name = String(fd.get("name") || "").trim();
        const email = String(fd.get("email") || "").trim();
        const phone = String(fd.get("phone") || "").trim();
        const status = String(fd.get("status") || "active");
        const password = String(fd.get("password") || "");
        if (!name || !email) { A.toast("Nama dan email wajib diisi.", "error"); return; }
        const dup = S.get().users.find((x) => x.email.toLowerCase() === email.toLowerCase() && x.id !== id);
        if (dup) { A.toast("Email sudah digunakan akun lain.", "error"); return; }
        if (password && password.length < 6) { A.toast("Password minimal 6 karakter.", "error"); return; }
        if (isEdit) {
          u.name = name; u.email = email; u.phone = phone; u.status = status;
          if (password) u.password = password;
          S.log("Akun", "Memperbarui akun admin " + name + ".", A.user);
          A.toast("Akun admin diperbarui.", "success");
        } else {
          S.get().users.push({ id: S.uid("u"), name: name, email: email, phone: phone, password: password, role: "admin", status: status, createdAt: S.nowISO() });
          S.log("Akun", "Membuat akun admin baru " + name + ".", A.user);
          A.toast("Akun admin berhasil dibuat.", "success");
        }
        S.save();
        A.closeModal();
        A.refresh();
      }
    });
  };

  A.toggleUser = function (id) {
    const d = S.get();
    const u = d.users.find((x) => x.id === id);
    if (!u) return;
    if (u.id === A.user.id) { A.toast("Anda tidak dapat menonaktifkan akun sendiri.", "error"); return; }
    const next = u.status === "active" ? "inactive" : "active";
    if (!confirm((next === "inactive" ? "Nonaktifkan" : "Aktifkan") + " akun " + u.name + "?")) return;
    u.status = next;
    S.save();
    S.log("Akun", (next === "inactive" ? "Menonaktifkan" : "Mengaktifkan") + " akun " + u.name + ".", A.user);
    A.toast("Status akun diperbarui.", "success");
    A.refresh();
  };

  /* ============================================================
     PENGATURAN
     ============================================================ */
  A.views.settings = function (user) {
    const d = S.get();
    const st = d.settings;
    const isOwner = user.role === "owner";
    const body = '<div class="grid-2">' +
      '<div class="card"><div class="card-head"><div><h3>Informasi Bengkel</h3><p>Data ini tampil pada invoice dan halaman publik</p></div>' +
      (isOwner ? "" : '<span class="badge badge-gray">Hanya lihat</span>') + '</div><div class="card-body">' +
      '<form id="settingsForm" onsubmit="App.saveSettings(event)">' +
      '<div class="form-grid">' +
      '<div class="field"><label>Nama bengkel *</label><input type="text" name="workshopName" required value="' + esc(st.workshopName) + '"' + (isOwner ? "" : " readonly") + ' /></div>' +
      '<div class="field"><label>Telepon / WhatsApp *</label><input type="tel" name="phone" required value="' + esc(st.phone) + '"' + (isOwner ? "" : " readonly") + ' /><span class="hint">Nomor ini dipakai untuk tombol chat WhatsApp customer.</span></div>' +
      '<div class="field"><label>Email</label><input type="email" name="email" value="' + esc(st.email) + '"' + (isOwner ? "" : " readonly") + ' /></div>' +
      '<div class="field"><label>Hari operasional</label><input type="text" name="workDays" value="' + esc(st.workDays) + '"' + (isOwner ? "" : " readonly") + ' /></div>' +
      '<div class="field full"><label>Alamat</label><input type="text" name="address" value="' + esc(st.address) + '"' + (isOwner ? "" : " readonly") + ' /></div>' +
      '<div class="field full"><label>Tagline</label><input type="text" name="tagline" value="' + esc(st.tagline) + '"' + (isOwner ? "" : " readonly") + ' /></div>' +
      '<div class="field"><label>Jam buka</label><input type="time" name="openTime" value="' + esc(st.openTime) + '"' + (isOwner ? "" : " readonly") + ' /></div>' +
      '<div class="field"><label>Jam tutup</label><input type="time" name="closeTime" value="' + esc(st.closeTime) + '"' + (isOwner ? "" : " readonly") + ' /></div>' +
      '<div class="field"><label>Kapasitas slot per jam</label><input type="number" name="slotCapacity" min="1" max="20" value="' + esc(st.slotCapacity) + '"' + (isOwner ? "" : " readonly") + ' /></div>' +
      '<div class="field"><label>Mata uang</label><input type="text" value="IDR (Rupiah)" readonly /></div>' +
      '</div>' +
      (isOwner ? '<div class="mt-16" style="display:flex;gap:8px"><button type="submit" class="btn btn-primary">Simpan Pengaturan</button>' +
        '<button type="button" class="btn btn-danger" onclick="App.resetDemo()">Reset Data Demo</button></div>' :
        '<p class="hint mt-16">Hanya Owner yang dapat mengubah pengaturan sistem.</p>') +
      '</form></div></div>' +
      '<div class="stack">' +
      '<div class="card"><div class="card-head"><h3>Ringkasan Sistem</h3></div><div class="card-body">' +
      '<div class="list">' +
      '<div class="list-item"><div class="li-main"><b>Total pelanggan</b><span>Pelanggan terdaftar di CRM</span></div><b>' + d.customers.length + '</b></div>' +
      '<div class="list-item"><div class="li-main"><b>Kapasitas slot</b><span>Maksimal reservasi per tanggal & jam</span></div><b>' + esc(st.slotCapacity) + ' kendaraan</b></div>' +
      '<div class="list-item"><div class="li-main"><b>Jam operasional</b><span>' + esc(st.workDays) + '</span></div><b>' + esc(st.openTime) + '–' + esc(st.closeTime) + '</b></div>' +
      '<div class="list-item"><div class="li-main"><b>Total pengguna</b><span>Owner, admin, dan customer</span></div><b>' + d.users.length + '</b></div>' +
      '</div></div></div>' +
      '<div class="card"><div class="card-head"><h3>Peran & Hak Akses</h3></div><div class="card-body">' +
      '<div class="list">' +
      '<div class="list-item"><div class="avatar">OW</div><div class="li-main"><b>Owner</b><span>Akses penuh: dashboard, laporan, keuangan, akun admin, pengaturan.</span></div></div>' +
      '<div class="list-item"><div class="avatar amber">AD</div><div class="li-main"><b>Admin</b><span>Operasional harian: pelanggan, kendaraan, reservasi, transaksi, keuangan.</span></div></div>' +
      '<div class="list-item"><div class="avatar green">CU</div><div class="li-main"><b>Customer</b><span>Profil, kendaraan sendiri, reservasi, status servis, invoice pribadi.</span></div></div>' +
      '</div></div></div>' +
      '<div class="card"><div class="card-head"><h3>Catatan</h3></div><div class="card-body"><p class="text-muted" style="font-size:12.5px">' +
      'Versi awal mencakup autentikasi & role, CRM pelanggan/kendaraan dengan histori servis dan poin loyalty, reservasi, transaksi & invoice, keuangan, serta laporan dasar. ' +
      'Chat WhatsApp manual ke bengkel sudah tersedia untuk customer melalui tombol WhatsApp. Notifikasi WhatsApp otomatis, payment gateway, dan manajemen stok sparepart berada di luar ruang lingkup versi ini.</p></div></div>' +
      '</div></div>';
    return A.pageHead("Pengaturan", "Informasi bengkel, kapasitas reservasi, dan ringkasan sistem.", "") +
      (isOwner ? "" : '<div class="card card-pad mb-16" style="margin-bottom:16px;background:#f5faf7"><p class="text-muted" style="font-size:12.5px">' + icon("shield", 14) + ' Anda masuk sebagai Admin. Pengaturan sistem hanya dapat diubah oleh Owner.</p></div>') +
      body;
  };

  A.saveSettings = function (event) {
    event.preventDefault();
    if (A.user.role !== "owner") { A.toast("Hanya Owner yang dapat mengubah pengaturan.", "error"); return; }
    const form = event.target;
    const fd = new FormData(form);
    const st = S.get().settings;
    st.workshopName = String(fd.get("workshopName") || "").trim();
    st.phone = String(fd.get("phone") || "").trim();
    st.email = String(fd.get("email") || "").trim();
    st.workDays = String(fd.get("workDays") || "").trim();
    st.address = String(fd.get("address") || "").trim();
    st.tagline = String(fd.get("tagline") || "").trim();
    st.openTime = String(fd.get("openTime") || "08:00");
    st.closeTime = String(fd.get("closeTime") || "17:00");
    st.slotCapacity = Math.max(1, Number(fd.get("slotCapacity")) || 2);
    if (!st.workshopName || !st.phone) { A.toast("Nama bengkel dan telepon wajib diisi.", "error"); return; }
    S.save();
    S.log("Pengaturan", "Memperbarui pengaturan sistem.", A.user);
    A.toast("Pengaturan berhasil disimpan.", "success");
    A.refresh();
  };

  A.resetDemo = function () {
    A.askReason({
      title: "Reset Data Demo", subtitle: "Seluruh data akan dikembalikan ke data contoh awal.", label: "Ketik alasan atau konfirmasi", danger: true, submitLabel: "Reset Sekarang",
      onSubmit: function () {
        S.reset();
        A.closeModal();
        A.toast("Data demo berhasil direset.", "success");
        setTimeout(() => location.reload(), 600);
      }
    });
  };

  /* ============================================================
     PROFIL
     ============================================================ */
  A.views.profile = function (user) {
    const d = S.get();
    const cust = S.customerOfUser(user.id);
    const roleLabel = user.role === "owner" ? "Owner" : user.role === "admin" ? "Admin" : "Customer";
    return A.pageHead("Profil Saya", "Kelola data akun dan keamanan Anda.", "") +
      '<div class="grid-2">' +
      '<div class="card"><div class="card-head"><div><h3>Data Akun</h3><p>Perubahan berlaku langsung pada akun Anda</p></div></div><div class="card-body">' +
      '<div style="display:flex;align-items:center;gap:14px;margin-bottom:18px">' +
      '<div class="avatar ' + A.helpers.userTone(user.role) + '" style="width:56px;height:56px;font-size:18px">' + A.initials(user.name) + '</div>' +
      '<div><b style="font-size:16px">' + esc(user.name) + '</b><div class="t-sub" style="text-transform:capitalize">' + roleLabel + ' · bergabung ' + S.fmtDate(user.createdAt) + '</div>' +
      '<span class="badge badge-green" style="margin-top:4px">Akun Aktif</span></div></div>' +
      '<form id="profileForm" onsubmit="App.saveProfile(event)"><div class="form-grid">' +
      '<div class="field"><label>Nama lengkap *</label><input type="text" name="name" required value="' + esc(user.name) + '" /></div>' +
      '<div class="field"><label>Email *</label><input type="email" name="email" required value="' + esc(user.email) + '" /></div>' +
      '<div class="field"><label>Nomor telepon</label><input type="tel" name="phone" value="' + esc(user.phone || "") + '" /></div>' +
      (cust ? '<div class="field"><label>Alamat</label><input type="text" name="address" value="' + esc(cust.address || "") + '" /></div>' : '<div class="field"><label>Peran</label><input type="text" value="' + roleLabel + '" readonly /></div>') +
      '</div><div class="mt-16"><button class="btn btn-primary" type="submit">Simpan Profil</button></div></form>' +
      '</div></div>' +
      '<div class="stack">' +
      '<div class="card"><div class="card-head"><h3>Ubah Password</h3></div><div class="card-body">' +
      '<form id="passwordForm" onsubmit="App.changePassword(event)">' +
      '<div class="field"><label>Password saat ini *</label><input type="password" name="old" required /></div>' +
      '<div class="field"><label>Password baru *</label><input type="password" name="new" minlength="6" required placeholder="Minimal 6 karakter" /></div>' +
      '<div class="field"><label>Konfirmasi password baru *</label><input type="password" name="confirm" minlength="6" required /></div>' +
      '<button class="btn btn-primary" type="submit">Perbarui Password</button></form>' +
      '</div></div>' +
      '<div class="card"><div class="card-head"><h3>Sesi</h3></div><div class="card-body">' +
      '<p class="text-muted" style="font-size:12.5px;margin-bottom:12px">Keluar dari akun pada perangkat ini.</p>' +
      '<button class="btn btn-danger btn-block" onclick="App.logout()">' + icon("logout", 15) + 'Keluar dari Sistem</button>' +
      '</div></div></div></div>';
  };

  A.saveProfile = function (event) {
    event.preventDefault();
    const fd = new FormData(event.target);
    const name = String(fd.get("name") || "").trim();
    const email = String(fd.get("email") || "").trim();
    const phone = String(fd.get("phone") || "").trim();
    const address = String(fd.get("address") || "").trim();
    if (!name || !email) { A.toast("Nama dan email wajib diisi.", "error"); return; }
    const dup = S.get().users.find((u) => u.email.toLowerCase() === email.toLowerCase() && u.id !== A.user.id);
    if (dup) { A.toast("Email sudah digunakan akun lain.", "error"); return; }
    const u = S.get().users.find((x) => x.id === A.user.id);
    u.name = name; u.email = email; u.phone = phone;
    const cust = S.customerOfUser(u.id);
    if (cust) { cust.name = name; cust.email = email; cust.phone = phone; cust.address = address; }
    S.save();
    S.log("Profil", "Memperbarui profil akun.", u);
    A.toast("Profil berhasil diperbarui.", "success");
    A.refresh();
  };

  A.changePassword = function (event) {
    event.preventDefault();
    const fd = new FormData(event.target);
    const oldP = String(fd.get("old") || "");
    const newP = String(fd.get("new") || "");
    const confirmP = String(fd.get("confirm") || "");
    const u = S.get().users.find((x) => x.id === A.user.id);
    if (u.password !== oldP) { A.toast("Password saat ini tidak sesuai.", "error"); return; }
    if (newP.length < 6) { A.toast("Password baru minimal 6 karakter.", "error"); return; }
    if (newP !== confirmP) { A.toast("Konfirmasi password tidak cocok.", "error"); return; }
    u.password = newP;
    S.save();
    S.log("Profil", "Mengubah password akun.", u);
    event.target.reset();
    A.toast("Password berhasil diperbarui.", "success");
  };

  /* ============================================================
     NOTIFIKASI
     ============================================================ */
  A.openNotifications = function () {
    const d = S.get();
    const user = A.user;
    let body = "";
    if (user.role === "customer") {
      const c = S.customerOfUser(user.id);
      const unpaid = c ? d.transactions.filter((t) => t.customerId === c.id && !t.cancelled && S.txStatus(t) !== "Lunas") : [];
      const upcoming = c ? d.reservations.filter((r) => r.customerId === c.id && ["Menunggu Konfirmasi", "Dikonfirmasi"].includes(r.status)) : [];
      body = '<div class="section-title">Invoice Belum Lunas (' + unpaid.length + ')</div>' +
        (unpaid.length ? '<div class="list">' + unpaid.map((t) => '<div class="list-item"><div class="li-main"><b>' + esc(t.number) + '</b><span>' + S.fmtDate(t.date) + ' · sisa ' + S.fmtIDR(Math.max(0, S.txTotal(t) - S.txPaid(t))) + '</span></div>' +
          '<button class="btn btn-sm" onclick="App.closeModal();App.openTxDetail(\'' + t.id + '\')">Lihat</button></div>').join("") + '</div>' : '<p class="text-muted mb-16">Tidak ada tagihan tertunggak.</p>') +
        '<div class="section-title mt-16">Reservasi Aktif (' + upcoming.length + ')</div>' +
        (upcoming.length ? '<div class="list">' + upcoming.map((r) => '<div class="list-item"><div class="li-main"><b>' + esc(r.code) + ' · ' + S.fmtDate(r.date) + ' ' + esc(r.time) + '</b><span>' + esc(S.vehicleLabel(r.vehicleId)) + '</span></div>' +
          '<div class="li-right">' + A.statusBadge(r.status) + '</div></div>').join("") + '</div>' : '<p class="text-muted">Tidak ada reservasi aktif.</p>');
    } else {
      const pending = d.reservations.filter((r) => r.status === "Menunggu Konfirmasi");
      const unpaid = d.transactions.filter((t) => !t.cancelled && S.txStatus(t) !== "Lunas");
      body = '<div class="section-title">Reservasi Menunggu Konfirmasi (' + pending.length + ')</div>' +
        (pending.length ? '<div class="list">' + pending.map((r) => '<div class="list-item"><div class="li-main"><b>' + esc(r.code) + ' · ' + esc(S.customerName(r.customerId)) + '</b><span>' + S.fmtDate(r.date) + ' ' + esc(r.time) + ' · ' + esc(S.vehicleLabel(r.vehicleId)) + '</span></div>' +
          '<button class="btn btn-sm btn-success" onclick="App.resAction(\'' + r.id + '\',\'confirm\')">Terima</button></div>').join("") + '</div>' : '<p class="text-muted mb-16">Semua reservasi sudah diproses.</p>') +
        '<div class="section-title mt-16">Transaksi Belum Lunas (' + unpaid.length + ')</div>' +
        (unpaid.length ? '<div class="list">' + unpaid.map((t) => '<div class="list-item"><div class="li-main"><b>' + esc(t.number) + ' · ' + esc(S.customerName(t.customerId)) + '</b><span>Sisa ' + S.fmtIDR(Math.max(0, S.txTotal(t) - S.txPaid(t))) + '</span></div>' +
          '<button class="btn btn-sm" onclick="App.closeModal();App.openTxDetail(\'' + t.id + '\')">Lihat</button></div>').join("") + '</div>' : '<p class="text-muted">Semua transaksi lunas.</p>');
    }
    A.modal({ title: "Notifikasi", subtitle: "Pemberitahuan yang memerlukan perhatian", body: body, submitLabel: null });
  };
})();
