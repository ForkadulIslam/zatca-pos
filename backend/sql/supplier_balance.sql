-- Supplier balance ledger rows. One row per transaction that affects a supplier's
-- balance (opening balance, purchases, returns, payments). Feeds the Supplier Statement report.
-- Run this once on each client database where DB_SYNC=false:
--   mysql -u <user> -p <database> < supplier_balance.sql

CREATE TABLE IF NOT EXISTS `supplier_balance` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `branch_id` INT NULL DEFAULT NULL,
  `salesman_id` INT NULL DEFAULT NULL,
  `supplier_id` INT NULL DEFAULT NULL,
  `transaction_type` ENUM('Opening Balance','Cash Purchase','Credit Purchase','Cash Purchase Return','Credit Purchase Return','Payment Voucher') NOT NULL,
  `transaction_number` VARCHAR(128) NOT NULL,
  `transaction_date` DATE NOT NULL,
  `debit` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `credit` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `remarks` VARCHAR(500) NULL DEFAULT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `IDX_supplier_balance_branch_id` (`branch_id`),
  KEY `IDX_supplier_balance_salesman_id` (`salesman_id`),
  KEY `IDX_supplier_balance_supplier_id` (`supplier_id`),
  KEY `IDX_supplier_balance_transaction_date` (`transaction_date`),
  KEY `IDX_supplier_balance_transaction_type` (`transaction_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
