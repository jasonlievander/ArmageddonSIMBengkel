/* ============================================================
   CRM Bengkel — Core (shell, router, helpers, UI primitives)
   ============================================================ */
(function () {
  "use strict";

  const S = window.Store;
  const App = window.App = window.App || {};

  /* ---------------- Icon paths ---------------- */
  const P = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    calendar: '<rect x="3" y="4" width="18" height="17" rx="2.5"/><path d="M8 2v4M16 2v4M3 9h18"/><path d="M8 13h2M14 13h2M8 17h2M14 17h2"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13A4 4 0 0 1 16 11"/>',
    car: '<path d="M5 17h14M6 17l-1.5-5.5A2 2 0 0 1 6.4 9h11.2a2 2 0 0 1 1.9 2.5L18 17"/><path d="M5 17v2M19 17v2M4 12h16"/><circle cx="7.5" cy="14" r="1"/><circle cx="16.5" cy="14" r="1"/>',
    wrench: '<path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18l3 3 5.7-5.7a4.5 4.5 0 0 0 6-6l-2.6 2.6-2.4-2.4 2-2.2z"/>',
    receipt: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2V2z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
    wallet: '<path d="M20 7H5a2 2 0 0 1 0-4h13v4"/><path d="M3 5v14a2 2 0 0 0 2 2h15V7"/><path d="M16 13h2"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
    shield: '<path d="M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/>',
    eye: '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.4 2.1L8.1 10a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.6 2z"/>',
    eyeoff: '<path d="M17.9 17.9A10.4 10.4 0 0 1 12 19c-7 0-11-7-11-7a18.5 18.5 0 0 1 5.1-5.9"/><path d="M9.9 4.2A10 10 0 0 1 12 4c7 0 11 7 11 7a18.5 18.5 0 0 1-2.2 3"/><path d="M1 1l22 22"/>',
    whatsapp: '<path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 21l2.1-5.3A8.5 8.5 0 1 1 21 11.5z"/><path d="M8.7 9.1c.3-.7.6-.8 1-.8h.8c.2 0 .5 0 .7.5l.9 2c.1.2.1.5-.1.7l-.6.7c-.2.2-.3.4-.1.7.4.7 1 1.4 1.8 1.9.4.3.7.3 1 .1l.7-.7c.2-.2.5-.2.7-.1l1.9.9c.3.1.5.3.5.6v.7c0 .5-.4 1.1-1.2 1.3-.7.2-1.7.2-3-.4-2.2-.9-3.9-3.1-4.3-4.9-.2-.9 0-1.6.3-2.1z"/>'
  };

  function icon(name, size) {
    const path = P[name] || P.dashboard;
    const s = size || 18;
    return '<svg class="ni" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
  }

  function esc(v) {
    return String(v === null || v === undefined ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function badge(text, cls) {
    return '<span class="badge ' + (cls || "badge-gray") + '">' + esc(text) + '</span>';
  }

  function initials(name) {
    return String(name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0] ? w[0].toUpperCase() : "").join("");
  }

  function userTone(role) {
    return role === "owner" ? "" : role === "admin" ? "amber" : "green";
  }

  /* ---------------- Navigation ---------------- */
  const NAV = [
    {
      label: "Operasional", roles: ["owner", "admin"], items: [
        { key: "dashboard", label: "Dashboard", icon: "dashboard" },
        { key: "reservations", label: "Reservasi", icon: "calendar" },
        { key: "customers", label: "Pelanggan", icon: "users" },
        { key: "transactions", label: "Transaksi & Invoice", icon: "receipt" },
        { key: "spk", label: "SPK", icon: "wrench" }
      ]
    },
    {
      label: "Keuangan", roles: ["owner"], items: [
        { key: "finance", label: "Keuangan", icon: "wallet" }
      ]
    },
    {
      label: "Laporan", roles: ["owner", "admin"], items: [
        { key: "reports", label: "Laporan", icon: "chart" }
      ]
    },
    {
      label: "Administrasi", roles: ["owner"], items: [
        { key: "users", label: "Akun Admin", icon: "shield" },
        { key: "settings", label: "Pengaturan", icon: "settings" }
      ]
    },
    {
      label: "Pelanggan", roles: ["customer"], items: [
        { key: "dashboard", label: "Dashboard", icon: "dashboard" },
        { key: "reservations", label: "Reservasi Saya", icon: "calendar" },
        { key: "history", label: "Riwayat Servis", icon: "history" },
        { key: "transactions", label: "Invoice Saya", icon: "receipt" }
      ]
    },
    {
      label: "Akun", roles: ["owner", "admin"], items: [
        { key: "profile", label: "Profil Saya", icon: "user" }
      ]
    }
  ];

  const TITLES = {
    dashboard: ["Dashboard", "Ringkasan aktivitas sesuai peran Anda"],
    reservations: ["Reservasi", "Kelola permintaan dan jadwal servis"],
    customers: ["Pelanggan", "CRM pelanggan, kendaraan, dan histori servis"],
    vehicles: ["Kendaraan", "Data kendaraan yang terdaftar"],
    transactions: ["Transaksi & Invoice", "Tagihan, pembayaran, dan invoice"],
    spk: ["Surat Perintah Kerja", "Buat SPK, catat diagnosis mekanik, dan kelola persetujuan pelanggan"],
    finance: ["Keuangan", "Pemasukan, pengeluaran, dan laba/rugi"],
    reports: ["Laporan", "Rekap operasional dan keuangan"],
    users: ["Akun Admin", "Kelola akses pengguna sistem"],
    settings: ["Pengaturan", "Informasi bengkel dan kapasitas reservasi"],
    profile: ["Profil Saya", "Data akun dan keamanan"],
    history: ["Riwayat Servis", "Catatan pekerjaan per kendaraan"]
  };

  function navFor(role) {
    return NAV.filter((g) => g.roles.includes(role));
  }

  function routeAllowed(role, key) {
    return navFor(role).some((g) => g.items.some((i) => i.key === key));
  }

  function pendingCount(user) {
    const d = S.get();
    if (user.role === "customer") {
      const c = S.customerOfUser(user.id);
      if (!c) return 0;
      return d.reservations.filter((r) => r.customerId === c.id && ["Menunggu Konfirmasi", "Dikonfirmasi", "Sedang Dilayani"].includes(r.status)).length;
    }
    return d.reservations.filter((r) => r.status === "Menunggu Konfirmasi").length;
  }

  /* ---------------- Shell ---------------- */
  App.state = { route: "dashboard" };
  App.filters = {
    dashboard: { bar: "month", pie: "month" },
    customers: { q: "" },
    vehicles: { q: "", customer: "" },
    reservations: { q: "", status: "", date: "" },
    transactions: { q: "", status: "", from: "", to: "" },
    spk: { status: "" },
    finance: { type: "", from: "", to: "" },
    reports: { tab: "reservations", from: "", to: "", status: "" },
    users: { q: "" }
  };
  App.views = {};
  App.afterRender = [];
  App.helpers = { icon: icon, esc: esc, badge: badge, initials: initials, userTone: userTone };

  function sidebarHTML(user) {
    let html = '<div class="sidebar-head"><a class="brand" href="index.html" title="Kembali ke beranda">' +
      '<span class="brand-mark">' + icon("wrench", 18) + '</span>' +
      '<span>Bengkel Dunia Mobil<small>Workshop System</small></span></a></div>';
    html += '<nav class="sidebar-nav">';
    navFor(user.role).forEach((group) => {
      html += '<div class="nav-label">' + group.label + '</div>';
      group.items.forEach((item) => {
        const count = item.key === "reservations" ? pendingCount(user) : 0;
        html += '<button class="nav-item" data-route="' + item.key + '" onclick="App.go(\'' + item.key + '\')">' +
          icon(item.icon) + '<span>' + item.label + '</span>' +
          (count > 0 ? '<span class="count">' + count + '</span>' : '') + '</button>';
      });
    });
    html += '</nav>';
    html += '<div class="sidebar-foot">' +
      (user.role === "customer"
        ? '<button class="wa-side" onclick="App.openWhatsApp()" title="Chat dengan bengkel via WhatsApp">' + icon("whatsapp", 16) + '<span>Chat WhatsApp</span></button>'
        : '') +
      '<div class="user-mini" onclick="App.go(\'' + (user.role === "customer" ? "dashboard" : "profile") + '\')" style="cursor:pointer">' +
      '<div class="avatar ' + userTone(user.role) + '">' + initials(user.name) + '</div>' +
      '<div class="user-mini-meta"><b>' + esc(user.name) + '</b><span>' + esc(user.role) + '</span></div>' +
      '<button class="icon-btn" title="Keluar" onclick="event.stopPropagation();App.logout()">' + icon("logout", 15) + '</button>' +
      '</div></div>';
    return html;
  }

  App.init = function () {
    const user = S.currentUser();
    if (!user) { location.replace("login.html"); return; }
    App.user = user;
    App.renderShell();
    App.render();
    window.addEventListener("hashchange", App.render);
    let nextRes = false;
    try {
      nextRes = sessionStorage.getItem("crm_next_reservation") === "1";
      sessionStorage.removeItem("crm_next_reservation");
    } catch (e) { }
    if (!nextRes) {
      try { nextRes = new URLSearchParams(location.search).get("next") === "reservasi"; } catch (e) { }
    }
    if (nextRes) {
      try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) { }
      setTimeout(function () {
        if (typeof App.openReservationCreate === "function") App.openReservationCreate();
      }, 200);
    }
  };

  App.renderShell = function () {
    const user = App.user;
    const root = document.getElementById("appRoot");
    root.innerHTML =
      '<div class="app-shell">' +
      '<aside class="sidebar" id="sidebar">' + sidebarHTML(user) + '</aside>' +
      '<div class="mobile-backdrop" id="mobileBackdrop" onclick="App.closeSidebar()"></div>' +
      '<div class="main">' +
      '<header class="topbar">' +
      '<button class="tb-icon menu-btn" onclick="App.openSidebar()" aria-label="Menu">' + icon("menu") + '</button>' +
      '<div><div class="tb-title" id="tbTitle">Dashboard</div><div class="tb-sub" id="tbSub"></div></div>' +
      '<div class="topbar-right">' +
      (user.role === "customer" ? '<button class="tb-icon tb-wa" onclick="App.openWhatsApp()" title="Chat WhatsApp">' + icon("whatsapp") + '</button>' : '') +
      '<button class="tb-icon" onclick="App.openNotifications()" title="Notifikasi">' + icon("bell") +
      '<span class="dot" id="bellDot"></span></button>' +
      '<div class="tb-user" onclick="App.go(\'' + (user.role === "customer" ? "dashboard" : "profile") + '\')">' +
      '<div class="avatar ' + userTone(user.role) + '">' + initials(user.name) + '</div>' +
      '<div class="tb-user-meta"><b>' + esc(user.name) + '</b><span>' + esc(user.role) + '</span></div>' +
      '</div></div></header>' +
      '<main class="content" id="view"></main>' +
      '</div></div>';
    updateBell();
  };

  function updateBell() {
    const el = document.getElementById("bellDot");
    if (!el) return;
    const user = App.user;
    let n = 0;
    const d = S.get();
    if (user.role === "customer") {
      const c = S.customerOfUser(user.id);
      if (c) n = d.transactions.filter((t) => t.customerId === c.id && !t.cancelled && S.txStatus(t) !== "Lunas").length;
    } else {
      n = d.reservations.filter((r) => r.status === "Menunggu Konfirmasi").length;
    }
    el.style.display = n > 0 ? "" : "none";
  }

  function currentRouteFromHash() {
    const h = location.hash.replace(/^#\/?/, "");
    return h || "dashboard";
  }

  App.go = function (route) {
    App.state.txForm = null;
    if (location.hash === "#/" + route) { App.render(); }
    else { location.hash = "#/" + route; }
  };

  App.render = function () {
    const user = S.currentUser();
    if (!user) { location.replace("login.html"); return; }
    App.user = user;
    let route = currentRouteFromHash();
    if (!routeAllowed(user.role, route)) route = "dashboard";
    App.state.route = route;

    const navItem = navFor(user.role).flatMap((g) => g.items).find((i) => i.key === route);
    const title = document.getElementById("tbTitle");
    if (title) title.textContent = navItem ? navItem.label : "Dashboard";
    const sub = document.getElementById("tbSub");
    if (sub) sub.textContent = "Halo, " + user.name.split(" ")[0] + " · " + new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

    document.querySelectorAll(".nav-item").forEach((el) => {
      el.classList.toggle("active", el.getAttribute("data-route") === route);
    });
    App.closeSidebar();

    const view = document.getElementById("view");
    const fn = App.views[route];
    if (!fn) {
      view.innerHTML = '<div class="empty"><b>Halaman tidak ditemukan</b><p>Silakan pilih menu lain.</p></div>';
    } else {
      try {
        view.innerHTML = fn(user);
      } catch (e) {
        console.error(e);
        view.innerHTML = '<div class="card card-pad"><b>Terjadi kesalahan saat memuat halaman.</b><p class="text-muted">' + esc(e.message) + '</p></div>';
      }
    }
    const queue = App.afterRender;
    App.afterRender = [];
    queue.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    updateBell();
    window.scrollTo({ top: 0 });
  };

  App.onRender = function (fn) { App.afterRender.push(fn); };

  App.refresh = function () {
    App.renderShell();
    App.render();
  };

  App.openSidebar = function () {
    document.getElementById("sidebar").classList.add("open");
    document.getElementById("mobileBackdrop").classList.add("open");
  };
  App.closeSidebar = function () {
    const sb = document.getElementById("sidebar");
    const mb = document.getElementById("mobileBackdrop");
    if (sb) sb.classList.remove("open");
    if (mb) mb.classList.remove("open");
  };

  App.logout = function () {
    S.logout();
    location.replace("login.html");
  };

  /* ---------------- Page helpers ---------------- */
  App.pageHead = function (title, subtitle, actions) {
    return '<div class="page-head"><div><h1>' + esc(title) + '</h1><p>' + esc(subtitle) + '</p></div>' +
      '<div class="page-actions">' + (actions || "") + '</div></div>';
  };

  App.stat = function (label, value, icoName, tone, foot, small) {
    return '<div class="stat"><div class="stat-top"><span class="stat-label">' + esc(label) + '</span>' +
      '<span class="stat-ico ' + (tone || "") + '">' + icon(icoName) + '</span></div>' +
      '<div class="stat-value' + (small ? " sm" : "") + '">' + value + '</div>' +
      (foot ? '<div class="stat-foot">' + foot + '</div>' : "") + '</div>';
  };

  App.empty = function (title, text, icoName) {
    return '<div class="empty"><div class="ico">' + icon(icoName || "search", 22) + '</div><b>' + esc(title) + '</b><p>' + esc(text || "") + '</p></div>';
  };

  App.badge = badge;
  App.esc = esc;
  App.icon = icon;
  App.initials = initials;

  /* ---------------- Modal ---------------- */
  App.modal = function (opts) {
    const root = document.getElementById("modalRoot");
    if (!root) return;
    const footer = opts.footer === false ? "" :
      '<div class="modal-foot">' +
      '<button type="button" class="btn" onclick="App.closeModal()">Tutup</button>' +
      (opts.submitLabel === null ? "" : '<button type="submit" form="modalForm" class="btn ' + (opts.danger ? "btn-danger" : "btn-primary") + '">' + esc(opts.submitLabel || "Simpan") + '</button>') +
      '</div>';
    root.innerHTML = '<div class="modal' + (opts.wide ? " wide" : "") + '" role="dialog" aria-modal="true">' +
      '<div class="modal-head"><div><h3>' + esc(opts.title || "") + '</h3>' +
      (opts.subtitle ? '<p>' + esc(opts.subtitle) + '</p>' : "") + '</div>' +
      '<button type="button" class="modal-close" onclick="App.closeModal()" aria-label="Tutup">' + icon("x", 16) + '</button></div>' +
      '<div class="modal-body">' + opts.body + '</div>' + footer + '</div>';
    root.classList.add("open");
    document.body.style.overflow = "hidden";
    root.onclick = function (e) { if (e.target === root) App.closeModal(); };
    const form = document.getElementById("modalForm");
    if (form && opts.onSubmit) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        opts.onSubmit(new FormData(form), form);
      });
    }
    const first = root.querySelector("input:not([type=hidden]), select, textarea");
    if (first && !opts.noFocus) setTimeout(() => { try { first.focus(); } catch (e) { } }, 40);
  };

  App.closeModal = function () {
    const root = document.getElementById("modalRoot");
    if (!root) return;
    root.classList.remove("open");
    root.innerHTML = "";
    document.body.style.overflow = "";
  };

  App.toast = function (message, type) {
    let wrap = document.getElementById("toastWrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "toastWrap";
      wrap.className = "toast-wrap";
      document.body.appendChild(wrap);
    }
    const el = document.createElement("div");
    el.className = "toast " + (type || "");
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(() => { el.style.opacity = "0"; el.style.transition = "opacity .25s"; }, 2800);
    setTimeout(() => el.remove(), 3200);
  };

  App.askReason = function (opts) {
    App.modal({
      title: opts.title,
      subtitle: opts.subtitle,
      danger: opts.danger,
      submitLabel: opts.submitLabel || "Lanjutkan",
      body: '<form id="modalForm">' +
        '<div class="field"><label>' + esc(opts.label || "Alasan") + '</label>' +
        '<textarea name="reason" required placeholder="' + esc(opts.placeholder || "Tuliskan alasan...") + '"></textarea>' +
        '<span class="hint">Catatan ini akan disimpan pada riwayat aktivitas.</span></div>' +
        '</form>',
      onSubmit: function (fd) {
        const v = String(fd.get("reason") || "").trim();
        if (!v) return;
        opts.onSubmit(v);
      }
    });
  };

  App.actionButton = function (label, onclick, cls, icoName) {
    return '<button class="btn ' + (cls || "") + '" onclick="' + onclick + '">' +
      (icoName ? icon(icoName, 15) : "") + label + '</button>';
  };

  /* ---------------- Chart ---------------- */
  App.drawBars = function (canvasId, labels, series, opts) {
    const cv = document.getElementById(canvasId);
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = window.devicePixelRatio || 1;
    const W = rect.width, H = rect.height || 260;
    cv.width = W * dpr; cv.height = H * dpr;
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const padL = 50, padR = 12, padT = 16, padB = 30;
    const cw = W - padL - padR, ch = H - padT - padB;
    let max = 0;
    series.forEach((s) => s.data.forEach((v) => { max = Math.max(max, Number(v) || 0); }));
    if (opts && opts.integer) {
      const step = Math.max(1, Math.ceil(max / 4));
      max = step * 4;
    } else {
      if (max <= 0) max = 1000;
      max = max * 1.15;
    }

    const steps = 4;
    ctx.font = "10px Inter, Segoe UI, sans-serif";
    ctx.textBaseline = "middle";
    for (let i = 0; i <= steps; i++) {
      const y = padT + ch - (ch * i / steps);
      ctx.strokeStyle = i === 0 ? "#cbd5e1" : "#edf5f0";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      ctx.fillStyle = "#94a3b8";
      ctx.textAlign = "right";
      ctx.fillText((opts && opts.axisFormat) ? opts.axisFormat(max * i / steps) : S.compactIDR(max * i / steps), padL - 8, y);
    }

    const groupW = cw / labels.length;
    const barW = Math.min(26, (groupW * 0.62) / series.length);
    labels.forEach((label, i) => {
      const gx = padL + groupW * i + groupW / 2;
      series.forEach((s, si) => {
        const v = Number(s.data[i]) || 0;
        const bh = (v / max) * ch;
        const x = gx - (series.length * barW + (series.length - 1) * 5) / 2 + si * (barW + 5);
        const y = padT + ch - bh;
        ctx.fillStyle = s.color;
        if (bh > 0) {
          const r = Math.min(3, barW / 2);
          ctx.beginPath();
          ctx.moveTo(x, y + r);
          ctx.quadraticCurveTo(x, y, x + r, y);
          ctx.lineTo(x + barW - r, y);
          ctx.quadraticCurveTo(x + barW, y, x + barW, y + r);
          ctx.lineTo(x + barW, padT + ch);
          ctx.lineTo(x, padT + ch);
          ctx.closePath();
          ctx.fill();
        }
      });
      ctx.fillStyle = "#64748b";
      ctx.textAlign = "center";
      ctx.fillText(label, gx, H - 12);
    });
  };

  App.drawPie = function (canvasId, data, opts) {
    opts = opts || {};
    const cv = document.getElementById(canvasId);
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = window.devicePixelRatio || 1;
    const W = rect.width, H = rect.height || 260;
    cv.width = W * dpr; cv.height = H * dpr;
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const cx = W / 2, cy = H / 2;
    const outer = Math.min(W, H) / 2 - 12;
    const inner = outer * 0.6;
    const total = data.reduce((s, x) => s + (Number(x.value) || 0), 0);

    if (total <= 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, outer, 0, Math.PI * 2);
      ctx.arc(cx, cy, inner, 0, Math.PI * 2, true);
      ctx.fillStyle = "#eef2f6";
      ctx.fill("evenodd");
    } else {
      let start = -Math.PI / 2;
      data.forEach((seg) => {
        const v = Number(seg.value) || 0;
        if (v <= 0) return;
        const angle = (v / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, outer, start, start + angle);
        ctx.closePath();
        ctx.fillStyle = seg.color || "#94a3b8";
        ctx.fill();
        start += angle;
      });
      ctx.beginPath();
      ctx.arc(cx, cy, inner, 0, Math.PI * 2);
      ctx.fillStyle = "#fff";
      ctx.fill();
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#0f172a";
    ctx.font = "800 22px Inter, Segoe UI, sans-serif";
    ctx.fillText(String(total), cx, cy - 6);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px Inter, Segoe UI, sans-serif";
    ctx.fillText(opts.centerLabel || "total", cx, cy + 14);
  };

  /* ---------------- Export ---------------- */
  App.exportCSV = function (filename, rows) { S.downloadCSV(filename, rows); };

  App.printWindow = function (html) {
    const w = window.open("", "_blank", "width=900,height=700");
    if (!w) { App.toast("Izinkan pop-up untuk mencetak invoice.", "error"); return; }
    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(function () { try { w.print(); } catch (e) { } }, 350);
  };

  /* ---------------- WhatsApp ---------------- */
  App.waNumber = function () {
    let digits = String((S.get().settings || {}).phone || "085333897744").replace(/\D/g, "");
    if (digits.indexOf("62") === 0) digits = digits;
    else if (digits.indexOf("0") === 0) digits = "62" + digits.slice(1);
    else if (digits.indexOf("8") === 0) digits = "62" + digits;
    return digits;
  };

  App.waLink = function (text) {
    const num = App.waNumber();
    const msg = text || "Halo " + ((S.get().settings || {}).workshopName || "bengkel") + ", saya ingin bertanya.";
    return "https://wa.me/" + num + "?text=" + encodeURIComponent(msg);
  };

  App.openWhatsApp = function (text) {
    const num = App.waNumber();
    if (!num) { App.toast("Nomor WhatsApp bengkel belum diatur.", "error"); return; }
    window.open(App.waLink(text), "_blank", "noopener");
  };

  App.statusBadge = function (status) {
    return badge(status, S.resBadgeClass(status));
  };
  App.payBadge = function (status) {
    return badge(status, S.paymentBadgeClass(status));
  };

})();
