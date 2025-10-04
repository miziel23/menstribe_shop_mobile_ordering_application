// screens/Homepage.js
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  Image,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabaseClient';
import { useCart } from '../context/CartContext';

export default function Homepage() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { cart, addToCart } = useCart();

  const [products, setProducts] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [query, setQuery] = useState('');
  const [userName, setUserName] = useState('User');
  const [favorites, setFavorites] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationCount, setNotificationCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(true);

  const [quantityModalVisible, setQuantityModalVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedQuantity, setSelectedQuantity] = useState('1');
  const [adding, setAdding] = useState(false);

  const categories = [
    { id: 0, name: 'All', icon: 'apps-outline' },
    { id: 1, name: 'Hair Product', icon: 'sparkles-outline' },
    { id: 2, name: 'Perfume', icon: 'flower-outline' },
    { id: 3, name: 'Hair Cutting Tool', icon: 'cut-outline' },
  ];

  // ----------------------- LOAD INITIAL DATA -----------------------
  useEffect(() => {
    let messageChannel, broadcastChannel, personalChannel;

    const fetchData = async () => {
      try {
        const cachedName = await AsyncStorage.getItem('userName');
        if (cachedName) setUserName(cachedName);

        const cachedProducts = await AsyncStorage.getItem('products');
        if (cachedProducts) {
          const parsed = JSON.parse(cachedProducts);
          setProducts(parsed);
          setAllProducts(parsed);
        }

        const cachedFavs = await AsyncStorage.getItem('favorites');
        if (cachedFavs) setFavorites(JSON.parse(cachedFavs));

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          setLoading(false);
          return;
        }
        setUserId(user.id);

        const { data: customer } = await supabase
          .from('customers')
          .select('username, full_name')
          .eq('user_id', user.id)
          .single();

        if (customer) {
          const displayName = customer.username || customer.full_name || 'User';
          setUserName(displayName);
          await AsyncStorage.setItem('userName', displayName);
        }

        const [messagesRes, notificationsRes, productsRes] = await Promise.all([
          supabase.from('messages').select('id').eq('receiver_id', user.id).eq('read', false),
          supabase.from('notifications')
            .select('*')
            .or(`user_id.is.null,user_id.eq.${user.id}`)
            .order('created_at', { ascending: false }),
          supabase.from('products').select('*'),
        ]);

        setUnreadCount(messagesRes?.data?.length || 0);

        if (notificationsRes?.data) {
          const sorted = notificationsRes.data.sort((a, b) =>
            a.read === b.read ? 0 : a.read ? 1 : -1
          );
          setNotifications(sorted);
          setNotificationCount(sorted.filter(n => !n.read).length);
        }

        if (productsRes?.data) {
          setProducts(productsRes.data);
          setAllProducts(productsRes.data);
          await AsyncStorage.setItem('products', JSON.stringify(productsRes.data));
        }

        // Real-time subscriptions
        messageChannel = supabase
          .channel(`messages_${user.id}`)
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'messages', filter: `receiver_id=eq.${user.id}` },
            () => setUnreadCount(prev => prev + 1)
          )
          .subscribe();

        broadcastChannel = supabase
          .channel('notifications_broadcast')
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=is.null' },
            (payload) => {
              setNotifications(prev =>
                [payload.new, ...prev].sort((a, b) =>
                  a.read === b.read ? 0 : a.read ? 1 : -1
                )
              );
              setNotificationCount(prev => prev + 1);
            }
          )
          .subscribe();

        personalChannel = supabase
          .channel(`notifications_${user.id}`)
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
            (payload) => {
              setNotifications(prev =>
                [payload.new, ...prev].sort((a, b) =>
                  a.read === b.read ? 0 : a.read ? 1 : -1
                )
              );
              setNotificationCount(prev => prev + 1);
            }
          )
          .subscribe();

      } catch (err) {
        console.error('Error loading data:', err);
        Alert.alert('Error', 'Failed to load homepage data');
      } finally {
        setLoading(false);
      }
    };

    fetchData();

    return () => {
      if (messageChannel) supabase.removeChannel(messageChannel);
      if (broadcastChannel) supabase.removeChannel(broadcastChannel);
      if (personalChannel) supabase.removeChannel(personalChannel);
    };
  }, []);

  // ----------------------- REFRESH COUNTS -----------------------
  useFocusEffect(
    React.useCallback(() => {
      const refreshCounts = async () => {
        if (!userId) return;
        const [msgRes, notifRes] = await Promise.all([
          supabase.from('messages').select('id').eq('receiver_id', userId).eq('read', false),
          supabase.from('notifications').select('id').or(`user_id.is.null,user_id.eq.${userId}`).eq('read', false),
        ]);
        setUnreadCount(msgRes.data?.length || 0);
        setNotificationCount(notifRes.data?.length || 0);
      };
      refreshCounts();
    }, [userId])
  );

  // ----------------------- CATEGORY FILTER WITH LIVE FETCH -----------------------
  const handleCategoryPress = async (category) => {
    try {
      setLoading(true);

      if (category.name === 'All') {
        setProducts(allProducts);
      } else {
        // Filter cached products first
        let filtered = allProducts.filter(item => item.category === category.name);

        // If no products in cache, fetch from Supabase
        if (filtered.length === 0) {
          const { data, error } = await supabase
            .from('products')
            .select('*')
            .eq('category', category.name);

          if (error) {
            console.warn('Error fetching category products:', error);
            Alert.alert('Error', 'Failed to fetch products for this category');
            return;
          }

          filtered = data || [];
        }

        setProducts(filtered);
      }

      setQuery('');
    } catch (err) {
      console.error('Error filtering category:', err);
      Alert.alert('Error', 'Failed to filter products');
    } finally {
      setLoading(false);
    }
  };

  // ----------------------- SEARCH -----------------------
  const searchProducts = (text) => {
    setQuery(text);
    const lowerText = text.toLowerCase();
    setProducts(allProducts.filter(
      (item) =>
        item.name.toLowerCase().includes(lowerText) ||
        item.description.toLowerCase().includes(lowerText)
    ));
  };

  // ----------------------- FAVORITES & CART -----------------------
  const toggleFavorite = async (product) => {
    const updatedFavorites = [...favorites];
    const index = updatedFavorites.findIndex((item) => item.id === product.id);
    if (index > -1) updatedFavorites.splice(index, 1);
    else updatedFavorites.push(product);
    setFavorites(updatedFavorites);
    await AsyncStorage.setItem('favorites', JSON.stringify(updatedFavorites));
  };

  const buyNow = (product) => {
    setSelectedProduct(product);
    setSelectedQuantity('1');
    setQuantityModalVisible(true);
  };

  const isFavorite = (product) => favorites.some((item) => item.id === product.id);
  const totalCartQuantity = cart.reduce((acc, item) => acc + (item.quantity || 1), 0);

  // ----------------------- LOADING SCREEN -----------------------
  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#388e3c" />
        <Text style={styles.loaderText}>Loading...</Text>
      </View>
    );
  }

  // ----------------------- RENDER -----------------------
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#e8f5e9', paddingBottom: insets.bottom }}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Text style={styles.greeting}>Hi, {userName}</Text>
        <View style={styles.iconRow}>
          <TouchableOpacity style={styles.icon} onPress={() => navigation.navigate('Notifications', { notifications, setNotificationCount })}>
            <Ionicons name="notifications-outline" size={24} color="#333" />
            {notificationCount > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{notificationCount}</Text></View>}
          </TouchableOpacity>
          <TouchableOpacity style={styles.icon} onPress={() => navigation.navigate('MessageScreen')}>
            <Ionicons name="chatbubble-outline" size={24} color="#333" />
            {unreadCount > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{unreadCount}</Text></View>}
          </TouchableOpacity>
          <TouchableOpacity style={styles.icon} onPress={() => navigation.navigate('Cart')}>
            <Ionicons name="cart-outline" size={24} color="#333" />
            {totalCartQuantity > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{totalCartQuantity}</Text></View>}
          </TouchableOpacity>
        </View>
      </View>

      {/* Search */}
      <TextInput
        style={styles.search}
        placeholder="Search products..."
        value={query}
        onChangeText={searchProducts}
      />

      {/* Categories */}
      <View style={styles.categoryRow}>
        {categories.map(cat => (
          <TouchableOpacity key={cat.id} style={styles.categoryButton} onPress={() => handleCategoryPress(cat)}>
            <Ionicons name={cat.icon} size={24} color="#388e3c" />
            <Text style={styles.categoryText}>{cat.name}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Products */}
      <View style={{ flex: 1 }}>
        {products.length === 0 ? (
          <View style={{ flex: 1, alignItems: 'center', marginTop: 20 }}>
            <Text style={{ fontSize: 16, color: '#999' }}>No products found</Text>
          </View>
        ) : (
          <FlatList
            data={products}
            keyExtractor={(item) => item.id?.toString() || item.name}
            numColumns={2}
            initialNumToRender={6}
            windowSize={5}
            removeClippedSubviews
            columnWrapperStyle={{ justifyContent: 'space-between', paddingHorizontal: 12, marginBottom: 12 }}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.cardGrid} activeOpacity={0.9} onPress={() => navigation.navigate('ProductDetails', { product: item })}>
                <Image source={{ uri: item.image_url }} style={styles.imageGrid} />
                <Text style={styles.title}>{item.name}</Text>
                <Text style={styles.price}>₱{item.price}</Text>
                <View style={styles.actions}>
                  <TouchableOpacity onPress={() => buyNow(item)} style={styles.actionButton}>
                    <Text style={styles.actionText}>Buy Now</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={async () => {
                      setAdding(true);
                      try { await addToCart(item); } finally { setAdding(false); }
                    }}
                    style={styles.iconButton}
                  >
                    <Ionicons name={adding ? 'hourglass-outline' : 'cart'} size={20} color="#fff" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => toggleFavorite(item)} style={styles.iconButton}>
                    <Ionicons name="heart" size={20} color={isFavorite(item) ? 'red' : '#fff'} />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            )}
            contentContainerStyle={{ paddingBottom: 80 }}
          />
        )}
      </View>

      {/* Bottom Navigation */}
      <View style={[styles.bottomNav, { paddingBottom: insets.bottom + 5 }]}>
        <TouchableOpacity style={styles.navButton} onPress={() => navigation.replace('Homepage')}>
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

      {/* Quantity Modal */}
      <Modal visible={quantityModalVisible} transparent animationType="slide">
        <View style={{ flex:1, justifyContent:'center', alignItems:'center', backgroundColor:'rgba(0,0,0,0.5)' }}>
          <View style={{ backgroundColor:'#fff', padding:20, borderRadius:10, width:'80%' }}>
            <Text style={{ fontSize:16, fontWeight:'bold', marginBottom:10 }}>Enter Quantity</Text>
            <TextInput
              style={{ borderWidth:1, borderColor:'#ccc', borderRadius:5, padding:10, marginBottom:15 }}
              keyboardType="number-pad"
              value={selectedQuantity}
              onChangeText={setSelectedQuantity}
            />
            <View style={{ flexDirection:'row', justifyContent:'flex-end' }}>
              <TouchableOpacity onPress={() => setQuantityModalVisible(false)} style={{ marginRight:10 }}>
                <Text style={{ color:'#E53935', fontWeight:'bold' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => {
                const qty = parseInt(selectedQuantity);
                if (!qty || qty <= 0) { Alert.alert('Invalid quantity', 'Please enter a valid number'); return; }
                if (!userId) { Alert.alert('Not logged in', 'Please log in to continue'); return; }
                const orderItem = { ...selectedProduct, quantity: qty, date: new Date().toLocaleString() };
                navigation.navigate('Checkout', { items: [orderItem], subtotal: selectedProduct.price * qty, userId });
                setQuantityModalVisible(false);
              }}>
                <Text style={{ color:'#388e3c', fontWeight:'bold' }}>Confirm</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ----------------------- STYLES -----------------------
const styles = StyleSheet.create({
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' },
  loaderText: { marginTop: 10, fontSize: 16, color: '#388e3c' },

  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  greeting: { marginLeft: 15, fontSize: 20, fontWeight: 'bold', color: '#333' },
  iconRow: { flexDirection: 'row' },
  icon: { marginRight: 15 },
  badge: { position: 'absolute', right: -6, top: -4, backgroundColor: 'red', borderRadius: 8, paddingHorizontal: 4, paddingVertical: 1, minWidth: 16, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
  search: { padding: 15, backgroundColor: '#fff', borderRadius: 8, marginHorizontal: 12, marginBottom: 10 },
  categoryRow: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: 12, marginBottom: 12 },
  categoryButton: { alignItems: 'center', backgroundColor: '#fff', paddingVertical: 6, borderRadius: 12, justifyContent: 'center', flex: 1, marginHorizontal: 4, height: 70 },
  categoryText: { marginTop: 4, fontSize: 11, color: '#333', textAlign: 'center' },
  cardGrid: { backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', flex: 1, marginHorizontal: 6, shadowColor: '#000', shadowOpacity: 0.08, shadowOffset: { width: 0, height: 4 }, shadowRadius: 8, elevation: 4, padding: 10 },
  imageGrid: { width: '100%', height: 120, borderRadius: 12, marginBottom: 8 },
  title: { fontSize: 16, fontWeight: '600', marginBottom: 4 },
  price: { fontSize: 14, fontWeight: 'bold', color: '#388e3c', marginBottom: 8 },
  actions: { flexDirection: 'row', alignItems: 'center' },
  actionButton: { backgroundColor: '#388e3c', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, marginRight: 4, flex: 1, alignItems: 'center' },
  actionText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  iconButton: { backgroundColor: '#388e3c', padding: 6, borderRadius: 8, marginHorizontal: 2 },
  bottomNav: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingVertical: 10, borderTopWidth: 1, borderColor: '#ccc', backgroundColor: '#f9f9f9', position: 'absolute', bottom: 0, left: 0, right: 0 },
  navButton: { alignItems: 'center' },
  navButtonText: { fontSize: 12, color: '#388e3c', marginTop: 2 },
});
