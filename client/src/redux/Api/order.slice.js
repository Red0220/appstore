import { apiSlice } from "./apiSlice.js";
import { Orders_url } from  "../baseQueries.js"


export const orderApiSlcie = apiSlice.injectEndpoints({
    endpoints: (builder) => ({
        createOrder: builder.mutation({
            query: (data) => ({
                url: `${Orders_url}`,
                method: 'POST',
                body: data,
            }),
            invalidatesTags:["Orders", "MyOrders"]
        }),
        getOrderById: builder.query({
            query: (orderId) => ({
                url: `${Orders_url}/${orderId}`,
                method: 'GET',

            }),
            invalidatesTags: (result, error, orderId) => [{ type: 'Orders', id: orderId }],
        }),
        getUserOrders: builder.query({
            query: (userId) => `${Orders_url}/${userId}/myorders`,
            invalidatesTags:["MyOrders"]
        }),
        getAllOrders: builder.query({
            query: () => `${Orders_url}/orders`,
            providesTags: ["Orders"]
        }),
        updateOrderToPaid: builder.mutation({
            query: ({orderId, paypalOrderId}) => ({
                url: `${Orders_url}/${orderId}/pay`,
                method: 'POST',
                body: {paypalOrderId},
            }),
            invalidatesTags: (result, error, orderId) => [{ type: 'Orders', id: orderId }],
        }),
        updateOrderToDelivered: builder.mutation({
            query: (orderId) => ({
                url: `${Orders_url}/${orderId}/deliver`,
                method: 'POST',
            }),
            invalidatesTags: (result, error, orderId) => [{ type: 'Orders', id: orderId }],
        })
    })
})

export const {
    useCreateOrderMutation,
    useGetOrderByIdQuery,
    useGetUserOrdersQuery,
    useGetAllOrdersQuery,
    useUpdateOrderToPaidMutation,
    useUpdateOrderToDeliveredMutation
} = orderApiSlcie;