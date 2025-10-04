// screens/AddressBook.js
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Alert,
  Modal,
  TextInput,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabaseClient';
import { useNavigation } from '@react-navigation/native';

export default function AddressBook({ route, navigation }) {
  const [addresses, setAddresses] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingAddress, setEditingAddress] = useState(null);

  const [Recipient_name, setRecipient_name] = useState('');
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [province, setProvince] = useState('');
  const [postalCode, setPostalCode] = useState('');

  // Optional callback passed via route for selecting an address
  const onSelectAddress = route?.params?.onSelectAddress || null;

  // Track currently selected address ID
  const [selectedAddressId, setSelectedAddressId] = useState(null);

  useEffect(() => {
    fetchAddresses();
  }, []);

  const fetchAddresses = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from('addresses')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) return Alert.alert('Error', error.message);

    setAddresses(data);
  };

  const openAddModal = () => {
    setEditingAddress(null);
    setRecipient_name('');
    setPhone('');
    setStreet('');
    setCity('');
    setProvince('');
    setPostalCode('');
    setModalVisible(true);
  };

  const openEditModal = (address) => {
    setEditingAddress(address);
    setRecipient_name(address.Recipient_name);
    setPhone(address.phone);
    setStreet(address.street);
    setCity(address.city);
    setProvince(address.province);
    setPostalCode(address.postal_code);
    setModalVisible(true);
  };

  const saveAddress = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    if (!Recipient_name || !phone || !street || !city || !province || !postalCode) {
      return Alert.alert('Error', 'Please fill all fields');
    }

    let res;
    if (editingAddress) {
      res = await supabase
        .from('addresses')
        .update({
          Recipient_name,
          phone,
          street,
          city,
          province,
          postal_code: postalCode,
        })
        .eq('id', editingAddress.id);
    } else {
      res = await supabase.from('addresses').insert([
        {
          user_id: user.id,
          Recipient_name,
          phone,
          street,
          city,
          province,
          postal_code: postalCode,
        },
      ]);
    }

    if (res.error) return Alert.alert('Error', res.error.message);

    setModalVisible(false);
    fetchAddresses();
  };

  const deleteAddress = async (id) => {
    const { error } = await supabase.from('addresses').delete().eq('id', id);
    if (error) return Alert.alert('Error', error.message);

    // If deleted address was selected, clear selection
    if (id === selectedAddressId) setSelectedAddressId(null);

    fetchAddresses();
  };

  const selectAddress = (address) => {
    setSelectedAddressId(address.id); // Only one selected at a time

    if (onSelectAddress) {
      onSelectAddress(address);
      navigation.goBack();
    } else {
      Alert.alert('Selected Address', `${address.Recipient_name}, ${address.street}, ${address.city}`);
    }
  };

  const renderAddress = ({ item }) => (
    <TouchableOpacity
      style={[
        styles.addressCard,
        selectedAddressId === item.id && styles.selectedCard,
      ]}
      onPress={() => selectAddress(item)}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.addressName}>
          {item.Recipient_name} - {item.phone}
        </Text>
        <Text style={styles.addressText}>
          {item.street}, {item.city}, {item.province}, {item.postal_code}
        </Text>
      </View>
      <View style={styles.actions}>
        {/* Highlight selection */}
        {selectedAddressId === item.id && (
          <Ionicons name="checkmark-circle" size={24} color="#388e3c" />
        )}

        {/* Edit Button */}
        <TouchableOpacity onPress={() => openEditModal(item)}>
          <Ionicons name="create-outline" size={22} color="#007bff" />
        </TouchableOpacity>

        {/* Delete Button */}
        <TouchableOpacity onPress={() => deleteAddress(item.id)}>
          <Ionicons name="trash-outline" size={22} color="red" />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="black" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}> My Address</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Address List */}
      <FlatList
        data={addresses}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderAddress}
        ListEmptyComponent={
          <Text style={{ textAlign: 'center', marginTop: 20 }}>No address found</Text>
        }
        contentContainerStyle={{ padding: 15 }}
      />

      {/* Add New Address Button */}
      <TouchableOpacity style={styles.addBtn} onPress={openAddModal}>
        <Text style={styles.addText}>+ Add New Address</Text>
      </TouchableOpacity>

      {/* Add/Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ScrollView>
              <Text style={styles.modalTitle}>
                {editingAddress ? 'Edit Address' : 'Add New Address'}
              </Text>

              <TextInput
                style={styles.input}
                placeholder="Recipient's Name"
                value={Recipient_name}
                onChangeText={setRecipient_name}
              />
              <TextInput
                style={styles.input}
                placeholder="Phone Number"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />
              <TextInput
                style={styles.input}
                placeholder="House No./Street/Barangay"
                value={street}
                onChangeText={setStreet}
              />
              <TextInput
                style={styles.input}
                placeholder="City"
                value={city}
                onChangeText={setCity}
              />
              <TextInput
                style={styles.input}
                placeholder="Province"
                value={province}
                onChangeText={setProvince}
              />
              <TextInput
                style={styles.input}
                placeholder="Postal Code"
                keyboardType="numeric"
                value={postalCode}
                onChangeText={setPostalCode}
              />

              <View style={styles.modalButtons}>
                <TouchableOpacity style={styles.saveBtn} onPress={saveAddress}>
                  <Text style={styles.saveText}>Save</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f9f9f9' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    marginTop: 25,
    borderBottomWidth: 1,
    borderBottomColor: '#ddd',
    backgroundColor: '#fff',
    justifyContent: 'space-between',
  },
  headerTitle: { fontSize: 20, fontWeight: 'bold', textAlign: 'center', color: '#388e3c' },

  addressCard: {
    backgroundColor: '#fff',
    padding: 15,
    marginBottom: 10,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    elevation: 1,
  },
  selectedCard: {
    borderWidth: 2,
    borderColor: '#388e3c',
  },
  addressName: { fontWeight: 'bold', marginBottom: 5 },
  addressText: { color: '#555', fontSize: 13 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },

  addBtn: {
    backgroundColor: '#388e3c',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    margin: 15,
    marginBottom: 60,
  },
  addText: { color: '#fff', fontWeight: 'bold' },

  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: {
    width: '90%',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 15 },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  saveBtn: {
    flex: 1,
    backgroundColor: '#388e3c',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginRight: 10,
  },
  saveText: { color: '#fff', fontWeight: 'bold' },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#ccc',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelText: { color: '#333', fontWeight: 'bold' },
});
