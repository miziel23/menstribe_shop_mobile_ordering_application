// screens/Checkout.js
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Image,
  Alert,
  SafeAreaView,
  Linking,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../lib/supabaseClient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import GCashLogo from "../assets/gcash.png";
import { useCart } from "../context/CartContext";

export default function Checkout({ route, navigation }) {
  const { items = [], subtotal = 0 } = route.params || {};
  const [addresses, setAddresses] = useState([]);
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("GCash");
  const [shippingFee] = useState(50);
  const [products, setProducts] = useState(items);

  const total = subtotal + shippingFee;
  const insets = useSafeAreaInsets();
  const { clearCart } = useCart();

  // Handle deep link from GCash payment
  useEffect(() => {
    const handleDeepLink = async ({ url }) => {
      if (!url) return;

      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return;

      if (url.includes("payment-success")) {
        try {
          // Update last pending payment order to "Paid"
          const { data: pendingOrders, error } = await supabase
            .from("orders")
            .select("*")
            .eq("user_id", session.user.id)
            .eq("status", "Pending Payment")
            .order("created_at", { ascending: false })
            .limit(1);

          if (error) throw error;

          if (pendingOrders.length > 0) {
            const orderId = pendingOrders[0].id;
            await supabase
              .from("orders")
              .update({ status: "Paid" })
              .eq("id", orderId);
            console.log("Order updated to Paid:", orderId);
          }

          Alert.alert("Payment Successful", "Thank you for your order!");
          navigation.reset({ index: 0, routes: [{ name: "Orders" }] });
        } catch (err) {
          console.error("Failed to update order after payment:", err);
        }
      }

      if (url.includes("payment-failed")) {
        Alert.alert("Payment Failed", "Your payment could not be processed.");
      }
    };

    // Check if app was opened from a deep link
    Linking.getInitialURL().then((url) => {
      if (url) handleDeepLink({ url });
    });

    const subscription = Linking.addEventListener("url", handleDeepLink);
    return () => subscription.remove();
  }, [navigation]);

  // Fetch addresses
  useEffect(() => {
    const fetchAddresses = async () => {
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) throw authError || new Error("No user logged in");

        const { data, error } = await supabase
          .from("addresses")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });

        if (error) throw error;

        setAddresses(data);
        const defaultAddr = data.find((a) => a.is_default);
        setSelectedAddress(defaultAddr || data[0] || null);
      } catch (error) {
        console.error("Failed to fetch addresses:", error.message);
      }
    };
    fetchAddresses();
  }, []);

  // Fetch products
  useEffect(() => {
    const fetchProducts = async () => {
      const ids = items.map((i) => i.product_id);
      if (ids.length === 0) return;

      const { data, error } = await supabase
        .from("products")
        .select("id, name, price, image_url, stock")
        .in("id", ids);

      if (error) {
        console.error(error);
        return;
      }

      const merged = data.map((p) => {
        const cartItem = items.find((i) => i.product_id === p.id);
        return { ...p, quantity: cartItem?.quantity || 1 };
      });

      setProducts(merged);
    };
    fetchProducts();
  }, []);

  const handleChangeAddress = () => {
    navigation.navigate("AddressBook", {
      onSelectAddress: (address) => setSelectedAddress(address),
    });
  };

  // Place order securely + GCash
  const handlePlaceOrder = async () => {
    if (!selectedAddress) {
      Alert.alert("Missing Address", "Please select a delivery address.");
      return;
    }

    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw authError || new Error("Not logged in");

      if (!user.email) {
        Alert.alert("Error", "User email is missing. Cannot create payment.");
        return;
      }

      if (!total || total <= 0) {
        Alert.alert("Error", "Total amount is invalid.");
        return;
      }

      console.log("Placing order for user:", user.id, "Total:", total);

      // Save order in Supabase
      const { data, error } = await supabase
        .from("orders")
        .insert([{
          user_id: user.id,
          items: products.map((p) => ({
            id: p.id,
            name: p.name,
            price: p.price,
            quantity: p.quantity,
          })),
          subtotal,
          shipping_fee: shippingFee,
          total,
          payment_method: paymentMethod,
          address: {
            full_name: selectedAddress.Recipient_name,
            phone: selectedAddress.phone,
            street: selectedAddress.street,
            city: selectedAddress.city,
            province: selectedAddress.province,
            postal_code: selectedAddress.postal_code,
          },
          status: paymentMethod === "GCash" ? "Pending Payment" : "Pending",
          created_at: new Date().toISOString(),
        }])
        .select()
        .single();

      if (error) throw error;

      console.log("Order saved:", data);

      await clearCart();

      if (paymentMethod === "GCash") {
        // Use user's JWT token
        const session = await supabase.auth.getSession();
        const token = session.data?.session?.access_token;
        if (!token) throw new Error("User session invalid or expired");

        const response = await fetch(
          "https://tatzpaxvkrirraxjyrhh.supabase.co/functions/v1/create-invoice",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${token}`,
            },
            body: JSON.stringify({
              amount: total,
              customerEmail: user.email,
              success_redirect_url: "https://tatzpaxvkrirraxjyrhh.supabase.co/functions/v1/payment-success",
              failure_redirect_url: "https://tatzpaxvkrirraxjyrhh.supabase.co/functions/v1/payment-failed",
            }),
          }
        );

        const invoiceData = await response.json();
        console.log("Invoice Data:", invoiceData);

        const invoiceUrl = invoiceData.invoice_url || invoiceData.data?.invoice_url;
        if (invoiceUrl) {
          Linking.openURL(invoiceUrl);
        } else {
          Alert.alert("Payment Error", "Failed to create invoice. Check console logs.");
        }
      } else {
        navigation.reset({ index: 0, routes: [{ name: "Orders" }] });
      }
    } catch (err) {
      console.error("Order Error:", err.message || err);
      Alert.alert("Error", "Could not place order. Please check console logs.");
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Checkout</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 15, paddingBottom: insets.bottom + 80 }}>
        {/* Delivery Address */}
        <TouchableOpacity style={styles.card} onPress={handleChangeAddress}>
          <Text style={styles.sectionTitle}>Delivery Address</Text>
          {selectedAddress ? (
            <>
              <Text style={styles.text}>{selectedAddress.Recipient_name}</Text>
              <Text style={styles.text}>{selectedAddress.phone}</Text>
              <Text style={styles.text}>
                {selectedAddress.street}, {selectedAddress.city}, {selectedAddress.province}, {selectedAddress.postal_code}
              </Text>
            </>
          ) : (
            <Text style={styles.text}>No address selected</Text>
          )}
          <Text style={styles.link}>Change</Text>
        </TouchableOpacity>

        {/* Order Summary */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Order Summary</Text>
          {products.map((item) => (
            <View key={item.id} style={styles.productRow}>
              <Image source={{ uri: item.image_url }} style={styles.productImage} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.text}>{item.name}</Text>
                <Text style={styles.text}>Qty: {item.quantity}</Text>
              </View>
              <Text style={styles.text}>₱{item.price * item.quantity}</Text>
            </View>
          ))}
        </View>

        {/* Shipping */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Shipping</Text>
          <Text style={styles.text}>Standard Delivery - ₱{shippingFee}</Text>
        </View>

        {/* Payment Method */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Payment Method</Text>
          <TouchableOpacity
            style={[styles.paymentOption, paymentMethod === "GCash" && styles.paymentOptionSelected]}
            onPress={() => setPaymentMethod("GCash")}
          >
            <Image source={GCashLogo} style={styles.gcashLogo} />
            <Text style={styles.paymentText}>GCash</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.paymentOption, paymentMethod === "Cash on Delivery" && styles.paymentOptionSelected]}
            onPress={() => setPaymentMethod("Cash on Delivery")}
          >
            <Ionicons name="cash-outline" size={24} color="#333" />
            <Text style={styles.paymentText}>  Cash on Delivery</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.paymentOption, paymentMethod === "Bank Transfer" && styles.paymentOptionSelected]}
            onPress={() => setPaymentMethod("Bank Transfer")}
          >
            <Ionicons name="card-outline" size={24} color="#333" />
            <Text style={styles.paymentText}>  Bank Transfer</Text>
          </TouchableOpacity>
        </View>

        {/* Summary */}
        <View style={styles.card}>
          <View style={styles.summaryRow}>
            <Text style={styles.text}>Subtotal</Text>
            <Text style={styles.text}>₱{subtotal}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.text}>Shipping Fee</Text>
            <Text style={styles.text}>₱{shippingFee}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.total}>₱{total}</Text>
          </View>
        </View>
      </ScrollView>

      {/* Footer */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 15 }]}>
        <Text style={styles.totalFooter}>₱{total}</Text>
        <TouchableOpacity style={styles.orderBtn} onPress={handlePlaceOrder}>
          <Text style={styles.orderBtnText}>Place Order</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// Styles unchanged
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#f5f5f5" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#fff", paddingVertical: 12, paddingHorizontal: 15, borderBottomWidth: 1, borderColor: "#eee" },
  backBtn: { width: 40, alignItems: "flex-start" },
  headerTitle: { fontSize: 20, fontWeight: "bold", color: "#388e3c", textAlign: "center", flex: 1 },
  card: { backgroundColor: "#fff", padding: 15, marginBottom: 10, borderRadius: 8 },
  sectionTitle: { fontSize: 16, fontWeight: "bold", marginBottom: 8 },
  text: { fontSize: 14, color: "#333" },
  link: { fontSize: 14, color: "#008CBA", marginTop: 5 },
  productRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  productImage: { width: 60, height: 60, borderRadius: 5 },
  paymentOption: { flexDirection: "row", alignItems: "center", paddingVertical: 10, paddingHorizontal: 15, borderWidth: 1, borderColor: "#ccc", borderRadius: 5, marginVertical: 5, backgroundColor: "#fff" },
  paymentOptionSelected: { borderColor: "#388e3c", backgroundColor: "#e8f5e9" },
  gcashLogo: { width: 40, height: 20, resizeMode: "contain", marginRight: 10 },
  paymentText: { fontSize: 14, color: "#333" },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", marginVertical: 4 },
  totalLabel: { fontSize: 15, fontWeight: "bold" },
  total: { fontSize: 15, fontWeight: "bold", color: "#E53935" },
  footer: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: "#fff", padding: 15, borderTopWidth: 1, borderColor: "#eee" },
  totalFooter: { fontSize: 16, fontWeight: "bold", color: "#E53935" },
  orderBtn: { backgroundColor: "#388e3c", paddingVertical: 10, paddingHorizontal: 25, borderRadius: 5 },
  orderBtnText: { color: "#fff", fontSize: 16, fontWeight: "bold", textAlign: "center" },
});
