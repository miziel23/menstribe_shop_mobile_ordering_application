import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Switch,
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  Image,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { supabase } from '../lib/supabaseClient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

export default function AuthScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const defaultTab = route.params?.defaultTab || 'login';

  const [isSignUp, setIsSignUp] = useState(defaultTab === 'signup');
  const [loading, setLoading] = useState(false);

  // --- Sign Up Fields ---
  const [signUpFullName, setSignUpFullName] = useState('');
  const [signUpUsername, setSignUpUsername] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [signUpConfirmPassword, setSignUpConfirmPassword] = useState('');
  const [signUpAcceptedTerms, setSignUpAcceptedTerms] = useState(false);
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);
  const [showSignUpConfirmPassword, setShowSignUpConfirmPassword] = useState(false);

  // --- Sign In Fields ---
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [signInRememberMe, setSignInRememberMe] = useState(false);
  const [showSignInPassword, setShowSignInPassword] = useState(false);

  // --- Email validation ---
  const [signUpEmailValid, setSignUpEmailValid] = useState(true);
  const [signInEmailValid, setSignInEmailValid] = useState(true);

  // --- Warning States ---
  const [signUpEmailWarning, setSignUpEmailWarning] = useState('');
  const [signUpPasswordWarning, setSignUpPasswordWarning] = useState('');
  const [signInEmailWarning, setSignInEmailWarning] = useState('');
  const [signInPasswordWarning, setSignInPasswordWarning] = useState('');

  // --- Auth Message (instead of Alert) ---
  const [authMessage, setAuthMessage] = useState({ text: '', type: '' }); 
  // type: 'error' | 'success'

  useEffect(() => {
    const loadSavedCredentials = async () => {
      const savedEmail = await AsyncStorage.getItem('savedEmail');
      const savedPassword = await AsyncStorage.getItem('savedPassword');
      if (savedEmail && savedPassword) {
        setSignInEmail(savedEmail);
        setSignInPassword(savedPassword);
        setSignInRememberMe(true);
      }
    };
    loadSavedCredentials();
  }, []);

  const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  // --- Real-time warnings ---
  useEffect(() => {
    if (signUpEmail === '') setSignUpEmailWarning('');
    else if (!validateEmail(signUpEmail)) setSignUpEmailWarning('Please enter a valid email.');
    else setSignUpEmailWarning('');
  }, [signUpEmail]);

  useEffect(() => {
    const passwordRegex = /^(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*]).{8,}$/;
    if (signUpPassword === '') setSignUpPasswordWarning('');
    else if (!passwordRegex.test(signUpPassword)) setSignUpPasswordWarning('Password must be 8+ chars, include a capital letter, number, and special character.');
    else setSignUpPasswordWarning('');
  }, [signUpPassword]);

  useEffect(() => {
    if (signInEmail === '') setSignInEmailWarning('');
    else if (!validateEmail(signInEmail)) setSignInEmailWarning('Please enter a valid email.');
    else setSignInEmailWarning('');
  }, [signInEmail]);

  useEffect(() => {
    if (signInPassword === '') setSignInPasswordWarning('');
    else setSignInPasswordWarning('');
  }, [signInPassword]);

  const handleAuth = async () => {
    setAuthMessage({ text: '', type: '' });

    if (isSignUp) {
      // --- Sign Up Validation ---
      if (!signUpFullName || !signUpUsername || !signUpEmail || !signUpPassword || !signUpConfirmPassword) {
        setAuthMessage({ text: 'Please fill in all required fields.', type: 'error' });
        return;
      }
      if (!validateEmail(signUpEmail)) {
        setAuthMessage({ text: 'Please enter a valid email address.', type: 'error' });
        return;
      }
      const passwordRegex = /^(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*]).{8,}$/;
      if (!passwordRegex.test(signUpPassword)) {
        setAuthMessage({ text: 'Password must be at least 8 characters, include a number, a capital letter, and a special character.', type: 'error' });
        return;
      }
      if (signUpPassword !== signUpConfirmPassword) {
        setAuthMessage({ text: 'Passwords do not match.', type: 'error' });
        return;
      }
      if (!signUpAcceptedTerms) {
        setAuthMessage({ text: 'You must accept the Terms and Conditions.', type: 'error' });
        return;
      }

      setLoading(true);

      const { error: signUpError } = await supabase.auth.signUp({
        email: signUpEmail,
        password: signUpPassword,
        options: { data: { full_name: signUpFullName, username: signUpUsername } },
      });

      if (signUpError) {
        setLoading(false);
        setAuthMessage({ text: signUpError.message, type: 'error' });
        return;
      }

      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: signUpEmail,
        options: { shouldCreateUser: false, channel: 'email' },
      });

      setLoading(false);

      if (otpError) {
        setAuthMessage({ text: otpError.message, type: 'error' });
        return;
      }

      setAuthMessage({ text: 'Sign Up successful! Please verify your email.', type: 'success' });

      navigation.navigate('EmailVerificationScreen', {
        isSignUp: true,
        email: signUpEmail,
        extraData: { fullName: signUpFullName, username: signUpUsername, password: signUpPassword },
      });
    } else {
      // --- Login ---
      if (!signInEmail || !signInPassword) {
        setAuthMessage({ text: 'Email and password are required.', type: 'error' });
        return;
      }
      if (!validateEmail(signInEmail)) {
        setAuthMessage({ text: 'Please enter a valid email address.', type: 'error' });
        return;
      }

      setLoading(true);

      const { error: loginError } = await supabase.auth.signInWithPassword({
        email: signInEmail,
        password: signInPassword,
      });

      if (loginError) {
        setLoading(false);
        setAuthMessage({ text: 'Invalid email or password.', type: 'error' });
        return;
      }

      await supabase.auth.signOut();

      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: signInEmail,
        options: { shouldCreateUser: false, channel: 'email' },
      });

      setLoading(false);

      if (otpError) {
        setAuthMessage({ text: otpError.message, type: 'error' });
        return;
      }

      setAuthMessage({ text: 'Login successful! Please verify your email.', type: 'success' });

      navigation.navigate('EmailVerificationScreen', {
        isSignUp: false,
        email: signInEmail,
        password: signInPassword,
        rememberMe: signInRememberMe,
      });
    }
  };

  const handleTabSwitch = (toSignUp) => setIsSignUp(toSignUp);

  useEffect(() => setSignUpEmailValid(signUpEmail === '' || validateEmail(signUpEmail)), [signUpEmail]);
  useEffect(() => setSignInEmailValid(signInEmail === '' || validateEmail(signInEmail)), [signInEmail]);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#e8f5e9' }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20 }} keyboardShouldPersistTaps="handled">
        <Image source={require('../assets/menstribe_logo2.png')} style={styles.logoImage} resizeMode="contain" />

        {/* Auth Message Below Logo */}
        {authMessage.text !== '' && (
          <Text style={[styles.authMessage, authMessage.type === 'error' ? styles.errorText : styles.successText]}>
            {authMessage.text}
          </Text>
        )}

        <View style={styles.tabContainer}>
          <TouchableOpacity onPress={() => handleTabSwitch(true)} style={[styles.tab, isSignUp ? styles.activeTabButton : styles.inactiveTabButton]}>
            <Text style={[styles.tabText, isSignUp && styles.activeTabText]}>SIGN UP</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleTabSwitch(false)} style={[styles.tab, !isSignUp ? styles.activeTabButton : styles.inactiveTabButton]}>
            <Text style={[styles.tabText, !isSignUp && styles.activeTabText]}>LOG IN</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.form}>
          {isSignUp ? (
            <>
              <Input placeholder="Full Name" value={signUpFullName} onChangeText={setSignUpFullName} />
              <Input placeholder="Username" value={signUpUsername} onChangeText={setSignUpUsername} />
              <Input placeholder="Email" keyboardType="email-address" value={signUpEmail} onChangeText={setSignUpEmail} />
              {signUpEmailWarning !== '' && <Text style={styles.emailWarning}>{signUpEmailWarning}</Text>}
              <Input placeholder="Password" secureTextEntry={!showSignUpPassword} value={signUpPassword} onChangeText={setSignUpPassword} showEye toggleShow={() => setShowSignUpPassword(!showSignUpPassword)} />
              {signUpPasswordWarning !== '' && <Text style={styles.emailWarning}>{signUpPasswordWarning}</Text>}
              <Input placeholder="Confirm Password" secureTextEntry={!showSignUpConfirmPassword} value={signUpConfirmPassword} onChangeText={setSignUpConfirmPassword} showEye toggleShow={() => setShowSignUpConfirmPassword(!showSignUpConfirmPassword)} />
              <TouchableOpacity onPress={() => setSignUpAcceptedTerms(!signUpAcceptedTerms)} style={styles.checkbox}>
                <View style={[styles.checkboxBox, signUpAcceptedTerms && styles.checkedBox]}>{signUpAcceptedTerms && <Text style={styles.checkboxTick}>✔</Text>}</View>
                <Text style={styles.termsText}>I agree to the Terms and Conditions</Text>
              </TouchableOpacity>
              {loading ? <ActivityIndicator size="large" color="#388e3c" style={{ marginTop: 10 }} /> : <AuthButton text="SIGN UP" onPress={handleAuth} />}
            </>
          ) : (
            <>
              <Input placeholder="Email" keyboardType="email-address" value={signInEmail} onChangeText={setSignInEmail} />
              {signInEmailWarning !== '' && <Text style={styles.emailWarning}>{signInEmailWarning}</Text>}
              <Input placeholder="Password" secureTextEntry={!showSignInPassword} value={signInPassword} onChangeText={setSignInPassword} showEye toggleShow={() => setShowSignInPassword(!showSignInPassword)} />
              {signInPasswordWarning !== '' && <Text style={styles.emailWarning}>{signInPasswordWarning}</Text>}
              <View style={styles.optionsRow}>
                <Text>Remember Me</Text>
                <Switch value={signInRememberMe} onValueChange={setSignInRememberMe} />
              </View>
              {loading ? <ActivityIndicator size="large" color="#388e3c" style={{ marginTop: 10 }} /> : <AuthButton text="LOG IN" onPress={handleAuth} />}

              {/* Forgot Password Button */}
              <TouchableOpacity
                onPress={() => navigation.navigate("ForgotPasswordOTP")}
                style={{ marginTop: 12, alignSelf: "center" }}
              >
                <Text style={{ color: "#007BFF", textAlign: "center" }}>Forgot Password?</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Input({ placeholder, secureTextEntry = false, keyboardType = 'default', value, onChangeText, showEye, toggleShow }) {
  return (
    <View style={styles.inputContainer}>
      <TextInput placeholder={placeholder} secureTextEntry={secureTextEntry} keyboardType={keyboardType} value={value} onChangeText={onChangeText} style={styles.input} />
      {showEye && <TouchableOpacity onPress={toggleShow} style={styles.eyeButton}><Ionicons name={secureTextEntry ? 'eye-off' : 'eye'} size={20} color="#333" /></TouchableOpacity>}
    </View>
  );
}

function AuthButton({ text, onPress }) {
  return (
    <TouchableOpacity style={[styles.button, { backgroundColor: '#388e3c' }]} onPress={onPress}><Text style={styles.buttonText}>{text}</Text></TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  logoImage: { width: '100%', height: 100, alignSelf: 'center', marginBottom: 10 },
  authMessage: { textAlign: 'center', marginBottom: 10, fontSize: 14, fontWeight: '500' },
  errorText: { color: 'red' },
  successText: { color: 'green' },
  tabContainer: { flexDirection: 'row', justifyContent: 'center', marginBottom: 20, borderRadius: 40, overflow: 'hidden' },
  tab: { flex: 1, padding: 10, alignItems: 'center' },
  activeTabButton: { backgroundColor: '#388e3c' },
  inactiveTabButton: { backgroundColor: '#fff' },
  tabText: { fontWeight: 'bold', color: '#2e7d32' },
  activeTabText: { color: '#fff' },
  form: { gap: 12 },
  inputContainer: { position: 'relative', marginBottom: 8 },
  input: { backgroundColor: '#fff', padding: 12, borderRadius: 10, borderColor: '#ccc', borderWidth: 1, paddingRight: 40 },
  eyeButton: { position: 'absolute', right: 10, top: 12 },
  button: { padding: 14, borderRadius: 10, marginTop: 10 },
  buttonText: { color: '#fff', textAlign: 'center', fontWeight: 'bold' },
  optionsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  checkbox: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  checkboxBox: { width: 20, height: 20, borderWidth: 1, borderColor: '#333', marginRight: 8, justifyContent: 'center', alignItems: 'center' },
  checkedBox: { backgroundColor: '#388e3c' },
  checkboxTick: { color: '#fff', fontSize: 14 },
  termsText: { fontSize: 14 },
  emailWarning: { color: 'red', fontSize: 12, marginBottom: 4 },
});
