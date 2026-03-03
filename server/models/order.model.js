import mongoose from "mongoose";

const orderSchema = new mongoose.Schema({
    checkoutId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    user:{
        type : mongoose.Schema.Types.ObjectId,
        ref : 'User',
        required: true
    },
    orderItems: [
        {
            name: { type: String, required: true },
            image: { type: String, required: true },
            quantity: { type: Number, required: true },
            price: { type: Number, required: true },
            discount: { type: Number, default: 0},
            product: {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'Product',
                required: true
            }
        }
    ],
    shippingAddress: {
        fullName: { type: String, required: true },
        address: { type: String, required: true },
        addressLine2: { type: String },
        city: { type: String, required: true },
        postalCode: { type: String, required: true },
        country: { type: String, required: true },
        phone: { type: String, required: true }
    },
    paymentMethod: {
        type: String,
        required: true
    },
    payment: {
      provider: String,
      paypalOrderId: String,
      paypalCaptureId: String,
      status: String,
      paidAt: Date,
      payerEmail: String
    },
    itemsPrice: Number,
    taxPrice: Number,
    shippingPrice: Number,
    totalPrice: Number,
    status: {
             type: String,
             enum: ['CREATED', 'PAYMENT_PENDING', 'PAID', 'EXPIRED', 'CANCELLED' ],
             default: 'CREATED',
             index: true
             },
    isPaid: { type: Boolean, default: false },
    paidAt: { type: Date },
    isDelivered: { type: Boolean, default: false },
    deliveredAt: { type: Date },
    isCheckoutClosed: { type: Boolean, default: false },
    expireAt: Date,
    
}, {
    timestamps: true
})
const Order = mongoose.model('Order', orderSchema);
export default Order;