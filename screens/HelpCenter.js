// screens/HelpCenter.js
import React, { useState } from 'react';
import { 
  SafeAreaView, 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  FlatList, 
  Modal, 
  ScrollView 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

export default function HelpCenter() {
  const navigation = useNavigation();
  const [selectedTopic, setSelectedTopic] = useState(null);

  const topics = [
    {
      id: '1',
      title: 'Orders & Shipping',
      content: 'Track your orders, estimated delivery times, and shipping issues.',
    },
    {
      id: '2',
      title: 'Returns & Refunds',
      content: 'Learn how to request returns, refunds, and report missing items.',
    },
    {
      id: '3',
      title: 'Payment Issues',
      content: 'Troubleshoot payment failures, card issues, and wallet problems.',
    },
    {
      id: '4',
      title: 'Account Security',
      content: 'Manage your password, two-factor authentication, and account safety.',
    },
    {
      id: '5',
      title: 'Contact Us',
      content: 'Reach our support team via chat, email, or phone.',
    },
  ];

  const renderTopic = ({ item }) => (
    <TouchableOpacity 
      style={styles.topicCard} 
      onPress={() => setSelectedTopic(item)}
    >
      <Text style={styles.topicTitle}>{item.title}</Text>
      <Ionicons name="chevron-forward-outline" size={20} color="#555" />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#388e3c" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Help Center</Text>
        <View style={{ width: 24 }} /> {/* Placeholder for alignment */}
      </View>

      {/* List of Topics */}
      <FlatList
        data={topics}
        keyExtractor={(item) => item.id}
        renderItem={renderTopic}
        contentContainerStyle={{ padding: 15 }}
      />

      {/* Modal for topic details */}
      <Modal
        visible={!!selectedTopic}
        animationType="slide"
        transparent
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{selectedTopic?.title}</Text>
            <ScrollView style={{ marginTop: 10 }}>
              <Text style={styles.modalText}>{selectedTopic?.content}</Text>
            </ScrollView>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => setSelectedTopic(null)}
            >
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#e8f5e9' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    marginTop:25,
    borderBottomWidth: 1,
    borderColor: '#ddd',
    backgroundColor: '#fff',
    justifyContent: 'space-between',
  },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#388e3c' },
  topicCard: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    elevation: 1,
  },
  topicTitle: { fontSize: 16, color: '#333' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 20,
    maxHeight: '80%',
  },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#388e3c' },
  modalText: { fontSize: 14, color: '#555', lineHeight: 20 },
  closeBtn: {
    marginTop: 20,
    backgroundColor: '#388e3c',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  closeText: { color: '#fff', fontWeight: 'bold' },
});
