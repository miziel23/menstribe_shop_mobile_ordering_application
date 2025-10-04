// screens/ProductDetails.js
import React, { useState } from "react";
import {
  View,
  Text,
  Image,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useCart } from "../context/CartContext"; // ✅ import cart context

export default function ProductDetails({ route }) {
  const { product } = route.params; // product should include product.stock
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const { addToCart } = useCart(); // ✅ get addToCart from context

  // quantity state
  const [quantity, setQuantity] = useState(1);

  // ✅ updated: prevent exceeding stock
  const increaseQuantity = () => {
    if (quantity < product.stock) {
      setQuantity(quantity + 1);
    }
  };

  const decreaseQuantity = () => quantity > 1 && setQuantity(quantity - 1);

  // Dummy reviews with ratings
  const reviews = [
    { id: "1", user: "John D.", comment: "Great product! Very fresh and worth it.", rating: 5 },
    { id: "2", user: "Maria S.", comment: "Fast delivery and quality items.", rating: 4 },
    { id: "3", user: "Paul R.", comment: "Affordable and reliable service.", rating: 3 },
  ];

  // Render stars for review
  const renderStars = (rating) => (
    <View style={{ flexDirection: "row" }}>
      {[...Array(5)].map((_, index) => (
        <Ionicons
          key={index}
          name={index < rating ? "star" : "star-outline"}
          size={16}
          color="#f5c518"
        />
      ))}
    </View>
  );

  // ✅ handle add to cart
  const handleAddToCart = () => {
    if (product.stock === 0) {
      Alert.alert("Out of Stock", "Sorry, this product is not available.");
      return;
    }
    addToCart({ ...product, quantity });
    Alert.alert("Added to Cart", `${quantity} ${product.name} added to cart`);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#fff", paddingBottom: insets.bottom }}>
      {/* Main FlatList for Reviews */}
      <FlatList
        data={reviews}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 80 }} // avoid overlap with bottom nav
        ListHeaderComponent={
          <>
            {/* Header */}
            <View style={styles.header}>
              <TouchableOpacity onPress={() => navigation.goBack()}>
                <Text style={styles.backButton}>←</Text>
              </TouchableOpacity>
              <Text style={styles.headerTitle}>Product Details</Text>
            </View>

            {/* Product Image */}
            <Image
              source={{ uri: product.image_url }}
              style={styles.image}
              resizeMode="contain"
            />

            {/* Product Info */}
            <View style={styles.infoContainer}>
              <Text style={styles.name}>{product.name}</Text>
              <Text style={styles.price}>₱{product.price}</Text>

              {/* ✅ Stock View */}
              <Text style={styles.stock}>
                {product.stock > 0 ? `In Stock: ${product.stock}` : "Out of Stock"}
              </Text>

              <Text style={styles.description}>{product.description}</Text>

              {/* Quantity Selector */}
              <View style={{ flexDirection: "row", alignItems: "center", marginTop: 15 }}>
                <TouchableOpacity
                  onPress={decreaseQuantity}
                  style={{ backgroundColor: "#ddd", padding: 8, borderRadius: 5 }}
                >
                  <Text style={{ fontSize: 18, fontWeight: "bold" }}>-</Text>
                </TouchableOpacity>

                <Text style={{ marginHorizontal: 15, fontSize: 16, fontWeight: "bold" }}>
                  {quantity}
                </Text>

                <TouchableOpacity
                  onPress={increaseQuantity}
                  disabled={quantity >= product.stock} // ✅ disable if max reached
                  style={[
                    { backgroundColor: "#ddd", padding: 8, borderRadius: 5 },
                    quantity >= product.stock && { backgroundColor: "#ccc" }, // greyed out
                  ]}
                >
                  <Text style={{ fontSize: 18, fontWeight: "bold" }}>+</Text>
                </TouchableOpacity>
              </View>

              {/* ✅ Stock Warning */}
              {quantity >= product.stock && product.stock > 0 && (
                <Text style={{ marginTop: 5, color: "red", fontSize: 14, fontWeight: "500" }}>
                  Max stock reached
                </Text>
              )}

              {/* Action Buttons */}
              <View style={styles.actions}>
                {/* Buy Now */}
                <TouchableOpacity
                  style={styles.buyButton}
                  onPress={() => {
                    if (product.stock === 0) {
                      Alert.alert("Out of Stock", "Sorry, this product is not available.");
                      return;
                    }
                    Alert.alert("Buy Now", `Buying ${quantity} ${product.name}`);
                  }}
                >
                  <Text style={styles.buyText}>Buy Now</Text>
                </TouchableOpacity>

                {/* Add to Cart (functional now) */}
                <TouchableOpacity
                  style={[
                    styles.actionButton,
                    product.stock === 0 && { backgroundColor: "#aaa" }, // disabled look
                  ]}
                  onPress={handleAddToCart}
                  disabled={product.stock === 0}
                >
                  <Ionicons name="cart" size={18} color="#fff" />
                  <Text style={styles.actionText}>
                    {product.stock === 0 ? "Out of Stock" : "Add to Cart"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Reviews Header */}
            <Text style={styles.reviewHeader}>Customer Reviews</Text>
          </>
        }
        renderItem={({ item }) => (
          <View style={styles.reviewItem}>
            <Ionicons name="person-circle" size={30} color="#388e3c" />
            <View style={{ marginLeft: 10 }}>
              <Text style={styles.reviewUser}>{item.user}</Text>
              {renderStars(item.rating)}
              <Text style={styles.reviewComment}>{item.comment}</Text>
            </View>
          </View>
        )}
      />

      {/* Bottom Navigation Bar */}
      <View style={[styles.bottomNav, { paddingBottom: insets.bottom + 5 }]}>
        <TouchableOpacity style={styles.navButton} onPress={() => navigation.navigate("Homepage")}>
          <Ionicons name="home" size={20} color="#388e3c" />
          <Text style={styles.navButtonText}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navButton} onPress={() => navigation.navigate("Orders")}>
          <Ionicons name="list" size={20} color="#388e3c" />
          <Text style={styles.navButtonText}>My Order</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navButton} onPress={() => navigation.navigate("Track")}>
          <Ionicons name="locate" size={20} color="#388e3c" />
          <Text style={styles.navButtonText}>Track</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navButton} onPress={() => navigation.navigate("Favorite")}>
          <Ionicons name="heart" size={20} color="#388e3c" />
          <Text style={styles.navButtonText}>Favorite</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navButton} onPress={() => navigation.navigate("Profile")}>
          <Ionicons name="person" size={20} color="#388e3c" />
          <Text style={styles.navButtonText}>Profile</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", padding: 15, borderBottomWidth: 1, borderBottomColor: "#ddd" },
  backButton: { fontSize: 30, color: "#000", marginRight: 10 },
  headerTitle: { fontSize: 18, fontWeight: "bold", flex: 1, textAlign: "center", marginRight: 30 },
  image: { width: "100%", height: 250, marginVertical: 15 },
  infoContainer: { padding: 20 },
  name: { fontSize: 22, fontWeight: "bold", marginBottom: 10 },
  price: { fontSize: 20, color: "#28a745", marginBottom: 5 },
  stock: { fontSize: 16, color: "#555", marginBottom: 15 },
  description: { fontSize: 16, color: "#444" },
  actions: { flexDirection: "row", justifyContent: "space-between", marginTop: 20 },
  actionButton: { flexDirection: "row", alignItems: "center", backgroundColor: "#388e3c", padding: 10, borderRadius: 5 },
  actionText: { color: "#fff", marginLeft: 5 },
  buyButton: { backgroundColor: "#f57c00", padding: 10, borderRadius: 5, marginRight: 10 },
  buyText: { color: "#fff", fontWeight: "bold" },
  reviewHeader: { fontSize: 18, fontWeight: "bold", paddingHorizontal: 20, marginTop: 20 },
  reviewItem: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#eee" },
  reviewUser: { fontWeight: "bold", fontSize: 14 },
  reviewComment: { fontSize: 13, color: "#555" },
  bottomNav: { flexDirection: "row", justifyContent: "space-around", alignItems: "center", paddingVertical: 10, borderTopWidth: 1, borderColor: "#ccc", backgroundColor: "#f9f9f9", position: "absolute", bottom: 0, left: 0, right: 0 },
  navButton: { alignItems: "center" },
  navButtonText: { fontSize: 12, color: "#388e3c", marginTop: 2 },
});
