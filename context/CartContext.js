import React, { createContext, useState, useContext, useEffect } from "react";
import { supabase } from "../lib/supabaseClient";
import { Alert } from "react-native";

const CartContext = createContext();

export const CartProvider = ({ children, user }) => {
  const [cart, setCart] = useState([]);

  const loadCart = async () => {
    if (!user) return setCart([]);
    try {
      const { data, error } = await supabase
        .from("cart")
        .select("*")
        .eq("user_id", user.id);
      if (error) throw error;
      setCart(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error loading cart:", err.message || err);
    }
  };

  const addToCart = async (product) => {
    if (!user || !product?.id) return;
    const exists = cart.find((item) => item.product_id === product.id);

    if (exists) {
      setCart(cart.map(item =>
        item.product_id === product.id
          ? { ...item, quantity: item.quantity + (product.quantity || 1) }
          : item
      ));
    } else {
      setCart([
        ...cart,
        {
          id: Date.now(),
          product_id: product.id,
          name: product.name || "",
          price: product.price || 0,
          quantity: product.quantity || 1,
          selected: true,
          image_url: product.image_url || null,
        },
      ]);
    }

    try {
      if (exists) {
        const newQuantity = exists.quantity + (product.quantity || 1);
        const { error } = await supabase
          .from("cart")
          .update({ quantity: newQuantity })
          .eq("id", exists.id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from("cart")
          .insert([{
            user_id: user.id,
            product_id: product.id,
            name: product.name || "",
            price: product.price || 0,
            quantity: product.quantity || 1,
            selected: true,
            image_url: product.image_url || null,
          }])
          .select();
        if (error) throw error;

        setCart((prev) =>
          prev.map((c) =>
            c.id === product.id ? { ...c, id: data[0].id } : c
          )
        );
      }
    } catch (err) {
      Alert.alert("Error", String(err.message || err));
    }
  };

  const removeFromCart = async (id) => {
    setCart(cart.filter((item) => item.id !== id));
    try {
      const { error } = await supabase.from("cart").delete().eq("id", id);
      if (error) throw error;
    } catch (err) {
      Alert.alert("Error", String(err.message || err));
    }
  };

  const updateQuantity = async (id, quantity) => {
    if (!id || quantity < 1) return;
    setCart(cart.map((item) => (item.id === id ? { ...item, quantity } : item)));
    try {
      const { error } = await supabase.from("cart").update({ quantity }).eq("id", id);
      if (error) throw error;
    } catch (err) {
      Alert.alert("Error", String(err.message || err));
    }
  };

  const toggleSelect = async (id) => {
    const item = cart.find((c) => c.id === id);
    if (!item) return;
    setCart(cart.map((c) => (c.id === id ? { ...c, selected: !c.selected } : c)));
    try {
      const { error } = await supabase
        .from("cart")
        .update({ selected: !item.selected })
        .eq("id", id);
      if (error) throw error;
    } catch (err) {
      Alert.alert("Error", String(err.message || err));
    }
  };

  const selectAll = async (value) => {
    setCart(cart.map((c) => ({ ...c, selected: value })));
    try {
      const { error } = await supabase
        .from("cart")
        .update({ selected: value })
        .eq("user_id", user.id);
      if (error) throw error;
    } catch (err) {
      Alert.alert("Error", String(err.message || err));
    }
  };

  const clearCart = async () => {
    setCart([]);
    if (!user) return;
    try {
      const { error } = await supabase.from("cart").delete().eq("user_id", user.id);
      if (error) throw error;
    } catch (err) {
      Alert.alert("Error clearing cart", String(err.message || err));
    }
  };

  const totalPrice = () =>
    cart.reduce(
      (sum, item) =>
        sum + (item.selected && item.price ? item.price * item.quantity : 0),
      0
    );

  useEffect(() => { loadCart(); }, [user]);

  return (
    <CartContext.Provider value={{
      cart, addToCart, removeFromCart, updateQuantity,
      toggleSelect, selectAll, clearCart, totalPrice, loadCart
    }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
