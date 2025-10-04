import React, { createContext, useState, useEffect } from "react";
import { supabase } from "../lib/supabaseClient";

export const OrdersContext = createContext();

export const OrdersProvider = ({ children }) => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setOrders(data || []);
    } catch (err) {
      console.log("Error fetching orders:", err);
    } finally {
      setLoading(false);
    }
  };

  const cancelOrder = async (orderId) => {
    try {
      const { error } = await supabase
        .from("orders")
        .update({ status: "Cancelled" })
        .eq("id", orderId);
      if (error) throw error;

      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: "Cancelled" } : o))
      );
    } catch (err) {
      console.log("Cancel order failed:", err);
    }
  };

  const getOrdersByStatus = (status) => orders.filter((o) => o.status === status);

  useEffect(() => { fetchOrders(); }, []);

  return (
    <OrdersContext.Provider value={{
      orders, loading, fetchOrders, cancelOrder, getOrdersByStatus
    }}>
      {children}
    </OrdersContext.Provider>
  );
};
