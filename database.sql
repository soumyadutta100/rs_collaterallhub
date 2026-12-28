-- RS Collateral Hub: schema + seed data. Import ONCE into a fresh MySQL 5.7+/8 or MariaDB 10.4+ server.
CREATE DATABASE IF NOT EXISTS rs_collateral_hub CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE rs_collateral_hub;

-- Every file-bearing item (master, component, subcomponent, PPT, client file) is a "document".
CREATE TABLE documents (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  kind ENUM('master','component','subcomponent','company_ppt','client_custom','client_presentation') NOT NULL,
  title VARCHAR(200) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Latest version = highest id for a document. Older rows are kept as history.
CREATE TABLE document_versions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  document_id INT UNSIGNED NOT NULL,
  version_major SMALLINT UNSIGNED NOT NULL,
  version_minor SMALLINT UNSIGNED NOT NULL,
  version_label VARCHAR(12) NOT NULL,
  file_path VARCHAR(255) NULL,            -- relative to /uploads; NULL = placeholder (seed data)
  original_name VARCHAR(255) NOT NULL,
  file_size INT UNSIGNED NOT NULL DEFAULT 0,
  note VARCHAR(500) NOT NULL DEFAULT '',
  uploaded_by VARCHAR(120) NOT NULL,
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_doc_ver (document_id, version_major, version_minor),
  FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE products (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  orb CHAR(2) NOT NULL,                    -- p1..p4 = CSS gradient token
  sort_order TINYINT UNSIGNED NOT NULL,
  master_document_id INT UNSIGNED NOT NULL,
  FOREIGN KEY (master_document_id) REFERENCES documents(id)
) ENGINE=InnoDB;

CREATE TABLE components (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id INT UNSIGNED NOT NULL,
  document_id INT UNSIGNED NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'General',
  page_format ENUM('1-Page','2-Page') NOT NULL DEFAULT '1-Page',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id),
  FOREIGN KEY (document_id) REFERENCES documents(id)
) ENGINE=InnoDB;

CREATE TABLE subcomponents (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  component_id INT UNSIGNED NOT NULL,
  document_id INT UNSIGNED NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  FOREIGN KEY (component_id) REFERENCES components(id),
  FOREIGN KEY (document_id) REFERENCES documents(id)
) ENGINE=InnoDB;

CREATE TABLE clients (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- One row per client + date ("date entry" in the folder timeline).
CREATE TABLE client_visits (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  client_id INT UNSIGNED NOT NULL,
  visit_date DATE NOT NULL,
  title VARCHAR(200) NULL,
  UNIQUE KEY uq_client_date (client_id, visit_date),
  FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Items on a date: custom files/presentations OR links to catalog documents (no file copy).
CREATE TABLE client_visit_items (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  visit_id INT UNSIGNED NOT NULL,
  item_type ENUM('brochure','presentation') NOT NULL,
  document_id INT UNSIGNED NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'Shared',
  UNIQUE KEY uq_visit_doc (visit_id, document_id),
  FOREIGN KEY (visit_id) REFERENCES client_visits(id) ON DELETE CASCADE,
  FOREIGN KEY (document_id) REFERENCES documents(id)
) ENGINE=InnoDB;

CREATE TABLE outreach_logs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  person_name VARCHAR(120) NOT NULL,
  client_id INT UNSIGNED NOT NULL,
  product_id INT UNSIGNED NULL,
  component_id INT UNSIGNED NULL,
  visit_date DATE NOT NULL,
  status ENUM('Planned','Visited','Follow-up','Closed') NOT NULL DEFAULT 'Planned',
  notes VARCHAR(500) NOT NULL DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (client_id) REFERENCES clients(id),
  FOREIGN KEY (product_id) REFERENCES products(id),
  FOREIGN KEY (component_id) REFERENCES components(id)
) ENGINE=InnoDB;

-- ---------------- SEED DATA ----------------
INSERT INTO documents (id,kind,title) VALUES
(1,'company_ppt','Company Final PPT'),
(2,'master','RS IntelliEdge™ Master Brochure'),(3,'master','RS DigitalEdge™ Master Brochure'),
(4,'master','RS Bill@Edge™ Master Brochure'),(5,'master','Payabbhi® Master Brochure'),
(6,'component','Fraud & Risk Analytics'),(7,'component','Real-Time Decisioning'),
(8,'component','Digital Onboarding'),(9,'component','Omnichannel Engagement'),
(10,'component','Bill Presentment'),(11,'component','Collections Automation'),
(12,'component','Payment Orchestration'),(13,'component','Reconciliation Suite'),
(14,'client_custom','HDFC Bank · Solution overview.pdf'),(15,'client_custom','Fraud & Risk Analytics · Visit recap.pdf'),
(16,'client_custom','Real-Time Decisioning · Client brief.pdf'),
(17,'client_presentation','Payments modernization overview'),(18,'client_presentation','Risk analytics strategy'),
(19,'client_custom','Axis Bank · Digital onboarding pitch.pdf');

INSERT INTO products (id,slug,name,orb,sort_order,master_document_id) VALUES
(1,'intelliedge','RS IntelliEdge™','p1',1,2),(2,'digitaledge','RS DigitalEdge™','p2',2,3),
(3,'billedge','RS Bill@Edge™','p3',3,4),(4,'payabbhi','Payabbhi®','p4',4,5);

INSERT INTO components (product_id,document_id,name,category,page_format) VALUES
(1,6,'Fraud & Risk Analytics','Analytics','2-Page'),(1,7,'Real-Time Decisioning','Decisioning','1-Page'),
(2,8,'Digital Onboarding','Onboarding','2-Page'),(2,9,'Omnichannel Engagement','Engagement','1-Page'),
(3,10,'Bill Presentment','Billing','2-Page'),(3,11,'Collections Automation','Collections','1-Page'),
(4,12,'Payment Orchestration','Payments','2-Page'),(4,13,'Reconciliation Suite','Reconciliation','1-Page');
-- subcomponents start empty by design

-- Seed versions have no file on disk (file_path NULL): the app serves a placeholder PDF until a real file is uploaded.
INSERT INTO document_versions (document_id,version_major,version_minor,version_label,original_name,note,uploaded_by,uploaded_at)
SELECT id,1,0,'v1.0',CONCAT(REPLACE(REPLACE(REPLACE(title,' ','_'),'™',''),'®',''),'.pdf'),'Initial brochure release.','Marketing team','2026-10-24 10:00:00'
FROM documents WHERE kind IN ('master','component') ORDER BY id;
INSERT INTO document_versions (document_id,version_major,version_minor,version_label,original_name,note,uploaded_by,uploaded_at)
SELECT id,2,0,'v2.0',CONCAT(REPLACE(REPLACE(REPLACE(title,' ','_'),'™',''),'®',''),'.pdf'),'Refreshed product messaging and screenshots.','Marketing team','2026-11-18 10:00:00'
FROM documents WHERE kind='master' ORDER BY id;
INSERT INTO document_versions (document_id,version_major,version_minor,version_label,original_name,note,uploaded_by,uploaded_at)
SELECT id,2,1,'v2.1',CONCAT(REPLACE(REPLACE(REPLACE(title,' ','_'),'™',''),'®',''),'.pdf'),'Current published edition.','Soumya Dutta','2026-12-12 10:00:00'
FROM documents WHERE kind='master' ORDER BY id;
INSERT INTO document_versions (document_id,version_major,version_minor,version_label,original_name,note,uploaded_by,uploaded_at) VALUES
(1,4,1,'v4.1','RS_Company_Final_Deck_v4.1.pptx','Updated customer logos.','Marketing team','2026-10-20 10:00:00'),
(1,4,2,'v4.2','RS_Company_Final_Deck_v4.2.pptx','Current published deck.','Soumya Dutta','2026-12-01 10:00:00'),
(14,1,1,'v1.1','HDFC_Bank_Solution_overview.pdf','Custom client document.','Soumya Dutta','2026-12-12 11:00:00'),
(15,1,1,'v1.1','Fraud_Risk_Analytics_Visit_recap.pdf','Custom client document.','Soumya Dutta','2026-11-28 11:00:00'),
(16,1,1,'v1.1','Real-Time_Decisioning_Client_brief.pdf','Custom client document.','Soumya Dutta','2026-10-15 11:00:00'),
(17,1,0,'v1.0','Payments_modernization_overview.pptx','Client presentation.','Soumya Dutta','2026-12-12 11:00:00'),
(18,1,0,'v1.0','Risk_analytics_strategy.pptx','Client presentation.','Soumya Dutta','2026-11-24 11:00:00'),
(19,1,0,'v1.0','Axis_Bank_Digital_onboarding_pitch.pdf','Custom client document.','Soumya Dutta','2026-12-05 11:00:00');

INSERT INTO clients (id,name) VALUES (1,'HDFC Bank'),(2,'Axis Bank'),(3,'ICICI Lombard');
INSERT INTO client_visits (id,client_id,visit_date) VALUES
(1,1,'2026-12-12'),(2,1,'2026-11-28'),(3,1,'2026-10-15'),(4,1,'2026-11-24'),(5,2,'2026-12-05'),(6,2,'2026-11-10'),(7,3,'2026-11-20');
INSERT INTO client_visit_items (visit_id,item_type,document_id,status) VALUES
(1,'brochure',14,'Shared'),(1,'presentation',17,'Presented'),(2,'brochure',15,'Shared'),(3,'brochure',16,'Shared'),
(4,'presentation',18,'Presented'),(5,'brochure',19,'Shared'),(6,'brochure',8,'Shared'),(7,'brochure',4,'Shared');
-- rows 6 and 7 above are LINKS to catalog documents (no file duplication)

INSERT INTO outreach_logs (person_name,client_id,product_id,component_id,visit_date,status,notes) VALUES
('Soumya Dutta',1,1,1,'2026-12-12','Visited','Walked through the fraud analytics demo.'),
('Ananya Roy',2,2,3,'2026-12-05','Follow-up','Sent the onboarding brochure.'),
('Rahul Mehta',3,3,NULL,'2026-11-20','Planned','Intro call scheduled.'),
('Soumya Dutta',1,1,2,'2026-10-15','Closed','Pilot agreed.');
