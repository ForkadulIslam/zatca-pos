-- Add branch and salesman tracking to purchases.
-- Run this once on each client database where DB_SYNC=false:
--   mysql -u <user> -p <database> < purchases.sql

ALTER TABLE `purchases`
  ADD COLUMN `branch_id` INT NULL DEFAULT NULL AFTER `supplier_id`,
  ADD COLUMN `salesman_id` INT NULL DEFAULT NULL AFTER `branch_id`,
  ADD KEY `IDX_purchases_branch_id` (`branch_id`),
  ADD KEY `IDX_purchases_salesman_id` (`salesman_id`);
