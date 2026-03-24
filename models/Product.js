// models/Product.js
const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Nome do produto é obrigatório'],
    trim: true,
    maxlength: [100, 'Nome não pode ter mais de 100 caracteres']
  },
  code: {
    type: String,
    required: [true, 'Código é obrigatório'],
    unique: true,
    trim: true,
    uppercase: true
  },
  quantity: {
    type: Number,
    required: true,
    min: [0, 'Quantidade não pode ser negativa'],
    default: 0
  },
  price: {
    type: Number,
    required: true,
    min: [0, 'Preço não pode ser negativo'],
    default: 0
  },
  cost: {
    type: Number,
    min: 0,
    default: 0
  },
  minStock: {
    type: Number,
    min: 0,
    default: 5
  },
  category: {
    type: String,
    default: 'Sem categoria',
    trim: true
  },
  description: {
    type: String,
    maxlength: 500
  },
  supplier: {
    type: String,
    trim: true
  },
  mlId: {  // ID do anúncio no Mercado Livre (para integração futura)
    type: String,
    sparse: true
  },
  images: [{
    type: String
  }],
  isActive: {
    type: Boolean,
    default: true
  },
  tags: [{
    type: String
  }]
}, {
  timestamps: true, // createdAt e updatedAt automáticos
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual para valor total em estoque
productSchema.virtual('stockValue').get(function() {
  return this.quantity * this.price;
});

// Virtual para lucro potencial
productSchema.virtual('potentialProfit').get(function() {
  return this.quantity * (this.price - this.cost);
});

// Virtual para status do estoque
productSchema.virtual('status').get(function() {
  if (this.quantity === 0) return 'out_of_stock';
  if (this.quantity <= this.minStock) return 'low_stock';
  return 'ok';
});

// Index para busca rápida
productSchema.index({ name: 'text', code: 'text', category: 'text' });
productSchema.index({ code: 1 });
productSchema.index({ category: 1 });
productSchema.index({ quantity: 1 });

module.exports = mongoose.model('Product', productSchema);