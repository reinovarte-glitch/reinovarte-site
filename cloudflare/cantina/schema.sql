CREATE TABLE IF NOT EXISTS cantina_orders (
  id TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL,
  observations TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
  discount_cents INTEGER NOT NULL DEFAULT 0 CHECK (discount_cents >= 0),
  items_json TEXT NOT NULL DEFAULT '[]',
  method TEXT NOT NULL CHECK (method IN ('online', 'dinheiro', 'gratuito')),
  status TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  confirmed_by TEXT,
  checkout_url TEXT,
  expires_at TEXT,
  transaction_nsu TEXT,
  slug TEXT,
  capture_method TEXT,
  paid_at TEXT,
  ready_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_cantina_orders_status_created
  ON cantina_orders(status, created_at);

CREATE INDEX IF NOT EXISTS idx_cantina_orders_created
  ON cantina_orders(created_at);
