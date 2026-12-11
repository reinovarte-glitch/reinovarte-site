CREATE TABLE cantina_orders_new (
  id TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL,
  observations TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  method TEXT NOT NULL CHECK (method IN ('online', 'dinheiro')),
  status TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  confirmed_by TEXT,
  checkout_url TEXT,
  expires_at TEXT,
  transaction_nsu TEXT,
  slug TEXT,
  capture_method TEXT,
  paid_at TEXT
);

INSERT INTO cantina_orders_new (
  id, customer_name, observations, quantity, amount_cents, method, status,
  created_by, created_at, confirmed_by, checkout_url, expires_at,
  transaction_nsu, slug, capture_method, paid_at
)
SELECT
  id, customer_name, observations, quantity, amount_cents, method, status,
  created_by, created_at, confirmed_by, checkout_url, expires_at,
  transaction_nsu, slug, capture_method, paid_at
FROM cantina_orders;

DROP TABLE cantina_orders;
ALTER TABLE cantina_orders_new RENAME TO cantina_orders;

CREATE INDEX IF NOT EXISTS idx_cantina_orders_status_created
  ON cantina_orders(status, created_at);
