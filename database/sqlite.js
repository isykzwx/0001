// database/sqlite.js (alternativa local sem MongoDB)
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '..', 'smpinha.db');
const db = new sqlite3.Database(dbPath);

// Criar tabelas
db.serialize(() => {
  // Tabela de produtos
  db.run(`CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    code TEXT UNIQUE NOT NULL,
    quantity INTEGER DEFAULT 0,
    price REAL DEFAULT 0,
    cost REAL DEFAULT 0,
    min_stock INTEGER DEFAULT 5,
    category TEXT DEFAULT 'Sem categoria',
    description TEXT,
    supplier TEXT,
    ml_id TEXT,
    is_active BOOLEAN DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Tabela de movimentações
  db.run(`CREATE TABLE IF NOT EXISTS movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    product_name TEXT NOT NULL,
    product_code TEXT NOT NULL,
    type TEXT CHECK(type IN ('entrada', 'saida', 'ajuste', 'devolucao')) NOT NULL,
    quantity INTEGER NOT NULL,
    previous_stock INTEGER NOT NULL,
    new_stock INTEGER NOT NULL,
    reason TEXT DEFAULT 'outro',
    note TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id)
  )`);

  // Índices
  db.run(`CREATE INDEX IF NOT EXISTS idx_products_code ON products(code)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_products_category ON products(category)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_movements_product ON movements(product_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_movements_date ON movements(created_at)`);
});

console.log('✅ SQLite inicializado em:', dbPath);

module.exports = db;