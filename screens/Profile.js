// screens/Profile.js
import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import { supabase } from '../lib/supabaseClient';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { decode } from 'base64-arraybuffer';
import * as ImageManipulator from 'expo-image-manipulator';

export default function Profile() {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [profilePic, setProfilePic] = useState(null);

  const [editVisible, setEditVisible] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);

  const [newFullName, setNewFullName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const passwordPolicy = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;

  // ---------------- FETCH PROFILE ----------------
  useEffect(() => {
    const fetchProfile = async () => {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        Alert.alert('Error', 'User not logged in');
        return;
      }

      setEmail(user.email);

      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (data) {
        setFullName(data.full_name || 'Guest User');
        setUsername(data.username || '');
        setProfilePic(data.profile_pic ? data.profile_pic.trim() : null);
      }
    };

    fetchProfile();
  }, []);

  // ---------------- IMAGE PICKER ----------------
  const pickImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission required', 'Permission to access media library is required!');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1,
      });

      if (!result.canceled) {
        const uri = result.assets[0].uri;
        setProfilePic(uri);
        await uploadProfilePic(uri);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick image.');
    }
  };

  const uploadProfilePic = async (uri) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.id) return;

      const fileExt = uri.split('.').pop();
      const filePath = `profile_${user.id}.${fileExt}`;

      const manipResult = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: 512 } }],
        { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
      );

      const base64 = await FileSystem.readAsStringAsync(manipResult.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const binary = decode(base64);

      const { error: uploadError } = await supabase.storage
        .from('profile-images')
        .upload(filePath, binary, {
          contentType: `image/${fileExt}`,
          upsert: true,
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from('profile-images').getPublicUrl(filePath);
      const publicUrl = data.publicUrl.trim();

      await supabase
        .from('customers')
        .update({ profile_pic: publicUrl })
        .eq('user_id', user.id);

      setProfilePic(publicUrl);

      Alert.alert('Success', 'Profile picture updated successfully!');
    } catch (error) {
      console.error('Upload error:', error);
      Alert.alert('Error', 'Failed to update profile picture.');
    }
  };

  // ---------------- EDIT PROFILE ----------------
  const openEditModal = () => {
    setNewFullName(fullName);
    setNewUsername(username);
    setNewEmail(email);
    setEditVisible(true);
  };

  const saveProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error: profileError } = await supabase
        .from('customers')
        .update({
          full_name: newFullName,
          username: newUsername,
        })
        .eq('user_id', user.id);

      if (profileError) throw profileError;

      if (newEmail !== email) {
        const { error: emailError } = await supabase.auth.updateUser({
          email: newEmail,
        });
        if (emailError) throw emailError;
      }

      setFullName(newFullName);
      setUsername(newUsername);
      setEmail(newEmail);

      setEditVisible(false);
      Alert.alert('Success', 'Profile updated successfully!');
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to update profile');
    }
  };

  // ---------------- CHANGE PASSWORD ----------------
  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert('Error', 'Please fill all fields');
      return;
    }

    if (!passwordPolicy.test(newPassword)) return;

    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'New passwords do not match');
      return;
    }

    try {
      const { data: { user }, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password: currentPassword
      });

      if (signInError || !user) {
        Alert.alert('Error', 'Current password is incorrect');
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;

      Alert.alert('Success', 'Password changed successfully');
      setPasswordVisible(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      Alert.alert('Error', 'Failed to change password');
    }
  };

  // ---------------- LOGOUT ----------------
  const logout = async () => {
    await supabase.auth.signOut();
    Alert.alert('Logged Out', 'You have been logged out.');
    navigation.reset({ index: 0, routes: [{ name: 'Auth' }] });
  };

  return (
    <SafeAreaView style={styles.safeContainer}>
      <ScrollView style={styles.container}>
        {/* ---------------- HEADER ---------------- */}
        <View style={styles.header}>
          <TouchableOpacity onPress={pickImage}>
            {profilePic ? (
              <Image
                source={{ uri: `${profilePic}?t=${Date.now()}` }}
                style={styles.avatar}
              />
            ) : (
              <Image
                source={require('../assets/user.png')}
                style={styles.avatar}
              />
            )}
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.username}>{username || fullName}</Text>
            <Text style={styles.email}>{email}</Text>
            <TouchableOpacity onPress={openEditModal}>
              <Text style={styles.editProfile}>Edit Profile</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ---------------- SETTINGS ---------------- */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Settings & Support</Text>
          <TouchableOpacity style={styles.option} onPress={() => navigation.navigate('AddressBook')}>
            <Ionicons name="location-outline" size={22} color="#555" />
            <Text style={styles.optionText}>My Address</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.option} onPress={() => setPasswordVisible(true)}>
            <Ionicons name="lock-closed-outline" size={22} color="#555" />
            <Text style={styles.optionText}>Change Password</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.option} onPress={() => navigation.navigate('HelpCenter')}>
            <Ionicons name="help-circle-outline" size={22} color="#555" />
            <Text style={styles.optionText}>Help Center</Text>
          </TouchableOpacity>
        </View>

        {/* ---------------- LOGOUT ---------------- */}
        <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* ---------------- EDIT PROFILE MODAL ---------------- */}
      <Modal visible={editVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Edit Profile</Text>
            <TextInput
              style={styles.input}
              value={newFullName}
              onChangeText={setNewFullName}
              placeholder="Enter full name"
            />
            <TextInput
              style={styles.input}
              value={newUsername}
              onChangeText={setNewUsername}
              placeholder="Enter username"
            />
            <TextInput
              style={styles.input}
              value={newEmail}
              onChangeText={setNewEmail}
              placeholder="Enter email"
              keyboardType="email-address"
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.saveBtn} onPress={saveProfile}>
                <Text style={styles.saveText}>Save</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditVisible(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ---------------- CHANGE PASSWORD MODAL ---------------- */}
      <Modal visible={passwordVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Change Password</Text>

            <View style={styles.passwordInputContainer}>
              <TextInput
                style={styles.inputFlex}
                value={currentPassword}
                onChangeText={setCurrentPassword}
                placeholder="Current password"
                secureTextEntry={!showCurrentPassword}
              />
              <TouchableOpacity onPress={() => setShowCurrentPassword(!showCurrentPassword)}>
                <Ionicons name={showCurrentPassword ? 'eye' : 'eye-off'} size={22} color="#555" />
              </TouchableOpacity>
            </View>

            <View style={styles.passwordInputContainer}>
              <TextInput
                style={styles.inputFlex}
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="New password"
                secureTextEntry={!showNewPassword}
              />
              <TouchableOpacity onPress={() => setShowNewPassword(!showNewPassword)}>
                <Ionicons name={showNewPassword ? 'eye' : 'eye-off'} size={22} color="#555" />
              </TouchableOpacity>
            </View>
            {newPassword.length > 0 && !passwordPolicy.test(newPassword) && (
              <Text style={styles.warningText}>
                Password must be at least 8 characters and include uppercase, lowercase,
                number, and special character.
              </Text>
            )}

            <View style={styles.passwordInputContainer}>
              <TextInput
                style={styles.inputFlex}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Confirm new password"
                secureTextEntry={!showConfirmPassword}
              />
              <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)}>
                <Ionicons name={showConfirmPassword ? 'eye' : 'eye-off'} size={22} color="#555" />
              </TouchableOpacity>
            </View>
            {confirmPassword.length > 0 && confirmPassword !== newPassword && (
              <Text style={styles.warningText}>Passwords do not match</Text>
            )}

            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.saveBtn} onPress={handleChangePassword}>
                <Text style={styles.saveText}>Save</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setPasswordVisible(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ---------------- BOTTOM NAV ---------------- */}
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
  safeContainer: { flex: 1, backgroundColor: '#e8f5e9' },
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 15,
    borderBottomWidth: 1,
    borderColor: '#eee',
  },
  avatar: { marginTop: 20, width: 80, height: 80, borderRadius: 40, marginRight: 15 },
  username: { fontSize: 18, fontWeight: 'bold' },
  email: { fontSize: 14, color: '#777' },
  editProfile: { color: '#007bff', marginTop: 5 },
  section: { backgroundColor: '#fff', marginTop: 10, padding: 15 },
  sectionTitle: { fontSize: 16, fontWeight: '600' },
  option: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  optionText: { marginLeft: 10, fontSize: 14, color: '#333' },
  logoutBtn: { backgroundColor: '#fff', padding: 15, marginTop: 320, alignItems: 'center' },
  logoutText: { color: 'red', fontWeight: 'bold' },

  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: {
    width: '85%',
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
  warningText: { color: 'red', fontSize: 12, marginBottom: 10 },
  modalButtons: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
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

  passwordInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 10,
    marginBottom: 10,
  },
  inputFlex: { flex: 1, paddingVertical: 10 },

  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderColor: '#ddd',
    backgroundColor: '#fff',
    paddingVertical: 8,
  },
  navButton: { alignItems: 'center' },
  navButtonText: { fontSize: 12, color: '#388e3c', marginTop: 4 },
});
