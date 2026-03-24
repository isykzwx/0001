const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const db = new sqlite3.Database('smpinha.db');

db.serialize(() => {
  db.run('CREATE TABLE IF NOT EXISTS products (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, code TEXT UNIQUE NOT NULL, quantity INTEGER DEFAULT 0, price REAL DEFAULT 0, cost REAL DEFAULT 0, min_stock INTEGER DEFAULT 5, category TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)');
  
  db.run('CREATE TABLE IF NOT EXISTS movements (id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER, product_name TEXT, type TEXT, quantity INTEGER, previous_stock INTEGER, new_stock INTEGER, note TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)');
});

app.get('/api/products', (req, res) => {
  db.all('SELECT * FROM products ORDER BY created_at DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, data: rows });
  });
});

app.post('/api/products', (req, res) => {
  const { name, code, quantity, price, cost, minStock, category } = req.body;
  db.run('INSERT INTO products (name, code, quantity, price, cost, min_stock, category) VALUES (?, ?, ?, ?, ?, ?, ?)', 
    [name, code, quantity, price, cost || 0, minStock || 5, category || 'Sem categoria'], 
    function(err) {
      if (err) {
        if (err.message.includes('UNIQUE')) return res.status(400).json({ success: false, error: 'Codigo ja existe' });
        return res.status(500).json({ error: err.message });
      }
      if (quantity > 0) {
        db.run('INSERT INTO movements (product_id, product_name, type, quantity, previous_stock, new_stock, note) VALUES (?, ?, ?, ?, ?, ?, ?)', 
          [this.lastID, name, 'entrada', quantity, 0, quantity, 'Cadastro inicial']);
      }
      res.json({ success: true, id: this.lastID });
    });
});

app.put('/api/products/:id', (req, res) => {
  const { name, code, price, cost, minStock, category } = req.body;
  db.run('UPDATE products SET name = ?, code = ?, price = ?, cost = ?, min_stock = ?, category = ? WHERE id = ?', 
    [name, code, price, cost || 0, minStock || 5, category || 'Sem categoria', req.params.id], 
    (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true });
    });
});

app.delete('/api/products/:id', (req, res) => {
  db.run('DELETE FROM products WHERE id = ?', req.params.id, (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

app.post('/api/movements', (req, res) => {
  const { productId, type, quantity, note } = req.body;
  db.get('SELECT * FROM products WHERE id = ?', productId, (err, product) => {
    if (err || !product) return res.status(404).json({ error: 'Produto nao encontrado' });
    const previousStock = product.quantity;
    let newStock = type === 'entrada' ? previousStock + quantity : previousStock - quantity;
    if (newStock < 0) return res.status(400).json({ error: 'Estoque insuficiente' });
    db.run('UPDATE products SET quantity = ? WHERE id = ?', [newStock, productId], (err) => {
      if (err) return res.status(500).json({ error: err.message });
      db.run('INSERT INTO movements (product_id, product_name, type, quantity, previous_stock, new_stock, note) VALUES (?, ?, ?, ?, ?, ?, ?)', 
        [productId, product.name, type, quantity, previousStock, newStock, note || '-'], 
        (err) => {
          if (err) return res.status(500).json({ error: err.message });
          res.json({ success: true, newStock });
        });
    });
  });
});

app.get('/api/movements', (req, res) => {
  db.all('SELECT * FROM movements ORDER BY created_at DESC LIMIT 50', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, data: rows });
  });
});

app.get('/api/stats', (req, res) => {
  db.get('SELECT COUNT(*) as total FROM products', [], (err, products) => {
    db.get('SELECT SUM(quantity) as total FROM products', [], (err, stock) => {
      db.get('SELECT SUM(quantity * price) as value FROM products', [], (err, value) => {
        db.get('SELECT COUNT(*) as low FROM products WHERE quantity <= min_stock AND quantity > 0', [], (err, low) => {
          db.get('SELECT COUNT(*) as out FROM products WHERE quantity = 0', [], (err, out) => {
            res.json({
              success: true,
              totalProducts: products?.total || 0,
              totalStock: stock?.total || 0,
              stockValue: value?.value || 0,
              lowStock: low?.low || 0,
              outStock: out?.out || 0
            });
          });
        });
      });
    });
  });
});

app.listen(PORT, () => {
  console.log('SMPinha Pro rodando em http://localhost:' + PORT);
  console.log('Banco de dados: SQLite (smpinha.db)');
});
