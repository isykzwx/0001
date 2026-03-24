// public/app.js - Frontend completo
const API_URL = 'http://localhost:3000/api';
let currentUser = null;
let products = [];
let categories = [];
let salesChart = null;

// Inicialização
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
    setupEventListeners();
});

function checkAuth() {
    const token = localStorage.getItem('smpinha_token');
    if (token) {
        showMainApp();
        loadInitialData();
    } else {
        showLoginScreen();
    }
}

function showLoginScreen() {
    document.getElementById('loginScreen').classList.remove('hidden');
    document.getElementById('mainApp').classList.add('hidden');
}

function showMainApp() {
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('mainApp').classList.remove('hidden');
}

function enterDemoMode() {
    showMainApp();
    loadInitialData();
    showToast('Modo demonstração ativado (dados locais)');
}

// Event Listeners
function setupEventListeners() {
    // Login
    document.getElementById('loginForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;
        
        try {
            const res = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            
            const data = await res.json();
            if (data.success) {
                localStorage.setItem('smpinha_token', data.token);
                currentUser = data.user;
                showMainApp();
                loadInitialData();
            } else {
                showToast('Erro: ' + data.error);
            }
        } catch (err) {
            // Modo offline/demo
            enterDemoMode();
        }
    });
}

// Navegação
function navigate(view) {
    // Atualizar nav
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    
    // Esconder todas views
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    
    // Mostrar view selecionada
    document.getElementById(view + 'View').classList.add('active');
    
    // Carregar dados específicos
    if (view === 'dashboard') loadDashboard();
    if (view === 'products') loadProducts();
    if (view === 'movements') loadMovements();
}

// Carregamento de Dados
async function loadInitialData() {
    await Promise.all([
        loadDashboard(),
        loadCategories()
    ]);
}

async function loadDashboard() {
    try {
        const res = await fetch(`${API_URL}/stats/dashboard`);
        const { data } = await res.json();
        
        // Atualizar cards
        document.getElementById('dashTotalProducts').textContent = data.inventory.totalProducts;
        document.getElementById('dashStockValue').textContent = formatMoney(data.inventory.stockValue);
        document.getElementById('dashLowStock').textContent = data.inventory.lowStock;
        document.getElementById('dashOutStock').textContent = data.inventory.outOfStock;
        
        // Top produtos
        const topList = document.getElementById('topProductsList');
        topList.innerHTML = data.topProducts.map((p, i) => `
            <div class="top-item">
                <span class="rank">${i + 1}</span>
                <span class="name">${p._id}</span>
                <span class="value">${p.total} vendas</span>
            </div>
        `).join('');
        
        // Gráfico de vendas
        renderSalesChart(data.sales);
        
        // Atividade recente
        loadRecentActivity();
        
    } catch (err) {
        console.error('Erro ao carregar dashboard:', err);
    }
}

async function loadProducts() {
    try {
        const res = await fetch(`${API_URL}/products?limit=100`);
        const { data } = await res.json();
        products = data;
        renderProductsTable(data);
    } catch (err) {
        showToast('Erro ao carregar produtos');
    }
}

async function loadCategories() {
    try {
        const res = await fetch(`${API_URL}/products/categories/list`);
        const { data } = await res.json();
        categories = data;
        
        // Preencher selects
        const select = document.getElementById('categoryFilter');
        select.innerHTML = '<option value="">Todas Categorias</option>' +
            data.map(c => `<option value="${c}">${c}</option>`).join('');
            
        const datalist = document.getElementById('categoriesList');
        datalist.innerHTML = data.map(c => `<option value="${c}">`).join('');
    } catch (err) {
        console.error('Erro ao carregar categorias:', err);
    }
}

async function loadMovements() {
    try {
        // Carregar produtos para o select
        const res = await fetch(`${API_URL}/products?limit=1000`);
        const { data } = await res.json();
        
        const select = document.getElementById('quickProduct');
        const moveSelect = document.getElementById('movementProduct');
        
        const options = '<option value="">Selecione...</option>' +
            data.map(p => `<option value="${p._id}">${p.name} (Estoque: ${p.quantity})</option>`).join('');
        
        select.innerHTML = options;
        moveSelect.innerHTML = options;
        
        // Carregar histórico
        const histRes = await fetch(`${API_URL}/movements?limit=20`);
        const histData = await histRes.json();
        renderMovementsHistory(histData.data);
        
    } catch (err) {
        showToast('Erro ao carregar movimentações');
    }
}

// Renderização
function renderProductsTable(products) {
    const tbody = document.getElementById('productsTableBody');
    
    if (products.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 40px;">Nenhum produto encontrado</td></tr>';
        return;
    }
    
    tbody.innerHTML = products.map(p => {
        const status = getStockStatus(p);
        const totalValue = p.quantity * p.price;
        
        return `
            <tr>
                <td>
                    <strong>${p.name}</strong>
                    ${p.mlId ? '<br><small style="color: var(--primary)">🌐 ML: ' + p.mlId + '</small>' : ''}
                </td>
                <td><code>${p.code}</code></td>
                <td>${p.category}</td>
                <td>
                    <strong>${p.quantity}</strong>
                    <br><small style="color: ${status.color}">Mín: ${p.minStock}</small>
                </td>
                <td>${formatMoney(p.price)}</td>
                <td>${formatMoney(totalValue)}</td>
                <td>
                    <span class="badge" style="background: ${status.bg}; color: ${status.color}">
                        ${status.label}
                    </span>
                </td>
                <td>
                    <button onclick="editProduct('${p._id}')" class="btn-icon" title="Editar">✏️</button>
                    <button onclick="deleteProduct('${p._id}')" class="btn-icon" title="Excluir">🗑️</button>
                </td>
            </tr>
        `;
    }).join('');
}

function renderMovementsHistory(movements) {
    const container = document.getElementById('movementsHistory');
    
    if (!movements || movements.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: var(--gray); padding: 20px;">Sem movimentações recentes</p>';
        return;
    }
    
    container.innerHTML = movements.map(m => {
        const date = new Date(m.createdAt).toLocaleString('pt-BR');
        const isEntrada = m.type === 'entrada';
                return `
            <div class="movement-item ${isEntrada ? 'entrada' : 'saida'}">
                <div class="movement-header">
                    <span class="movement-type">${isEntrada ? '📥' : '📤'} ${m.type.toUpperCase()}</span>
                    <span class="movement-date">${date}</span>
                </div>
                <div class="movement-body">
                    <strong>${m.productName}</strong>
                    <div class="movement-details">
                        <span>Qtd: <strong>${m.quantity}</strong></span>
                        <span>De: ${m.previousStock} → Para: ${m.newStock}</span>
                    </div>
                    ${m.note ? `<small style="color: var(--gray)">📝 ${m.note}</small>` : ''}
                </div>
            </div>
        `;
    }).join('');
}

function renderSalesChart(salesData) {
    const ctx = document.getElementById('salesChart');
    if (!ctx) return;
    
    if (salesChart) {
        salesChart.destroy();
    }
    
    // Dados mockados para demonstração (substituir por dados reais da API)
    const labels = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
    const data = [12, 19, 8, 15, 22, 30, 25]; // Substituir por salesData real
    
    salesChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Vendas',
                data: data,
                borderColor: '#3483FA',
                backgroundColor: 'rgba(52, 131, 250, 0.1)',
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { stepSize: 5 }
                }
            }
        }
    });
}

async function loadRecentActivity() {
    try {
        const res = await fetch(`${API_URL}/movements?limit=5`);
        const { data } = await res.json();
        
        const container = document.getElementById('recentActivity');
        if (!data || data.length === 0) {
            container.innerHTML = '<p style="color: var(--gray);">Nenhuma atividade recente</p>';
            return;
        }
        
        container.innerHTML = data.map(m => {
            const date = new Date(m.createdAt).toLocaleString('pt-BR');
            return `
                <div class="activity-item">
                    <span class="activity-icon">${m.type === 'entrada' ? '📥' : '📤'}</span>
                    <div class="activity-info">
                        <strong>${m.type === 'entrada' ? 'Entrada' : 'Saída'}</strong> de 
                        <strong>${m.quantity}</strong> unidades de ${m.productName}
                        <br><small>${date}</small>
                    </div>
                </div>
            `;
        }).join('');
        
    } catch (err) {
        console.error('Erro ao carregar atividade:', err);
    }
}

// Operações de Produtos
async function saveProduct(event) {
    event.preventDefault();
    showLoading(true);
    
    const id = document.getElementById('productId').value;
    const productData = {
        name: document.getElementById('prodName').value,
        code: document.getElementById('prodCode').value,
        quantity: parseInt(document.getElementById('prodQty').value),
        price: parseFloat(document.getElementById('prodPrice').value),
        cost: parseFloat(document.getElementById('prodCost').value) || 0,
        minStock: parseInt(document.getElementById('prodMinStock').value) || 5,
        category: document.getElementById('prodCategory').value || 'Sem categoria',
        description: document.getElementById('prodDescription').value,
        mlId: document.getElementById('prodMLId').value
    };
    
    try {
        const url = id ? `${API_URL}/products/${id}` : `${API_URL}/products`;
        const method = id ? 'PUT' : 'POST';
        
        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(productData)
        });
        
        const data = await res.json();
        
        if (data.success) {
            closeModal('productModal');
            loadProducts();
            loadDashboard();
            showToast(id ? '✅ Produto atualizado!' : '✅ Produto criado!');
        } else {
            showToast('❌ Erro: ' + data.error);
        }
    } catch (err) {
        showToast('❌ Erro ao salvar produto');
    } finally {
        showLoading(false);
    }
}

async function editProduct(id) {
    showLoading(true);
    try {
        const res = await fetch(`${API_URL}/products/${id}`);
        const { data } = await res.json();
        
        document.getElementById('productId').value = data._id;
        document.getElementById('prodName').value = data.name;
        document.getElementById('prodCode').value = data.code;
        document.getElementById('prodQty').value = data.quantity;
        document.getElementById('prodPrice').value = data.price;
        document.getElementById('prodCost').value = data.cost || '';
        document.getElementById('prodMinStock').value = data.minStock;
        document.getElementById('prodCategory').value = data.category;
        document.getElementById('prodDescription').value = data.description || '';
        document.getElementById('prodMLId').value = data.mlId || '';
        
        document.getElementById('productModalTitle').textContent = 'Editar Produto';
        document.getElementById('prodQty').disabled = true; // Quantidade editada via movimentação
        document.getElementById('prodQty').title = 'Use a tela de movimentações para alterar estoque';
        
        openModal('productModal');
    } catch (err) {
        showToast('❌ Erro ao carregar produto');
    } finally {
        showLoading(false);
    }
}

async function deleteProduct(id) {
    if (!confirm('Tem certeza que deseja excluir este produto?')) return;
    
    showLoading(true);
    try {
        const res = await fetch(`${API_URL}/products/${id}`, { method: 'DELETE' });
        const data = await res.json();
        
        if (data.success) {
            loadProducts();
            loadDashboard();
            showToast('🗑️ Produto excluído!');
        } else {
            showToast('❌ ' + data.error);
        }
    } catch (err) {
        showToast('❌ Erro ao excluir');
    } finally {
        showLoading(false);
    }
}

// Movimentações
async function saveQuickMovement(event) {
    event.preventDefault();
    showLoading(true);
    
    const productId = document.getElementById('quickProduct').value;
    const type = document.querySelector('input[name="quickType"]:checked').value;
    const quantity = parseInt(document.getElementById('quickQty').value);
    const note = document.getElementById('quickNote').value;
    
    if (!productId) {
        showToast('❌ Selecione um produto');
        showLoading(false);
        return;
    }
    
    try {
        const res = await fetch(`${API_URL}/movements`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                productId,
                type,
                quantity,
                reason: type === 'entrada' ? 'compra' : 'venda',
                note
            })
        });
        
        const data = await res.json();
        
        if (data.success) {
            document.getElementById('quickMovementForm').reset();
            loadMovements();
            loadDashboard();
            showToast(`✅ ${type === 'entrada' ? 'Entrada' : 'Saída'} registrada!`);
        } else {
            showToast('❌ ' + data.error);
        }
    } catch (err) {
        showToast('❌ Erro ao registrar movimentação');
    } finally {
        showLoading(false);
    }
}

async function saveMovement(event) {
    event.preventDefault();
    showLoading(true);
    
    const type = document.getElementById('movementType').value;
    const productId = document.getElementById('movementProduct').value;
    const quantity = parseInt(document.getElementById('movementQty').value);
    const reason = document.getElementById('movementReason').value;
    const note = document.getElementById('movementNote').value;
    
    try {
        const res = await fetch(`${API_URL}/movements`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                productId,
                type,
                quantity,
                reason,
                note
            })
        });
        
        const data = await res.json();
        
        if (data.success) {
            closeModal('movementModal');
            loadMovements();
            loadProducts();
            loadDashboard();
            showToast('✅ Movimentação registrada!');
        } else {
            showToast('❌ ' + data.error);
        }
    } catch (err) {
        showToast('❌ Erro ao registrar');
    } finally {
        showLoading(false);
    }
}

// Filtros e Busca
function searchProducts() {
    const term = document.getElementById('productSearch').value.toLowerCase();
    const filtered = products.filter(p => 
        p.name.toLowerCase().includes(term) || 
        p.code.toLowerCase().includes(term)
    );
    renderProductsTable(filtered);
}

function filterProducts() {
    const category = document.getElementById('categoryFilter').value;
    const status = document.getElementById('statusFilter').value;
    
    let filtered = [...products];
    
    if (category) {
        filtered = filtered.filter(p => p.category === category);
    }
    
    if (status) {
        filtered = filtered.filter(p => {
            if (status === 'out_of_stock') return p.quantity === 0;
            if (status === 'low_stock') return p.quantity > 0 && p.quantity <= p.minStock;
            if (status === 'ok') return p.quantity > p.minStock;
        });
    }
    
    renderProductsTable(filtered);
}

// Utilitários
function getStockStatus(product) {
    if (product.quantity === 0) {
        return { label: 'Esgotado', color: '#C62828', bg: '#FFEBEE' };
    }
    if (product.quantity <= product.minStock) {
        return { label: 'Baixo', color: '#F57C00', bg: '#FFF3E0' };
    }
    return { label: 'OK', color: '#2E7D32', bg: '#E8F5E9' };
}

function formatMoney(value) {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    }).format(value || 0);
}

function openModal(id) {
    document.getElementById(id).classList.add('active');
}

function closeModal(id) {
    document.getElementById(id).classList.remove('active');
    // Resetar formulários
    if (id === 'productModal') {
        document.getElementById('productForm').reset();
        document.getElementById('productId').value = '';
        document.getElementById('productModalTitle').textContent = 'Novo Produto';
        document.getElementById('prodQty').disabled = false;
    }
}

function openMovementModal(type) {
    document.getElementById('movementType').value = type;
    document.getElementById('movementModalTitle').textContent = 
        type === 'entrada' ? '📥 Registrar Entrada' : '📤 Registrar Saída';
    openModal('movementModal');
}

function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

function showLoading(show) {
    document.getElementById('loading').classList.toggle('hidden', !show);
}

function logout() {
    localStorage.removeItem('smpinha_token');
    currentUser = null;
    showLoginScreen();
}

function refreshData() {
    loadInitialData();
    showToast('🔄 Dados atualizados!');
}

// Backup e Exportação
async function exportBackup() {
    showLoading(true);
    try {
        const res = await fetch(`${API_URL}/export`);
        const data = await res.json();
        
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `smpinha_backup_${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
        
        showToast('💾 Backup exportado!');
    } catch (err) {
        showToast('❌ Erro ao exportar');
    } finally {
        showLoading(false);
    }
}

function importBackup() {
    document.getElementById('backupFile').click();
}

async function handleBackupImport(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    showLoading(true);
    try {
        const text = await file.text();
        const data = JSON.parse(text);
        
        const res = await fetch(`${API_URL}/import`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        const result = await res.json();
        if (result.success) {
            loadInitialData();
            showToast('✅ Backup restaurado!');
        } else {
            showToast('❌ Erro ao restaurar');
        }
    } catch (err) {
        showToast('❌ Arquivo inválido');
    } finally {
        showLoading(false);
        event.target.value = '';
    }
}

// Integração Mercado Livre (preparado para futuro)
function connectML() {
    // Implementar OAuth do Mercado Livre
    showToast('🌐 Redirecionando para autorização do Mercado Livre...');
    // window.location.href = `https://auth.mercadolivre.com.br/authorization?response_type=code&client_id=SEU_APP_ID&redirect_uri=${window.location.origin}/callback`;
}

function toggleSync() {
    showToast('🔄 Sincronização manual iniciada...');
    // Implementar sincronização com API do ML
}

// Relatórios
async function generateReport() {
    const start = document.getElementById('reportStartDate').value;
    const end = document.getElementById('reportEndDate').value;
    
    if (!start || !end) {
        showToast('❌ Selecione as datas');
        return;
    }
    
    showLoading(true);
    try {
        // Buscar movimentações do período
        const res = await fetch(`${API_URL}/movements?startDate=${start}&endDate=${end}&limit=1000`);
        const { data } = await res.json();
        
        const entradas = data.filter(m => m.type === 'entrada');
        const saidas = data.filter(m => m.type === 'saida');
        
        const totalEntradas = entradas.reduce((sum, m) => sum + m.quantity, 0);
        const totalSaidas = saidas.reduce((sum, m) => sum + m.quantity, 0);
        const valorEntradas = entradas.reduce((sum, m) => sum + (m.totalValue || 0), 0);
        const valorSaidas = saidas.reduce((sum, m) => sum + (m.totalValue || 0), 0);
        
        document.getElementById('reportResults').innerHTML = `
            <div class="report-summary">
                <div class="report-item">
                    <span>Total de Entradas</span>
                    <strong>${totalEntradas} unidades</strong>
                    <small>${formatMoney(valorEntradas)}</small>
                </div>
                <div class="report-item">
                    <span>Total de Saídas</span>
                    <strong>${totalSaidas} unidades</strong>
                    <small>${formatMoney(valorSaidas)}</small>
                </div>
                <div class="report-item">
                    <span>Lucro Estimado</span>
                    <strong style="color: ${valorSaidas > valorEntradas ? 'var(--success)' : 'var(--danger)'}">
                        ${formatMoney(valorSaidas - valorEntradas)}
                    </strong>
                </div>
            </div>
        `;
        
    } catch (err) {
        showToast('❌ Erro ao gerar relatório');
    } finally {
        showLoading(false);
    }
}

// Fechar modais ao clicar fora
window.onclick = function(event) {
    if (event.target.classList.contains('modal')) {
        event.target.classList.remove('active');
    }
}