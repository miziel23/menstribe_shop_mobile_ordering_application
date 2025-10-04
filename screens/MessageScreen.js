// screens/MessageScreen.js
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
  Keyboard,
  TouchableWithoutFeedback,
  Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { supabase } from '../lib/supabaseClient';

export default function MessageScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [userId, setUserId] = useState(null);
  const flatListRef = useRef();
  const channelRef = useRef(null);

  // Load current user
  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error) {
        console.error('Error fetching user:', error.message);
        return;
      }
      if (!user) {
        Alert.alert('Not logged in', 'Please log in to access messages.');
        return;
      }
      setUserId(user.id);
    };
    fetchUser();
  }, []);

  // Load messages & subscribe to real-time updates
  useEffect(() => {
    if (!userId) return;

    const loadMessages = async () => {
      const { data: existingMessages, error } = await supabase
        .from('messages')
        .select('*')
        .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
        .order('created_at', { ascending: false });

      if (error) console.error('Error fetching messages:', error.message);
      if (existingMessages) setMessages(existingMessages);

      // Mark unread messages as read
      const { error: updateError } = await supabase
        .from('messages')
        .update({ read: true })
        .eq('receiver_id', userId)
        .eq('read', false);

      if (updateError) console.error('Failed to mark messages as read:', updateError.message);
    };

    loadMessages();

    // Real-time subscription
    const channel = supabase
      .channel(`messages:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const newMessage = payload.new;
          if (newMessage.sender_id === userId || newMessage.receiver_id === userId) {
            setMessages(prev => [newMessage, ...prev]);
          }
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      if (channelRef.current) supabase.removeChannel(channelRef.current);
    };
  }, [userId]);

  // Auto scroll to newest message
  useEffect(() => {
    if (messages.length > 0 && flatListRef.current) {
      flatListRef.current.scrollToOffset({ offset: 0, animated: true });
    }
  }, [messages]);

  // Send message function
  const sendMessage = async () => {
    if (!input.trim() || !userId) return;

    const adminId = '5e3bc58c-befc-4eee-8d5d-a615444e9a30'; // Admin ID

    const { error } = await supabase.from('messages').insert([
      {
        sender_id: userId,
        receiver_id: adminId,
        message: input.trim(),
        read: false,
      },
    ]);

    if (error) console.error('Error sending message:', error.message);
    else setInput('');
  };

  // Render each message
  const renderItem = ({ item }) => {
    const isMe = item.sender_id === userId;
    return (
      <View style={[styles.messageBubble, isMe ? styles.myMessage : styles.adminMessage]}>
        <Text style={[styles.messageText, !isMe && { color: '#000' }]}>{item.message}</Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Menstribe Shop</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Messages */}
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderItem}
            contentContainerStyle={{ padding: 12, paddingBottom: 12 }}
            style={{ flex: 1 }}
            inverted
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          />
        </TouchableWithoutFeedback>

        {/* Input Row */}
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
    </SafeAreaView>
  );
}

// Styles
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
  },
  backButton: { padding: 4 },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  messageBubble: {
    maxWidth: '75%',
    padding: 10,
    borderRadius: 12,
    marginVertical: 4,
  },
  myMessage: { backgroundColor: '#388e3c', alignSelf: 'flex-end', borderBottomRightRadius: 0 },
  adminMessage: { backgroundColor: '#f0f0f0', alignSelf: 'flex-start', borderBottomLeftRadius: 0 },
  messageText: { color: '#fff' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderColor: '#ccc',
    backgroundColor: '#fff',
  },
  input: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
    marginRight: 8,
    marginTop: 10,
  },
  sendButton: {
    backgroundColor: '#388e3c',
    marginTop: 10,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  sendText: { color: '#fff', fontWeight: 'bold' },
});
