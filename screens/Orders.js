// screens/Orders.js
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Image,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../lib/supabaseClient";

const ORDER_TABS = [
  { key: "Pending", icon: "time-outline" },
  { key: "To Ship", icon: "cube-outline" },
  { key: "To Receive", icon: "car-outline" },
  { key: "To Review", icon: "star-outline" },
  { key: "Return/Refund", icon: "refresh-outline" },
  { key: "Cancelled", icon: "close-circle-outline" },
];

export default function Orders({ navigation }) {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState("Pending");
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef();

  useEffect(() => {
    fetchOrders();
  }, [activeTab]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !user) throw authError || new Error("Not logged in");

      let { data: ordersData, error: ordersError } = await supabase
        .from("orders")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (ordersError) throw ordersError;

      // Filter by tab
      if (activeTab !== "All") {
        ordersData = ordersData.filter((o) => o.status === activeTab);
      }

      // Collect product IDs from order items (JSONB field)
      const productIds = [
        ...new Set(
          ordersData.flatMap((order) =>
            Array.isArray(order.items)
              ? order.items.map((item) => item.id).filter(Boolean)
              : []
          )
        ),
      ];

      // Fetch product details
      let productsMap = {};
      if (productIds.length > 0) {
        const { data: productsData, error: productsError } = await supabase
          .from("products")
          .select("id, name, price, image_url")
          .in("id", productIds);

        if (productsError) console.error(productsError);

        productsData?.forEach((p) => {
          productsMap[p.id] = {
            ...p,
            image_url: p.image_url || "https://via.placeholder.com/48",
          };
        });
      }

      // Attach product details to orders
      const ordersWithProducts = ordersData.map((order) => {
        const itemsWithDetails = Array.isArray(order.items)
          ? order.items.map((item) => {
              if (!item.id || !productsMap[item.id]) {
                return {
                  ...item,
                  name: item.name || "Unknown Product",
                  price: item.price || 0,
                  image_url: "https://via.placeholder.com/48",
                };
              }
              return {
                ...item,
                ...productsMap[item.id],
                quantity: item.quantity || 1,
              };
            })
          : [];

        return { ...order, items: itemsWithDetails };
      });

      setOrders(ordersWithProducts);
    } catch (err) {
      console.error("Error fetching orders:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const filteredOrders = orders.filter((o) => o.status === activeTab);

  const renderOrder = ({ item }) => (
    <View style={styles.orderCard}>
      <View style={styles.shopHeader}>
        <Ionicons name="storefront-outline" size={18} color="#388e3c" />
        <Text style={styles.shopName}>{item.shop_name || "Menstribe"}</Text>
        <TouchableOpacity
          onPress={() => navigation.navigate("OrderDetails", { order: item })}
          style={{ marginLeft: "auto" }}
        >
          <Text style={styles.detailsLink}>See Details &gt;</Text>
        </TouchableOpacity>
      </View>

      {item.items.map((prod, idx) => (
        <View key={idx} style={styles.productRow}>
          <Image source={{ uri: prod.image_url }} style={styles.productImage} />
          <View style={{ flex: 1, marginLeft: 8 }}>
            <Text style={styles.productName} numberOfLines={1}>
              {prod.name}
            </Text>
            <Text style={styles.qty}>Qty: {prod.quantity}</Text>
          </View>
          <Text style={styles.price}>₱{prod.price * prod.quantity}</Text>
        </View>
      ))}

      <View style={styles.footerRow}>
        <Text style={styles.totalLabel}>Total:</Text>
        <Text style={styles.totalPrice}>₱{item.total}</Text>
      </View>
      <Text style={styles.status}>{item.status}</Text>
    </View>
  );

  const handleTabPress = (tabKey, index) => {
    setActiveTab(tabKey);
    scrollRef.current?.scrollTo({
      x: index * 100 - 100,
      animated: true,
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.navigate("Homepage")}
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={22} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Orders</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Scrollable Tabs */}
      <View style={{ height: 42, backgroundColor: "#fff" }}>
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ alignItems: "center", paddingHorizontal: 6 }}
        >
          {ORDER_TABS.map((tab, idx) => (
            <TouchableOpacity
              key={tab.key}
              style={{
                paddingHorizontal: 10,
                height: 40,
                justifyContent: "center",
              }}
              onPress={() => handleTabPress(tab.key, idx)}
            >
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Ionicons
                  name={tab.icon}
                  size={16}
                  color={activeTab === tab.key ? "#388e3c" : "#666"}
                  style={{ marginRight: 4 }}
                />
                <Text
                  style={{
                    fontSize: 13,
                    color: activeTab === tab.key ? "#388e3c" : "#666",
                    fontWeight: activeTab === tab.key ? "bold" : "normal",
                  }}
                >
                  {tab.key}
                </Text>
              </View>
              {activeTab === tab.key && (
                <View
                  style={{
                    marginTop: 2,
                    height: 2,
                    backgroundColor: "#388e3c",
                    borderRadius: 1,
                  }}
                />
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Orders Section */}
      {loading ? (
        <ActivityIndicator
          size="large"
          color="#388e3c"
          style={{ marginTop: 20 }}
        />
      ) : filteredOrders.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No orders in {activeTab}</Text>
        </View>
      ) : (
        <FlatList
          data={filteredOrders}
          keyExtractor={(item) => item.id}
          renderItem={renderOrder}
          contentContainerStyle={{
            paddingHorizontal: 8,
            paddingBottom: 80,
            paddingTop: 10,
          }}
        />
      )}

      {/* Bottom Navigation */}
      <View style={[styles.bottomNav, { paddingBottom: insets.bottom + 5 }]}>
        <TouchableOpacity
          style={styles.navButton}
          onPress={() => navigation.navigate("Homepage")}
        >
          <Ionicons name="home" size={20} color="#388e3c" />
          <Text style={styles.navButtonText}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.navButton}
          onPress={() => navigation.navigate("Orders")}
        >
          <Ionicons name="list" size={20} color="#388e3c" />
          <Text style={styles.navButtonText}>My Order</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.navButton}
          onPress={() => navigation.navigate("Favorite")}
        >
          <Ionicons name="heart" size={20} color="#388e3c" />
          <Text style={styles.navButtonText}>Favorite</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.navButton}
          onPress={() => navigation.navigate("Profile")}
        >
          <Ionicons name="person" size={20} color="#388e3c" />
          <Text style={styles.navButtonText}>Account</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f9f9f9" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 15,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderColor: "#eee",
  },
  backBtn: { width: 40, justifyContent: "center", alignItems: "flex-start" },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#388e3c",
    textAlign: "center",
    flex: 1,
  },

  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-start",
    paddingTop: 20,
  },
  emptyText: { fontSize: 14, color: "#666" },

  orderCard: {
    backgroundColor: "#fff",
    borderRadius: 6,
    padding: 10,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  shopHeader: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  shopName: { fontSize: 14, fontWeight: "600", marginLeft: 5, color: "#333" },
  detailsLink: { fontSize: 12, color: "#388e3c", fontWeight: "500" },

  productRow: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
  productImage: { width: 48, height: 48, borderRadius: 5 },
  productName: { fontSize: 13, fontWeight: "600", color: "#333" },
  qty: { fontSize: 12, color: "#777" },
  price: { fontSize: 13, fontWeight: "600", color: "#333" },

  footerRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
  totalLabel: { fontSize: 13, fontWeight: "600", color: "#444" },
  totalPrice: { fontSize: 14, fontWeight: "bold", color: "#E53935" },
  status: {
    textAlign: "right",
    marginTop: 4,
    fontSize: 12,
    fontWeight: "bold",
    color: "#388e3c",
  },

  bottomNav: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderColor: "#ccc",
    backgroundColor: "#f9f9f9",
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
  navButton: { alignItems: "center" },
  navButtonText: { fontSize: 12, color: "#388e3c", marginTop: 2 },
});
