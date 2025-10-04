// screens/Cart.js
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Image,
} from "react-native";
import { useCart } from "../context/CartContext";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "../lib/supabaseClient";

export default function Cart() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { cart, removeFromCart, updateQuantity, toggleSelect, selectAll, totalPrice } = useCart();

  const [allSelected, setAllSelected] = useState(false);
  const [productStocks, setProductStocks] = useState({}); // { product_id: stock }

  // Track Select All state
  useEffect(() => {
    setAllSelected(cart.length > 0 && cart.every((item) => item.selected));
  }, [cart]);

  const handleSelectAllToggle = () => {
    selectAll(!allSelected);
    setAllSelected(!allSelected);
  };

  // Fetch real-time stock for products in cart
  useEffect(() => {
    const fetchStocks = async () => {
      const productIds = cart.map((item) => item.product_id);
      if (productIds.length === 0) return;

      const { data, error } = await supabase
        .from("products")
        .select("id, stock")
        .in("id", productIds);

      if (!error && data) {
        const stocks = {};
        data.forEach((p) => (stocks[p.id] = p.stock));
        setProductStocks(stocks);
      }
    };

    fetchStocks();
  }, [cart]);

  const renderItem = ({ item }) => {
    const maxStock = productStocks[item.product_id] ?? 0;

    return (
      <View style={styles.itemContainer}>
        {/* Checkbox */}
        <TouchableOpacity onPress={() => toggleSelect(item.id)}>
          <Text style={{ fontSize: 20 }}>{item.selected ? "☑️" : "⬜️"}</Text>
        </TouchableOpacity>

        {/* Product Image */}
        <Image source={{ uri: item.image_url }} style={styles.itemImage} />

        {/* Product Info */}
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
          <Text>₱{item.price}</Text>

          {/* Quantity Selector */}
          <View style={styles.quantityContainer}>
            <TouchableOpacity
              style={styles.qtyButton}
              onPress={() =>
                updateQuantity(item.id, Math.max(1, item.quantity - 1))
              }
            >
              <Text>-</Text>
            </TouchableOpacity>

            <Text style={styles.qtyText}>{item.quantity}</Text>

            <TouchableOpacity
              style={[
                styles.qtyButton,
                item.quantity >= maxStock && { backgroundColor: "#eee" },
              ]}
              onPress={() =>
                item.quantity < maxStock
                  ? updateQuantity(item.id, item.quantity + 1)
                  : Alert.alert("Stock Limit", "Cannot exceed available stock")
              }
              disabled={item.quantity >= maxStock}
            >
              <Text>+</Text>
            </TouchableOpacity>
          </View>

          {/* Stock Warning */}
          {item.quantity >= maxStock && (
            <Text style={{ color: "red", fontSize: 12 }}>Max stock reached</Text>
          )}
        </View>

        {/* Remove with Trash Icon */}
        <TouchableOpacity onPress={() => removeFromCart(item.id)}>
          <Ionicons name="trash" size={22} color="red" />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#e8f5e9' }}>
      {/* Header with Back Button */}
      <View style={[styles.header,]}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={{ position: 'absolute', left: 15 }}
        >
          <Ionicons name="arrow-back" size={24} color="black" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>🛒 My Cart</Text>
      </View>

      {/* Cart Items */}
      <View style={{ flex: 1, padding: 15 }}>
        <TouchableOpacity onPress={handleSelectAllToggle} style={{ marginBottom: 10 }}>
          <Text style={{ fontWeight: "bold" }}>
            {allSelected ? "Unselect All" : "Select All"}
          </Text>
        </TouchableOpacity>

        <FlatList
          data={cart}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: 100 }} // leave space for footer
          ListEmptyComponent={
            <Text style={{ textAlign: "center", marginTop: 20 }}>Your cart is empty.</Text>
          }
        />
      </View>

      {/* Footer */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 15 }]}>
        <Text style={styles.total}>Total: ₱{totalPrice().toFixed(2)}</Text>
        <TouchableOpacity
          style={styles.checkoutButton}
          onPress={() => {
            const selectedItems = cart.filter((item) => item.selected);
            if (selectedItems.length === 0) {
              Alert.alert("No items selected", "Please select at least one product.");
              return;
            }
            navigation.navigate("Checkout", {
              items: selectedItems,
              subtotal: totalPrice(),
            });
          }}
        >
          <Text style={{ color: "#fff" }}>Checkout</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { padding: 15, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 20, fontWeight: "bold", color: "#388e3c" },

  itemContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f9f9f9",
    padding: 10,
    marginBottom: 10,
    borderRadius: 10,
  },
  itemImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginHorizontal: 10,
    backgroundColor: "#eee",
  },
  itemName: { fontWeight: "bold", fontSize: 16 },
  quantityContainer: { flexDirection: "row", alignItems: "center", marginTop: 5 },
  qtyButton: { padding: 5, borderWidth: 1, borderRadius: 5, marginHorizontal: 5 },
  qtyText: { minWidth: 20, textAlign: "center" },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    padding: 15,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderColor: "#ccc",
  },
  total: { fontSize: 18, fontWeight: "bold" },
  checkoutButton: { backgroundColor: "#388e3c", padding: 15, borderRadius: 10 },
});
