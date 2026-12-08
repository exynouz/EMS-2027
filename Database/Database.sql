-- EMS database export. Login sessions and password credentials excluded.
-- Account passwords must be reset after import.
CREATE DATABASE IF NOT EXISTS `ems2026` CHARACTER SET utf8mb4;
USE `ems2026`;
-- MariaDB dump 10.19  Distrib 10.4.27-MariaDB, for Win64 (AMD64)
--
-- Host: 127.0.0.1    Database: ems2026
-- ------------------------------------------------------
-- Server version	10.4.27-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `activity_history`
--

DROP TABLE IF EXISTS `activity_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `activity_history` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `legacy_status_id` bigint(20) unsigned DEFAULT NULL,
  `rfe_number` varchar(40) NOT NULL,
  `actor_id` bigint(20) unsigned NOT NULL,
  `actor_name` varchar(120) NOT NULL,
  `actor_code` varchar(30) NOT NULL,
  `action` varchar(80) NOT NULL,
  `old_status` varchar(20) DEFAULT NULL,
  `new_status` varchar(20) DEFAULT NULL,
  `reason` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `legacy_status_id` (`legacy_status_id`),
  KEY `activity_rfe` (`rfe_number`,`id`)
) ENGINE=InnoDB AUTO_INCREMENT=74 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `clients`
--

DROP TABLE IF EXISTS `clients`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `clients` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(200) NOT NULL,
  `address` text DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `contacts`
--

DROP TABLE IF EXISTS `contacts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `contacts` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `client_id` bigint(20) unsigned NOT NULL,
  `name` varchar(120) NOT NULL,
  `contact` varchar(200) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `id` (`id`,`client_id`),
  KEY `client_id` (`client_id`),
  CONSTRAINT `contacts_ibfk_1` FOREIGN KEY (`client_id`) REFERENCES `clients` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `documents`
--

DROP TABLE IF EXISTS `documents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `documents` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `rfe_id` bigint(20) unsigned NOT NULL,
  `category` varchar(30) NOT NULL,
  `filename` varchar(255) NOT NULL,
  `storage_key` varchar(100) DEFAULT NULL,
  `mime` varchar(150) DEFAULT NULL,
  `size` bigint(20) NOT NULL DEFAULT 0,
  `url` text DEFAULT NULL,
  `created_by` bigint(20) unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `rfe_id` (`rfe_id`),
  KEY `created_by` (`created_by`),
  CONSTRAINT `documents_ibfk_1` FOREIGN KEY (`rfe_id`) REFERENCES `rfes` (`id`),
  CONSTRAINT `documents_ibfk_2` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `estimate_items`
--

DROP TABLE IF EXISTS `estimate_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `estimate_items` (
  `estimate_id` bigint(20) unsigned NOT NULL,
  `item_id` bigint(20) unsigned NOT NULL,
  `rfe_id` bigint(20) unsigned NOT NULL,
  PRIMARY KEY (`estimate_id`,`item_id`),
  KEY `estimate_id` (`estimate_id`,`rfe_id`),
  KEY `item_id` (`item_id`,`rfe_id`),
  CONSTRAINT `estimate_items_ibfk_1` FOREIGN KEY (`estimate_id`, `rfe_id`) REFERENCES `estimates` (`id`, `rfe_id`),
  CONSTRAINT `estimate_items_ibfk_2` FOREIGN KEY (`item_id`, `rfe_id`) REFERENCES `rfe_items` (`id`, `rfe_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `estimates`
--

DROP TABLE IF EXISTS `estimates`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `estimates` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `rfe_id` bigint(20) unsigned NOT NULL,
  `estimator_id` bigint(20) unsigned NOT NULL,
  `pce_number` varchar(80) NOT NULL,
  `dt_estimate` varchar(50) NOT NULL,
  `status` tinyint(1) NOT NULL DEFAULT 0,
  `extra_json` longtext DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `pce_number` (`pce_number`),
  UNIQUE KEY `id` (`id`,`rfe_id`),
  KEY `rfe_id` (`rfe_id`),
  KEY `estimator_id` (`estimator_id`),
  CONSTRAINT `estimates_ibfk_1` FOREIGN KEY (`rfe_id`) REFERENCES `rfes` (`id`),
  CONSTRAINT `estimates_ibfk_2` FOREIGN KEY (`estimator_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `item_estimation_details`
--

DROP TABLE IF EXISTS `item_estimation_details`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `item_estimation_details` (
  `item_id` bigint(20) unsigned NOT NULL,
  `details` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`details`)),
  PRIMARY KEY (`item_id`),
  CONSTRAINT `item_estimation_details_ibfk_1` FOREIGN KEY (`item_id`) REFERENCES `rfe_items` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `products`
--

DROP TABLE IF EXISTS `products`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `products` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(200) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=41 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `purchase_orders`
--

DROP TABLE IF EXISTS `purchase_orders`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `purchase_orders` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `quotation_id` bigint(20) unsigned NOT NULL,
  `po_number` varchar(100) NOT NULL,
  `po_date` date DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `quotation_id` (`quotation_id`,`po_number`),
  CONSTRAINT `purchase_orders_ibfk_1` FOREIGN KEY (`quotation_id`) REFERENCES `quotations` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `quotation_archives`
--

DROP TABLE IF EXISTS `quotation_archives`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `quotation_archives` (
  `quotation_id` bigint(20) unsigned NOT NULL,
  `rfe_number` varchar(40) NOT NULL,
  `quotation_number` varchar(80) NOT NULL,
  `snapshot` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`snapshot`)),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`quotation_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `quotation_followups`
--

DROP TABLE IF EXISTS `quotation_followups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `quotation_followups` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `monitoring_id` bigint(20) unsigned NOT NULL,
  `sequence_no` int(10) unsigned NOT NULL,
  `completed_date` date NOT NULL,
  `notes` text NOT NULL,
  `actor_name` varchar(120) NOT NULL,
  `actor_id` bigint(20) unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `monitoring_id` (`monitoring_id`,`sequence_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `quotation_item_followups`
--

DROP TABLE IF EXISTS `quotation_item_followups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `quotation_item_followups` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `monitoring_id` bigint(20) unsigned NOT NULL,
  `sequence_no` int(10) unsigned NOT NULL,
  `completed_date` date NOT NULL,
  `notes` text NOT NULL,
  `actor_name` varchar(120) NOT NULL,
  `actor_id` bigint(20) unsigned NOT NULL,
  `inherited` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `monitoring_id` (`monitoring_id`,`sequence_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `quotation_item_monitoring`
--

DROP TABLE IF EXISTS `quotation_item_monitoring`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `quotation_item_monitoring` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `quotation_id` bigint(20) unsigned NOT NULL,
  `item_id` bigint(20) unsigned NOT NULL,
  `legacy_monitoring_id` bigint(20) unsigned DEFAULT NULL,
  `status` varchar(30) NOT NULL DEFAULT 'Follow Up',
  `entered_date` date NOT NULL,
  `version` int(10) unsigned NOT NULL DEFAULT 0,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `lost_reason` varchar(2000) NOT NULL DEFAULT '',
  `competitor` varchar(200) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`),
  UNIQUE KEY `quotation_id` (`quotation_id`,`item_id`)
) ENGINE=InnoDB AUTO_INCREMENT=121 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `quotation_items`
--

DROP TABLE IF EXISTS `quotation_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `quotation_items` (
  `quotation_id` bigint(20) unsigned NOT NULL,
  `item_id` bigint(20) unsigned NOT NULL,
  `rfe_id` bigint(20) unsigned NOT NULL,
  `quantity` decimal(14,3) NOT NULL CHECK (`quantity` > 0),
  `unit_price` decimal(18,2) NOT NULL CHECK (`unit_price` >= 0),
  `discount_pct` decimal(5,2) NOT NULL DEFAULT 0.00 CHECK (`discount_pct` between 0 and 100),
  PRIMARY KEY (`quotation_id`,`item_id`),
  KEY `quotation_id` (`quotation_id`,`rfe_id`),
  KEY `item_id` (`item_id`,`rfe_id`),
  CONSTRAINT `quotation_items_ibfk_1` FOREIGN KEY (`quotation_id`, `rfe_id`) REFERENCES `quotations` (`id`, `rfe_id`),
  CONSTRAINT `quotation_items_ibfk_2` FOREIGN KEY (`item_id`, `rfe_id`) REFERENCES `rfe_items` (`id`, `rfe_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `quotation_monitoring`
--

DROP TABLE IF EXISTS `quotation_monitoring`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `quotation_monitoring` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `quotation_id` bigint(20) unsigned NOT NULL,
  `status` varchar(30) NOT NULL DEFAULT 'Follow Up',
  `entered_date` date NOT NULL,
  `version` int(10) unsigned NOT NULL DEFAULT 0,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `quotation_id` (`quotation_id`)
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `quotation_revision_requests`
--

DROP TABLE IF EXISTS `quotation_revision_requests`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `quotation_revision_requests` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `rfe_number` varchar(40) NOT NULL,
  `quotation_id` bigint(20) unsigned NOT NULL,
  `quotation_number` varchar(80) NOT NULL,
  `requester_id` bigint(20) unsigned NOT NULL,
  `requester_name` varchar(120) NOT NULL,
  `reason` text NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'PENDING',
  `reviewer_id` bigint(20) unsigned DEFAULT NULL,
  `revision_number` varchar(80) DEFAULT NULL,
  `seen` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `reviewed_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `revision_status` (`status`,`id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `quotation_versions`
--

DROP TABLE IF EXISTS `quotation_versions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `quotation_versions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `quotation_id` bigint(20) unsigned NOT NULL,
  `rfe_id` bigint(20) unsigned NOT NULL,
  `revision` int(11) NOT NULL,
  `snapshot` longtext NOT NULL,
  `document_id` bigint(20) unsigned DEFAULT NULL,
  `created_by` bigint(20) unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `quotation_id` (`quotation_id`,`revision`),
  KEY `rfe_id` (`rfe_id`),
  KEY `document_id` (`document_id`),
  KEY `created_by` (`created_by`),
  CONSTRAINT `quotation_versions_ibfk_1` FOREIGN KEY (`quotation_id`) REFERENCES `quotations` (`id`),
  CONSTRAINT `quotation_versions_ibfk_2` FOREIGN KEY (`rfe_id`) REFERENCES `rfes` (`id`),
  CONSTRAINT `quotation_versions_ibfk_3` FOREIGN KEY (`document_id`) REFERENCES `documents` (`id`),
  CONSTRAINT `quotation_versions_ibfk_4` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `quotations`
--

DROP TABLE IF EXISTS `quotations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `quotations` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `rfe_id` bigint(20) unsigned NOT NULL,
  `quotation_number` varchar(80) NOT NULL,
  `quote_date` date NOT NULL,
  `extra_json` longtext DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `quotation_number` (`quotation_number`),
  UNIQUE KEY `id` (`id`,`rfe_id`),
  KEY `rfe_id` (`rfe_id`),
  CONSTRAINT `quotations_ibfk_1` FOREIGN KEY (`rfe_id`) REFERENCES `rfes` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `rfe_items`
--

DROP TABLE IF EXISTS `rfe_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `rfe_items` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `rfe_id` bigint(20) unsigned NOT NULL,
  `product_id` bigint(20) unsigned NOT NULL,
  `description` text NOT NULL,
  `dimensions` varchar(200) NOT NULL,
  `material` varchar(120) NOT NULL,
  `quantity` decimal(14,3) NOT NULL CHECK (`quantity` > 0),
  `uom` varchar(20) NOT NULL,
  `part_number` varchar(100) DEFAULT NULL,
  `pressure_rating` varchar(50) DEFAULT NULL,
  `supporting_reference` text NOT NULL,
  `has_reference` tinyint(1) NOT NULL DEFAULT 0,
  `requested_lead_time` varchar(50) DEFAULT NULL,
  `unit_price` decimal(18,2) NOT NULL DEFAULT 0.00 CHECK (`unit_price` >= 0),
  `discount_pct` decimal(5,2) NOT NULL DEFAULT 0.00 CHECK (`discount_pct` between 0 and 100),
  PRIMARY KEY (`id`),
  UNIQUE KEY `id` (`id`,`rfe_id`),
  KEY `rfe_id` (`rfe_id`),
  KEY `product_id` (`product_id`),
  CONSTRAINT `rfe_items_ibfk_1` FOREIGN KEY (`rfe_id`) REFERENCES `rfes` (`id`),
  CONSTRAINT `rfe_items_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=34 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `rfe_references`
--

DROP TABLE IF EXISTS `rfe_references`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `rfe_references` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `rfe_id` bigint(20) unsigned NOT NULL,
  `relative_path` varchar(1024) NOT NULL,
  `byte_size` int(10) unsigned NOT NULL,
  `content` mediumblob NOT NULL,
  PRIMARY KEY (`id`),
  KEY `rfe_id` (`rfe_id`),
  CONSTRAINT `rfe_references_ibfk_1` FOREIGN KEY (`rfe_id`) REFERENCES `rfes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `rfes`
--

DROP TABLE IF EXISTS `rfes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `rfes` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `request_number` varchar(40) NOT NULL,
  `request_date` date NOT NULL,
  `client_id` bigint(20) unsigned NOT NULL,
  `contact_id` bigint(20) unsigned NOT NULL,
  `requestor` varchar(120) NOT NULL,
  `marketing_id` bigint(20) unsigned NOT NULL,
  `purchaser_id` bigint(20) unsigned NOT NULL,
  `status` enum('OUTSTANDING','SWG-TOBE-DONE','NO QUOTE','DONE','CLOSE') NOT NULL DEFAULT 'OUTSTANDING',
  `reference_url` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `commercial_json` longtext DEFAULT NULL,
  `quotation_notes` text DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `request_number` (`request_number`),
  KEY `client_id` (`client_id`),
  KEY `contact_id` (`contact_id`,`client_id`),
  KEY `marketing_id` (`marketing_id`),
  KEY `purchaser_id` (`purchaser_id`),
  CONSTRAINT `rfes_ibfk_1` FOREIGN KEY (`client_id`) REFERENCES `clients` (`id`),
  CONSTRAINT `rfes_ibfk_2` FOREIGN KEY (`contact_id`, `client_id`) REFERENCES `contacts` (`id`, `client_id`),
  CONSTRAINT `rfes_ibfk_3` FOREIGN KEY (`marketing_id`) REFERENCES `users` (`id`),
  CONSTRAINT `rfes_ibfk_4` FOREIGN KEY (`purchaser_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=19 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `role_permissions`
--

DROP TABLE IF EXISTS `role_permissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `role_permissions` (
  `role` varchar(30) NOT NULL,
  `permissions` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`permissions`)),
  PRIMARY KEY (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `sessions`
--

DROP TABLE IF EXISTS `sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `sessions` (
  `token` varchar(64) NOT NULL,
  `user_id` bigint(20) unsigned NOT NULL,
  `expires` bigint(20) NOT NULL,
  `active_role` enum('Marketing','Estimator') NOT NULL DEFAULT 'Marketing',
  PRIMARY KEY (`token`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `sessions_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `status_history`
--

DROP TABLE IF EXISTS `status_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `status_history` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `rfe_id` bigint(20) unsigned NOT NULL,
  `user_id` bigint(20) unsigned NOT NULL,
  `old_status` varchar(20) DEFAULT NULL,
  `new_status` varchar(20) NOT NULL,
  `changed_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `reason` text DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `rfe_id` (`rfe_id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `status_history_ibfk_1` FOREIGN KEY (`rfe_id`) REFERENCES `rfes` (`id`),
  CONSTRAINT `status_history_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=50 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `users` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(120) NOT NULL,
  `code` varchar(30) DEFAULT NULL,
  `role` enum('ADMIN','MARKETING','ESTIMATOR','PURCHASER') NOT NULL,
  `password_hash` varchar(128) DEFAULT NULL,
  `password_salt` varchar(32) DEFAULT NULL,
  `must_change_password` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`)
) ENGINE=InnoDB AUTO_INCREMENT=75 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Temporary table structure for view `v_item_prices`
--

DROP TABLE IF EXISTS `v_item_prices`;
/*!50001 DROP VIEW IF EXISTS `v_item_prices`*/;
SET @saved_cs_client     = @@character_set_client;
SET character_set_client = utf8;
/*!50001 CREATE VIEW `v_item_prices` AS SELECT
 1 AS `id`,
  1 AS `rfe_id`,
  1 AS `product_id`,
  1 AS `description`,
  1 AS `dimensions`,
  1 AS `material`,
  1 AS `quantity`,
  1 AS `uom`,
  1 AS `part_number`,
  1 AS `pressure_rating`,
  1 AS `supporting_reference`,
  1 AS `has_reference`,
  1 AS `requested_lead_time`,
  1 AS `unit_price`,
  1 AS `discount_pct`,
  1 AS `total_price`,
  1 AS `net_price` */;
SET character_set_client = @saved_cs_client;

--
-- Temporary table structure for view `v_outstanding`
--

DROP TABLE IF EXISTS `v_outstanding`;
/*!50001 DROP VIEW IF EXISTS `v_outstanding`*/;
SET @saved_cs_client     = @@character_set_client;
SET character_set_client = utf8;
/*!50001 CREATE VIEW `v_outstanding` AS SELECT
 1 AS `id`,
  1 AS `request_number`,
  1 AS `request_date`,
  1 AS `client_id`,
  1 AS `contact_id`,
  1 AS `requestor`,
  1 AS `marketing_id`,
  1 AS `purchaser_id`,
  1 AS `status`,
  1 AS `reference_url`,
  1 AS `created_at`,
  1 AS `commercial_json`,
  1 AS `quotation_notes`,
  1 AS `client_name` */;
SET character_set_client = @saved_cs_client;

--
-- Table structure for table `workflow_events`
--

DROP TABLE IF EXISTS `workflow_events`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `workflow_events` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `rfe_id` bigint(20) unsigned NOT NULL,
  `user_id` bigint(20) unsigned NOT NULL,
  `action` varchar(80) NOT NULL,
  `details` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `rfe_id` (`rfe_id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `workflow_events_ibfk_1` FOREIGN KEY (`rfe_id`) REFERENCES `rfes` (`id`),
  CONSTRAINT `workflow_events_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `workflow_notifications`
--

DROP TABLE IF EXISTS `workflow_notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `workflow_notifications` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned NOT NULL,
  `event_key` varchar(160) NOT NULL,
  `kind` varchar(40) NOT NULL,
  `rfe_number` varchar(40) NOT NULL,
  `title` varchar(200) NOT NULL,
  `message` text NOT NULL,
  `seen` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `user_id` (`user_id`,`event_key`),
  KEY `notification_user` (`user_id`,`id`)
) ENGINE=InnoDB AUTO_INCREMENT=4506 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Final view structure for view `v_item_prices`
--

/*!50001 DROP VIEW IF EXISTS `v_item_prices`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_unicode_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `v_item_prices` AS select `i`.`id` AS `id`,`i`.`rfe_id` AS `rfe_id`,`i`.`product_id` AS `product_id`,`i`.`description` AS `description`,`i`.`dimensions` AS `dimensions`,`i`.`material` AS `material`,`i`.`quantity` AS `quantity`,`i`.`uom` AS `uom`,`i`.`part_number` AS `part_number`,`i`.`pressure_rating` AS `pressure_rating`,`i`.`supporting_reference` AS `supporting_reference`,`i`.`has_reference` AS `has_reference`,`i`.`requested_lead_time` AS `requested_lead_time`,`i`.`unit_price` AS `unit_price`,`i`.`discount_pct` AS `discount_pct`,round(`i`.`quantity` * `i`.`unit_price`,2) AS `total_price`,round(`i`.`quantity` * `i`.`unit_price` * (1 - `i`.`discount_pct` / 100),2) AS `net_price` from `rfe_items` `i` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `v_outstanding`
--

/*!50001 DROP VIEW IF EXISTS `v_outstanding`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_unicode_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `v_outstanding` AS select `r`.`id` AS `id`,`r`.`request_number` AS `request_number`,`r`.`request_date` AS `request_date`,`r`.`client_id` AS `client_id`,`r`.`contact_id` AS `contact_id`,`r`.`requestor` AS `requestor`,`r`.`marketing_id` AS `marketing_id`,`r`.`purchaser_id` AS `purchaser_id`,`r`.`status` AS `status`,`r`.`reference_url` AS `reference_url`,`r`.`created_at` AS `created_at`,`r`.`commercial_json` AS `commercial_json`,`r`.`quotation_notes` AS `quotation_notes`,`c`.`name` AS `client_name` from (`rfes` `r` join `clients` `c` on(`c`.`id` = `r`.`client_id`)) where `r`.`status` <> 'DONE' */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-08 10:25:05

SET FOREIGN_KEY_CHECKS=0;
INSERT INTO users (`id`, `name`, `code`, `role`, `password_hash`, `password_salt`, `must_change_password`) VALUES (1, 'Heni Kurnia', 'Heni', 'MARKETING', NULL, NULL, 1);
INSERT INTO users (`id`, `name`, `code`, `role`, `password_hash`, `password_salt`, `must_change_password`) VALUES (2, 'Aditya', 'Aditya', 'ESTIMATOR', NULL, NULL, 1);
INSERT INTO users (`id`, `name`, `code`, `role`, `password_hash`, `password_salt`, `must_change_password`) VALUES (3, 'Purchaser', 'PUR01', 'PURCHASER', NULL, NULL, 1);
INSERT INTO users (`id`, `name`, `code`, `role`, `password_hash`, `password_salt`, `must_change_password`) VALUES (10, 'Administrator', 'admin', 'ADMIN', NULL, NULL, 1);
-- MariaDB dump 10.19  Distrib 10.4.27-MariaDB, for Win64 (AMD64)
--
-- Host: 127.0.0.1    Database: ems2026
-- ------------------------------------------------------
-- Server version	10.4.27-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Dumping data for table `activity_history`
--

LOCK TABLES `activity_history` WRITE;
/*!40000 ALTER TABLE `activity_history` DISABLE KEYS */;
INSERT INTO `activity_history` VALUES (1,2,'RFE-900002',1,'Heni Kurnia','Heni','Buat RFE',NULL,'OUTSTANDING',NULL,'2026-12-01 09:58:16'),(2,3,'RFE-900003',1,'Heni Kurnia','Heni','Buat RFE',NULL,'OUTSTANDING',NULL,'2026-12-01 09:58:16'),(3,4,'RFE-900004',1,'Heni Kurnia','Heni','Buat RFE',NULL,'OUTSTANDING',NULL,'2026-12-01 09:58:16'),(4,5,'RFE-900005',1,'Heni Kurnia','Heni','Buat RFE',NULL,'OUTSTANDING',NULL,'2026-12-01 09:58:16'),(5,6,'RFE-900005',1,'Heni Kurnia','Heni','Riwayat status','OUTSTANDING','DONE',NULL,'2026-12-01 09:58:16'),(6,7,'RFE-900006',1,'Heni Kurnia','Heni','Buat RFE',NULL,'OUTSTANDING',NULL,'2026-12-01 09:58:16'),(7,8,'RFE-900006',1,'Heni Kurnia','Heni','Riwayat status','OUTSTANDING','NO QUOTE',NULL,'2026-12-01 09:58:16'),(8,9,'RFE-900007',1,'Heni Kurnia','Heni','Buat RFE',NULL,'OUTSTANDING',NULL,'2026-12-01 09:58:16'),(9,10,'RFE-900007',1,'Heni Kurnia','Heni','Riwayat status','OUTSTANDING','CLOSE',NULL,'2026-12-01 09:58:16'),(10,11,'RFE-900008',1,'Heni Kurnia','Heni','Buat RFE',NULL,'OUTSTANDING',NULL,'2026-12-01 09:58:16'),(11,12,'RFE-900009',1,'Heni Kurnia','Heni','Buat RFE',NULL,'OUTSTANDING',NULL,'2026-12-01 09:58:16'),(12,13,'RFE-900010',1,'Heni Kurnia','Heni','Buat RFE',NULL,'OUTSTANDING',NULL,'2026-12-01 09:58:16'),(13,14,'RFE-900011',1,'Heni Kurnia','Heni','Buat RFE',NULL,'OUTSTANDING',NULL,'2026-12-01 09:58:16'),(14,15,'RFE-900011',1,'Heni Kurnia','Heni','Riwayat status','OUTSTANDING','DONE',NULL,'2026-12-01 09:58:16'),(15,16,'RFE-900012',1,'Heni Kurnia','Heni','Buat RFE',NULL,'OUTSTANDING',NULL,'2026-12-01 09:58:16'),(16,17,'RFE-900012',1,'Heni Kurnia','Heni','Riwayat status','OUTSTANDING','OUTSTANDING',NULL,'2026-12-01 09:58:39'),(17,18,'RFE-900012',1,'Heni Kurnia','Heni','Riwayat status','OUTSTANDING','OUTSTANDING',NULL,'2026-12-01 09:58:44'),(18,19,'RFE-900012',1,'Heni Kurnia','Heni','Riwayat status','OUTSTANDING','OUTSTANDING',NULL,'2026-12-01 09:58:47'),(19,20,'RFE-900012',1,'Heni Kurnia','Heni','Riwayat status','OUTSTANDING','DONE',NULL,'2026-12-01 09:58:59'),(20,21,'RFE-900013',1,'Heni Kurnia','Heni','Buat RFE',NULL,'OUTSTANDING',NULL,'2026-12-02 09:10:16'),(21,22,'RFE-900013',1,'Heni Kurnia','Heni','Riwayat status','OUTSTANDING','OUTSTANDING',NULL,'2026-12-02 09:11:15'),(22,23,'RFE-900013',1,'Heni Kurnia','Heni','Riwayat status','OUTSTANDING','OUTSTANDING',NULL,'2026-12-02 09:12:02'),(23,24,'RFE-900013',1,'Heni Kurnia','Heni','Riwayat status','OUTSTANDING','DONE',NULL,'2026-12-02 09:12:40'),(24,25,'RFE-900013',1,'Heni Kurnia','Heni','Riwayat status','DONE','DONE',NULL,'2026-12-02 09:12:58'),(25,41,'RFE-900004',10,'Administrator','admin','Riwayat status','OUTSTANDING','OUTSTANDING',NULL,'2026-12-07 02:32:57'),(26,42,'RFE-900004',10,'Administrator','admin','Riwayat status','OUTSTANDING','DONE',NULL,'2026-12-07 02:33:04'),(27,34,'RFE-900008',10,'Administrator','admin','Riwayat status','OUTSTANDING','OUTSTANDING',NULL,'2026-12-04 01:33:26'),(28,35,'RFE-900008',10,'Administrator','admin','Riwayat status','OUTSTANDING','OUTSTANDING',NULL,'2026-12-04 01:35:01'),(29,36,'RFE-900008',10,'Administrator','admin','Riwayat status','OUTSTANDING','OUTSTANDING',NULL,'2026-12-04 01:36:01'),(30,40,'RFE-900008',10,'Administrator','admin','Riwayat status','OUTSTANDING','DONE',NULL,'2026-12-07 02:32:32'),(31,26,'RFE-900014',10,'Administrator','admin','Buat RFE',NULL,'OUTSTANDING',NULL,'2026-12-03 02:00:53'),(32,27,'RFE-900014',10,'Administrator','admin','Riwayat status','OUTSTANDING','OUTSTANDING',NULL,'2026-12-03 09:31:12'),(33,28,'RFE-900014',10,'Administrator','admin','Riwayat status','OUTSTANDING','OUTSTANDING',NULL,'2026-12-03 09:34:14'),(34,29,'RFE-900014',10,'Administrator','admin','Riwayat status','OUTSTANDING','OUTSTANDING',NULL,'2026-12-03 09:42:22'),(35,30,'RFE-900014',10,'Administrator','admin','Riwayat status','OUTSTANDING','DONE',NULL,'2026-12-03 09:42:38'),(36,31,'RFE-900014',10,'Administrator','admin','Riwayat status','DONE','DONE',NULL,'2026-12-03 09:52:44'),(37,32,'RFE-900014',10,'Administrator','admin','Riwayat status','DONE','CLOSE',NULL,'2026-12-03 09:52:55'),(38,33,'RFE-900014',10,'Administrator','admin','Riwayat status','CLOSE','DONE',NULL,'2026-12-03 09:53:06'),(39,43,'RFE-900014',10,'Administrator','admin','Riwayat status','DONE','DONE',NULL,'2026-12-07 04:30:59'),(40,38,'RFE-900015',10,'Administrator','admin','Buat RFE',NULL,'OUTSTANDING',NULL,'2026-12-04 07:15:45'),(41,39,'RFE-900016',10,'Administrator','admin','Buat RFE',NULL,'OUTSTANDING',NULL,'2026-12-04 07:23:16'),(64,NULL,'RFE-900014',1,'Heni Kurnia','Heni','Ajukan revisi quotation','DONE','DONE','typo bagian rfe ke 1','2026-12-07 06:30:44'),(65,NULL,'RFE-900014',10,'Administrator','admin','Setujui revisi quotation','DONE','OUTSTANDING','typo bagian rfe ke 1 · GTE-QTN-260010 Rev 01','2026-12-07 06:34:08'),(66,NULL,'RFE-900013',1,'Heni Kurnia','Heni','Ajukan revisi quotation','DONE','DONE','Jadi gini pak','2026-12-07 06:48:58'),(67,NULL,'RFE-900013',10,'Administrator','admin','Setujui revisi quotation','DONE','OUTSTANDING','Jadi gini pak · GTE-QTN-260030 Rev 01','2026-12-07 06:49:08'),(68,NULL,'RFE-900016',10,'Administrator','admin','Edit RFE','OUTSTANDING','OUTSTANDING',NULL,'2026-12-07 07:41:01'),(69,NULL,'RFE-900014',10,'Administrator','admin','Simpan quotation / status','OUTSTANDING','DONE',NULL,'2026-12-07 09:16:13'),(70,NULL,'RFE-900013',10,'Administrator','admin','Simpan quotation / status','OUTSTANDING','DONE',NULL,'2026-12-07 09:22:57'),(71,NULL,'RFE-900017',10,'Administrator','admin','Buat RFE',NULL,'OUTSTANDING',NULL,'2026-12-07 09:23:53'),(72,NULL,'RFE-900010',10,'Administrator','admin','Simpan quotation / status','OUTSTANDING','DONE',NULL,'2026-12-07 09:46:01'),(73,NULL,'RFE-900010',10,'Administrator','admin','Update Monitoring','Follow Up','Negotiation','RFE-900010-01 · Status: Follow Up → Negotiation','2026-12-08 01:36:48');
/*!40000 ALTER TABLE `activity_history` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `clients`
--

LOCK TABLES `clients` WRITE;
/*!40000 ALTER TABLE `clients` DISABLE KEYS */;
INSERT INTO `clients` VALUES (1,'PT Demo Nusantara Teknik','Kawasan Industri Demo, Jakarta'),(2,'PT Demo Baja Mandiri','Kawasan Industri Demo, Cikarang'),(3,'PT Demo Energi Persada','Kawasan Industri Demo, Surabaya'),(4,'PT Demo Pangan Sejahtera','Kawasan Industri Demo, Bandung'),(5,'PT Demo Kimia Sentosa','Kawasan Industri Demo, Tangerang'),(6,'PT Demo Maritim Indonesia','Kawasan Industri Demo, Semarang'),(7,'Aqpa indonesia','Bekasih '),(8,'aqpa indonesia','aqpa indonesia.com'),(9,'PT PRIAMANAYA ENERGI',''),(10,'1','1'),(11,'1','1'),(12,'TESTING VALEN','YAP');
/*!40000 ALTER TABLE `clients` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `contacts`
--

LOCK TABLES `contacts` WRITE;
/*!40000 ALTER TABLE `contacts` DISABLE KEYS */;
INSERT INTO `contacts` VALUES (1,1,'Budi Santoso','pic1@example.com'),(2,2,'Siti Rahma','pic2@example.com'),(3,3,'Andi Pratama','pic3@example.com'),(4,4,'Dewi Lestari','pic4@example.com'),(5,5,'Rizky Saputra','pic5@example.com'),(6,6,'Maya Putri','pic6@example.com'),(7,7,'Valen','08829999292'),(8,8,'valen','exy'),(9,9,'Zaenal',''),(10,10,'1',''),(11,11,'1',''),(12,12,'VALEN RAMADHAN','');
/*!40000 ALTER TABLE `contacts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `documents`
--

LOCK TABLES `documents` WRITE;
/*!40000 ALTER TABLE `documents` DISABLE KEYS */;
INSERT INTO `documents` VALUES (1,13,'REFERENCE','WhatsApp Image 2026-11-27 at 08.42.12.jpeg','47163b73c59b0caab2da59c32af2c6643341b6297487ecb9.jpeg','image/jpeg',182581,NULL,1,'2026-12-02 09:10:16'),(2,13,'PCE_DOCUMENT','GTE-PCE-4778-00.pdf','2d94d41e36f3eed082355ff62a2b616c77648bb5151f3335.pdf','application/pdf',1940,NULL,1,'2026-12-02 09:11:15'),(3,13,'QUOTATION','GTE-QTN-260030-R01.pdf','88d5c81f70f24978f12bd3c7df3b010be63fb49e168a9b17.pdf','application/pdf',1851,NULL,1,'2026-12-02 09:12:02'),(4,13,'PO','WhatsApp Image 2026-11-27 at 08.42.12.jpeg','c939ff4b0fd30c5d8b1b780d7062033074fee39151ff2c78.jpeg','image/jpeg',182581,NULL,1,'2026-12-02 09:12:40');
/*!40000 ALTER TABLE `documents` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `estimate_items`
--

LOCK TABLES `estimate_items` WRITE;
/*!40000 ALTER TABLE `estimate_items` DISABLE KEYS */;
INSERT INTO `estimate_items` VALUES (1,2,2),(1,3,2),(2,4,3),(2,5,3),(2,6,3),(3,7,4),(4,8,5),(4,9,5),(5,10,6),(5,11,6),(5,12,6),(6,13,7),(7,16,9),(7,17,9),(7,18,9),(8,19,10),(9,20,11),(9,21,11),(10,22,12),(10,23,12),(10,24,12),(11,25,13),(12,26,14),(12,27,14),(13,14,8),(13,15,8);
/*!40000 ALTER TABLE `estimate_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `estimates`
--

LOCK TABLES `estimates` WRITE;
/*!40000 ALTER TABLE `estimates` DISABLE KEYS */;
INSERT INTO `estimates` VALUES (1,2,2,'PCE-DEMO-002','7 Days',0,NULL),(2,3,2,'PCE-DEMO-003','7 Days',1,NULL),(3,4,2,'PCE-DEMO-004','7 Days',1,NULL),(4,5,2,'PCE-DEMO-005','7 Days',1,NULL),(5,6,2,'PCE-DEMO-006','NQ',1,NULL),(6,7,2,'PCE-DEMO-007','7 Days',1,NULL),(7,9,2,'PCE-DEMO-009','7 Days',0,NULL),(8,10,2,'PCE-DEMO-010','7 Days',1,NULL),(9,11,2,'PCE-DEMO-011','7 Days',1,NULL),(10,12,2,'PCE-DEMO-012','7 Days',1,NULL),(11,13,1,'GTE-PCE-4778-00','7 Days',1,'{\"note\":\"tidak ada\",\"calculations\":[{\"itemId\":25,\"mode\":\"manual\",\"material\":0,\"labor\":0,\"other\":0,\"overhead\":0,\"markup\":0,\"unitPrice\":0}],\"outcome\":\"QUOTE\"}'),(12,14,10,'GTE-PCE-4780-00','6',1,NULL),(13,8,10,'GTE-PCE-4781-00','2',1,NULL);
/*!40000 ALTER TABLE `estimates` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `item_estimation_details`
--

LOCK TABLES `item_estimation_details` WRITE;
/*!40000 ALTER TABLE `item_estimation_details` DISABLE KEYS */;
INSERT INTO `item_estimation_details` VALUES (2,'{\"calculate\":\"2026-11-18\",\"drawing\":\"2026-11-18\",\"sample\":\"\",\"priceDate\":\"\",\"spec\":\"\",\"estimator\":\"WID\",\"pce\":\"PCE-DEMO-002\",\"dt\":\"7 Days\",\"done\":false}'),(3,'{\"calculate\":\"2026-11-18\",\"drawing\":\"2026-11-18\",\"sample\":\"\",\"priceDate\":\"\",\"spec\":\"\",\"estimator\":\"ARI\",\"pce\":\"PCE-DEMO-002\",\"dt\":\"7 Days\",\"done\":false}'),(4,'{\"calculate\":\"2026-11-19\",\"drawing\":\"2026-11-19\",\"sample\":\"2026-11-20\",\"priceDate\":\"2026-11-20\",\"spec\":\"2026-11-21\",\"estimator\":\"ARI\",\"pce\":\"PCE-DEMO-003\",\"dt\":\"7 Days\",\"done\":true}'),(5,'{\"calculate\":\"2026-11-19\",\"drawing\":\"2026-11-19\",\"sample\":\"2026-11-20\",\"priceDate\":\"2026-11-20\",\"spec\":\"2026-11-21\",\"estimator\":\"MNR\",\"pce\":\"PCE-DEMO-003\",\"dt\":\"7 Days\",\"done\":true}'),(6,'{\"calculate\":\"2026-11-19\",\"drawing\":\"2026-11-19\",\"sample\":\"2026-11-20\",\"priceDate\":\"2026-11-20\",\"spec\":\"2026-11-21\",\"estimator\":\"YOG\",\"pce\":\"PCE-DEMO-003\",\"dt\":\"7 Days\",\"done\":true}'),(7,'{\"calculate\":\"2026-11-20\",\"drawing\":\"2026-11-20\",\"sample\":\"2026-11-21\",\"priceDate\":\"2026-11-21\",\"spec\":\"2026-11-22\",\"estimator\":\"MNR\",\"pce\":\"PCE-DEMO-004\",\"dt\":\"7 Days\",\"done\":true}'),(8,'{\"calculate\":\"2026-11-21\",\"drawing\":\"2026-11-21\",\"sample\":\"2026-11-22\",\"priceDate\":\"2026-11-22\",\"spec\":\"2026-11-23\",\"estimator\":\"YOG\",\"pce\":\"PCE-DEMO-005\",\"dt\":\"7 Days\",\"done\":true}'),(9,'{\"calculate\":\"2026-11-21\",\"drawing\":\"2026-11-21\",\"sample\":\"2026-11-22\",\"priceDate\":\"2026-11-22\",\"spec\":\"2026-11-23\",\"estimator\":\"ANF\",\"pce\":\"PCE-DEMO-005\",\"dt\":\"7 Days\",\"done\":true}'),(10,'{\"calculate\":\"2026-11-22\",\"drawing\":\"2026-11-22\",\"sample\":\"2026-11-23\",\"priceDate\":\"2026-11-23\",\"spec\":\"2026-11-24\",\"estimator\":\"ANF\",\"pce\":\"PCE-DEMO-006\",\"dt\":\"NQ\",\"done\":true}'),(11,'{\"calculate\":\"2026-11-22\",\"drawing\":\"2026-11-22\",\"sample\":\"2026-11-23\",\"priceDate\":\"2026-11-23\",\"spec\":\"2026-11-24\",\"estimator\":\"IFA\",\"pce\":\"PCE-DEMO-006\",\"dt\":\"NQ\",\"done\":true}'),(12,'{\"calculate\":\"2026-11-22\",\"drawing\":\"2026-11-22\",\"sample\":\"2026-11-23\",\"priceDate\":\"2026-11-23\",\"spec\":\"2026-11-24\",\"estimator\":\"RZA\",\"pce\":\"PCE-DEMO-006\",\"dt\":\"NQ\",\"done\":true}'),(13,'{\"calculate\":\"2026-11-23\",\"drawing\":\"2026-11-23\",\"sample\":\"2026-11-24\",\"priceDate\":\"2026-11-24\",\"spec\":\"2026-11-25\",\"estimator\":\"IFA\",\"pce\":\"PCE-DEMO-007\",\"dt\":\"7 Days\",\"done\":true}'),(14,'{\"calculate\":\"2026-12-04\",\"drawing\":\"2026-12-04\",\"sample\":\"2026-12-04\",\"priceDate\":\"2026-12-04\",\"spec\":\"2026-12-04\",\"estimator\":\"RZA\",\"pceFolder\":\"\",\"pceDocument\":\"\",\"pce\":\"GTE-PCE-4781-00\",\"dt\":\"2\",\"done\":true}'),(15,'{\"calculate\":\"\",\"drawing\":\"\",\"sample\":\"\",\"priceDate\":\"\",\"spec\":\"\",\"estimator\":\"\",\"pceFolder\":\"\",\"pceDocument\":\"\",\"pce\":\"\",\"dt\":\"\"}'),(16,'{\"calculate\":\"2026-11-25\",\"drawing\":\"2026-11-25\",\"sample\":\"\",\"priceDate\":\"\",\"spec\":\"\",\"estimator\":\"WID\",\"pce\":\"PCE-DEMO-009\",\"dt\":\"7 Days\",\"done\":false}'),(17,'{\"calculate\":\"2026-11-25\",\"drawing\":\"2026-11-25\",\"sample\":\"\",\"priceDate\":\"\",\"spec\":\"\",\"estimator\":\"ARI\",\"pce\":\"PCE-DEMO-009\",\"dt\":\"7 Days\",\"done\":false}'),(18,'{\"calculate\":\"2026-11-25\",\"drawing\":\"2026-11-25\",\"sample\":\"\",\"priceDate\":\"\",\"spec\":\"\",\"estimator\":\"MNR\",\"pce\":\"PCE-DEMO-009\",\"dt\":\"7 Days\",\"done\":false}'),(19,'{\"calculate\":\"2026-11-26\",\"drawing\":\"2026-11-26\",\"sample\":\"2026-11-27\",\"priceDate\":\"2026-11-27\",\"spec\":\"2026-11-28\",\"estimator\":\"ARI\",\"pce\":\"PCE-DEMO-010\",\"dt\":\"7 Days\",\"done\":true}'),(20,'{\"calculate\":\"2026-11-27\",\"drawing\":\"2026-11-27\",\"sample\":\"2026-11-28\",\"priceDate\":\"2026-11-28\",\"spec\":\"2026-11-29\",\"estimator\":\"MNR\",\"pce\":\"PCE-DEMO-011\",\"dt\":\"7 Days\",\"done\":true}'),(21,'{\"calculate\":\"2026-11-27\",\"drawing\":\"2026-11-27\",\"sample\":\"2026-11-28\",\"priceDate\":\"2026-11-28\",\"spec\":\"2026-11-29\",\"estimator\":\"YOG\",\"pce\":\"PCE-DEMO-011\",\"dt\":\"7 Days\",\"done\":true}'),(22,'{\"calculate\":\"2026-11-28\",\"drawing\":\"2026-11-28\",\"sample\":\"2026-11-29\",\"priceDate\":\"2026-11-29\",\"spec\":\"2026-11-30\",\"estimator\":\"YOG\",\"pce\":\"PCE-DEMO-012\",\"dt\":\"7 Days\",\"done\":true}'),(23,'{\"calculate\":\"2026-11-28\",\"drawing\":\"2026-11-28\",\"sample\":\"2026-11-29\",\"priceDate\":\"2026-11-29\",\"spec\":\"2026-11-30\",\"estimator\":\"ANF\",\"pce\":\"PCE-DEMO-012\",\"dt\":\"7 Days\",\"done\":true}'),(24,'{\"calculate\":\"2026-11-28\",\"drawing\":\"2026-11-28\",\"sample\":\"2026-11-29\",\"priceDate\":\"2026-11-29\",\"spec\":\"2026-11-30\",\"estimator\":\"IFA\",\"pce\":\"PCE-DEMO-012\",\"dt\":\"7 Days\",\"done\":true}'),(26,'{\"calculate\":\"2026-12-03\",\"drawing\":\"2026-12-03\",\"sample\":\"2026-12-03\",\"priceDate\":\"2026-12-03\",\"spec\":\"2026-12-03\",\"estimator\":\"RZA\",\"pceFolder\":\"\",\"pceDocument\":\"\",\"pce\":\"GTE-PCE-4779-00\",\"dt\":\"6\",\"done\":true}'),(27,'{\"calculate\":\"2026-12-03\",\"drawing\":\"2026-12-03\",\"sample\":\"2026-12-03\",\"priceDate\":\"2026-12-03\",\"spec\":\"2026-12-03\",\"estimator\":\"RZA\",\"pceFolder\":\"\",\"pceDocument\":\"\",\"pce\":\"GTE-PCE-4780-00\",\"dt\":\"6\",\"done\":true}');
/*!40000 ALTER TABLE `item_estimation_details` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `products`
--

LOCK TABLES `products` WRITE;
/*!40000 ALTER TABLE `products` DISABLE KEYS */;
INSERT INTO `products` VALUES (26,'1'),(27,'222'),(6,'Butterfly Valve'),(28,'EJF'),(3,'Flexible Hose'),(2,'Metal Expansion Joint'),(9,'Pipe Support'),(1,'Rubber Expansion Joint'),(5,'Rubber Gasket'),(25,'Spiral Wound Gasket'),(31,'SWG 1'),(32,'SWG 2'),(33,'SWG 3'),(40,'TESTING');
/*!40000 ALTER TABLE `products` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `purchase_orders`
--

LOCK TABLES `purchase_orders` WRITE;
/*!40000 ALTER TABLE `purchase_orders` DISABLE KEYS */;
INSERT INTO `purchase_orders` VALUES (1,2,'PO-DEMO-005',NULL),(2,3,'PO-DEMO-011',NULL),(3,5,'AI-S-260051','2026-12-02'),(9,6,'PO-001',NULL),(12,8,'PO-001',NULL),(13,9,'AI-S-260051',NULL);
/*!40000 ALTER TABLE `purchase_orders` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `quotation_archives`
--

LOCK TABLES `quotation_archives` WRITE;
/*!40000 ALTER TABLE `quotation_archives` DISABLE KEYS */;
INSERT INTO `quotation_archives` VALUES (5,'RFE-900013','GTE-QTN-260030','{\"number\":\"RFE-900013\",\"date\":\"2026-12-02\",\"client\":\"Aqpa indonesia\",\"pic\":\"Valen\",\"contact\":\"08829999292\",\"requestor\":\"Ramadhan\",\"marketing\":\"Heni\",\"purchaser\":\"PUR01\",\"status\":\"DONE\",\"reference\":\"\",\"references\":[],\"address\":\"Bekasih \",\"quoteNotes\":\"\",\"items\":[{\"id\":25,\"estimationDetails\":{},\"requestNumber\":\"RFE-900013-01\",\"product\":\"Spiral Wound Gasket\",\"description\":\"-\",\"dimensions\":\"1/2 inch\",\"material\":\"IN SS304 OU SS304 HOOP 304 FILLER GRAPHITE\",\"qty\":1,\"uom\":\"PCS\",\"support\":\"Tidak ada\",\"part\":\"A5-01-CSCS-4G-0050\",\"pressure\":\"150K\",\"price\":12500,\"discount\":0}],\"estimate\":{\"estimator\":\"Heni Kurnia\",\"pce\":\"GTE-PCE-4778-00\",\"dt\":\"7 Days\",\"done\":true},\"quote\":{\"id\":5,\"number\":\"GTE-QTN-260030\",\"date\":\"2026-12-02\",\"po\":\"AI-S-260051\"}}','2026-12-07 06:49:08'),(6,'RFE-900014','GTE-QTN-260010','{\"number\":\"RFE-900014\",\"date\":\"2026-12-03\",\"client\":\"aqpa indonesia\",\"pic\":\"valen\",\"contact\":\"exy\",\"requestor\":\"manar\",\"marketing\":\"admin\",\"purchaser\":\"PUR01\",\"status\":\"DONE\",\"reference\":\"\",\"references\":[{\"id\":1,\"path\":\"index (2).html\",\"size\":9135}],\"address\":\"aqpa indonesia.com\",\"quoteNotes\":\"\",\"items\":[{\"id\":26,\"estimationDetails\":{\"calculate\":\"2026-12-03\",\"drawing\":\"2026-12-03\",\"sample\":\"2026-12-03\",\"priceDate\":\"2026-12-03\",\"spec\":\"2026-12-03\",\"estimator\":\"RZA\",\"pceFolder\":\"\",\"pceDocument\":\"\",\"pce\":\"GTE-PCE-4779-00\",\"dt\":\"6\",\"done\":true},\"requestNumber\":\"RFE-900014-01\",\"product\":\"1\",\"description\":\"12\",\"dimensions\":\"1\",\"material\":\"1\",\"qty\":1,\"uom\":\"PCS\",\"support\":\"12\",\"part\":\"12\",\"pressure\":\"12\",\"price\":15000,\"discount\":0},{\"id\":27,\"estimationDetails\":{\"calculate\":\"2026-12-03\",\"drawing\":\"2026-12-03\",\"sample\":\"2026-12-03\",\"priceDate\":\"2026-12-03\",\"spec\":\"2026-12-03\",\"estimator\":\"RZA\",\"pceFolder\":\"\",\"pceDocument\":\"\",\"pce\":\"GTE-PCE-4780-00\",\"dt\":\"6\",\"done\":true},\"requestNumber\":\"RFE-900014-02\",\"product\":\"222\",\"description\":\"2\",\"dimensions\":\"12\",\"material\":\"12\",\"qty\":1,\"uom\":\"PCS\",\"support\":\"12\",\"part\":\"12\",\"pressure\":\"12\",\"price\":45000,\"discount\":0}],\"estimate\":{\"estimator\":\"Administrator\",\"pce\":\"GTE-PCE-4780-00\",\"dt\":\"6\",\"done\":true},\"quote\":{\"id\":6,\"number\":\"GTE-QTN-260010\",\"date\":\"2026-12-03\",\"po\":\"PO-001\"}}','2026-12-07 06:34:08');
/*!40000 ALTER TABLE `quotation_archives` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `quotation_followups`
--

LOCK TABLES `quotation_followups` WRITE;
/*!40000 ALTER TABLE `quotation_followups` DISABLE KEYS */;
/*!40000 ALTER TABLE `quotation_followups` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `quotation_item_followups`
--

LOCK TABLES `quotation_item_followups` WRITE;
/*!40000 ALTER TABLE `quotation_item_followups` DISABLE KEYS */;
/*!40000 ALTER TABLE `quotation_item_followups` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `quotation_item_monitoring`
--

LOCK TABLES `quotation_item_monitoring` WRITE;
/*!40000 ALTER TABLE `quotation_item_monitoring` DISABLE KEYS */;
INSERT INTO `quotation_item_monitoring` VALUES (1,1,7,1,'Follow Up','2026-12-07',0,'2026-12-07 07:20:34','',''),(2,2,8,2,'Follow Up','2026-12-01',0,'2026-12-07 07:20:34','',''),(3,2,9,2,'Follow Up','2026-12-01',0,'2026-12-07 07:20:34','',''),(4,3,20,3,'Follow Up','2026-12-01',0,'2026-12-07 07:20:34','',''),(5,3,21,3,'Follow Up','2026-12-01',0,'2026-12-07 07:20:34','',''),(6,4,22,4,'Follow Up','2026-12-01',0,'2026-12-07 07:20:34','',''),(7,4,23,4,'Follow Up','2026-12-01',0,'2026-12-07 07:20:34','',''),(8,4,24,4,'Follow Up','2026-12-01',0,'2026-12-07 07:20:34','',''),(9,7,14,5,'Follow Up','2026-12-07',0,'2026-12-07 07:20:34','',''),(10,7,15,5,'Follow Up','2026-12-07',0,'2026-12-07 07:20:34','',''),(91,8,26,NULL,'Follow Up','2026-12-07',0,'2026-12-07 09:16:13','',''),(92,8,27,NULL,'Follow Up','2026-12-07',0,'2026-12-07 09:16:13','',''),(96,9,25,NULL,'Follow Up','2026-12-07',0,'2026-12-07 09:22:57','',''),(97,10,19,NULL,'Negotiation','2026-12-07',1,'2026-12-08 01:36:48','','');
/*!40000 ALTER TABLE `quotation_item_monitoring` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `quotation_items`
--

LOCK TABLES `quotation_items` WRITE;
/*!40000 ALTER TABLE `quotation_items` DISABLE KEYS */;
INSERT INTO `quotation_items` VALUES (1,7,4,5.000,125000.00,5.00),(2,8,5,6.000,2850000.00,0.00),(2,9,5,7.000,450000.00,0.00),(3,20,11,5.000,2850000.00,0.00),(3,21,11,6.000,450000.00,0.00),(4,22,12,6.000,450000.00,0.00),(4,23,12,7.000,1500000.00,0.00),(4,24,12,8.000,4250000.00,0.00),(5,25,13,1.000,12500.00,0.00),(6,26,14,1.000,15000.00,0.00),(6,27,14,1.000,45000.00,0.00),(7,14,8,2.000,4250000.00,0.00),(7,15,8,3.000,875000.00,0.00),(8,26,14,1.000,15000.00,0.00),(8,27,14,1.000,45000.00,0.00),(9,25,13,1.000,12500.00,0.00),(10,19,10,4.000,125000.00,5.00);
/*!40000 ALTER TABLE `quotation_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `quotation_monitoring`
--

LOCK TABLES `quotation_monitoring` WRITE;
/*!40000 ALTER TABLE `quotation_monitoring` DISABLE KEYS */;
INSERT INTO `quotation_monitoring` VALUES (1,1,'Follow Up','2026-12-07',0,'2026-12-07 07:12:27'),(2,2,'Follow Up','2026-12-01',0,'2026-12-07 07:12:27'),(3,3,'Follow Up','2026-12-01',0,'2026-12-07 07:12:27'),(4,4,'Follow Up','2026-12-01',0,'2026-12-07 07:12:27'),(5,7,'Follow Up','2026-12-07',0,'2026-12-07 07:12:27');
/*!40000 ALTER TABLE `quotation_monitoring` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `quotation_revision_requests`
--

LOCK TABLES `quotation_revision_requests` WRITE;
/*!40000 ALTER TABLE `quotation_revision_requests` DISABLE KEYS */;
INSERT INTO `quotation_revision_requests` VALUES (1,'RFE-900014',6,'GTE-QTN-260010',1,'Heni Kurnia','typo bagian rfe ke 1','APPROVED',10,'GTE-QTN-260010 Rev 01',0,'2026-12-07 06:30:44','2026-12-07 06:34:08'),(2,'RFE-900013',5,'GTE-QTN-260030',1,'Heni Kurnia','Jadi gini pak','APPROVED',10,'GTE-QTN-260030 Rev 01',0,'2026-12-07 06:48:58','2026-12-07 06:49:08');
/*!40000 ALTER TABLE `quotation_revision_requests` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `quotation_versions`
--

LOCK TABLES `quotation_versions` WRITE;
/*!40000 ALTER TABLE `quotation_versions` DISABLE KEYS */;
INSERT INTO `quotation_versions` VALUES (1,5,13,1,'{\"number\":\"GTE-QTN-260030\",\"date\":\"2026-12-02\",\"validUntil\":\"2026-12-14\",\"notes\":\"\",\"clientStatus\":\"PENDING\",\"revision\":1,\"items\":[{\"id\":25,\"product\":\"Spiral Wound Gasket\",\"description\":\"-\",\"qty\":1,\"uom\":\"PCS\",\"price\":12500,\"discount\":0}]}',3,1,'2026-12-02 09:12:02');
/*!40000 ALTER TABLE `quotation_versions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `quotations`
--

LOCK TABLES `quotations` WRITE;
/*!40000 ALTER TABLE `quotations` DISABLE KEYS */;
INSERT INTO `quotations` VALUES (1,4,'GTE-QTN-260009','2026-11-30',NULL),(2,5,'QTN-DEMO-005','2026-11-30',NULL),(3,11,'QTN-DEMO-011','2026-11-30',NULL),(4,12,'QTN-DEMO-012','2026-11-30',NULL),(5,13,'GTE-QTN-260030','2026-12-02','{\"clientStatus\":\"ACCEPTED\",\"notes\":\"\",\"validUntil\":\"2026-12-14\",\"revision\":1}'),(6,14,'GTE-QTN-260010','2026-12-03',NULL),(7,8,'GTE-QTN-260092','2026-12-04',NULL),(8,14,'GTE-QTN-260010 Rev 01','2026-12-03',NULL),(9,13,'GTE-QTN-260030 Rev 01','2026-12-02',NULL),(10,10,'GTE-QTN-260093','2026-12-07',NULL);
/*!40000 ALTER TABLE `quotations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `rfe_items`
--

LOCK TABLES `rfe_items` WRITE;
/*!40000 ALTER TABLE `rfe_items` DISABLE KEYS */;
INSERT INTO `rfe_items` VALUES (2,2,2,'Bellows untuk pipa steam','DN150','SS316',3.000,'PCS','DEMO-2-1','PN16','Drawing demo 2, revisi A',1,'14 Days',4250000.00,0.00),(3,2,3,'Hose fleksibel dengan braided cover','1 inch x 1500 mm','SS304',4.000,'PCS','DEMO-2-2','PN25','Drawing demo 2, revisi A',1,'14 Days',875000.00,0.00),(4,3,3,'Hose fleksibel dengan braided cover','1 inch x 1500 mm','SS304',4.000,'PCS','DEMO-3-1','PN25','Drawing demo 3, revisi A',1,'14 Days',875000.00,0.00),(5,3,5,'Gasket flange full face','DN80 x 3 mm','NBR',5.000,'PCS','DEMO-3-2','PN16','Drawing demo 3, revisi A',1,'14 Days',125000.00,0.00),(6,3,6,'Valve manual lever untuk air proses','DN200','Ductile Iron / EPDM',6.000,'PCS','DEMO-3-3','PN16','Drawing demo 3, revisi A',1,'14 Days',2850000.00,0.00),(7,4,5,'Gasket flange full face','DN80 x 3 mm','NBR',5.000,'PCS','DEMO-4-1','PN16','Drawing demo 4, revisi A',1,'14 Days',125000.00,5.00),(8,5,6,'Valve manual lever untuk air proses','DN200','Ductile Iron / EPDM',6.000,'PCS','DEMO-5-1','PN16','Drawing demo 5, revisi A',1,'14 Days',2850000.00,0.00),(9,5,9,'Support pipa dengan rubber lining','DN100','Carbon Steel',7.000,'PCS','DEMO-5-2','N/A','Drawing demo 5, revisi A',1,'14 Days',450000.00,0.00),(10,6,9,'Support pipa dengan rubber lining','DN100','Carbon Steel',7.000,'PCS','DEMO-6-1','N/A','Drawing demo 6, revisi A',1,'14 Days',450000.00,0.00),(11,6,1,'Flange joint untuk jalur cooling water','DN100','EPDM',8.000,'PCS','DEMO-6-2','PN16','Drawing demo 6, revisi A',1,'14 Days',1500000.00,0.00),(12,6,2,'Bellows untuk pipa steam','DN150','SS316',2.000,'PCS','DEMO-6-3','PN16','Drawing demo 6, revisi A',1,'14 Days',4250000.00,0.00),(13,7,1,'Flange joint untuk jalur cooling water','DN100','EPDM',8.000,'PCS','DEMO-7-1','PN16','Drawing demo 7, revisi A',1,'14 Days',1500000.00,5.00),(14,8,2,'Bellows untuk pipa steam','DN150','SS316',2.000,'PCS','DEMO-8-1','PN16','Drawing demo 8, revisi A',1,'14 Days',4250000.00,0.00),(15,8,3,'Hose fleksibel dengan braided cover','1 inch x 1500 mm','SS304',3.000,'PCS','DEMO-8-2','PN25','Drawing demo 8, revisi A',1,'14 Days',875000.00,0.00),(16,9,3,'Hose fleksibel dengan braided cover','1 inch x 1500 mm','SS304',3.000,'PCS','DEMO-9-1','PN25','Drawing demo 9, revisi A',1,'14 Days',875000.00,0.00),(17,9,5,'Gasket flange full face','DN80 x 3 mm','NBR',4.000,'PCS','DEMO-9-2','PN16','Drawing demo 9, revisi A',1,'14 Days',125000.00,0.00),(18,9,6,'Valve manual lever untuk air proses','DN200','Ductile Iron / EPDM',5.000,'PCS','DEMO-9-3','PN16','Drawing demo 9, revisi A',1,'14 Days',2850000.00,0.00),(19,10,5,'Gasket flange full face','DN80 x 3 mm','NBR',4.000,'PCS','DEMO-10-1','PN16','Drawing demo 10, revisi A',1,'14 Days',125000.00,5.00),(20,11,6,'Valve manual lever untuk air proses','DN200','Ductile Iron / EPDM',5.000,'PCS','DEMO-11-1','PN16','Drawing demo 11, revisi A',1,'14 Days',2850000.00,0.00),(21,11,9,'Support pipa dengan rubber lining','DN100','Carbon Steel',6.000,'PCS','DEMO-11-2','N/A','Drawing demo 11, revisi A',1,'14 Days',450000.00,0.00),(22,12,9,'Support pipa dengan rubber lining','DN100','Carbon Steel',6.000,'PCS','DEMO-12-1','N/A','Drawing demo 12, revisi A',1,'14 Days',450000.00,0.00),(23,12,1,'Flange joint untuk jalur cooling water','DN100','EPDM',7.000,'PCS','DEMO-12-2','PN16','Drawing demo 12, revisi A',1,'14 Days',1500000.00,0.00),(24,12,2,'Bellows untuk pipa steam','DN150','SS316',8.000,'PCS','DEMO-12-3','PN16','Drawing demo 12, revisi A',1,'14 Days',4250000.00,0.00),(25,13,25,'-','1/2 inch','IN SS304 OU SS304 HOOP 304 FILLER GRAPHITE',1.000,'PCS','A5-01-CSCS-4G-0050','150K','Tidak ada',1,NULL,12500.00,0.00),(26,14,26,'12','1','1',1.000,'PCS','12','12','12',1,NULL,15000.00,0.00),(27,14,27,'2','12','12',1.000,'PCS','12','12','12',1,NULL,45000.00,0.00),(29,16,26,'1','1','1',1.000,'PCS','1','1','1',1,NULL,0.00,0.00),(30,17,31,'1','1','1',1.000,'PCS','1','1','1',1,NULL,0.00,0.00),(31,17,32,'1','1','1',1.000,'PCS',NULL,'1','1',1,NULL,0.00,0.00),(32,17,33,'1','1','1',1.000,'PCS','1','1','1',1,NULL,0.00,0.00),(33,18,40,'TESTING','TESTING','TESTING',1.000,'PCS','TESTING','TESTING','TESTING',1,NULL,0.00,0.00);
/*!40000 ALTER TABLE `rfe_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `rfe_references`
--

LOCK TABLES `rfe_references` WRITE;
/*!40000 ALTER TABLE `rfe_references` DISABLE KEYS */;
INSERT INTO `rfe_references` VALUES (1,14,'index (2).html',9135,'<!doctype html>\n<html lang=\"id\"><head><meta charset=\"utf-8\"/><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"/><title>Gland Packing 3D | Braided Fiber</title>\n<style>\n:root{font-family:Inter,system-ui,Arial,sans-serif;color:#eaf2ff;background:#101722}*{box-sizing:border-box}body{margin:0;overflow:hidden}#view{position:fixed;inset:0}aside{position:fixed;top:20px;left:20px;width:290px;padding:20px;background:#111d2ce8;border:1px solid #334762;border-radius:16px;box-shadow:0 18px 55px #0007;backdrop-filter:blur(14px)}h1{font-size:19px;margin:0 0 5px}.sub{font-size:12px;color:#a6b7cd;margin:0 0 18px}label{display:flex;justify-content:space-between;align-items:center;font-size:12px;margin:15px 0 7px;color:#d1e0f5}output{color:#74b9ff;font-variant-numeric:tabular-nums}input[type=range]{width:100%;accent-color:#409bff}select,button{background:#22334a;border:1px solid #46617e;border-radius:9px;padding:9px 11px;color:white;font:inherit;cursor:pointer}select{width:100%}.buttons{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:18px}button:hover{background:#2d4968}.hint{font-size:11px;color:#95a5bb;line-height:1.6;margin-top:18px}.key{font-size:11px;color:#aabdd4}.swatch{width:12px;height:12px;border-radius:50%;background:#eee9da;display:inline-block;margin-right:7px}@media(max-width:650px){aside{top:8px;left:8px;width:225px;padding:13px}h1{font-size:15px}.hint{display:none}}\n</style></head><body><div id=\"view\"></div><aside><h1>GLAND PACKING · 3D</h1><p class=\"sub\"><span class=\"swatch\"></span>White braided fiber | Prototype</p>\n<label>Ukuran penampang <output id=\"sizeVal\">16 mm</output></label><input id=\"size\" type=\"range\" min=\"8\" max=\"32\" value=\"16\" step=\"1\"/>\n<label>Panjang <output id=\"lengthVal\">160 mm</output></label><input id=\"length\" type=\"range\" min=\"100\" max=\"240\" value=\"160\" step=\"5\"/>\n<label>Kerapatan anyaman <output id=\"densityVal\">22</output></label><input id=\"density\" type=\"range\" min=\"8\" max=\"30\" value=\"22\" step=\"1\"/>\n<label>Diameter bundle <output id=\"fiberVal\">1.8 mm</output></label><input id=\"fiber\" type=\"range\" min=\"0.7\" max=\"2.5\" value=\"1.8\" step=\"0.1\"/>\n<label>Mode tampilan</label><select id=\"mode\"><option value=\"solid\">Anyaman padat (realistis)</option><option value=\"strands\">Hanya anyaman (struktur)</option><option value=\"core\">Hanya inti packing</option></select>\n<div class=\"buttons\"><button id=\"reset\">Reset View</button><button id=\"spin\">Stop Rotasi</button></div><p class=\"hint\">Drag untuk memutar · Scroll untuk zoom · Klik kanan untuk menggeser.<br/>Model prosedural, bukan scan 3D aktual.</p></aside>\n<div id=\"error\" role=\"alert\" style=\"display:none;position:fixed;bottom:22px;left:50%;transform:translateX(-50%);max-width:650px;padding:14px 20px;color:#fff;background:#8c2e32;border-radius:12px;z-index:10;font:14px Arial;line-height:1.6\"></div>\n<script>\nwindow.addEventListener(\'error\',e=>{const target=document.getElementById(\'error\');target.style.display=\'block\';target.textContent=\'Model gagal dimuat: \'+(e.message||\'Library Three.js tidak tersedia\')+\'. Pastikan internet aktif, lalu tekan Ctrl+F5. Jika memakai file lokal, jalankan melalui Live Server.\';});\nwindow.addEventListener(\'unhandledrejection\',e=>{const target=document.getElementById(\'error\');target.style.display=\'block\';target.textContent=\'Three.js tidak dapat dijalankan: \'+(e.reason?.message||e.reason)+\'. Pastikan internet aktif dan coba Live Server.\';});\n</script>\n<script type=\"importmap\">{\"imports\":{\"three\":\"https://cdn.jsdelivr.net/npm/three@0.164.1/build/three.module.js\",\"three/addons/\":\"https://cdn.jsdelivr.net/npm/three@0.164.1/examples/jsm/\"}}</script>\n<script type=\"module\">\nimport * as THREE from \'three\';\nimport {OrbitControls} from \'three/addons/controls/OrbitControls.js\';\nconst renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.55;document.querySelector(\'#view\').appendChild(renderer.domElement);\nconst scene=new THREE.Scene();scene.background=new THREE.Color(\'#172332\');scene.fog=new THREE.Fog(\'#172332\',450,900);\nconst camera=new THREE.PerspectiveCamera(38,innerWidth/innerHeight,.1,1200);camera.position.set(75,60,185);const orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.target.set(0,0,0);orbit.minDistance=35;orbit.maxDistance=450;\nscene.add(new THREE.HemisphereLight(0xe8f4ff,0x536279,2.5));const key=new THREE.DirectionalLight(0xffffff,3.5);key.position.set(-55,90,90);scene.add(key);const rim=new THREE.DirectionalLight(0xb6d9ff,2.2);rim.position.set(55,-10,-75);scene.add(rim);\nconst baseMat=new THREE.MeshStandardMaterial({color:0xecebe5,roughness:1});const yarnMatA=new THREE.MeshStandardMaterial({color:0xfcfaf2,roughness:.82});const yarnMatB=new THREE.MeshStandardMaterial({color:0xece9df,roughness:.9});const fiberHighlight=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.85});\nlet model=new THREE.Group();scene.add(model);let autoSpin=true;\nfunction strand(points,radius,mat,radial=6){const path=new THREE.CatmullRomCurve3(points,false,\'centripetal\');let geom=new THREE.TubeGeometry(path,Math.max(64,points.length*3),radius,radial,false);const mesh=new THREE.Mesh(geom,mat);model.add(mesh);return mesh}\nfunction squarePoint(t,y,half,out=0){ // t travels around four flat faces, with softened corner projection\n let q=((t%4)+4)%4;let x,z;if(q<1){x=-half+2*half*q;z=half;}else if(q<2){x=half;z=half-2*half*(q-1);}else if(q<3){x=half-2*half*(q-2);z=-half;}else{x=-half;z=-half+2*half*(q-3)}\n let m=Math.max(Math.abs(x),Math.abs(z));return new THREE.Vector3(x*(1+out/m),y,z*(1+out/m));}\nfunction rebuild(){scene.remove(model);model.traverse(o=>{if(o.geometry)o.geometry.dispose()});model=new THREE.Group();scene.add(model);\nconst size=+document.querySelector(\'#size\').value, len=+document.querySelector(\'#length\').value, density=+document.querySelector(\'#density\').value, fiber=+document.querySelector(\'#fiber\').value,mode=document.querySelector(\'#mode\').value;\nlet h=size/2, coreHalf=h-fiber*.38;\nconst coreGeo=new THREE.BoxGeometry(coreHalf*2,len,coreHalf*2,1,1,1);const core=new THREE.Mesh(coreGeo,baseMat);core.visible=mode!==\'strands\';model.add(core);\n// Each interlaced strand follows a continuously wrapped square perimeter. Two opposite helical families cross to create the herringbone/diamond braided surface.\nconst n=Math.max(20,Math.round((size*4)/(fiber*1.12))),turns=density/5.2,steps=Math.round(len*1.7);\nfor(let handed of [-1,1])for(let j=0;j<n;j++){\n const pts=[];const phase=j*4/n+(handed===-1?.11:0);\n for(let k=0;k<=steps;k++){\n  const u=k/steps,y=(u-.5)*len;const t=phase+handed*turns*4*u;\n  // tiny alternating under-over lift creates clear raised woven crossovers\n  const crossing=Math.cos((t-phase)*Math.PI*n/2+handed*y*.085);\n  const lift=.22*fiber*Math.sin((u*turns*n/2+j/n)*Math.PI*2);\n  pts.push(squarePoint(t,y,coreHalf, fiber*.26 + lift + crossing*fiber*.05));\n }\n const mesh=strand(pts,fiber*.52,handed===1?yarnMatA:yarnMatB,6);mesh.visible=mode!==\'core\';\n // fine parallel fibers give the white cord a thread-like surface rather than plastic tubes\n for(let f of [1]){\n const detail=[];for(let k=0;k<=steps;k+=2){const u=k/steps,t=phase+handed*turns*4*u+f*.012;detail.push(squarePoint(t,(u-.5)*len,coreHalf,fiber*.68));}\n const line=strand(detail,Math.max(.035,fiber*.025),fiberHighlight,4);line.visible=mode!==\'core\';\n }\n}\n// End cap at the cut edge, deliberately subtle\nfor(let end of [-1,1]){const geo=new THREE.BoxGeometry(size*.95,1,size*.95);const cap=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0xeae7dc,roughness:1}));cap.position.y=end*len/2;cap.visible=mode!==\'strands\';model.add(cap)}\nfor(let id of [\'size\',\'length\',\'density\',\'fiber\'])document.getElementById(id+\'Val\').textContent=document.getElementById(id).value+(id===\'size\'||id===\'length\'||id===\'fiber\'?\' mm\':\'\');\n}\nfunction fitView(){ const len=+document.getElementById(\"length\").value, vFov=THREE.MathUtils.degToRad(camera.fov), aspect=innerWidth/innerHeight; const distance=(len*.57)/Math.tan(vFov/2) * (aspect<.85 ? .85/aspect : 1);camera.position.set(distance*.30,distance*.12,distance);orbit.target.set(0,0,0);orbit.minDistance=20;orbit.maxDistance=Math.max(450,distance*3);camera.far=Math.max(1200,distance*5);camera.updateProjectionMatrix();orbit.update();}\n[\'size\',\'length\',\'density\',\'fiber\',\'mode\'].forEach(id=>document.getElementById(id).addEventListener(\'input\',()=>{rebuild();if(id===\'length\')fitView()}));document.getElementById(\'reset\').onclick=()=>{fitView()};document.getElementById(\'spin\').onclick=()=>{autoSpin=!autoSpin;document.getElementById(\'spin\').textContent=autoSpin?\'Stop Rotasi\':\'Auto Rotasi\'};rebuild();fitView();\nfunction frame(){requestAnimationFrame(frame);if(autoSpin)model.rotation.y+=.002;orbit.update();renderer.render(scene,camera)}frame();addEventListener(\'resize\',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);fitView()});\n</script></body></html>\n');
/*!40000 ALTER TABLE `rfe_references` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `rfes`
--

LOCK TABLES `rfes` WRITE;
/*!40000 ALTER TABLE `rfes` DISABLE KEYS */;
INSERT INTO `rfes` VALUES (2,'RFE-900002','2026-11-17',2,2,'Siti Rahma',1,3,'OUTSTANDING',NULL,'2026-12-01 09:58:16',NULL,NULL),(3,'RFE-900003','2026-11-18',3,3,'Andi Pratama',1,3,'OUTSTANDING',NULL,'2026-12-01 09:58:16',NULL,NULL),(4,'RFE-900004','2026-11-19',4,4,'Dewi Lestari',1,3,'DONE',NULL,'2026-12-01 09:58:16',NULL,NULL),(5,'RFE-900005','2026-11-20',5,5,'Rizky Saputra',1,3,'DONE',NULL,'2026-12-01 09:58:16',NULL,NULL),(6,'RFE-900006','2026-11-21',6,6,'Maya Putri',1,3,'NO QUOTE',NULL,'2026-12-01 09:58:16',NULL,NULL),(7,'RFE-900007','2026-11-22',1,1,'Budi Santoso',1,3,'CLOSE',NULL,'2026-12-01 09:58:16',NULL,NULL),(8,'RFE-900008','2026-11-23',2,2,'Siti Rahma',1,3,'DONE',NULL,'2026-12-01 09:58:16',NULL,NULL),(9,'RFE-900009','2026-11-24',3,3,'Andi Pratama',1,3,'OUTSTANDING',NULL,'2026-12-01 09:58:16',NULL,NULL),(10,'RFE-900010','2026-11-25',4,4,'Dewi Lestari',1,3,'DONE',NULL,'2026-12-01 09:58:16',NULL,''),(11,'RFE-900011','2026-11-26',5,5,'Rizky Saputra',1,3,'DONE',NULL,'2026-12-01 09:58:16',NULL,NULL),(12,'RFE-900012','2026-11-27',6,6,'Maya Putri',1,3,'DONE',NULL,'2026-12-01 09:58:16',NULL,NULL),(13,'RFE-900013','2026-12-02',7,7,'Ramadhan',1,3,'DONE',NULL,'2026-12-02 09:10:16',NULL,''),(14,'RFE-900014','2026-12-03',8,8,'manar',10,3,'DONE',NULL,'2026-12-03 02:00:53',NULL,''),(16,'RFE-900015','2026-12-04',10,10,'1',10,3,'OUTSTANDING',NULL,'2026-12-04 07:15:45',NULL,NULL),(17,'RFE-900016','2026-12-07',11,11,'1',10,3,'OUTSTANDING',NULL,'2026-12-04 07:23:16',NULL,NULL),(18,'RFE-900017','2026-12-07',12,12,'GADA',10,3,'OUTSTANDING',NULL,'2026-12-07 09:23:53',NULL,NULL);
/*!40000 ALTER TABLE `rfes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `role_permissions`
--

LOCK TABLES `role_permissions` WRITE;
/*!40000 ALTER TABLE `role_permissions` DISABLE KEYS */;
/*!40000 ALTER TABLE `role_permissions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `status_history`
--

LOCK TABLES `status_history` WRITE;
/*!40000 ALTER TABLE `status_history` DISABLE KEYS */;
INSERT INTO `status_history` VALUES (2,2,1,NULL,'OUTSTANDING','2026-12-01 09:58:16',NULL),(3,3,1,NULL,'OUTSTANDING','2026-12-01 09:58:16',NULL),(4,4,1,NULL,'OUTSTANDING','2026-12-01 09:58:16',NULL),(5,5,1,NULL,'OUTSTANDING','2026-12-01 09:58:16',NULL),(6,5,1,'OUTSTANDING','DONE','2026-12-01 09:58:16',NULL),(7,6,1,NULL,'OUTSTANDING','2026-12-01 09:58:16',NULL),(8,6,1,'OUTSTANDING','NO QUOTE','2026-12-01 09:58:16',NULL),(9,7,1,NULL,'OUTSTANDING','2026-12-01 09:58:16',NULL),(10,7,1,'OUTSTANDING','CLOSE','2026-12-01 09:58:16',NULL),(11,8,1,NULL,'OUTSTANDING','2026-12-01 09:58:16',NULL),(12,9,1,NULL,'OUTSTANDING','2026-12-01 09:58:16',NULL),(13,10,1,NULL,'OUTSTANDING','2026-12-01 09:58:16',NULL),(14,11,1,NULL,'OUTSTANDING','2026-12-01 09:58:16',NULL),(15,11,1,'OUTSTANDING','DONE','2026-12-01 09:58:16',NULL),(16,12,1,NULL,'OUTSTANDING','2026-12-01 09:58:16',NULL),(17,12,1,'OUTSTANDING','OUTSTANDING','2026-12-01 09:58:39',NULL),(18,12,1,'OUTSTANDING','OUTSTANDING','2026-12-01 09:58:44',NULL),(19,12,1,'OUTSTANDING','OUTSTANDING','2026-12-01 09:58:47',NULL),(20,12,1,'OUTSTANDING','DONE','2026-12-01 09:58:59',NULL),(21,13,1,NULL,'OUTSTANDING','2026-12-02 09:10:16',NULL),(22,13,1,'OUTSTANDING','OUTSTANDING','2026-12-02 09:11:15',NULL),(23,13,1,'OUTSTANDING','OUTSTANDING','2026-12-02 09:12:02',NULL),(24,13,1,'OUTSTANDING','DONE','2026-12-02 09:12:40',NULL),(25,13,1,'DONE','DONE','2026-12-02 09:12:58',NULL),(26,14,10,NULL,'OUTSTANDING','2026-12-03 02:00:53',NULL),(27,14,10,'OUTSTANDING','OUTSTANDING','2026-12-03 09:31:12',NULL),(28,14,10,'OUTSTANDING','OUTSTANDING','2026-12-03 09:34:14',NULL),(29,14,10,'OUTSTANDING','OUTSTANDING','2026-12-03 09:42:22',NULL),(30,14,10,'OUTSTANDING','DONE','2026-12-03 09:42:38',NULL),(31,14,10,'DONE','DONE','2026-12-03 09:52:44',NULL),(32,14,10,'DONE','CLOSE','2026-12-03 09:52:55',NULL),(33,14,10,'CLOSE','DONE','2026-12-03 09:53:06',NULL),(34,8,10,'OUTSTANDING','OUTSTANDING','2026-12-04 01:33:26',NULL),(35,8,10,'OUTSTANDING','OUTSTANDING','2026-12-04 01:35:01',NULL),(36,8,10,'OUTSTANDING','OUTSTANDING','2026-12-04 01:36:01',NULL),(38,16,10,NULL,'OUTSTANDING','2026-12-04 07:15:45',NULL),(39,17,10,NULL,'OUTSTANDING','2026-12-04 07:23:16',NULL),(40,8,10,'OUTSTANDING','DONE','2026-12-07 02:32:32',NULL),(41,4,10,'OUTSTANDING','OUTSTANDING','2026-12-07 02:32:57',NULL),(42,4,10,'OUTSTANDING','DONE','2026-12-07 02:33:04',NULL),(43,14,10,'DONE','DONE','2026-12-07 04:30:59',NULL),(44,14,10,'DONE','OUTSTANDING','2026-12-07 06:34:08','Revisi disetujui: GTE-QTN-260010 Rev 01'),(45,13,10,'DONE','OUTSTANDING','2026-12-07 06:49:08','Revisi disetujui: GTE-QTN-260030 Rev 01'),(46,14,10,'OUTSTANDING','DONE','2026-12-07 09:16:13',NULL),(47,13,10,'OUTSTANDING','DONE','2026-12-07 09:22:57',NULL),(48,18,10,NULL,'OUTSTANDING','2026-12-07 09:23:53',NULL),(49,10,10,'OUTSTANDING','DONE','2026-12-07 09:46:01',NULL);
/*!40000 ALTER TABLE `status_history` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `workflow_events`
--

LOCK TABLES `workflow_events` WRITE;
/*!40000 ALTER TABLE `workflow_events` DISABLE KEYS */;
INSERT INTO `workflow_events` VALUES (1,13,1,'RFE_SUBMITTED','RFE siap dilanjutkan ke PCE Record','2026-12-02 09:10:16'),(2,13,1,'PCE_COMPLETED','GTE-PCE-4778-00','2026-12-02 09:11:15'),(3,13,1,'QUOTATION_UPDATED','GTE-QTN-260030 / Rev 1 / PENDING','2026-12-02 09:12:02'),(4,13,1,'PO_RECEIVED','AI-S-260051','2026-12-02 09:12:40'),(5,13,1,'PO_RECEIVED','AI-S-260051','2026-12-02 09:12:58');
/*!40000 ALTER TABLE `workflow_events` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `workflow_notifications`
--

LOCK TABLES `workflow_notifications` WRITE;
/*!40000 ALTER TABLE `workflow_notifications` DISABLE KEYS */;
INSERT INTO `workflow_notifications` VALUES (1,10,'deadline:2:overdue','PCE_OVERDUE','RFE-900002','Estimasi melewati tenggat','RFE-900002 belum selesai diestimasi. Batas antrean estimasi adalah 2 hari sejak tanggal RFE.',0,'2026-12-07 06:38:28'),(2,10,'deadline:9:overdue','PCE_OVERDUE','RFE-900009','Estimasi melewati tenggat','RFE-900009 belum selesai diestimasi. Batas antrean estimasi adalah 2 hari sejak tanggal RFE.',0,'2026-12-07 06:38:28'),(3,10,'deadline:16:overdue','PCE_OVERDUE','RFE-900015','Estimasi melewati tenggat','RFE-900015 belum selesai diestimasi. Batas antrean estimasi adalah 2 hari sejak tanggal RFE.',0,'2026-12-07 06:38:28'),(4,10,'deadline:17:overdue','PCE_OVERDUE','RFE-900016','Estimasi melewati tenggat','RFE-900016 belum selesai diestimasi. Batas antrean estimasi adalah 2 hari sejak tanggal RFE.',1,'2026-12-07 06:38:28'),(1304,2,'new:18','RFE_NEW','RFE-900017','RFE baru masuk','RFE-900017 menunggu pengerjaan estimasi.',0,'2026-12-07 09:23:53'),(2874,10,'deadline:17:soon','PCE_DUE','RFE-900016','Estimasi mendekati tenggat','RFE-900016 belum selesai diestimasi. Batas antrean estimasi adalah 2 hari sejak tanggal RFE.',0,'2026-12-07 17:00:12'),(2875,10,'deadline:18:soon','PCE_DUE','RFE-900017','Estimasi mendekati tenggat','RFE-900017 belum selesai diestimasi. Batas antrean estimasi adalah 2 hari sejak tanggal RFE.',0,'2026-12-07 17:00:12');
/*!40000 ALTER TABLE `workflow_notifications` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-08 10:25:05

SET FOREIGN_KEY_CHECKS=1;
