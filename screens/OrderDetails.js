// screens/OrderDetails.js
import React, { useContext } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { OrdersContext } from "../context/OrdersContext"; // ✅ import OrdersContext

export default function OrderDetails({ route, navigation }) {
  const { order } = route.params;
  const insets = useSafeAreaInsets(); // ✅ safe area
  const { cancelOrder } = useContext(OrdersContext); // ✅ get cancelOrder from context

  // Helper for currency
  const formatPHP = (num) =>
    `₱${Number(num || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;

  const renderItem = ({ item }) => (
    <View style={styles.itemRow}>
      <Image source={{ uri: item.image_url }} style={styles.itemImage} />
      <View style={styles.itemInfo}>
        <Text style={styles.itemName} numberOfLines={2}>
          {item.name}
        </Text>
        <View style={styles.itemMetaRow}>
          <Text style={styles.itemPriceSmall}>{formatPHP(item.price)}</Text>
          <Text style={styles.itemQty}>Qty: {item.quantity}</Text>
        </View>
      </View>
      <View style={styles.itemTotalContainer}>
        <Text style={styles.itemTotal}>{formatPHP(item.price * (item.quantity || 1))}</Text>
      </View>
    </View>
  );

  const onTrack = () => navigation.navigate("Tracking", { orderId: order.id });

  const onCancel = async () => {
    // ✅ cancel the order and update context
    await cancelOrder(order.id);
    // go back to Orders screen
    navigation.goBack();
  };

  const onReview = () => navigation.navigate("Review", { orderId: order.id });

  // Safe address rendering
  const addr = order.address;
  const addressText = addr
    ? [
        addr.full_name,
        addr.phone && `📞 ${addr.phone}`,
        addr.street,
        addr.city && `${addr.city}${addr.province ? ", " + addr.province : ""}`,
        addr.postal_code,
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  const shippingFee = order.shipping_fee ?? 0;
  const discount = order.discount ?? 0;
  const subtotal =
    order.items?.reduce((s, it) => s + (it.price || 0) * (it.quantity || 1), 0) || 0;
  const total = Number(order.total ?? subtotal + shippingFee - discount);

  const statusColor =
    order.status === "Pending"
      ? "#FF9800"
      : order.status === "To Ship" || order.status === "To Receive"
      ? "#1976D2"
      : order.status === "Cancelled"
      ? "#D32F2F"
      : order.status === "To Review"
      ? "#388E3C"
      : "#616161";

  return (
    <SafeAreaView style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Order Details</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        {/* Top summary card */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View>
              <Text style={styles.smallMuted}>Placed</Text>
              <Text style={styles.monoSmall}>{new Date(order.created_at).toLocaleString()}</Text>
            </View>
            <View style={styles.statusChipContainer}>
              <Text style={[styles.statusChip, { backgroundColor: statusColor }]}>{order.status}</Text>
            </View>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Order Total</Text>
            <Text style={styles.totalValue}>{formatPHP(total)}</Text>
          </View>
        </View>

        {/* Shipping address card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Shipping Address</Text>
          </View>
          <View style={styles.addressBlock}>
            {addressText ? (
              <Text style={styles.addressText}>{addressText}</Text>
            ) : (
              <Text style={styles.addressTextMuted}>No shipping address provided</Text>
            )}
          </View>
        </View>

        {/* Items card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Items ({order.items?.length || 0})</Text>
          </View>
          <FlatList
            data={order.items}
            keyExtractor={(it, idx) => `${it.product_id ?? idx}-${idx}`}
            renderItem={renderItem}
            scrollEnabled={false}
            ItemSeparatorComponent={() => <View style={styles.sep} />}
            contentContainerStyle={{ paddingVertical: 6 }}
          />

          {/* Price breakdown */}
          <View style={styles.breakdown}>
            <View style={styles.breakRow}>
              <Text style={styles.breakLabel}>Subtotal</Text>
              <Text style={styles.breakValue}>{formatPHP(subtotal)}</Text>
            </View>
            <View style={styles.breakRow}>
              <Text style={styles.breakLabel}>Shipping</Text>
              <Text style={styles.breakValue}>{formatPHP(shippingFee)}</Text>
            </View>
            {discount > 0 && (
              <View style={styles.breakRow}>
                <Text style={styles.breakLabel}>Discount</Text>
                <Text style={[styles.breakValue, { color: "#D32F2F" }]}>-{formatPHP(discount)}</Text>
              </View>
            )}
            <View style={[styles.breakRow, { marginTop: 8 }]}>
              <Text style={[styles.breakLabel, { fontWeight: "700" }]}>Total</Text>
              <Text style={[styles.breakValue, { fontWeight: "700" }]}>{formatPHP(total)}</Text>
            </View>
          </View>
        </View>

        {/* Seller / Shop info & action buttons */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View>
              <Text style={styles.smallMuted}>Sold by</Text>
              <Text style={styles.sellerName}>{order.shop_name || "Menstribe"}</Text>
            </View>
            <View style={styles.actionsRow}>
              {(order.status === "To Ship" || order.status === "To Receive") && (
                <TouchableOpacity style={styles.actionBtnPrimary} onPress={onTrack}>
                  <Text style={styles.actionBtnTextPrimary}>Track</Text>
                </TouchableOpacity>
              )}
              {order.status === "Pending" && (
                <TouchableOpacity style={styles.actionBtnOutline} onPress={onCancel}>
                  <Text style={styles.actionBtnTextOutline}>Cancel</Text>
                </TouchableOpacity>
              )}
              {order.status === "To Review" && (
                <TouchableOpacity style={styles.actionBtnPrimary} onPress={onReview}>
                  <Text style={styles.actionBtnTextPrimary}>Review</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>

        {/* Order meta */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Order Details</Text>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Order ID</Text>
            <Text style={styles.metaValue}>{order.id}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Payment</Text>
            <Text style={styles.metaValue}>{order.payment_method || " — "}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Status</Text>
            <Text style={styles.metaValue}>{order.status}</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ✅ styles remain unchanged
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F3F5F7" },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 12, backgroundColor: "#fff", borderBottomWidth: 1, borderColor: "#eee" },
  backBtn: { width: 40, justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 20, fontWeight: "700", color: "#388e3c" },
  card: { backgroundColor: "#fff", marginHorizontal: 12, marginTop: 12, borderRadius: 8, padding: 12, shadowColor: "#000", shadowOpacity: 0.03, shadowRadius: 6, elevation: 1 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  smallMuted: { fontSize: 12, color: "#757575" },
  monoSmall: { fontSize: 12, color: "#333", marginTop: 4 },
  statusChipContainer: { alignItems: "flex-end" },
  statusChip: { color: "#fff", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, fontWeight: "700", overflow: "hidden" },
  totalRow: { marginTop: 12, borderTopWidth: 1, borderTopColor: "#f0f0f0", paddingTop: 12 },
  totalLabel: { fontSize: 13, color: "#666" },
  totalValue: { fontSize: 18, fontWeight: "800", color: "#E53935", marginTop: 6 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  cardTitle: { fontSize: 15, fontWeight: "700", color: "#222" },
  addressBlock: { marginTop: 4 },
  addressText: { fontSize: 14, color: "#333", lineHeight: 20 },
  addressTextMuted: { fontSize: 14, color: "#999" },
  itemRow: { flexDirection: "row", alignItems: "center", paddingVertical: 6 },
  itemImage: { width: 64, height: 64, borderRadius: 6, backgroundColor: "#f2f2f2" },
  itemInfo: { flex: 1, marginLeft: 10 },
  itemName: { fontSize: 14, fontWeight: "600", color: "#222" },
  itemMetaRow: { flexDirection: "row", marginTop: 6, alignItems: "center", justifyContent: "space-between" },
  itemPriceSmall: { fontSize: 13, color: "#333" },
  itemQty: { fontSize: 13, color: "#777" },
  itemTotalContainer: { width: 92, alignItems: "flex-end" },
  itemTotal: { fontSize: 14, fontWeight: "700", color: "#E53935" },
  sep: { height: 1, backgroundColor: "#f0f0f0", marginVertical: 8 },
  breakdown: { marginTop: 10, paddingTop: 6, borderTopWidth: 1, borderTopColor: "#f0f0f0" },
  breakRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
  breakLabel: { fontSize: 13, color: "#666" },
  breakValue: { fontSize: 13, color: "#333" },
  actionsRow: { flexDirection: "row", alignItems: "center" },
  actionBtnPrimary: { backgroundColor: "#388E3C", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6, marginLeft: 8 },
  actionBtnTextPrimary: { color: "#fff", fontWeight: "700" },
  actionBtnOutline: { borderWidth: 1, borderColor: "#BDBDBD", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6 },
  actionBtnTextOutline: { color: "#333", fontWeight: "700" },
  sellerName: { fontSize: 14, fontWeight: "700", color: "#222" },
  metaRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  metaLabel: { fontSize: 13, color: "#777" },
  metaValue: { fontSize: 13, color: "#222" },
});
