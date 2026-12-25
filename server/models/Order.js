const mongoose = require('mongoose');

const OrderSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  customerName: { type: String, required: true },
  customerEmail: { type: String, required: true },
  customerPhone: { type: String },
  paymentMethod: { type: String },
  paymentStatus: { type: String },
  stripePaymentId: { type: String },
  stripePaymentIntentId: { type: String },
  stripeGatewayStatus: { type: String },
  refundStatus: { type: String, default: 'None' },
  refundId: { type: String },
  refundAmount: { type: Number },
  refundedAt: { type: Date },
  refundError: { type: String },
  discountCode: { type: String },
  date: { type: Date, default: Date.now },
  items: [
    {
      productId: { type: String },
      productName: { type: String },
      weight: { type: String },
      grind: { type: String },
      quantity: { type: Number },
      price: { type: Number }
    }
  ],
  subtotal: { type: Number },
  discount: { type: Number },
  shipping: { type: Number },
  total: { type: Number },
  status: { type: String, default: 'Processing' },
  cancellationReason: { type: String },
  cancelledAt: { type: Date },
  cancelledBy: { type: String },
  inventoryRestored: { type: Boolean, default: false },
  confirmationEmailSent: { type: Boolean, default: false },
  trackingSteps: [
    {
      step: { type: String },
      date: { type: String },
      completed: { type: Boolean, default: false }
    }
  ],
  shippingAddress: {
    address: { type: String },
    city: { type: String },
    state: { type: String },
    zip: { type: String }
  }
}, { timestamps: true });

// Enforce uniqueness only on non-empty Stripe session IDs so COD orders never collide
OrderSchema.index(
  { stripePaymentId: 1 },
  {
    name: 'uniq_stripe_session_id',
    unique: true,
    partialFilterExpression: { stripePaymentId: { $type: 'string' } }
  }
);

module.exports = mongoose.model('Order', OrderSchema);
