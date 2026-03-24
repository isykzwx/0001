// instalar.js - Versão Corrigida e Simplificada
const fs = require('fs');

console.log('🚀 Instalador SMPinha Pro v2.0\n');

// 1. package.json
const packageJson = {
  "name": "smpinha-pro",
  "version": "1.0.0",
  "description": "Sistema de Estoque SMPinha",
  "main": "server.js",
  "scripts": {
    "start": "node server.js",
    "dev": "nodemon server.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "sqlite3": "^5.1.6",
    "cors": "^2.8.5"
  }
};

// 2. server.js (sem templates complicados)
const serverCode = `const express = require('express');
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
`;

// 3. CSS
const cssCode = `* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: 'Segoe UI', sans-serif; background: #f5f5f5; color: #333; }
.container { max-width: 1400px; margin: 0 auto; padding: 20px; }
header { background: white; padding: 20px 30px; border-radius: 15px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
.logo { display: flex; align-items: center; gap: 15px; }
.logo-icon { width: 50px; height: 50px; background: linear-gradient(135deg, #FFE600, #FFD700); border-radius: 12px; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 20px; }
.btn { padding: 10px 20px; border: none; border-radius: 8px; cursor: pointer; font-weight: 600; transition: all 0.3s; }
.btn-primary { background: #3483FA; color: white; }
.btn-success { background: #00A650; color: white; }
.btn-danger { background: #FF6B6B; color: white; }
.btn:hover { transform: translateY(-2px); box-shadow: 0 4px 12px rgba(0,0,0,0.15); }
.dashboard { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px; margin-bottom: 30px; }
.card { background: white; padding: 25px; border-radius: 15px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
.card-value { font-size: 32px; font-weight: bold; margin: 10px 0; }
.card-label { color: #666; font-size: 14px; }
.section { background: white; padding: 30px; border-radius: 15px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); margin-bottom: 20px; }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 15px; text-align: left; border-bottom: 1px solid #eee; }
th { background: #f8f9fa; font-size: 12px; text-transform: uppercase; color: #666; }
tr:hover { background: #f8f9fa; }
.badge { padding: 5px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; }
.badge-success { background: #E8F5E9; color: #2E7D32; }
.badge-warning { background: #FFF3E0; color: #F57C00; }
.badge-danger { background: #FFEBEE; color: #C62828; }
.modal { display: none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); align-items: center; justify-content: center; z-index: 1000; }
.modal.active { display: flex; }
.modal-content { background: white; padding: 30px; border-radius: 15px; width: 90%; max-width: 500px; max-height: 90vh; overflow-y: auto; }
.form-group { margin-bottom: 15px; }
.form-group label { display: block; margin-bottom: 5px; font-weight: 600; font-size: 14px; }
.form-group input, .form-group select { width: 100%; padding: 12px; border: 2px solid #e0e0e0; border-radius: 8px; font-size: 14px; }
.form-group input:focus { outline: none; border-color: #3483FA; }
.actions { display: flex; gap: 5px; }
.btn-icon { width: 35px; height: 35px; border: none; border-radius: 8px; cursor: pointer; }
.search-bar { display: flex; gap: 10px; margin-bottom: 20px; }
.search-input { flex: 1; padding: 12px; border: 2px solid #e0e0e0; border-radius: 8px; }
.toast { position: fixed; bottom: 30px; right: 30px; background: #333; color: white; padding: 15px 25px; border-radius: 10px; display: none; z-index: 2000; }
.toast.show { display: block; }
.tabs { display: flex; gap: 10px; margin-bottom: 20px; border-bottom: 2px solid #e0e0e0; padding-bottom: 10px; }
.tab { padding: 10px 20px; border: none; background: none; cursor: pointer; font-weight: 600; color: #666; border-radius: 8px; }
.tab.active { background: #3483FA; color: white; }
.tab-content { display: none; }
.tab-content.active { display: block; }
.movement-type { display: flex; gap: 10px; margin-bottom: 20px; }
.movement-btn { flex: 1; padding: 20px; border: 2px solid #e0e0e0; border-radius: 10px; background: white; cursor: pointer; text-align: center; }
.movement-btn.active { border-color: #00A650; background: #E8F5E9; }
.movement-btn.active.saida { border-color: #FF6B6B; background: #FFEBEE; }
.history-item { padding: 15px; border-left: 4px solid #3483FA; background: #f8f9fa; margin-bottom: 10px; border-radius: 0 10px 10px 0; }
.history-item.entrada { border-left-color: #00A650; }
.history-item.saida { border-left-color: #FF6B6B; }
.alert { background: #FFEBEE; border: 1px solid #FFCDD2; padding: 15px; border-radius: 10px; margin-bottom: 15px; color: #C62828; display: flex; align-items: center; gap: 10px; }
.loading { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(255,255,255,0.9); display: none; align-items: center; justify-content: center; z-index: 3000; }
.loading.active { display: flex; }
.spinner { width: 50px; height: 50px; border: 4px solid #e0e0e0; border-top-color: #3483FA; border-radius: 50%; animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }`;

// 4. HTML
const htmlCode = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>SMPinha Pro - Estoque</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <div class="container">
        <header>
            <div class="logo">
                <div class="logo-icon">SM</div>
                <div>
                    <h1>SMPinha Pro</h1>
                    <small>Sistema de Estoque</small>
                </div>
            </div>
            <div style="display: flex; gap: 10px;">
                <button class="btn" onclick="exportData()" title="Exportar">📥</button>
                <button class="btn btn-primary" onclick="openModal('productModal')">➕ Novo Produto</button>
            </div>
        </header>

        <div class="dashboard">
            <div class="card">
                <div class="card-header">📦 Produtos</div>
                <div class="card-value" id="totalProducts">0</div>
                <div class="card-label">Total cadastrados</div>
            </div>
            <div class="card">
                <div class="card-header">📊 Estoque</div>
                <div class="card-value" id="totalStock">0</div>
                <div class="card-label">Unidades</div>
            </div>
            <div class="card">
                <div class="card-header">💰 Valor</div>
                <div class="card-value" id="stockValue">R$ 0</div>
                <div class="card-label">Em produtos</div>
            </div>
            <div class="card">
                <div class="card-header">⚠️ Alertas</div>
                <div class="card-value" id="lowStock" style="color: #FF6B6B;">0</div>
                <div class="card-label">Estoque baixo</div>
            </div>
        </div>

        <div class="section">
            <div class="tabs">
                <button class="tab active" onclick="switchTab('products', this)">📦 Produtos</button>
                <button class="tab" onclick="switchTab('movements', this)">🔄 Movimentações</button>
                <button class="tab" onclick="switchTab('alerts', this)">🔔 Alertas</button>
            </div>

            <div id="productsTab" class="tab-content active">
                <div class="search-bar">
                    <input type="text" class="search-input" id="searchInput" placeholder="Buscar produto..." onkeyup="searchProducts()">
                    <button class="btn" onclick="loadProducts()">🔄 Atualizar</button>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th>Produto</th>
                            <th>Código</th>
                            <th>Qtd</th>
                            <th>Preço</th>
                            <th>Status</th>
                            <th>Ações</th>
                        </tr>
                    </thead>
                    <tbody id="productsList"></tbody>
                </table>
            </div>

            <div id="movementsTab" class="tab-content">
                <div class="movement-type">
                    <div class="movement-btn active" onclick="setMovementType('entrada', this)">
                        <div style="font-size: 24px;">📥</div>
                        <div>Entrada</div>
                    </div>
                    <div class="movement-btn" onclick="setMovementType('saida', this)">
                        <div style="font-size: 24px;">📤</div>
                        <div>Saída</div>
                    </div>
                </div>
                <form onsubmit="saveMovement(event)">
                    <div class="form-group">
                        <label>Produto</label>
                        <select id="moveProduct" required></select>
                    </div>
                    <div class="form-group">
                        <label>Quantidade</label>
                        <input type="number" id="moveQty" min="1" required>
                    </div>
                    <div class="form-group">
                        <label>Observação</label>
                        <input type="text" id="moveNote" placeholder="Ex: Venda #123">
                    </div>
                    <button type="submit" class="btn btn-primary" style="width: 100%;">Confirmar Movimentação</button>
                </form>
                <hr style="margin: 30px 0;">
                <h3>📜 Histórico Recente</h3>
                <div id="movementsList"></div>
            </div>

            <div id="alertsTab" class="tab-content">
                <div id="alertsList"></div>
            </div>
        </div>
    </div>

    <div class="modal" id="productModal">
        <div class="modal-content">
            <h2 style="margin-bottom: 20px;">📦 Novo Produto</h2>
            <form id="productForm" onsubmit="saveProduct(event)">
                <div class="form-group">
                    <label>Nome *</label>
                    <input type="text" id="prodName" required>
                </div>
                <div class="form-group">
                    <label>Código/SKU *</label>
                    <input type="text" id="prodCode" required>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                    <div class="form-group">
                        <label>Quantidade *</label>
                        <input type="number" id="prodQty" min="0" required>
                    </div>
                    <div class="form-group">
                        <label>Estoque Mínimo</label>
                        <input type="number" id="prodMin" value="5" min="0">
                    </div>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                    <div class="form-group">
                        <label>Preço Venda (R$) *</label>
                        <input type="number" id="prodPrice" min="0" step="0.01" required>
                    </div>
                    <div class="form-group">
                        <label>Custo (R$)</label>
                        <input type="number" id="prodCost" min="0" step="0.01">
                    </div>
                </div>
                <div class="form-group">
                    <label>Categoria</label>
                    <input type="text" id="prodCategory" placeholder="Ex: Eletrônicos">
                </div>
                <div style="display: flex; gap: 10px; justify-content: flex-end; margin-top: 20px;">
                    <button type="button" class="btn" onclick="closeModal('productModal')">Cancelar</button>
                    <button type="submit" class="btn btn-success">Salvar</button>
                </div>
            </form>
        </div>
    </div>

    <div class="modal" id="editModal">
        <div class="modal-content">
            <h2 style="margin-bottom: 20px;">✏️ Editar Produto</h2>
            <form id="editForm" onsubmit="updateProduct(event)">
                <input type="hidden" id="editId">
                <div class="form-group">
                    <label>Nome</label>
                    <input type="text" id="editName" required>
                </div>
                <div class="form-group">
                    <label>Código</label>
                    <input type="text" id="editCode" required>
                </div>
                <div class="form-group">
                    <label>Preço Venda (R$)</label>
                    <input type="number" id="editPrice" min="0" step="0.01" required>
                </div>
                <div class="form-group">
                    <label>Custo (R$)</label>
                    <input type="number" id="editCost" min="0" step="0.01">
                </div>
                <div class="form-group">
                    <label>Estoque Mínimo</label>
                    <input type="number" id="editMin" min="0">
                </div>
                <div class="form-group">
                    <label>Categoria</label>
                    <input type="text" id="editCategory">
                </div>
                <div style="display: flex; gap: 10px; justify-content: flex-end; margin-top: 20px;">
                    <button type="button" class="btn" onclick="closeModal('editModal')">Cancelar</button>
                    <button type="submit" class="btn btn-success">Atualizar</button>
                </div>
            </form>
        </div>
    </div>

    <div class="loading" id="loading">
        <div class="spinner"></div>
    </div>

    <div class="toast" id="toast"></div>

    <script>
        const API = 'http://localhost:3000/api';
        let currentMovementType = 'entrada';
        let allProducts = [];

        document.addEventListener('DOMContentLoaded', () => {
            loadProducts();
            loadStats();
            loadMovements();
        });

        async function loadProducts() {
            showLoading(true);
            try {
                const res = await fetch(API + '/products');
                const data = await res.json();
                allProducts = data.data || [];
                renderProducts(allProducts);
                updateMoveSelect(allProducts);
            } catch (err) {
                showToast('Erro ao carregar produtos');
            }
            showLoading(false);
        }

        function renderProducts(products) {
            const tbody = document.getElementById('productsList');
            if (products.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 40px;">Nenhum produto cadastrado</td></tr>';
                return;
            }
            
            tbody.innerHTML = products.map(p => {
                let status = '<span class="badge badge-success">OK</span>';
                let statusClass = '';
                if (p.quantity === 0) {
                    status = '<span class="badge badge-danger">Esgotado</span>';
                    statusClass = 'style="background: #FFEBEE;"';
                } else if (p.quantity <= p.min_stock) {
                    status = '<span class="badge badge-warning">Baixo</span>';
                    statusClass = 'style="background: #FFF3E0;"';
                }
                
                return '<tr ' + statusClass + '>' +
                    '<td><strong>' + p.name + '</strong><br><small style="color: #666;">' + (p.category || 'Sem categoria') + '</small></td>' +
                    '<td><code>' + p.code + '</code></td>' +
                    '<td><strong>' + p.quantity + '</strong></td>' +
                    '<td>R$ ' + parseFloat(p.price).toFixed(2) + '</td>' +
                    '<td>' + status + '</td>' +
                    '<td class="actions">' +
                        '<button class="btn-icon" onclick="editProduct(' + p.id + ')" style="background: #E3F2FD;">✏️</button>' +
                        '<button class="btn-icon" onclick="deleteProduct(' + p.id + ')" style="background: #FFEBEE;">🗑️</button>' +
                    '</td>' +
                '</tr>';
            }).join('');
        }

        function updateMoveSelect(products) {
            const select = document.getElementById('moveProduct');
            select.innerHTML = '<option value="">Selecione um produto</option>' +
                products.map(p => '<option value="' + p.id + '">' + p.name + ' (Estoque: ' + p.quantity + ')</option>').join('');
        }

        async function loadStats() {
            try {
                const res = await fetch(API + '/stats');
                const data = await res.json();
                document.getElementById('totalProducts').textContent = data.totalProducts;
                document.getElementById('totalStock').textContent = data.totalStock;
                document.getElementById('stockValue').textContent = 'R$ ' + parseFloat(data.stockValue).toFixed(2).replace('.', ',');
                document.getElementById('lowStock').textContent = data.lowStock;
            } catch (err) {
                console.error('Erro stats:', err);
            }
        }

        async function loadMovements() {
            try {
                const res = await fetch(API + '/movements');
                const data = await res.json();
                renderMovements(data.data || []);
                renderAlerts(allProducts);
            } catch (err) {
                console.error('Erro movements:', err);
            }
        }

        function renderMovements(movements) {
            const container = document.getElementById('movementsList');
            if (movements.length === 0) {
                container.innerHTML = '<p style="text-align: center; color: #666; padding: 20px;">Sem movimentações</p>';
                return;
            }
            
            container.innerHTML = movements.slice(0, 10).map(m => {
                const date = new Date(m.created_at).toLocaleString('pt-BR');
                const icon = m.type === 'entrada' ? '📥' : '📤';
                const color = m.type === 'entrada' ? 'entrada' : 'saida';
                return '<div class="history-item ' + color + '">' +
                    '<div style="font-size: 12px; color: #666; margin-bottom: 5px;">' + date + '</div>' +
                    '<div>' + icon + ' <strong>' + m.product_name + '</strong> - ' + (m.type === 'entrada' ? '+' : '-') + m.quantity + ' unidades</div>' +
                    '<div style="font-size: 12px; color: #666; margin-top: 5px;">Estoque: ' + m.previous_stock + ' → ' + m.new_stock + ' | ' + (m.note || '-') + '</div>' +
                '</div>';
            }).join('');
        }

        function renderAlerts(products) {
            const alerts = products.filter(p => p.quantity <= p.min_stock);
            const container = document.getElementById('alertsList');
            
            if (alerts.length === 0) {
                container.innerHTML = '<p style="text-align: center; color: #00A650; padding: 40px;">✅ Todos os produtos com estoque OK!</p>';
                return;
            }
            
            container.innerHTML = alerts.map(p => 
                '<div class="alert">' +
                    '<span>⚠️</span>' +
                    '<div>' +
                        '<strong>' + p.name + '</strong> (Código: ' + p.code + ')<br>' +
                        '<small>Estoque atual: <strong>' + p.quantity + '</strong> | Mínimo: ' + p.min_stock + '</small>' +
                    '</div>' +
                '</div>'
            ).join('');
        }

        async function saveProduct(e) {
            e.preventDefault();
            showLoading(true);
            
            const product = {
                name: document.getElementById('prodName').value,
                code: document.getElementById('prodCode').value,
                quantity: parseInt(document.getElementById('prodQty').value),
                price: parseFloat(document.getElementById('prodPrice').value),
                cost: parseFloat(document.getElementById('prodCost').value) || 0,
                minStock: parseInt(document.getElementById('prodMin').value) || 5,
                category: document.getElementById('prodCategory').value
            };
            
            try {
                const res = await fetch(API + '/products', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(product)
                });
                
                const data = await res.json();
                if (data.success) {
                    closeModal('productModal');
                    document.getElementById('productForm').reset();
                    loadProducts();
                    loadStats();
                    loadMovements();
                    showToast('✅ Produto cadastrado!');
                } else {
                    showToast('❌ ' + (data.error || 'Erro ao salvar'));
                }
            } catch (err) {
                showToast('❌ Erro de conexão');
            }
            showLoading(false);
        }

        async function updateProduct(e) {
            e.preventDefault();
            showLoading(true);
            
            const id = document.getElementById('editId').value;
            const product = {
                name: document.getElementById('editName').value,
                code: document.getElementById('editCode').value,
                price: parseFloat(document.getElementById('editPrice').value),
                cost: parseFloat(document.getElementById('editCost').value) || 0,
                minStock: parseInt(document.getElementById('editMin').value) || 5,
                category: document.getElementById('editCategory').value
            };
            
            try {
                const res = await fetch(API + '/products/' + id, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(product)
                });
                
                const data = await res.json();
                if (data.success) {
                    closeModal('editModal');
                    loadProducts();
                    showToast('✅ Produto atualizado!');
                } else {
                    showToast('❌ Erro ao atualizar');
                }
            } catch (err) {
                showToast('❌ Erro de conexão');
            }
            showLoading(false);
        }

        async function deleteProduct(id) {
            if (!confirm('Tem certeza que deseja excluir este produto?')) return;
            
            showLoading(true);
            try {
                const res = await fetch(API + '/products/' + id, { method: 'DELETE' });
                const data = await res.json();
                if (data.success) {
                    loadProducts();
                    loadStats();
                    showToast('🗑️ Produto excluído!');
                }
            } catch (err) {
                showToast('❌ Erro ao excluir');
            }
            showLoading(false);
        }

        function editProduct(id) {
            const p = allProducts.find(x => x.id === id);
            if (!p) return;
            
            document.getElementById('editId').value = p.id;
            document.getElementById('editName').value = p.name;
            document.getElementById('editCode').value = p.code;
            document.getElementById('editPrice').value = p.price;
            document.getElementById('editCost').value = p.cost || '';
            document.getElementById('editMin').value = p.min_stock;
            document.getElementById('editCategory').value = p.category || '';
            
            openModal('editModal');
        }

        async function saveMovement(e) {
            e.preventDefault();
            showLoading(true);
            
            const productId = document.getElementById('moveProduct').value;
            const qty = parseInt(document.getElementById('moveQty').value);
            
            if (!productId) {
                showToast('❌ Selecione um produto');
                showLoading(false);
                return;
            }
            
            try {
                const res = await fetch(API + '/movements', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        productId: parseInt(productId),
                        type: currentMovementType,
                        quantity: qty,
                        note: document.getElementById('moveNote').value
                    })
                });
                
                const data = await res.json();
                if (data.success) {
                    document.getElementById('moveQty').value = '';
                    document.getElementById('moveNote').value = '';
                    loadProducts();
                    loadStats();
                    loadMovements();
                    showToast((currentMovementType === 'entrada' ? '✅ Entrada' : '✅ Saída') + ' registrada!');
                } else {
                    showToast('❌ ' + (data.error || 'Erro'));
                }
            } catch (err) {
                showToast('❌ Erro de conexão');
            }
            showLoading(false);
        }

        function setMovementType(type, btn) {
            currentMovementType = type;
            document.querySelectorAll('.movement-btn').forEach(b => {
                b.classList.remove('active', 'saida');
            });
            btn.classList.add('active');
            if (type === 'saida') btn.classList.add('saida');
        }

        function searchProducts() {
            const term = document.getElementById('searchInput').value.toLowerCase();
            const filtered = allProducts.filter(p => 
                p.name.toLowerCase().includes(term) || 
                p.code.toLowerCase().includes(term)
            );
            renderProducts(filtered);
        }

        function switchTab(tab, btn) {
            document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(tab + 'Tab').classList.add('active');
        }

        function openModal(id) {
            document.getElementById(id).classList.add('active');
        }

        function closeModal(id) {
            document.getElementById(id).classList.remove('active');
        }

        function showLoading(show) {
            document.getElementById('loading').classList.toggle('active', show);
        }

        function showToast(msg) {
            const toast = document.getElementById('toast');
            toast.textContent = msg;
            toast.classList.add('show');
            setTimeout(() => toast.classList.remove('show'), 3000);
        }

        async function exportData() {
            try {
                const [productsRes, movementsRes] = await Promise.all([
                    fetch(API + '/products'),
                    fetch(API + '/movements')
                ]);
                
                const products = await productsRes.json();
                const movements = await movementsRes.json();
                
                const data = {
                    products: products.data,
                    movements: movements.data,
                    exportDate: new Date().toISOString()
                };
                
                const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'smpinha_backup_' + new Date().toISOString().split('T')[0] + '.json';
                a.click();
                URL.revokeObjectURL(url);
                
                showToast('💾 Dados exportados!');
            } catch (err) {
                showToast('❌ Erro ao exportar');
            }
        }

        window.onclick = function(e) {
            if (e.target.classList.contains('modal')) {
                e.target.classList.remove('active');
            }
        }
    </script>
</body>
</html>`


// Criar arquivos
console.log('📁 Criando arquivos...\n');

try {
    // Criar pasta public
    if (!fs.existsSync('public')) {
        fs.mkdirSync('public');
        console.log('✅ Criado: public/');
    }

    // Salvar arquivos
    fs.writeFileSync('package.json', JSON.stringify(packageJson, null, 2));
    console.log('✅ Criado: package.json');

    fs.writeFileSync('server.js', serverCode);
    console.log('✅ Criado: server.js');

    fs.writeFileSync('public/style.css', cssCode);
    console.log('✅ Criado: public/style.css');

    fs.writeFileSync('public/index.html', htmlCode);
    console.log('✅ Criado: public/index.html');

    console.log('\n🎉 Tudo criado com sucesso!');
    console.log('\n📋 Próximos passos:');
    console.log('   1. npm install');
    console.log('   2. npm start');
    console.log('   3. Acesse: http://localhost:3000');

} catch (err) {
    console.error('❌ Erro:', err.message);
}