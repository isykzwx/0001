// models/Movement.js
const mongoose = require('mongoose');

const movementSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  productName: {  // Denormalizado para histórico mesmo se produto for excluído
    type: String,
    required: true
  },
  productCode: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: ['entrada', 'saida', 'ajuste', 'devolucao'],
    required: true
  },
  quantity: {
    type: Number,
    required: true,
    min: 1
  },
  previousStock: {
    type: Number,
    required: true
  },
  newStock: {
    type: Number,
    required: true
  },
  reason: {
    type: String,
    enum: ['venda', 'compra', 'devolucao', 'ajuste', 'perda', 'outro'],
    default: 'outro'
  },
  note: {
    type: String,
    maxlength: 500
  },
  orderId: {  // ID do pedido (para integração com ML)
    type: String
  },
  user: {  // Usuário que fez a movimentação
    type: String,
    default: 'sistema'
  },
  unitCost: {  // Custo na hora da movimentação (para CMV)
    type: Number,
    default: 0
  },
  totalValue: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Index para consultas rápidas
movementSchema.index({ createdAt: -1 });
movementSchema.index({ product: 1, createdAt: -1 });
movementSchema.index({ type: 1 });
movementSchema.index({ reason: 1 });

// Método estático para obter estatísticas
movementSchema.statics.getStats = async function(days = 30) {
  const since = new Date();
  since.setDate(since.getDate() - days);
  
  return this.aggregate([
    {
      $match: {
        createdAt: { $gte: since }
      }
    },
    {
      $group: {
        _id: '$type',
        total: { $sum: '$quantity' },
        count: { $sum: 1 },
        value: { $sum: '$totalValue' }
      }
    }
  ]);
};

module.exports = mongoose.model('Movement', movementSchema);    