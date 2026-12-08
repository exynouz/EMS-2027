-- MySQL 8.0; proposed normalized EMS schema
CREATE DATABASE IF NOT EXISTS ems2026 CHARACTER SET utf8mb4;
USE ems2026;
CREATE TABLE IF NOT EXISTS users (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, name VARCHAR(120) NOT NULL, code VARCHAR(30) UNIQUE, role ENUM('ADMIN','MARKETING','ESTIMATOR','PURCHASER') NOT NULL, must_change_password BOOLEAN NOT NULL DEFAULT FALSE);
CREATE TABLE IF NOT EXISTS clients (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, name VARCHAR(200) NOT NULL, address TEXT);
CREATE TABLE IF NOT EXISTS contacts (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, client_id BIGINT UNSIGNED NOT NULL, name VARCHAR(120) NOT NULL, contact VARCHAR(200) NOT NULL, FOREIGN KEY(client_id) REFERENCES clients(id), UNIQUE(id,client_id));
CREATE TABLE IF NOT EXISTS products (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, name VARCHAR(200) NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS rfes (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, request_number VARCHAR(40) NOT NULL UNIQUE, request_date DATE NOT NULL, client_id BIGINT UNSIGNED NOT NULL, contact_id BIGINT UNSIGNED NOT NULL, requestor VARCHAR(120) NOT NULL, marketing_id BIGINT UNSIGNED NOT NULL, purchaser_id BIGINT UNSIGNED NOT NULL, status ENUM('OUTSTANDING','SWG-TOBE-DONE','NO QUOTE','DONE','CLOSE') NOT NULL DEFAULT 'OUTSTANDING', reference_url TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(client_id) REFERENCES clients(id), FOREIGN KEY(contact_id,client_id) REFERENCES contacts(id,client_id), FOREIGN KEY(marketing_id) REFERENCES users(id), FOREIGN KEY(purchaser_id) REFERENCES users(id));
CREATE TABLE IF NOT EXISTS rfe_references (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  rfe_id BIGINT UNSIGNED NOT NULL,
  relative_path VARCHAR(1024) NOT NULL,
  byte_size INT UNSIGNED NOT NULL,
  content MEDIUMBLOB NOT NULL,
  FOREIGN KEY (rfe_id) REFERENCES rfes(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS rfe_items (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, rfe_id BIGINT UNSIGNED NOT NULL, product_id BIGINT UNSIGNED NOT NULL, description TEXT NOT NULL, dimensions VARCHAR(200) NOT NULL, material VARCHAR(120) NOT NULL, quantity DECIMAL(14,3) NOT NULL CHECK(quantity>0), uom VARCHAR(20) NOT NULL, part_number VARCHAR(100), pressure_rating VARCHAR(50), supporting_reference TEXT NOT NULL, has_reference BOOLEAN NOT NULL DEFAULT FALSE, requested_lead_time VARCHAR(50), unit_price DECIMAL(18,2) NOT NULL DEFAULT 0 CHECK(unit_price>=0), discount_pct DECIMAL(5,2) NOT NULL DEFAULT 0 CHECK(discount_pct BETWEEN 0 AND 100), FOREIGN KEY(rfe_id) REFERENCES rfes(id), FOREIGN KEY(product_id) REFERENCES products(id), UNIQUE(id,rfe_id));
CREATE TABLE IF NOT EXISTS estimates (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, rfe_id BIGINT UNSIGNED NOT NULL, estimator_id BIGINT UNSIGNED NOT NULL, pce_number VARCHAR(80) NOT NULL UNIQUE, dt_estimate VARCHAR(50) NOT NULL, status BOOLEAN NOT NULL DEFAULT FALSE, FOREIGN KEY(rfe_id) REFERENCES rfes(id), FOREIGN KEY(estimator_id) REFERENCES users(id), UNIQUE(id,rfe_id));
CREATE TABLE IF NOT EXISTS estimate_items (estimate_id BIGINT UNSIGNED NOT NULL, item_id BIGINT UNSIGNED NOT NULL, rfe_id BIGINT UNSIGNED NOT NULL, PRIMARY KEY(estimate_id,item_id), FOREIGN KEY(estimate_id,rfe_id) REFERENCES estimates(id,rfe_id), FOREIGN KEY(item_id,rfe_id) REFERENCES rfe_items(id,rfe_id));
CREATE TABLE IF NOT EXISTS quotations (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, rfe_id BIGINT UNSIGNED NOT NULL, quotation_number VARCHAR(80) NOT NULL UNIQUE, quote_date DATE NOT NULL, FOREIGN KEY(rfe_id) REFERENCES rfes(id), UNIQUE(id,rfe_id));
CREATE TABLE IF NOT EXISTS quotation_items (quotation_id BIGINT UNSIGNED NOT NULL, item_id BIGINT UNSIGNED NOT NULL, rfe_id BIGINT UNSIGNED NOT NULL, quantity DECIMAL(14,3) NOT NULL CHECK(quantity>0), unit_price DECIMAL(18,2) NOT NULL CHECK(unit_price>=0), discount_pct DECIMAL(5,2) NOT NULL DEFAULT 0 CHECK(discount_pct BETWEEN 0 AND 100), PRIMARY KEY(quotation_id,item_id), FOREIGN KEY(quotation_id,rfe_id) REFERENCES quotations(id,rfe_id), FOREIGN KEY(item_id,rfe_id) REFERENCES rfe_items(id,rfe_id));
CREATE TABLE IF NOT EXISTS purchase_orders (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, quotation_id BIGINT UNSIGNED NOT NULL, po_number VARCHAR(100) NOT NULL, UNIQUE(quotation_id,po_number), FOREIGN KEY(quotation_id) REFERENCES quotations(id));
CREATE TABLE IF NOT EXISTS status_history (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, rfe_id BIGINT UNSIGNED NOT NULL, user_id BIGINT UNSIGNED NOT NULL, old_status VARCHAR(20), new_status VARCHAR(20) NOT NULL, changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(rfe_id) REFERENCES rfes(id), FOREIGN KEY(user_id) REFERENCES users(id));
CREATE OR REPLACE VIEW v_item_prices AS SELECT i.*, ROUND(quantity*unit_price,2) AS total_price, ROUND(quantity*unit_price*(1-discount_pct/100),2) AS net_price FROM rfe_items i;
CREATE OR REPLACE VIEW v_outstanding AS SELECT r.*, c.name AS client_name FROM rfes r JOIN clients c ON c.id=r.client_id WHERE r.status <> 'DONE';
-- Workflow rules (transactional application service): require at least one complete item before submit;
-- require completed estimate coverage for all items before commercial status; DONE requires quotation.
-- Enforce user roles server-side, write status_history atomically, validate lead time and reference.

CREATE TABLE IF NOT EXISTS item_estimation_details (item_id BIGINT UNSIGNED PRIMARY KEY, details JSON NOT NULL, FOREIGN KEY(item_id) REFERENCES rfe_items(id));
CREATE TABLE IF NOT EXISTS role_permissions (role VARCHAR(30) PRIMARY KEY, permissions JSON NOT NULL);
