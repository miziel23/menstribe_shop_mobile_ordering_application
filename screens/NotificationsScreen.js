import React, { useEffect, useState, useRef } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, Alert, SafeAreaView } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabaseClient';

export default function NotificationsScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { notifications: initialNotifications = [], setNotificationCount } = route.params || {};
  
  const [notifications, setNotifications] = useState(initialNotifications);
  const channelRef = useRef(null);

  // Sort notifications: unread first
  const sortNotifications = (notifs) => {
    const unread = notifs.filter(n => !n.read);
    const read = notifs.filter(n => n.read);
    return [...unread, ...read];
  };

  // Subscribe to real-time notifications
  useEffect(() => {
    const subscribeNotifications = async () => {
      // Broadcast notifications for all users (user_id null)
      const broadcastChannel = supabase
        .channel('notifications_broadcast')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=is.null' },
          (payload) => {
            const newNotif = payload.new;
            setNotifications(prev => sortNotifications([newNotif, ...prev]));
            setNotificationCount && setNotificationCount(prev => prev + 1);
          }
        )
        .subscribe();

      // Personal notifications for the logged-in user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const personalChannel = supabase
        .channel(`notifications_${user.id}`)
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
          (payload) => {
            const newNotif = payload.new;
            setNotifications(prev => sortNotifications([newNotif, ...prev]));
            setNotificationCount && setNotificationCount(prev => prev + 1);
          }
        )
        .subscribe();

      channelRef.current = [broadcastChannel, personalChannel];
    };

    subscribeNotifications();

    return () => {
      if (channelRef.current) {
        channelRef.current.forEach(channel => supabase.removeChannel(channel));
      }
    };
  }, []);

  // Handle tap: mark single notification as read
  const handlePress = async (notif) => {
    if (!notif.read) {
      try {
        await supabase
          .from('notifications')
          .update({ read: true })
          .eq('id', notif.id);

        setNotifications(prev =>
          sortNotifications(prev.map(n => n.id === notif.id ? { ...n, read: true } : n))
        );

        setNotificationCount && setNotificationCount(prev => Math.max(prev - 1, 0));
      } catch (err) {
        console.error('Error marking notification as read:', err);
      }
    }

    Alert.alert('Notification', notif.message || 'No message available');
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={[styles.itemContainer, item.read ? styles.read : styles.unread]}
      onPress={() => handlePress(item)}
    >
      <Text style={styles.message}>{item.message}</Text>
      <Text style={styles.time}>{new Date(item.created_at).toLocaleString()}</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Notifications List */}
      {notifications.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No notifications</Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: 20 }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#e8f5e9' },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    paddingHorizontal: 10, 
    paddingVertical: 12, 
    marginTop: 25,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#ccc'
  },
  backButton: { width: 40, alignItems: 'flex-start' },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#388e3c', textAlign: 'center', flex: 1 },
  itemContainer: { padding: 15, borderRadius: 10, marginHorizontal: 10, marginVertical: 5, backgroundColor: '#fff' },
  unread: { backgroundColor: '#dcedc8' }, // highlighted
  read: { backgroundColor: '#f5f5f5' },
  message: { fontSize: 14, fontWeight: '500', color: '#333' },
  time: { fontSize: 12, color: '#666', marginTop: 4 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontSize: 16, color: '#999' },
});
