// screens/Favorite.js
import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  FlatList,
  Image,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCart } from '../context/CartContext'; // ✅ import cart context

export default function Favorite() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { cart, addToCart } = useCart(); // ✅ access cart

  const [favorites, setFavorites] = useState([]);

  useEffect(() => {
    const loadFavorites = async () => {
      try {
        const favData = await AsyncStorage.getItem('favorites');
        setFavorites(favData ? JSON.parse(favData) : []);
      } catch (error) {
        console.log('Error loading favorites:', error);
      }
    };
    loadFavorites();
  }, []);

  const toggleFavorite = async (item) => {
    let updatedFavorites = [...favorites];
    const index = updatedFavorites.findIndex((i) => i.name === item.name);

    if (index > -1) {
      updatedFavorites.splice(index, 1);
    } else {
      updatedFavorites.push(item);
    }

    setFavorites(updatedFavorites);

    try {
      await AsyncStorage.setItem('favorites', JSON.stringify(updatedFavorites));
    } catch (error) {
      console.log('Error saving favorites:', error);
    }
  };

  const isFavorite = (item) => {
    return favorites.some((i) => i.name === item.name);
  };

  const isInCart = (item) => {
    return cart.some((c) => c.product_id === item.id);
  };

  const handleAddToCart = (item) => {
    if (isInCart(item)) {
      Alert.alert('Info', 'This item is already in your cart.');
      return;
    }
    addToCart(item);
    Alert.alert('Success', 'Item added to cart.');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#e8f5e9', paddingBottom: insets.bottom }}>
      {/* Top title with back button */}
      <View style={styles.topBar}>
  <TouchableOpacity 
    onPress={() => navigation.navigate("Homepage")}  // ✅ always go to Homepage
    style={styles.backButton}
  >
    <Ionicons name="arrow-back" size={24} color="black" />
  </TouchableOpacity>
  <View style={styles.titleWrapper}>
    <Text style={styles.headerTitle}>My Favorites</Text>
  </View>
</View>


      {/* Product grid */}
      <FlatList
        data={favorites}
        keyExtractor={(item) => (item.id ? item.id.toString() : item.name.toString())}
        numColumns={2}
        columnWrapperStyle={{ justifyContent: 'space-between', paddingHorizontal: 12, marginBottom: 12 }}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => navigation.navigate('ProductDetails', { product: item })}
            style={{ flex: 1 }}
          >
            <View style={styles.cardGrid}>
              <Image source={{ uri: item.image_url }} style={styles.imageGrid} />
              <Text style={styles.title}>{item.name}</Text>
              <Text style={styles.price}>₱{item.price.toString()}</Text>

              <View style={styles.actions}>
                {/* Toggle favorite */}
                <TouchableOpacity onPress={() => toggleFavorite(item)} style={styles.iconButton}>
                  <Ionicons name="heart" size={20} color={isFavorite(item) ? 'red' : '#fff'} />
                </TouchableOpacity>

                {/* Add to Cart */}
                <TouchableOpacity
                  onPress={() => handleAddToCart(item)}
                  style={[
                    styles.addToCartButton,
                    { backgroundColor: isInCart(item) ? '#ccc' : '#388e3c' },
                  ]}
                  disabled={isInCart(item)}
                >
                  <Text style={styles.addToCartText}>
                    {isInCart(item) ? 'In Cart' : 'Add to Cart'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        )}
        contentContainerStyle={{ paddingBottom: 120 }}
      />

      {/* Bottom navigation */}
      <View style={[styles.bottomNav, { paddingBottom: insets.bottom + 5 }]}>
        <TouchableOpacity style={styles.navButton} onPress={() => navigation.navigate('Homepage')}>
          <Ionicons name="home" size={20} color="#388e3c" />
          <Text style={styles.navButtonText}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navButton} onPress={() => navigation.navigate('Orders')}>
          <Ionicons name="list" size={20} color="#388e3c" />
          <Text style={styles.navButtonText}>My Order</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navButton} onPress={() => navigation.navigate('Favorite')}>
          <Ionicons name="heart" size={20} color="#388e3c" />
          <Text style={styles.navButtonText}>Favorite</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navButton} onPress={() => navigation.navigate('Profile')}>
          <Ionicons name="person" size={20} color="#388e3c" />
          <Text style={styles.navButtonText}>Account</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    marginTop: 25,
    borderColor: '#ddd',
    backgroundColor: '#fff',
  },
  backButton: { marginLeft: 12 },
  titleWrapper: { flex: 1, marginLeft: 100 },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#388e3c' },

  cardGrid: {
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    flex: 1,
    marginTop:10,
    marginHorizontal: 6,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 4,
    padding: 10,
  },
  imageGrid: { width: '100%', height: 120, borderRadius: 12, marginBottom: 8 },
  title: { fontSize: 16, fontWeight: '600', marginBottom: 4 },
  description: { fontSize: 12, color: '#666', marginBottom: 6 },
  price: { fontSize: 14, fontWeight: 'bold', color: '#388e3c', marginBottom: 8 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconButton: { backgroundColor: '#388e3c', padding: 6, borderRadius: 8, marginRight: 6 },
  addToCartButton: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8 },
  addToCartText: { color: '#fff', fontWeight: 'bold' },

  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderColor: '#ccc',
    backgroundColor: '#f9f9f9',
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  navButton: { alignItems: 'center' },
  navButtonText: { fontSize: 12, color: '#388e3c', marginTop: 2 },
});
