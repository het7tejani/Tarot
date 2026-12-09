-- Allow USD and INR orders. SQLite cannot alter a CHECK, so rebuild orders and keep every row.
-- Apply once per database (Test D1 first). Back up or export before running on a database with orders.
PRAGMA defer_foreign_keys=ON;
CREATE TABLE orders_backup_0006 AS SELECT id,client_request_id,product_slug,product_title,amount_minor,currency,customer_name,customer_email,customer_question,payment_status,fulfilment_status,gateway_order_id,paid_payment_id,terms_version,created_at,paid_at,due_at,updated_at,customer_dob FROM orders;
DROP TABLE orders;
CREATE TABLE orders (
 id TEXT PRIMARY KEY,
 client_request_id TEXT NOT NULL UNIQUE,
 product_slug TEXT NOT NULL,
 product_title TEXT NOT NULL,
 amount_minor INTEGER NOT NULL CHECK(amount_minor>0),
 currency TEXT NOT NULL CHECK(currency IN('INR','USD')),
 customer_name TEXT NOT NULL,
 customer_email TEXT NOT NULL,
 customer_question TEXT NOT NULL,
 payment_status TEXT NOT NULL DEFAULT 'pending' CHECK(payment_status IN('pending','paid','refunded','partially_refunded','disputed')),
 fulfilment_status TEXT NOT NULL DEFAULT 'new' CHECK(fulfilment_status IN('new','in_progress','ready','completed','delivery_issue','cancelled')),
 gateway_order_id TEXT UNIQUE,
 paid_payment_id TEXT UNIQUE,
 terms_version TEXT NOT NULL,
 created_at INTEGER NOT NULL,
 paid_at INTEGER,
 due_at INTEGER,
 updated_at INTEGER NOT NULL,
 customer_dob TEXT
);
INSERT INTO orders(id,client_request_id,product_slug,product_title,amount_minor,currency,customer_name,customer_email,customer_question,payment_status,fulfilment_status,gateway_order_id,paid_payment_id,terms_version,created_at,paid_at,due_at,updated_at,customer_dob) SELECT id,client_request_id,product_slug,product_title,amount_minor,currency,customer_name,customer_email,customer_question,payment_status,fulfilment_status,gateway_order_id,paid_payment_id,terms_version,created_at,paid_at,due_at,updated_at,customer_dob FROM orders_backup_0006;
DROP TABLE orders_backup_0006;
CREATE INDEX orders_work_queue ON orders(payment_status,fulfilment_status,due_at);
