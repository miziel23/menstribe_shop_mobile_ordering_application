// screens/AdminMessageScreen.js
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { supabase } from '../lib/supabaseClient';

export default function AdminMessageScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [unreadCounts, setUnreadCounts] = useState({});
  const flatListRef = useRef();
  const channelRef = useRef(null);

  const adminId = '5e3bc58c-befc-4eee-8d5d-a615444e9a30';

  useEffect(() => {
    const init = async () => {
      const { data: existingMessages, error } = await supabase
        .from('messages')
        .select('*')
        .or(`sender_id.eq.${adminId},receiver_id.eq.${adminId}`)
        .order('created_at', { ascending: false });

      if (!error && existingMessages) {
        setMessages(existingMessages);

        const uniqueIds = new Set();
        existingMessages.forEach((msg) => {
          const otherId = msg.sender_id === adminId ? msg.receiver_id : msg.sender_id;
          if (otherId && otherId !== adminId) uniqueIds.add(otherId);
        });

        const counts = {};
        existingMessages.forEach(msg => {
          const otherId = msg.sender_id === adminId ? msg.receiver_id : msg.sender_id;
          if (otherId && msg.receiver_id === adminId && !msg.read) {
            counts[msg.sender_id] = (counts[msg.sender_id] || 0) + 1;
          }
        });
        setUnreadCounts(counts);

        if (uniqueIds.size > 0) {
          const { data: customerRows } = await supabase
            .from('customers')
            .select('user_id, full_name, profile_pic')
            .in('user_id', Array.from(uniqueIds));

          const mapped = Array.from(uniqueIds).map((id) => {
            const customer = customerRows?.find((c) => c.user_id === id);
            const lastMsg = existingMessages.find(
              (m) => m.sender_id === id || m.receiver_id === id
            );
            return {
              id,
              name: customer ? customer.full_name : id.substring(0, 6),
              profile_pic: customer ? customer.profile_pic : null,
              lastMessage: lastMsg ? lastMsg.message : '',
              lastTime: lastMsg ? lastMsg.created_at : null,
            };
          });
          setCustomers(mapped);
        }
      }

      const channel = supabase
        .channel('messages_admin')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'messages' },
          async (payload) => {
            const newMessage = payload.new;
            if (newMessage.sender_id !== adminId && newMessage.receiver_id !== adminId) return;

            setMessages((prev) => {
              if (prev.some((m) => m.id === newMessage.id)) return prev;
              return [newMessage, ...prev];
            });

            const otherId =
              newMessage.sender_id === adminId
                ? newMessage.receiver_id
                : newMessage.sender_id;

            if (newMessage.receiver_id === adminId && newMessage.sender_id === otherId) {
              setUnreadCounts((prev) => ({
                ...prev,
                [otherId]: (prev[otherId] || 0) + 1,
              }));
            }

            setCustomers((prev) => {
              const existing = prev.find((c) => c.id === otherId);
              if (existing) {
                return [
                  {
                    ...existing,
                    lastMessage: newMessage.message,
                    lastTime: newMessage.created_at,
                  },
                  ...prev.filter((c) => c.id !== otherId),
                ];
              } else {
                (async () => {
                  const { data: customer } = await supabase
                    .from('customers')
                    .select('user_id, full_name, profile_pic')
                    .eq('user_id', otherId)
                    .single();

                  setCustomers((curr) => [
                    {
                      id: otherId,
                      name: customer ? customer.full_name : otherId.substring(0, 6),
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
        )
        .subscribe();

      channelRef.current = channel;
    };

    init();

    return () => {
      if (channelRef.current) supabase.removeChannel(channelRef.current);
    };
  }, []);

  useEffect(() => {
    if (selectedCustomer) {
      supabase
        .from('messages')
        .update({ read: true })
        .eq('sender_id', selectedCustomer)
        .eq('receiver_id', adminId)
        .eq('read', false)
        .then(({ error }) => {
          if (!error) {
            setUnreadCounts((prev) => ({ ...prev, [selectedCustomer]: 0 }));
          }
        });
    }
  }, [selectedCustomer]);

  const sendMessage = async () => {
    if (!input.trim() || !selectedCustomer) return;

    const { error } = await supabase.from('messages').insert([
      {
        sender_id: adminId,
        receiver_id: selectedCustomer,
        message: input.trim(),
        read: false,
      },
    ]);

    if (!error) setInput('');
    else console.error('Send error:', error.message);
  };

  const messagesForChat = messages.filter(
    (m) => m.sender_id === selectedCustomer || m.receiver_id === selectedCustomer
  );

  const renderMessage = ({ item }) => {
    const isMe = item.sender_id === adminId;
    const senderProfile = isMe ? null : customers.find(c => c.id === item.sender_id)?.profile_pic;

    return (
      <View style={[styles.messageContainer, isMe ? { justifyContent: 'flex-end' } : { justifyContent: 'flex-start' }]}>
        {!isMe && senderProfile && <Image source={{ uri: senderProfile }} style={styles.messageAvatar} />}
        <View style={[styles.messageBubble, isMe ? styles.myMessage : styles.customerMessage]}>
          <Text style={[styles.messageText, !isMe && { color: '#000' }]}>{item.message}</Text>
        </View>
      </View>
    );
  };

  const renderCustomer = ({ item }) => (
    <TouchableOpacity style={styles.customerRow} onPress={() => setSelectedCustomer(item.id)}>
      {item.profile_pic ? (
        <Image source={{ uri: item.profile_pic }} style={styles.avatar} />
      ) : (
        <Ionicons name="person-circle" size={40} color="#388e3c" />
      )}
      <View style={{ marginLeft: 10, flex: 1 }}>
        <Text style={styles.customerName}>{item.name}</Text>
        <Text style={styles.lastMessage} numberOfLines={1}>
          {item.lastMessage}
        </Text>
      </View>
      {unreadCounts[item.id] > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{unreadCounts[item.id]}</Text>
        </View>
      )}
    </TouchableOpacity>
  );

  const selectedCustomerData = customers.find(c => c.id === selectedCustomer);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={styles.header}>
        {selectedCustomer ? (
          <>
            <TouchableOpacity onPress={() => setSelectedCustomer(null)} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color="#fff" />
            </TouchableOpacity>
            {selectedCustomerData && (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {selectedCustomerData.profile_pic ? (
                  <Image source={{ uri: selectedCustomerData.profile_pic }} style={styles.headerAvatar} />
                ) : (
                  <Ionicons name="person-circle" size={36} color="#fff" style={{ marginRight: 8 }} />
                )}
                <Text style={styles.headerTitle}>{selectedCustomerData.name}</Text>
              </View>
            )}
            <View style={{ width: 40 }} />
          </>
        ) : (
          <View style={styles.inboxHeader}>
            <Ionicons name="mail-outline" size={20} color="#fff" style={{ marginRight: 6 }} />
            <Text style={styles.headerTitle}>Inbox</Text>
          </View>
        )}
      </View>

      {selectedCustomer ? (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 80}
        >
          <FlatList
            ref={flatListRef}
            data={messagesForChat}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderMessage}
            contentContainerStyle={{ padding: 12, flexGrow: 1, justifyContent: 'flex-end' }}
            style={{ flex: 1 }}
            inverted
            keyboardShouldPersistTaps="handled"
          />

          <View style={[styles.inputRow, { paddingBottom: insets.bottom }]}>
            <TextInput
              style={styles.input}
              placeholder="Type a message..."
              value={input}
              onChangeText={setInput}
              returnKeyType="send"
              onSubmitEditing={sendMessage}
            />
            <TouchableOpacity style={styles.sendButton} onPress={sendMessage}>
              <Text style={styles.sendText}>Send</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      ) : (
        <FlatList
          data={customers}
          keyExtractor={(item) => item.id}
          renderItem={renderCustomer}
          contentContainerStyle={{ padding: 12 }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 50,
    backgroundColor: '#388e3c',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderColor: '#2e7d32',
    marginTop:0,
  },
  inboxHeader: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backButton: { padding: 4 },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  headerAvatar: { width: 36, height: 36, borderRadius: 18, marginRight: 8 },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: '#eee',
  },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#ddd' },
  customerName: { fontSize: 16, fontWeight: 'bold' },
  lastMessage: { fontSize: 14, color: '#666', marginTop: 2, maxWidth: 220 },
  badge: {
    position: 'absolute',
    right: 10,
    top: 10,
    backgroundColor: 'red',
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 2,
    minWidth: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
  messageContainer: { flexDirection: 'row', alignItems: 'flex-end', marginVertical: 4 },
  messageAvatar: { width: 32, height: 32, borderRadius: 16, marginRight: 8 },
  messageBubble: { maxWidth: '75%', padding: 10, borderRadius: 12 },
  myMessage: { backgroundColor: '#388e3c', alignSelf: 'flex-end', borderBottomRightRadius: 0 },
  customerMessage: { backgroundColor: '#f0f0f0', alignSelf: 'flex-start', borderBottomLeftRadius: 0 },
  messageText: { color: '#fff' },
  inputRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderTopWidth: 1, borderColor: '#ccc', backgroundColor: '#fff' },
  input: { flex: 1, backgroundColor: '#f0f0f0', borderRadius: 20, paddingHorizontal: 16, paddingVertical: Platform.OS === 'ios' ? 12 : 8, marginRight: 8, marginTop: 10 },
  sendButton: { backgroundColor: '#388e3c', marginTop: 10, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10 },
  sendText: { color: '#fff', fontWeight: 'bold' },
});
