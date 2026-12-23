-- Shared table for receipt vouchers (voucher_type = 'Received') and
-- payment vouchers (voucher_type = 'Payment').
-- Run this once on the client database: mysql -u zatca_user -p naif_erp < voucher_transactions.sql

CREATE TABLE IF NOT EXISTS `voucher_transactions` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `voucher_no` VARCHAR(32) NOT NULL,
  `voucher_type` ENUM('Received','Payment') NOT NULL DEFAULT 'Received',
  `voucher_date` DATE NOT NULL,
  `branch_id` INT NULL DEFAULT NULL,
  `salesman_id` INT NULL DEFAULT NULL,
  `customer_id` INT NULL DEFAULT NULL,
  `supplier_id` INT NULL DEFAULT NULL,
  `debit` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `credit` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `balance_due` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `debit_account_code` VARCHAR(16) NOT NULL,
  `debit_account_name` VARCHAR(180) NULL DEFAULT NULL,
  `credit_account_code` VARCHAR(16) NOT NULL,
  `credit_account_name` VARCHAR(180) NULL DEFAULT NULL,
  `description` VARCHAR(500) NULL DEFAULT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_voucher_transactions_voucher_no` (`voucher_no`),
  KEY `IDX_voucher_transactions_voucher_type` (`voucher_type`),
  KEY `IDX_voucher_transactions_voucher_date` (`voucher_date`),
  KEY `IDX_voucher_transactions_branch_id` (`branch_id`),
  KEY `IDX_voucher_transactions_salesman_id` (`salesman_id`),
  KEY `IDX_voucher_transactions_customer_id` (`customer_id`),
  KEY `IDX_voucher_transactions_supplier_id` (`supplier_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
