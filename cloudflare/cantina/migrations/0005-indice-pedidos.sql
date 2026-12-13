-- a lista é consultada a cada 20 s: o índice evita ler a tabela inteira
CREATE INDEX IF NOT EXISTS idx_cantina_orders_created ON cantina_orders(created_at);
