import { PayPalButtons, PayPalScriptProvider} from '@paypal/react-paypal-js'
import { useUpdateOrderToPaidMutation } from '../../redux/Api/order.slice.js'
import { useState } from 'react';
import { formatPrice } from '../../util/formatPrice.js';

 
//

const Order = ({order, onPaid}) => {

  const [updateOrderToPaid, {isLoading}] = useUpdateOrderToPaidMutation();
  const [errorMessage, setErrorMessage] = useState(null);
 
  console.log(`order is ${order}`)

  const totalPrice = Number(order?.totalPrice / 100).toFixed(2);

  const onCreateOrder = (data, actions) => {
    return actions.order.create({
      purchase_units: [
        {
          description: `Order ${order._id}`,
          amount: {
            value: totalPrice ,
          }
        }
      ]
    }).then((orderID) => {
      return orderID;
    }).catch((err) => {
      console.error('Error in createOrder:', err);
      setErrorMessage('An error occurred while creating the order. Please try again.');
    });
  }
  const onApprovePayment = async (data, actions) => {
      console.log(`data is : ${data}`)
      try {
        console.log('Payment approved, updating order to paid:', data); 
        const res = await updateOrderToPaid({
          orderId: order._id,
          paypalOrderId: data.orderID,
        }).unwrap();

        console.log('Order updated to paid:', res);
        if (onPaid) {
          onPaid();
        }
      } catch (error) {
        console.error('Error updating order to paid:', error);
      }
    
  }
  const onError = (err) => {
    console.error('PayPal Checkout onError:', err);
  }

  if(order.isPaid){
    return <div className="text-center font-semibold text-green-600">Order has been paid.</div>
  }
  if(order.isCheckoutClosed){
    return <div className="text-center font-semibold text-red-600">Checkout session is closed.</div>
  }    
  
  return (
    <div className="space-y-4 ">
      <h1 className="text-center font-semibold text-xl">Order</h1>
       <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
        <div className="bg-red-800 h-full w-full">
          {/* order details */}
          { formatPrice(order.totalPrice)}
        </div>
        <div className="">
          <h2 className='text-center text-lg font-semibold '>Payment</h2>

       <PayPalScriptProvider 
       options={
        {
          'client-id': import.meta.env.VITE_PAYPAL_CLIENT_ID,
          currency: 'USD'
        }
       }
       >
        <PayPalButtons
          style={{ layout: 'vertical' }}
          createOrder={onCreateOrder}
          onApprove={onApprovePayment}
          onError={onError}
          />
         </PayPalScriptProvider>

        </div>
       </div>
    </div>
  )
}

export default Order