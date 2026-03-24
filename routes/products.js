// routes/products.js
const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const Movement = require('../models/Movement');

// GET /api/products - Listar todos
router.get('/', async (req, res) => {
  try {
    const { 
      search, 
      category, 
      status, 
      lowStock,
      page = 1, 
      limit = 50,
      sort = '-createdAt'
    } = req.query;
    
    let query = { isActive: true };
    
    // Filtro de busca
    if (search) {
      query.$text = { $search: search };
    }
    
    if (category) {
      query.category = category;
    }
    
    // Filtro de status de estoque
    if (status === 'out_of_stock') query.quantity = 0;
    if (status === 'low_stock') query.$expr = { $lte: ['$quantity', '$minStock'] };
    if (lowStock === 'true') query.$expr = { $lte: ['$quantity', '$minStock'] };
    
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const [products, total] = await Promise.all([
      Product.find(query)
        .sort(sort)
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      Product.countDocuments(query)
    ]);
    
    res.json({
      success: true,
      data: products,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/products/:id - Buscar um
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).lean();
    if (!product) {
      return res.status(404).json({ success: false, error: 'Produto não encontrado' });
    }
    
    // Buscar últimas movimentações
    const movements = await Movement.find({ product: req.params.id })
      .sort('-createdAt')
      .limit(10)
      .lean();
    
    res.json({
      success: true,
      data: { ...product, recentMovements: movements }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/products - Criar
router.post('/', async (req, res) => {
  try {
    const product = await Product.create(req.body);
    
    // Registrar movimentação inicial se quantidade > 0
    if (product.quantity > 0) {
      await Movement.create({
        product: product._id,
        productName: product.name,
        productCode: product.code,
        type: 'entrada',
        quantity: product.quantity,
        previousStock: 0,
        newStock: product.quantity,
        reason: 'compra',
        note: 'Cadastro inicial do produto',
        totalValue: product.quantity * product.cost
      });
    }
    
    res.status(201).json({ success: true, data: product });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ success: false, error: 'Código do produto já existe' });
    }
    res.status(400).json({ success: false, error: err.message });
  }
});

// PUT /api/products/:id - Atualizar
router.put('/:id', async (req, res) => {
  try {
    const oldProduct = await Product.findById(req.params.id);
    if (!oldProduct) {
      return res.status(404).json({ success: false, error: 'Produto não encontrado' });
    }
    
    // Se quantidade mudou, registrar ajuste
    const newQty = req.body.quantity;
    if (newQty !== undefined && newQty !== oldProduct.quantity) {
      const diff = newQty - oldProduct.quantity;
      await Movement.create({
        product: oldProduct._id,
        productName: oldProduct.name,
        productCode: oldProduct.code,
        type: diff > 0 ? 'ajuste' : 'ajuste',
        quantity: Math.abs(diff),
        previousStock: oldProduct.quantity,
        newStock: newQty,
        reason: 'ajuste',
        note: `Ajuste manual de estoque (sistema antigo: ${oldProduct.quantity}, novo: ${newQty})`
      });
    }
    
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    
    res.json({ success: true, data: product });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// DELETE /api/products/:id - Remover (soft delete)
router.delete('/:id', async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    
    if (!product) {
      return res.status(404).json({ success: false, error: 'Produto não encontrado' });
    }
    
    res.json({ success: true, message: 'Produto removido com sucesso' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/products/categories/list - Listar categorias
router.get('/categories/list', async (req, res) => {
  try {
    const categories = await Product.distinct('category', { isActive: true });
    res.json({ success: true, data: categories });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/products/:id/adjust - Ajustar estoque
router.post('/:id/adjust', async (req, res) => {
  try {
    const { quantity, reason, note } = req.body;
    const product = await Product.findById(req.params.id);
    
    if (!product) {
      return res.status(404).json({ success: false, error: 'Produto não encontrado' });
    }
    
    const previousStock = product.quantity;
    const newStock = previousStock + quantity;
    
    if (newStock < 0) {
      return res.status(400).json({ success: false, error: 'Estoque não pode ficar negativo' });
    }
    
    product.quantity = newStock;
    await product.save();
    
    await Movement.create({
      product: product._id,
      productName: product.name,
      productCode: product.code,
      type: quantity > 0 ? 'entrada' : 'saida',
      quantity: Math.abs(quantity),
      previousStock,
      newStock,
      reason: reason || 'ajuste',
      note: note || 'Ajuste de estoque',
      totalValue: Math.abs(quantity) * product.cost
    });
    
    res.json({ success: true, data: product });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

module.exports = router;