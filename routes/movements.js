// routes/movements.js
const express = require('express');
const router = express.Router();
const Movement = require('../models/Movement');
const Product = require('../models/Product');

// GET /api/movements - Listar movimentações
router.get('/', async (req, res) => {
  try {
    const { 
      product, 
      type, 
      reason,
      startDate,
      endDate,
      page = 1,
      limit = 50
    } = req.query;
    
    let query = {};
    
    if (product) query.product = product;
    if (type) query.type = type;
    if (reason) query.reason = reason;
    
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }
    
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const [movements, total] = await Promise.all([
      Movement.find(query)
        .sort('-createdAt')
        .skip(skip)
        .limit(parseInt(limit))
        .populate('product', 'name code')
        .lean(),
      Movement.countDocuments(query)
    ]);
    
    res.json({
      success: true,
      data: movements,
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

// POST /api/movements - Criar movimentação (entrada/saída)
router.post('/', async (req, res) => {
  try {
    const { productId, type, quantity, reason, note, unitCost } = req.body;
    
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ success: false, error: 'Produto não encontrado' });
    }
    
    const previousStock = product.quantity;
    let newStock;
    
    if (type === 'entrada') {
      newStock = previousStock + quantity;
    } else if (type === 'saida') {
      if (previousStock < quantity) {
        return res.status(400).json({ 
          success: false, 
          error: 'Quantidade insuficiente em estoque',
          available: previousStock
        });
      }
      newStock = previousStock - quantity;
    } else {
      return res.status(400).json({ success: false, error: 'Tipo inválido' });
    }
    
    // Atualizar produto
    product.quantity = newStock;
    await product.save();
    
    // Criar movimentação
    const cost = unitCost || product.cost;
    const movement = await Movement.create({
      product: product._id,
      productName: product.name,
      productCode: product.code,
      type,
      quantity,
      previousStock,
      newStock,
      reason: reason || 'outro',
      note,
      unitCost: cost,
      totalValue: quantity * cost
    });
    
    res.status(201).json({ 
      success: true, 
      data: {
        movement,
        product: {
          id: product._id,
          name: product.name,
          quantity: product.quantity
        }
      }
    });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// GET /api/movements/stats - Estatísticas
router.get('/stats/overview', async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 30;
    const stats = await Movement.getStats(days);
    
    // Calcular totais
    const totals = {
      entradas: 0,
      saidas: 0,
      ajustes: 0,
      valorEntradas: 0,
      valorSaidas: 0
    };
    
    stats.forEach(s => {
      if (s._id === 'entrada') {
        totals.entradas = s.total;
        totals.valorEntradas = s.value;
      } else if (s._id === 'saida') {
        totals.saidas = s.total;
        totals.valorSaidas = s.value;
      } else if (s._id === 'ajuste') {
        totals.ajustes = s.total;
      }
    });
    
    res.json({
      success: true,
      data: {
        period: `${days} dias`,
        stats,
        totals
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;