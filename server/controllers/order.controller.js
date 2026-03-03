import Order from "../models/order.model.js";
import Product from "../models/product.model.js";
import { errorHandler } from "../middleware/errorHandler.js";
import { calculateTotal } from "../utilities/calculate.total.js";
import mongoose from "mongoose";
import { emitToAdmins, emitToUser } from "../services/socket.services.js";
import { validateOrderItems } from "../utilities/validate.orderItems.js";
import { getAccessToken } from '../utilities/paypal.js'

export const createOrder = async (req, res, next) => {
  // log
  
  const session = await mongoose.startSession();

  try {
    const { orderItems, shippingAddress, paymentMethod, checkoutId } = req.body;

    console.log("Order Items:", checkoutId);

    if(!checkoutId){
      return next(errorHandler(400, "Checkout ID is required"));
    }
    if (orderItems && orderItems.length === 0) {
      return next(errorHandler(400, "No order items"));
    }
    
    session.startTransaction();
    const existingOrder = await Order.findOne({ checkoutId });
    console.log("Existing order found:", existingOrder);
    if (existingOrder) {
      if(existingOrder.isCheckoutClosed){
        return next(errorHandler(400, "This checkout session is already closed."));
      }
      await session.abortTransaction()
      return res.status(200).json(existingOrder);
    }

    const products = await Product.find({
      _id: { $in: orderItems.map((i) => i.id) },
    }).session(session);

    const dbOrderItems = [];

    const productMap = new Map(products.map((p) => [p._id.toString(), p]));

    for (const item of orderItems) {
      const product = await validateOrderItems(item, productMap, session);
      product.stock -= item.quantity;
      await product.save({ session });

      

      dbOrderItems.push({
        product: product._id,
        name: product.title,
        image: product.images[0],
        price: product.price,
        quantity: item.quantity,
      });
    }
    
    const { itemsPrice, taxPrice, totalPrice } = calculateTotal(dbOrderItems);
    const expireAt = new Date();
    expireAt.setMinutes(expireAt.getMinutes() + 30); // Set expiration time to 30 minutes from now

    const order = new Order({
      checkoutId,
      orderItems: dbOrderItems,
      user: req.user.id,
      shippingAddress : {
        ...shippingAddress,
        phone: shippingAddress.phoneNumber
      },
      paymentMethod,
      itemsPrice,
      taxPrice,
      totalPrice,
      isPaid: false,
      isDelivered: false,
      isCheckoutClosed: false,
      expireAt,
    });

    const createdOrder = await order.save({ session });
    await session.commitTransaction();

    //socket.io notifications
    
      emitToAdmins("order:created:v1", {
        orderId: createdOrder._id,
        userId: req.user.id,
        totalPrice: createdOrder.totalPrice,
        createdAt: createdOrder.createdAt,
      });
      emitToUser(req.user._id, "order:created:v1", {
        orderId: createdOrder._id,
        totalPrice: createdOrder.totalPrice,
        itemCount: createdOrder.orderItems.length,
        createdAt: createdOrder.createdAt,
      });
   
    //send response
    res.status(201).json(createdOrder);
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

export const getOrderById = async (req, res, next) => {

  try {

    const order = await Order.findById(req.params.orderId).populate(
      "user",
      "name email",
    );
    if (!order) {
      return next(errorHandler(404, "Order not found"));
    }
  
    const isOwner = order.user.id.toString() === req.user.id.toString();
    const isAdmin = req.user.isAdmin;
    if (!isOwner && !isAdmin) {
      return next(errorHandler(403, "Not authorized to view this order"));
    }
    res.status(200).json(order);
  } catch (error) {
    next(error);
  }
};
/*** ------------------
         Get all orders for logged in user
 *****/
export const getUserOrders = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const orders = await Order.find({ user: userId });
    res.status(200).json(orders);
  } catch (error) {
    next(error);
  }
};
/*** ------------------
 Get all orders - Admin only 
 *****/
export const getAllOrders = async (req, res, next) => {
  try {
    if (!req.user.isAdmin) {
        return next(errorHandler(403, "Not authorized to view all orders"));
    }

    const orders = await Order.find().populate("user", "id name");

    res.status(200).json(orders);
  } catch (error) {
    next(error);
  }
};

export const updateOrderToPaid = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { paypalOrderId } = req.body;

    console.log("Updating order to paid:", orderId, paypalOrderId);

    if(!paypalOrderId){
      return next(errorHandler(400, "PayPal Order ID is required"));
    }
    const order = await Order.findById(orderId);
    
    const isOwner = req.user.id === order.user.toString()
    if(!isOwner) return next(errorHandler(400, 'Can not pay for unauthorized order'));

    if (!order) {
      return next(errorHandler(404, "Order not found"));
    }
    if(order.isPaid || order.status === 'PAID'){
      return errorHandler(400, "Order is already paid");
    }
    if(order.status === 'CANCELLED'){
      return next(errorHandler(400, 'Order was cancelled.'))
    }
    if(order.expireAt && order.expireAt < Date.now()){
      order.status = 'EXPIRED';
      order.isCheckoutClosed = true;
      await order.save();
      return next(errorHandler(400, "Checkout session has expired"));
    }
    if(order.isCheckoutClosed) {
      return next(errorHandler(400, "checkout already closed."));
    }
      
    const accessToken = await getAccessToken();

    const rs = await fetch(`https://api-m.sandbox.paypal.com/v2/checkout/orders/${paypalOrderId}/capture`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
      },
    });
    if (!rs.ok) {
      return next(errorHandler(400, "Failed to capture PayPal order"));
    }
    const data = await res.json();
    const capture = data.purchase_units[0]?.payments?.captures[0];

    if(!capture || capture.status !== 'COMPLETED'){
      return next(errorHandler(400, "Payment not completed"));
    }

    const capturedAmount = Math.round(Number(capture.amount.value) * 100);

    if (capturedAmount !== order.totalPrice) {
      return next(errorHandler(400, "Captured amount does not match order total"));
    }

    order.isPaid = true;
    order.paidAt = Date.now();
    order.isCheckoutClosed = true;
    order.status = 'PAID';
    order.payment = {
      provider: 'PayPal',
      paypalOrderId,
      paypalCaptureId: capture.id,
      status: capture.status,
      paidAt: order.paidAt,
      payerEmail: data.payer.email_address,
    }
    const updatedOrder = await order.save();

    emitToUser(order.user, "order:paid:v1", {
      orderId: updatedOrder._id,
      paidAt: updatedOrder.paidAt,
      totalPrice: updatedOrder.totalPrice,
    });
    emitToAdmins("order:paid:v1", {
      orderId: updatedOrder._id,
      userId: order.user,
      paidAt: updatedOrder.paidAt,
      totalPrice: updatedOrder.totalPrice,
    });

    res.status(200).json(updatedOrder);
  } catch (error) {
    next(error);
  }
};

export const updateOrderToDelivered = async (req, res, next) => {
  try {
    if (!req.user.isAdmin) {
      return next(errorHandler(403, "Not authorized to update order delivery status"));
    }

    const orderId = req.params.id;
    const order = await Order.findById(orderId);
    if (!order) {
      return next(errorHandler(404, "Order not found"));
    }
    order.isDelivered = true;
    order.deliveredAt = Date.now();
    const updatedOrder = await order.save();

    emitToUser(order.user, "order:delivered:v1", {
      orderId: updatedOrder._id,
      deliveredAt: updatedOrder.deliveredAt,
    });
    emitToAdmins("order:delivered:v1", {
      orderId: updatedOrder._id,
      userId: order.user,
      deliveredAt: updatedOrder.deliveredAt,
    });
    res.status(200).json(updatedOrder);
  } catch (error) {
    next(error);
  }
};
