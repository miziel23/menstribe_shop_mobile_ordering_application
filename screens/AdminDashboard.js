// screens/Dashboard.js
import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  View, Text, TextInput, ScrollView, TouchableOpacity,
  StyleSheet, Alert, Image, Modal
} from 'react-native';
import { supabase } from '../lib/supabaseClient';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import { Picker } from '@react-native-picker/picker';
import 'react-native-get-random-values';
import { nanoid } from 'nanoid';
import { useNavigation } from '@react-navigation/native';

import AdminMessageScreen from './AdminMessageScreen';

const LOW_STOCK_THRESHOLD = 5;
const MOVEMENTS_LIMIT = 30;

export default function Dashboard() {
  const navigation = useNavigation();

  const [adminName, setAdminName] = useState('Admin');
  const [currentView, setCurrentView] = useState('Home');

  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [discounts, setDiscounts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [newMessageCount, setNewMessageCount] = useState(0);

  // Product /Add/Edit
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [category, setCategory] = useState('Perfume');
  const [image, setImage] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);

  // Add stock
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [stockQuantity, setStockQuantity] = useState("");
  const [stockModalVisible, setStockModalVisible] = useState(false);

  const openAddStockModal = (product) => {
    setSelectedProduct(product);
    setStockQuantity("");
    setStockModalVisible(true);
  };

  // Sale
  const [qtyByProduct, setQtyByProduct] = useState({});
  const [saleItems, setSaleItems] = useState([]);
  const [saleTotal, setSaleTotal] = useState(0);

  // Customers search
  const [searchQuery, setSearchQuery] = useState("");

  const filteredCustomers = customers.filter(c => {
    const query = searchQuery.toLowerCase();
    return (
      (c.full_name && c.full_name.toLowerCase().includes(query)) ||
      (c.email && c.email.toLowerCase().includes(query)) ||
      (c.phone_number && c.phone_number.toLowerCase().includes(query))
    );
  });

  // -------------------- FETCH ADMIN --------------------
  const fetchAdminName = async () => {
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      if (data?.user?.user_metadata?.full_name) setAdminName(data.user.user_metadata.full_name);
    } catch (err) { console.log(err.message); }
  };

  // -------------------- IMAGE PICKER --------------------
  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Please allow gallery access in settings.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 1,
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri);
    }
  };

  // ✅ Upload Image using FileSystem
  const uploadImage = async () => {
    try {
      if (!image) return null;
      const ext = image.split('.').pop();
      const fileName = `${nanoid()}.${ext}`;
      const filePath = `uploads/${fileName}`; // inside product-images bucket

      const base64 = await FileSystem.readAsStringAsync(image, { encoding: FileSystem.EncodingType.Base64 });
      const binary = new Uint8Array(
        atob(base64)
          .split('')
          .map((c) => c.charCodeAt(0))
      );

      const { error } = await supabase.storage.from('product-images').upload(filePath, binary, {
        contentType: 'image/jpeg',
        upsert: true,
      });

      if (error) {
        console.error('Image upload error:', error.message);
        Alert.alert('Error', 'Failed to upload image.');
        return null;
      }

      const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
      return data.publicUrl;
    } catch (error) {
      console.error('Image upload error:', error.message);
      Alert.alert('Error', 'Image upload failed.');
      return null;
    }
  };

  // -------------------- PRODUCTS --------------------
  const fetchProducts = async () => {
    try {
      const { data, error } = await supabase.from('products').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      setProducts(data || []);
    } catch (err) { console.error(err.message); }
  };

  const addProduct = async () => {
    if (!name || !description || !price || !stock || !category) {
      Alert.alert('Error', 'Please fill all fields.');
      return;
    }
    let imageUrl = await uploadImage();
    const { error } = await supabase.from('products').insert([
      { name, description, price: parseFloat(price), stock: parseInt(stock), category, image_url: imageUrl },
    ]);
    if (error) {
      console.error('Error adding product:', error.message);
      Alert.alert('Error', error.message);
    } else {
      Alert.alert('Success', 'Product added successfully!');
      resetForm();
      fetchProducts();
      setCurrentView('Product List');
    }
  };

  const updateProduct = async () => {
    if (!name || !description || !price || !stock || !category) {
      Alert.alert('Error', 'Please fill all fields.');
      return;
    }
    let imageUrl = await uploadImage();
    const { error } = await supabase
      .from('products')
      .update({
        name,
        description,
        price: parseFloat(price),
        stock: parseInt(stock),
        category,
        image_url: imageUrl || editingProduct.image_url,
      })
      .eq('id', editingProduct.id);
    if (error) {
      console.error('Error updating product:', error.message);
      Alert.alert('Error', error.message);
    } else {
      Alert.alert('Success', 'Product updated successfully!');
      resetForm();
      setCurrentView('Product List');
      fetchProducts();
    }
  };

  const resetForm = () => {
    setName('');
    setDescription('');
    setPrice('');
    setStock('');
    setCategory('Perfume');
    setImage(null);
    setEditingProduct(null);
  };

  const handleEditProduct = (prod) => {
    setEditingProduct(prod);
    setName(prod.name);
    setDescription(prod.description);
    setPrice(String(prod.price));
    setStock(String(prod.stock));
    setCategory(prod.category);
    setImage(prod.image_url);
    setCurrentView('Add Product');
  };

  const handleDeleteProduct = async (id) => {
    try {
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) throw error;
      Alert.alert('Deleted', 'Product removed'); fetchProducts();
    } catch (err) { Alert.alert('Error', err.message); }
  };

  // -------------------- CUSTOMERS --------------------
  const fetchCustomers = async () => {
    const { data, error } = await supabase.from('customers').select('*');
    if (error) Alert.alert('Error', 'Failed to fetch customers');
    else setCustomers(data || []);
  };

  const toggleBlockCustomer = async (id, status) => {
    const newStatus = status === 'blocked' ? 'active' : 'blocked';
    const { error } = await supabase.from('customers').update({ status: newStatus }).eq('id', id);
    if (error) Alert.alert('Error', 'Failed to update status');
  };

 // -------------------- MESSAGES --------------------
const fetchNewMessages = async () => {
  try {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError) throw userError;

    const userId = userData?.user?.id;
    if (!userId) return;

    const { count, error } = await supabase
      .from('messages')
      .select('*', { count: 'exact', head: true })
      .eq('read', false)                   // only unread
      .eq('receiver_id', userId);          // only messages for current admin

    if (error) throw error;

    setNewMessageCount(count || 0);
  } catch (err) {
    console.error('Error fetching messages:', err.message);
  }
};

  // -------------------- STOCK MOVEMENTS --------------------
  const fetchMovements = async () => {
    try {
      const { data, error } = await supabase.from('stock_movements').select('*').order('created_at', { ascending: false }).limit(MOVEMENTS_LIMIT);
      if (error) throw error;
      setMovements(data || []);
    } catch (err) { console.error(err.message); }
  };

  const adjustStock = async (prod, delta, reason) => {
    if (!delta || isNaN(delta)) { Alert.alert('Error', 'Enter valid quantity'); return; }
    try {
      const { error } = await supabase.rpc('adjust_stock', { p_id: prod.id, p_delta: delta, p_reason: reason || null, p_meta: { from: 'Dashboard' } });
      if (error) Alert.alert('Error', error.message);
    } catch (err) { console.error(err.message); }
  };

  // -------------------- SALE --------------------
  const addToSale = (prod, qty) => {
    const quantity = parseInt(qty);
    if (!quantity || quantity <= 0) { Alert.alert('Error', 'Invalid quantity'); return; }
    if (quantity > prod.stock) { Alert.alert('Error', 'Not enough stock'); return; }
    setSaleItems((prev) => {
      const exist = prev.find((p) => p.productId === prod.id);
      if (exist) return prev.map((p) => p.productId === prod.id ? { ...p, qty: p.qty + quantity } : p);
      return [...prev, { productId: prod.id, name: prod.name, qty: quantity, price: prod.price }];
    });
    setSaleTotal((prev) => prev + prod.price * quantity);
    setQtyByProduct((prev) => ({ ...prev, [prod.id]: '' }));
  };

  const renderReceipt = () => (
    <View style={styles.receiptContainer}>
      <Text style={styles.receiptHeader}>🏪 Menstribe Shop</Text>
      <Text style={styles.receiptSubHeader}>Sales Receipt</Text>
      <View style={styles.receiptDivider} />
      <View style={styles.receiptRow}>
        <Text style={[styles.receiptName,{fontWeight:'bold'}]}>Item</Text>
        <Text style={[styles.receiptQty,{fontWeight:'bold'}]}>Qty</Text>
        <Text style={[styles.receiptPrice,{fontWeight:'bold'}]}>Price</Text>
        <Text style={[styles.receiptTotal,{fontWeight:'bold'}]}>Total</Text>
      </View>
      <View style={styles.receiptDivider} />
      {saleItems.map((item, idx) => (
        <View key={idx} style={styles.receiptRow}>
          <Text style={styles.receiptName}>{item.name}</Text>
          <Text style={styles.receiptQty}>{item.qty}</Text>
          <Text style={styles.receiptPrice}>₱{item.price.toFixed(2)}</Text>
          <Text style={styles.receiptTotal}>₱{(item.qty*item.price).toFixed(2)}</Text>
        </View>
      ))}
      <View style={styles.receiptDivider} />
      <Text style={styles.receiptGrandTotal}>Total: ₱{saleTotal.toFixed(2)}</Text>
      <Text style={styles.receiptDate}>Date: {new Date().toLocaleString()}</Text>
      <TouchableOpacity style={styles.addButton} onPress={()=> {
        saleItems.forEach((item)=>{
          adjustStock(products.find(p=>p.id===item.productId), -item.qty,'sale');
        });
        setSaleItems([]); setSaleTotal(0);
        Alert.alert('Success','Sale recorded');
      }}>
        <Text style={styles.addButtonText}>Complete Sale</Text>
      </TouchableOpacity>
    </View>
  );

  // -------------------- REALTIME SUBSCRIPTIONS --------------------
  useEffect(() => {
  fetchAdminName();
  fetchProducts();
  fetchCustomers();
  fetchMovements();
  fetchNewMessages();

  // -------------------- Products --------------------
  const productsSub = supabase.channel('realtime-products')
    .on('postgres_changes', { event:'*', schema:'public', table:'products' }, payload => {
      if(payload.eventType==='DELETE') setProducts(prev => prev.filter(p => p.id !== payload.old.id));
      else setProducts(prev => {
        const exists = prev.some(p => p.id === payload.new.id);
        if(exists) return prev.map(p => p.id === payload.new.id ? {...p, ...payload.new} : p);
        return [payload.new, ...prev];
      });
      if(payload.new?.stock <= LOW_STOCK_THRESHOLD) 
        Alert.alert('Low Stock', `${payload.new.name} low stock (${payload.new.stock})`);
    }).subscribe();

  // -------------------- Movements --------------------
  const movementsSub = supabase.channel('realtime-stock-movements')
    .on('postgres_changes',{ event:'*', schema:'public', table:'stock_movements' }, payload => {
      if(payload.eventType==='INSERT') setMovements(prev => [payload.new, ...prev].slice(0, MOVEMENTS_LIMIT));
    }).subscribe();

  // -------------------- Customers --------------------
  const customersSub = supabase.channel('realtime-customers')
    .on('postgres_changes',{ event:'*', schema:'public', table:'customers' }, payload => {
      if(payload.eventType==='DELETE') setCustomers(prev => prev.filter(c => c.id !== payload.old.id));
      else setCustomers(prev => {
        const exists = prev.some(c => c.id === payload.new.id);
        if(exists) return prev.map(c => c.id === payload.new.id ? payload.new : c);
        return [payload.new, ...prev];
      });
    }).subscribe();

  // -------------------- Messages --------------------
  const messagesSub = supabase.channel('realtime-messages')
    .on('postgres_changes', 
      { event: 'INSERT', schema: 'public', table: 'messages' },
      async payload => {
        const newMessage = payload.new;
        const adminId = supabase.auth.getUser()?.data?.user?.id;

        // Ignore messages not involving admin
        if(newMessage.sender_id !== adminId && newMessage.receiver_id !== adminId) return;

        // Update messages state
        setMessages(prev => [newMessage, ...prev]);

        // Update unread count if admin received it
        if(newMessage.receiver_id === adminId) {
          setNewMessageCount(prev => prev + 1);
          setUnreadCounts(prev => ({
            ...prev,
            [newMessage.sender_id]: (prev[newMessage.sender_id] || 0) + 1,
          }));
        }

        // Update customers list: lastMessage, lastTime, move to top
        setCustomers(prev => {
          const otherId = newMessage.sender_id === adminId ? newMessage.receiver_id : newMessage.sender_id;
          const existing = prev.find(c => c.id === otherId);
          if(existing) {
            return [
              { ...existing, lastMessage: newMessage.message, lastTime: newMessage.created_at },
              ...prev.filter(c => c.id !== otherId),
            ];
          } else {
            // Fetch customer info if not exists
            (async () => {
              const { data: customer } = await supabase
                .from('customers')
                .select('user_id, full_name, profile_pic')
                .eq('user_id', otherId)
                .single();
              setCustomers(curr => [
                {
                  id: otherId,
                  name: customer ? customer.full_name : otherId.substring(0,6),
                  profile_pic: customer ? customer.profile_pic : null,
                  lastMessage: newMessage.message,
                  lastTime: newMessage.created_at,
                },
                ...curr,
              ]);
            })();
            return prev;
          }
        });
      }
    ).subscribe();

  return () => {
    supabase.removeChannel(productsSub);
    supabase.removeChannel(movementsSub);
    supabase.removeChannel(customersSub);
    supabase.removeChannel(messagesSub);
  };
}, []);


  // -------------------- LOGOUT --------------------
  const handleLogout = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if(error) throw error;
      navigation.reset({ index:0, routes:[{name:'Auth'}] });
      Alert.alert('Logged Out', 'You have been logged out.');
    } catch(err){ Alert.alert('Error',err.message); }
  };


  // -------------------- RENDER --------------------
  const renderContent = () => {
    switch(currentView){
 case 'Home':
  return (
    <ScrollView style={styles.content}>
      {/* 👋 Welcome Section */}
      <Text style={styles.header}>Welcome, {adminName}</Text>

      {/* 📊 Summary Cards */}
      <View style={styles.dashboardRow}>
        <View style={[styles.dashboardCard, { backgroundColor: "#3498db" }]}>
          <Text style={styles.dashboardNumber}>{products.length}</Text>
          <Text style={styles.dashboardLabel}>Products</Text>
        </View>
        <View style={[styles.dashboardCard, { backgroundColor: "#2ecc71" }]}>
          <Text style={styles.dashboardNumber}>{customers.length}</Text>
          <Text style={styles.dashboardLabel}>Customers</Text>
        </View>
      </View>

      <View style={styles.dashboardRow}>
        <View style={[styles.dashboardCard, { backgroundColor: "#f1c40f" }]}>
          <Text style={styles.dashboardNumber}>{discounts.length}</Text>
          <Text style={styles.dashboardLabel}>Discounts</Text>
        </View>
        <View style={[styles.dashboardCard, { backgroundColor: "#e67e22" }]}>
          <Text style={styles.dashboardNumber}>{movements.length}</Text>
          <Text style={styles.dashboardLabel}>Stock Movements</Text>
        </View>
      </View>

      {/* 💬 Messages */}
      <View style={styles.dashboardRow}>
        <View style={[styles.dashboardCard, { backgroundColor: "#9b59b6" }]}>
          <Text style={styles.dashboardNumber}>{newMessageCount || 0}</Text>
          <Text style={styles.dashboardLabel}>New Messages</Text>
        </View>
      </View>
    </ScrollView>
  );


     case 'messages':
  return (
    <View style={{ flex: 1 }}>
      <AdminMessageScreen onMessagesRead={(readCount) => {
        setNewMessageCount(prev => Math.max(prev - readCount, 0));
      }} />
    </View>
  );


     case 'Sell Products': return (
        <ScrollView style={styles.content}>
          <Text style={styles.header}>🛒 Add Products to Sale</Text>
          {products.map(prod=>{
            const qty = qtyByProduct[prod.id] ?? '';
            return (
              <View key={prod.id} style={styles.listItem}>
                <Text style={styles.listText}>{prod.name} - ₱{prod.price} (Stock: {prod.stock})</Text>
                <TextInput style={styles.input} placeholder="Quantity" keyboardType="numeric"
                  value={qty} onChangeText={v=>setQtyByProduct(prev=>({...prev,[prod.id]:v}))}
                />
                <TouchableOpacity style={styles.addButton} onPress={()=>addToSale(prod,qty)}>
                  <Text style={styles.addButtonText}>Add to Receipt</Text>
                </TouchableOpacity>
              </View>
            );
          })}
          {renderReceipt()}
        </ScrollView>
      );

      case 'Product List': 
  return (
    <View style={styles.content}>
      <Text style={styles.header}>📦 Products</Text>

      {/* Search Bar */}
      <TextInput
        style={styles.searchBar}
        placeholder="Search products..."
        value={searchQuery}
        onChangeText={setSearchQuery}
      />

      {/* Product List */}
      <ScrollView contentContainerStyle={{ paddingBottom: 80 }}>
        {products
          .filter(prod =>
            prod.name.toLowerCase().includes(searchQuery.toLowerCase())
          )
          .map(prod => (
            <View key={prod.id} style={styles.productCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.productName}>{prod.name}</Text>
                <Text style={styles.productCategory}>
                  Category: {prod.category || "Uncategorized"}
                </Text>
                <Text style={styles.productInfo}>₱{prod.price}</Text>
                <Text style={styles.productStock}>Stock: {prod.stock}</Text>
              </View>

              <View style={styles.actionBtns}>
                 <TouchableOpacity 
                  style={styles.stockBtn} 
                  onPress={() => openAddStockModal(prod)}>
                  <Text style={styles.btnText}>+ Stock</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={styles.editBtn} 
                  onPress={() => handleEditProduct(prod)}>
                  <Text style={styles.btnText}>Edit</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={styles.deleteBtn} 
                  onPress={() => handleDeleteProduct(prod.id)}>
                  <Text style={styles.btnText}>Delete</Text>
                </TouchableOpacity>

                
              </View>
            </View>
          ))}
      </ScrollView>

      {/* ✅ Place the Add Stock Modal OUTSIDE the map, but INSIDE the case return */}
      <Modal
        visible={stockModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setStockModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              Add Stock for {selectedProduct?.name}
            </Text>

            <TextInput
              style={styles.modalInput}
              placeholder="Enter quantity"
              keyboardType="numeric"
              value={stockQuantity}
              onChangeText={setStockQuantity}
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={async () => {
                  const qty = parseInt(stockQuantity);
                  if (!qty || qty <= 0) {
                    Alert.alert("Invalid", "Please enter a valid quantity");
                    return;
                  }

                  try {
                    const { error } = await supabase
                      .from("products")
                      .update({ stock: selectedProduct.stock + qty })
                      .eq("id", selectedProduct.id);

                    if (error) throw error;

                    Alert.alert("Success", `Added ${qty} to stock`);
                    setStockModalVisible(false);
                    fetchProducts(); // refresh list
                  } catch (err) {
                    Alert.alert("Error", err.message);
                  }
                }}
              >
                <Text style={styles.btnText}>Save</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => setStockModalVisible(false)}
              >
                <Text style={styles.btnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );


     case 'Add Product':
        return (
          <ScrollView keyboardShouldPersistTaps="handled" style={styles.content}>
            <Text style={styles.header}>{editingProduct ? '✏️ Edit Product' : '➕ Add Product'}</Text>
            <TextInput style={styles.input} placeholder="Product Name" value={name} onChangeText={setName} />
            <TextInput style={styles.input} placeholder="Description" value={description} onChangeText={setDescription} />
            <TextInput style={styles.input} placeholder="Price" keyboardType="numeric" value={price} onChangeText={setPrice} />
            <TextInput style={styles.input} placeholder="Stock" keyboardType="numeric" value={stock} onChangeText={setStock} />
            <Picker selectedValue={category} style={styles.input} onValueChange={(itemValue) => setCategory(itemValue)}>
              <Picker.Item label="Perfume" value="Perfume" />
              <Picker.Item label="Hair Product" value="Hair Product" />
              <Picker.Item label="Other Product" value="Other Product" />
             
            </Picker>
            <TouchableOpacity style={styles.imageButton} onPress={pickImage}>
              <Text style={styles.imageButtonText}>{image ? 'Change Image' : 'Pick an Image'}</Text>
            </TouchableOpacity>
            {image && <Image source={{ uri: image }} style={styles.imagePreview} />}
            <TouchableOpacity style={styles.addButton} onPress={editingProduct ? updateProduct : addProduct}>
              <Text style={styles.addButtonText}>{editingProduct ? 'Update Product' : 'Add Product'}</Text>
            </TouchableOpacity>
          </ScrollView>
        );

     case 'Customers': return (
  <ScrollView style={styles.content}>
    <Text style={styles.header}> 👥 Customers</Text>
    
    {/* 🔍 Search Bar */}
    <TextInput
      style={styles.searchInput}
      placeholder="Search by name, email, or phone..."
      value={searchQuery}
      onChangeText={setSearchQuery}
    />

    {filteredCustomers.map(c => (
      <View key={c.id} style={styles.customerCard}>
        <Text style={styles.customerName}>{c.full_name || 'No Name'}</Text>
        <Text style={styles.customerInfo}>📧 {c.email || 'No Email'}</Text>
        <Text style={styles.customerInfo}>📞 {c.phone_number || 'No Phone'}</Text>
        <Text style={styles.customerInfo}>🏠 {c.address || 'No Address'}</Text>
        <Text style={[
          styles.customerStatus, 
          c.status === 'blocked' ? styles.statusBlocked : styles.statusActive
        ]}>
          Status: {c.status}
        </Text>
        <TouchableOpacity 
          style={[
            styles.blockButton, 
            c.status === 'blocked' ? styles.unblockButton : styles.blockButton
          ]} 
          onPress={() => toggleBlockCustomer(c.id, c.status)}
        >
          <Text style={styles.blockButtonText}>
            {c.status === 'blocked' ? 'Unblock Customer' : 'Block Customer'}
          </Text>
        </TouchableOpacity>
      </View>
    ))}
  </ScrollView>
);

      
      case 'Sales': 
  return (
    <ScrollView style={styles.content}>
      <Text style={styles.header}>📈 Sales in store</Text>

      {movements.length === 0 ? (
        <Text style={{ textAlign: "center", marginTop: 20, color: "#777" }}>
          No movements yet.
        </Text>
      ) : (
        movements.map(m => (
          <View key={m.id} style={styles.movementCard}>
            <Text style={styles.movementProduct}>{m.product_name}</Text>
            
            <Text style={styles.movementDetail}>
              Quantity: {m.delta} ({m.reason})
            </Text>

            <Text style={styles.movementDate}>
              {new Date(m.created_at).toLocaleString()}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );

      default: return null;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.navbar}>

         <TouchableOpacity onPress={() => setCurrentView('Home')}>
             <Text style={[styles.navItem, currentView === 'Home' && styles.navItemActive]}> Home</Text>
         </TouchableOpacity>

        <TouchableOpacity onPress={() => setCurrentView('messages')}>
             <Text style={[styles.navItem, currentView === 'messages' && styles.navItemActive]}> Messages</Text>
        </TouchableOpacity>

        {['Sell Products','Product List','Add Product','Customers','Sales'].map(v=>(
          <TouchableOpacity key={v} onPress={()=>setCurrentView(v)} style={[styles.navItem,currentView===v && styles.navItemActive]}>
            <Text style={styles.navText}>{v}</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity onPress={handleLogout} style={styles.navItem}><Text style={styles.navText}>Logout</Text></TouchableOpacity>
      </View>

      <View style={styles.content}>
       {/* 👇 Section Changes Here */}
       {renderContent()}
       </View>
       
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:{flex:1,backgroundColor:'#fff',marginTop:30},
  navbar:{flexDirection:'row',flexWrap:'wrap',backgroundColor:'#eee',padding:5},
  navItem:{margin:3,padding:5,backgroundColor:'#ccc',borderRadius:5},
  navItemActive:{backgroundColor:'#388e3c'},
  navText:{fontSize:12},
  content:{flex:1,padding:5},
  header:{fontSize:18,fontWeight:'bold',marginBottom:10,textAlign:'center'},
  listItem:{padding:10,borderBottomWidth:1,borderColor:'#ddd'},
  listText:{fontSize:14},
  link:{color:'blue',marginHorizontal:5},
  input:{borderWidth:1,borderColor:'#999',borderRadius:5,padding:5,marginVertical:5},
  picker:{borderWidth:1,borderColor:'#999',borderRadius:5,marginVertical:5},
  
  imageButton: { backgroundColor: '#2980b9', padding: 10, borderRadius: 6, marginBottom: 8 },
  imageButtonText: { color: '#fff', textAlign: 'center', fontWeight: 'bold' },
  imagePreview: { width: '100%', height: 150, marginBottom: 10, borderRadius: 6 },
  addButton:{backgroundColor:'green',padding:8,borderRadius:5,marginVertical:5, marginBottom:60},
  addButtonText:{color:'#fff',textAlign:'center'},
  receiptContainer:{padding:10,borderWidth:1,borderColor:'#000',marginVertical:10, marginBottom:70},
  receiptHeader:{fontSize:16,fontWeight:'bold',textAlign:'center'},
  receiptSubHeader:{fontSize:14,textAlign:'center'},
  receiptDivider:{borderBottomWidth:1,borderColor:'#000',marginVertical:5},
  receiptRow:{flexDirection:'row',justifyContent:'space-between'},
  receiptName:{flex:2}, receiptQty:{flex:1}, receiptPrice:{flex:1}, receiptTotal:{flex:1,textAlign:'right'},
  receiptGrandTotal:{fontWeight:'bold',textAlign:'right',marginTop:5},
  receiptDate:{textAlign:'right',fontSize:10,color:'#555'},
  //customer styles
  customerCard:{
  backgroundColor:'#f9f9f9',
  borderRadius:8,
  padding:10,
  marginVertical:6,
  borderWidth:1,
  borderColor:'#ddd',
  marginBottom:60
},
customerName:{
  fontSize:16,
  fontWeight:'bold',
  marginBottom:5
},
customerInfo:{
  fontSize:14,
  color:'#555',
  marginBottom:2
},
customerStatus:{
  fontSize:14,
  fontWeight:'bold',
  marginTop:5
},
statusActive:{ color:"#388e3c" },
statusBlocked:{ color:"#e63946" },
blockButton:{
  backgroundColor:"#e63946",
  padding:6,
  borderRadius:5,
  marginTop:8
},
unblockButton:{
  backgroundColor:"#388e3c"
},
blockButtonText:{
  color:'#fff',
  textAlign:'center',
  fontWeight:'bold'
},

searchInput:{
  borderWidth:1,
  borderColor:'#ccc',
  borderRadius:8,
  padding:8,
  marginBottom:10,
  fontSize:14
},

//Dashboard styles
header:{
  fontSize:22,
  fontWeight:'bold',
  textAlign:'center',
  marginBottom:15
},
dashboardRow:{
  flexDirection:'row',
  justifyContent:'space-between',
  marginBottom:12
},
dashboardCard:{
  flex:1,
  backgroundColor:'#f9f9f9',
  padding:15,
  marginHorizontal:5,
  borderRadius:10,
  alignItems:'center',
  elevation:2, // Android shadow
  shadowColor:'#000', // iOS shadow
  
  shadowOpacity:0.1,
  shadowRadius:3,
  shadowOffset:{ width:0, height:2 }
},

dashboardNumber:{
  fontSize:20,
  fontWeight:'bold',
  color:'#ffffffff'
},
dashboardLabel:{
  fontSize:14,
  color:'#ffffffff',
  marginTop:5
},
subHeader:{
  fontSize:18,
  fontWeight:'bold',
  marginTop:20,
  marginBottom:10
},

// Productlist styles
searchBar: {
  backgroundColor: "#f1f1f1",
  borderRadius: 8,
  padding: 10,
  marginBottom: 12,
  fontSize: 16,
},

productCard: {
  flexDirection: "row",
  justifyContent: "space-between",
  alignItems: "center",
  backgroundColor: "#fff",
  padding: 15,
  borderRadius: 10,
  marginBottom: 10,
  shadowColor: "#000",
  shadowOpacity: 0.1,
  shadowRadius: 3,
  elevation: 2,
},

productName: {
  fontSize: 16,
  fontWeight: "bold",
  marginBottom: 3,
},

productInfo: {
  fontSize: 14,
  color: "#388e3c",
},

productStock: {
  fontSize: 13,
  color: "#555",
},

actionBtns: {
  flexDirection: "row",
  gap: 8,
},

editBtn: {
  backgroundColor: "#0a9dffff",
  paddingVertical: 6,
  paddingHorizontal: 12,
  borderRadius: 6,
  marginRight: 6,
},

deleteBtn: {
  backgroundColor: "#e63946",
  paddingVertical: 6,
  paddingHorizontal: 12,
  borderRadius: 6,
},

stockBtn: {
  backgroundColor: "#388e3c", 
  paddingVertical: 6,
  paddingHorizontal: 12,
  borderRadius: 6,
  marginLeft: 5,
},


btnText: {
  color: "#fff",
  fontWeight: "bold",
},

fab: {
  position: "absolute",
  bottom: 20,
  right: 20,
  backgroundColor: "#388e3c",
  width: 55,
  height: 55,
  borderRadius: 30,
  alignItems: "center",
  justifyContent: "center",
  shadowColor: "#000",
  shadowOpacity: 0.2,
  shadowRadius: 3,
  elevation: 3,
},

fabText: {
  fontSize: 26,
  color: "#fff",
  fontWeight: "bold",
},

modalOverlay: {
  flex: 1,
  backgroundColor: "rgba(0,0,0,0.5)",
  justifyContent: "center",
  alignItems: "center",
},
modalContent: {
  width: "80%",
  backgroundColor: "#fff",
  borderRadius: 10,
  padding: 20,
  elevation: 5,
},
modalTitle: {
  fontSize: 18,
  fontWeight: "bold",
  marginBottom: 12,
},
modalInput: {
  borderWidth: 1,
  borderColor: "#ccc",
  borderRadius: 8,
  padding: 10,
  marginBottom: 16,
  fontSize: 16,
},
modalButtons: {
  flexDirection: "row",
  justifyContent: "space-between",
},
saveBtn: {
  backgroundColor: "#4CAF50",
  paddingVertical: 10,
  paddingHorizontal: 16,
  borderRadius: 6,
},


//Movements styles 
movementCard: {
  backgroundColor: "#fff",
  padding: 15,
  borderRadius: 10,
  marginBottom: 10,
  shadowColor: "#000",
  shadowOpacity: 0.1,
  shadowRadius: 3,
  elevation: 2,
  marginBottom:60
},

movementProduct: {
  fontSize: 16,
  fontWeight: "bold",
  marginBottom: 5,
},

movementDetail: {
  fontSize: 14,
  color: "#388e3c",
},

movementDate: {
  fontSize: 12,
  color: "#999",
  marginTop: 5,
},

});