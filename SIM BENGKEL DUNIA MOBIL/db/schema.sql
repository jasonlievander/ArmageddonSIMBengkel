-- ============================================================
-- Database: dbbengkel  (MariaDB 12.3)
-- Sistem Manajemen Bengkel Dunia Mobil
-- Aman dijalankan berulang: tidak menghapus data / tidak duplikat.
-- ============================================================
CREATE DATABASE IF NOT EXISTS dbbengkel CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE dbbengkel;

-- 1. Pengguna (owner/admin/customer)
CREATE TABLE IF NOT EXISTS users (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(160) NULL,
  phone         VARCHAR(30)  NULL,
  password_hash VARCHAR(255) NULL,
  role          ENUM('owner','admin','customer') NOT NULL,
  status        ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role (role),
  KEY idx_users_phone (phone)
) ENGINE=InnoDB;

-- 2. Pelanggan
CREATE TABLE IF NOT EXISTS customers (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    BIGINT UNSIGNED NULL,
  name       VARCHAR(120) NOT NULL,
  phone      VARCHAR(30)  NOT NULL,
  email      VARCHAR(160) NULL,
  address    VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_customers_phone (phone),
  UNIQUE KEY uq_customers_user (user_id),
  KEY idx_customers_name_phone (name, phone),
  CONSTRAINT fk_customers_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 3. Kendaraan
CREATE TABLE IF NOT EXISTS vehicles (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_id BIGINT UNSIGNED NOT NULL,
  plate       VARCHAR(20) NOT NULL,
  brand       VARCHAR(60) NOT NULL,
  model       VARCHAR(60) NOT NULL,
  year        SMALLINT UNSIGNED NOT NULL,
  type        VARCHAR(30) NOT NULL DEFAULT 'Mobil',
  color       VARCHAR(30) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_vehicles_plate (plate),
  KEY idx_vehicles_customer (customer_id),
  CONSTRAINT fk_vehicles_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. Layanan
CREATE TABLE IF NOT EXISTS services (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code        VARCHAR(40) NOT NULL,
  name        VARCHAR(120) NOT NULL,
  description VARCHAR(255) NULL,
  price       DECIMAL(12,2) NOT NULL DEFAULT 0,
  category    VARCHAR(60) NULL,
  active      TINYINT(1) NOT NULL DEFAULT 1,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_services_code (code)
) ENGINE=InnoDB;

-- 5. Reservasi
CREATE TABLE IF NOT EXISTS reservations (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code        VARCHAR(20) NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  vehicle_id  BIGINT UNSIGNED NOT NULL,
  date        DATE NOT NULL,
  time        TIME NOT NULL,
  complaint   TEXT NULL,
  notes       TEXT NULL,
  status      ENUM('Menunggu Konfirmasi','Dikonfirmasi','Sedang Dilayani','Selesai','Ditolak','Dibatalkan')
              NOT NULL DEFAULT 'Menunggu Konfirmasi',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_reservations_code (code),
  KEY idx_reservations_status_date (status, date, time),
  KEY idx_reservations_customer (customer_id),
  CONSTRAINT fk_res_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
  CONSTRAINT fk_res_vehicle  FOREIGN KEY (vehicle_id)  REFERENCES vehicles(id)  ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 6. Layanan pada reservasi
CREATE TABLE IF NOT EXISTS reservation_services (
  reservation_id BIGINT UNSIGNED NOT NULL,
  service_id     BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (reservation_id, service_id),
  CONSTRAINT fk_rs_res FOREIGN KEY (reservation_id) REFERENCES reservations(id) ON DELETE CASCADE,
  CONSTRAINT fk_rs_svc FOREIGN KEY (service_id)     REFERENCES services(id)     ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 7. Riwayat status reservasi
CREATE TABLE IF NOT EXISTS reservation_history (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reservation_id BIGINT UNSIGNED NOT NULL,
  status         VARCHAR(40) NOT NULL,
  note           TEXT NULL,
  by_user_id     BIGINT UNSIGNED NULL,
  by_name        VARCHAR(120) NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_rh_res (reservation_id),
  CONSTRAINT fk_rh_res  FOREIGN KEY (reservation_id) REFERENCES reservations(id) ON DELETE CASCADE,
  CONSTRAINT fk_rh_user FOREIGN KEY (by_user_id)     REFERENCES users(id)        ON DELETE SET NULL
) ENGINE=InnoDB;

-- 8. Transaksi / Invoice
CREATE TABLE IF NOT EXISTS transactions (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  number         VARCHAR(30) NOT NULL,
  customer_id    BIGINT UNSIGNED NOT NULL,
  vehicle_id     BIGINT UNSIGNED NOT NULL,
  reservation_id BIGINT UNSIGNED NULL,
  date           DATE NOT NULL,
  fee            DECIMAL(12,2) NOT NULL DEFAULT 0,
  notes          TEXT NULL,
  cancelled      TINYINT(1) NOT NULL DEFAULT 0,
  cancel_reason  VARCHAR(255) NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_tx_number (number),
  KEY idx_tx_date (date),
  KEY idx_tx_customer (customer_id),
  CONSTRAINT fk_tx_customer FOREIGN KEY (customer_id)    REFERENCES customers(id)    ON DELETE RESTRICT,
  CONSTRAINT fk_tx_vehicle  FOREIGN KEY (vehicle_id)     REFERENCES vehicles(id)     ON DELETE RESTRICT,
  CONSTRAINT fk_tx_res      FOREIGN KEY (reservation_id) REFERENCES reservations(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 9. Item transaksi
CREATE TABLE IF NOT EXISTS transaction_items (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  transaction_id BIGINT UNSIGNED NOT NULL,
  type           ENUM('Jasa','Sparepart') NOT NULL,
  code           VARCHAR(40) NULL,
  name           VARCHAR(160) NOT NULL,
  qty            INT UNSIGNED NOT NULL DEFAULT 1,
  price          DECIMAL(12,2) NOT NULL DEFAULT 0,
  KEY idx_ti_tx (transaction_id),
  CONSTRAINT fk_ti_tx FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 10. Pembayaran
CREATE TABLE IF NOT EXISTS payments (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  transaction_id BIGINT UNSIGNED NOT NULL,
  date           DATE NOT NULL,
  amount         DECIMAL(12,2) NOT NULL,
  method         VARCHAR(40) NOT NULL,
  status         ENUM('Diterima','Menunggu Verifikasi') NOT NULL DEFAULT 'Diterima',
  note           VARCHAR(255) NULL,
  by_user_id     BIGINT UNSIGNED NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_pay_tx (transaction_id),
  CONSTRAINT fk_pay_tx   FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
  CONSTRAINT fk_pay_user FOREIGN KEY (by_user_id)     REFERENCES users(id)        ON DELETE SET NULL
) ENGINE=InnoDB;

-- 11. Keuangan
CREATE TABLE IF NOT EXISTS financial (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  type           ENUM('income','expense') NOT NULL,
  category       VARCHAR(80) NULL,
  date           DATE NOT NULL,
  amount         DECIMAL(12,2) NOT NULL,
  note           VARCHAR(255) NULL,
  transaction_id BIGINT UNSIGNED NULL,
  payment_id     BIGINT UNSIGNED NULL,
  created_by     BIGINT UNSIGNED NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_fin_type_date (type, date),
  CONSTRAINT fk_fin_tx   FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE SET NULL,
  CONSTRAINT fk_fin_pay  FOREIGN KEY (payment_id)     REFERENCES payments(id)     ON DELETE SET NULL,
  CONSTRAINT fk_fin_user FOREIGN KEY (created_by)     REFERENCES users(id)        ON DELETE SET NULL
) ENGINE=InnoDB;

-- 12. Riwayat servis
CREATE TABLE IF NOT EXISTS service_history (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vehicle_id     BIGINT UNSIGNED NOT NULL,
  customer_id    BIGINT UNSIGNED NOT NULL,
  transaction_id BIGINT UNSIGNED NULL,
  date           DATE NOT NULL,
  complaint      TEXT NULL,
  work           TEXT NULL,
  mechanic       VARCHAR(120) NULL,
  odometer       INT UNSIGNED NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_sh_vehicle (vehicle_id),
  KEY idx_sh_customer (customer_id),
  CONSTRAINT fk_sh_vehicle FOREIGN KEY (vehicle_id)     REFERENCES vehicles(id)     ON DELETE CASCADE,
  CONSTRAINT fk_sh_customer FOREIGN KEY (customer_id)   REFERENCES customers(id)    ON DELETE CASCADE,
  CONSTRAINT fk_sh_tx      FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 13. Log aktivitas
CREATE TABLE IF NOT EXISTS activity_logs (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    BIGINT UNSIGNED NULL,
  user_name  VARCHAR(120) NULL,
  action     VARCHAR(80) NOT NULL,
  detail     TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_log_created (created_at),
  CONSTRAINT fk_log_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 14. Pengaturan (single row)
CREATE TABLE IF NOT EXISTS settings (
  id            TINYINT UNSIGNED PRIMARY KEY DEFAULT 1,
  workshop_name VARCHAR(120) NOT NULL,
  tagline       VARCHAR(160) NULL,
  address       VARCHAR(255) NULL,
  phone         VARCHAR(30) NULL,
  email         VARCHAR(160) NULL,
  open_time     TIME NULL,
  close_time    TIME NULL,
  slot_capacity TINYINT UNSIGNED NOT NULL DEFAULT 2,
  work_days     VARCHAR(60) NULL,
  currency      CHAR(3) NOT NULL DEFAULT 'IDR',
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_settings_single CHECK (id = 1)
) ENGINE=InnoDB;

-- 15. SPK (untuk fitur SPK)
CREATE TABLE IF NOT EXISTS spk (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  number         VARCHAR(30) NOT NULL,
  reservation_id BIGINT UNSIGNED NOT NULL,
  customer_id    BIGINT UNSIGNED NOT NULL,
  vehicle_id     BIGINT UNSIGNED NOT NULL,
  mechanic_name  VARCHAR(120) NULL,
  diagnosis      TEXT NULL,
  status         ENUM('Draft','Menunggu Persetujuan','Disetujui','Ditolak','Dikerjakan','Selesai')
                 NOT NULL DEFAULT 'Draft',
  total_estimate DECIMAL(12,2) NOT NULL DEFAULT 0,
  approved_at    DATETIME NULL,
  confirmed_at   DATETIME NULL,
  created_by     BIGINT UNSIGNED NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_spk_number (number),
  UNIQUE KEY uq_spk_reservation (reservation_id),
  CONSTRAINT fk_spk_res      FOREIGN KEY (reservation_id) REFERENCES reservations(id) ON DELETE CASCADE,
  CONSTRAINT fk_spk_customer FOREIGN KEY (customer_id)    REFERENCES customers(id)    ON DELETE RESTRICT,
  CONSTRAINT fk_spk_vehicle  FOREIGN KEY (vehicle_id)     REFERENCES vehicles(id)     ON DELETE RESTRICT,
  CONSTRAINT fk_spk_user     FOREIGN KEY (created_by)     REFERENCES users(id)        ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS spk_items (
  id      BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  spk_id  BIGINT UNSIGNED NOT NULL,
  type    ENUM('Jasa','Sparepart') NOT NULL,
  code    VARCHAR(40) NULL,
  name    VARCHAR(160) NOT NULL,
  qty     INT UNSIGNED NOT NULL DEFAULT 1,
  price   DECIMAL(12,2) NOT NULL DEFAULT 0,
  KEY idx_spki_spk (spk_id),
  CONSTRAINT fk_spki_spk FOREIGN KEY (spk_id) REFERENCES spk(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS spk_history (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  spk_id     BIGINT UNSIGNED NOT NULL,
  status     VARCHAR(40) NOT NULL,
  note       TEXT NULL,
  by_user_id BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_spkh_spk (spk_id),
  CONSTRAINT fk_spkh_spk  FOREIGN KEY (spk_id)     REFERENCES spk(id)  ON DELETE CASCADE,
  CONSTRAINT fk_spkh_user FOREIGN KEY (by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================
-- SEED DATA
-- ============================================================

-- Akun demo. CATATAN: hash di bawah memakai SHA2 sementara.
-- Saat backend dibuat, ganti dengan bcrypt/argon2.
INSERT IGNORE INTO users (id, name, email, phone, password_hash, role, status) VALUES
  (1, 'Bapak Samsul', 'owner@bengkel.id', '081210000001', SHA2('owner123',256), 'owner', 'active'),
  (2, 'Sari Wulandari', 'admin@bengkel.id', '081210000002', SHA2('admin123',256), 'admin', 'active'),
  (3, 'Aldo Pratama', 'customer@bengkel.id', '081234567890', NULL, 'customer', 'active'),
  (4, 'Rina Marlina', 'rina@example.com', '081322223333', NULL, 'customer', 'active'),
  (5, 'Joko Susilo', 'joko@example.com', '085744445555', NULL, 'customer', 'active');

INSERT IGNORE INTO customers (id, user_id, name, phone, email, address) VALUES
  (1, 3, 'Aldo Pratama', '081234567890', 'customer@bengkel.id', 'Jl. Melati No. 12, Jakarta Timur'),
  (2, 4, 'Rina Marlina', '081322223333', 'rina@example.com', 'Jl. Kenanga No. 5, Bekasi'),
  (3, 5, 'Joko Susilo', '085744445555', 'joko@example.com', 'Jl. Cempaka No. 8, Depok'),
  (4, NULL, 'Hendra Gunawan', '081977778888', 'hendra@example.com', 'Jl. Anggrek No. 21, Jakarta Selatan');

INSERT IGNORE INTO vehicles (id, customer_id, plate, brand, model, year, type, color) VALUES
  (1, 1, 'B 1234 ABC', 'Toyota', 'Agya', 2021, 'Mobil', 'Merah'),
  (2, 1, 'B 9876 XYZ', 'Toyota', 'Avanza', 2019, 'Mobil', 'Putih'),
  (3, 2, 'D 5678 KL', 'Honda', 'Brio', 2022, 'Mobil', 'Hitam'),
  (4, 3, 'F 9012 PQ', 'Mitsubishi', 'Xpander', 2020, 'Mobil', 'Silver'),
  (5, 4, 'B 4567 DEF', 'Suzuki', 'Ertiga', 2018, 'Mobil', 'Abu-abu');

INSERT IGNORE INTO services (id, code, name, description, price, category, active) VALUES
  (1, 'JSA-OLI', 'Ganti Oli Mesin', 'Penggantian oli mesin + pengecekan ringan', 85000, 'Perawatan', 1),
  (2, 'JSA-SRV-RGN', 'Servis Ringan', 'Pemeriksaan dan penyetelan komponen dasar', 150000, 'Perawatan', 1),
  (3, 'JSA-SRV-BSR', 'Servis Besar', 'Servis menyeluruh mesin dan kelistrikan', 450000, 'Perawatan', 1),
  (4, 'JSA-TUNEUP', 'Tune Up', 'Optimasi performa mesin dan pembakaran', 300000, 'Perawatan', 1),
  (5, 'JSA-REMPAD', 'Ganti Kampas Rem', 'Penggantian kampas rem depan/belakang', 200000, 'Perbaikan', 1),
  (6, 'JSA-CUCI', 'Cuci & Detailing', 'Cuci kendaraan dan perawatan bodi', 75000, 'Kebersihan', 1),
  (7, 'JSA-SPOOR', 'Spooring & Balancing', 'Penyelarasan roda dan balancing ban', 250000, 'Kaki-kaki', 1),
  (8, 'JSA-PASANG-BAN', 'Ganti Ban', 'Jasa pemasangan dan balancing satu ban', 100000, 'Kaki-kaki', 1);

INSERT IGNORE INTO settings (id, workshop_name, tagline, address, phone, email, open_time, close_time, slot_capacity, work_days, currency) VALUES
  (1, 'Bengkel Dunia Mobil', 'Servis cepat, harga jelas, hasil rapi.', 'Jl. Antasura No 179, Denpasar Utara', '085333897744', NULL, '08:00:00', '17:00:00', 2, 'Senin - Sabtu', 'IDR');
