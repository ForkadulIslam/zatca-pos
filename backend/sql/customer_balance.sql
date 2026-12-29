-- Customer balance ledger rows. One row per transaction that affects a customer's
-- balance (opening balance, sales, returns, receipts). Feeds the Customer Statement report.
-- Run this once on each client database where DB_SYNC=false:
--   mysql -u <user> -p <database> < customer_balance.sql

CREATE TABLE IF NOT EXISTS `customer_balance` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `branch_id` INT NULL DEFAULT NULL,
  `salesman_id` INT NULL DEFAULT NULL,
  `customer_id` INT NULL DEFAULT NULL,
  `transaction_type` ENUM('Opening Balance','Oening Balance','INV Case Sale','INV Credit Sale','RET Cash Sale','RET Credit Sale','Receipt Voucher') NOT NULL,
  `transaction_number` VARCHAR(128) NOT NULL,
  `transaction_date` DATE NOT NULL,
  `debit` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `credit` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `remarks` VARCHAR(500) NULL DEFAULT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `IDX_customer_balance_branch_id` (`branch_id`),
  KEY `IDX_customer_balance_salesman_id` (`salesman_id`),
  KEY `IDX_customer_balance_customer_id` (`customer_id`),
  KEY `IDX_customer_balance_transaction_date` (`transaction_date`),
  KEY `IDX_customer_balance_transaction_type` (`transaction_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
