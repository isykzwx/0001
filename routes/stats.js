// routes/stats.js - Estatísticas gerais
const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const Movement = require('../models/Movement');

// GET /api/stats/dashboard
router.get('/dashboard', async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);
    
    const monthAgo = new Date(today);
    monthAgo.setDate(monthAgo.getDate() - 30);
    
    // Executar todas as queries em paralelo
    const [
      totalProducts,
      totalStock,
      stockValue,
      lowStock,
      outOfStock,
      todayMovements,
      weekSales,
      monthSales,
      topProducts,
      categories
    ] = await Promise.all([
      Product.countDocuments({ isActive: true }),
      Product.aggregate([{ $match: { isActive: true } }, { $group: { _id: null, total: { $sum: '$quantity' } } }]),
      Product.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: null, value: { $sum: { $multiply: ['$quantity', '$price'] } } } }
      ]),
      Product.countDocuments({ $expr: { $lte: ['$quantity', '$minStock'] }, quantity: { $gt: 0 }, isActive: true }),
      Product.countDocuments({ quantity: 0, isActive: true }),
      Movement.find({ createdAt: { $gte: today } }).sort('-createdAt'),
      Movement.aggregate([
        { $match: { type: 'saida', createdAt: { $gte: weekAgo } } },
        { $group: { _id: null, total: { $sum: '$quantity' }, value: { $sum: '$totalValue' } } }
      ]),
      Movement.aggregate([
        { $match: { type: 'saida', createdAt: { $gte: monthAgo } } },
        { $group: { _id: null, total: { $sum: '$quantity' }, value: { $sum: '$totalValue' } } }
      ]),
      Movement.aggregate([
        { $match: { type: 'saida', createdAt: { $gte: monthAgo } } },
        { $group: { _id: '$productName', total: { $sum: '$quantity' } } },
        { $sort: { total: -1 } },
        { $limit: 5 }
      ]),
      Product.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: '$category', count: { $sum: 1 }, value: { $sum: { $multiply: ['$quantity', '$price'] } } } },
        { $sort: { count: -1 } }
      ])
    ]);
    
    res.json({
      success: true,
      data: {
        inventory: {
          totalProducts,
          totalStock: totalStock[0]?.total || 0,
          stockValue: stockValue[0]?.value || 0,
          lowStock,
          outOfStock
        },
        sales: {
          today: {
            entradas: todayMovements.filter(m => m.type === 'entrada').reduce((a, b) => a + b.quantity, 0),
            saidas: todayMovements.filter(m => m.type === 'saida').reduce((a, b) => a + b.quantity, 0)
          },
          week: weekSales[0] || { total: 0, value: 0 },
          month: monthSales[0] || { total: 0, value: 0 }
        },
        topProducts,
        categories
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;