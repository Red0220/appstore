import React from 'react'
import { useGetUserOrdersQuery } from '../../redux/Api/order.slice'
import { useSelector } from 'react-redux';

const Orders = () => {
  const {data: orders, isLoading, isError, refetch} = useGetUserOrdersQuery();
   const  user = useSelector((state) => state.user?.currentUser);
   console.log('currentUser', user);
   console.log('orders in Orders page', orders);
  return (
    <div>Orders</div>
  )
}

export default Orders