import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { supabase } from "../lib/supabaseClient";
import * as Linking from "expo-linking";

export default function ForgotPasswordScreen({ navigation }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1); // 1 = send email, 2 = reset password
  const [session, setSession] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Handle deep link for password reset
  useEffect(() => {
    const handleDeepLink = ({ url }) => {
      const { queryParams } = Linking.parse(url);
      const access_token = queryParams?.access_token;
      if (access_token) {
        setSession(access_token);
        setStep(2);
      }
    };

    Linking.addEventListener("url", handleDeepLink);

    Linking.getInitialURL().then((url) => {
      if (url) handleDeepLink({ url });
    });

    return () => Linking.removeAllListeners("url");
  }, []);

  // Step 1: Send reset email
  const sendResetEmail = async () => {
    if (!email) return Alert.alert("Error", "Please enter your email");
    setLoading(true);

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: "menstribeshopmobileordering://reset-password",
    });

    setLoading(false);

    if (error) return Alert.alert("Error", error.message);

    Alert.alert(
      "Success",
      "Check your email to reset your password. Open the link in this app."
    );
  };

  // Step 2: Update password
  const updatePassword = async () => {
    if (!newPassword || !confirmPassword)
      return Alert.alert("Error", "Please fill all fields");

    if (newPassword !== confirmPassword)
      return Alert.alert("Error", "Passwords do not match");

    const passwordRegex = /^(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*]).{8,}$/;
    if (!passwordRegex.test(newPassword))
      return Alert.alert(
        "Weak Password",
        "Password must be 8+ chars, include a capital letter, number, and special character."
      );

    if (!session)
      return Alert.alert(
        "Error",
        "No session token found. Open the email link again in this app."
      );

    setLoading(true);

    // Use the access token from the deep link
    const { error } = await supabase.auth.updateUser(
      { password: newPassword },
      { headers: { Authorization: `Bearer ${session}` } }
    );

    setLoading(false);

    if (error) return Alert.alert("Error", error.message);

    Alert.alert("Success", "Password updated! Please log in.");
    navigation.navigate("Auth", { screen: "login" });
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#e8f5e9" }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          padding: 20,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          {step === 1 && (
            <>
              <Text style={styles.title}>Forgot Password</Text>
              <TextInput
                placeholder="Enter your email"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
                style={styles.input}
              />
              <TouchableOpacity style={styles.button} onPress={sendResetEmail}>
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.buttonText}>Send Reset Email</Text>
                )}
              </TouchableOpacity>
            </>
          )}

          {step === 2 && (
            <>
              <Text style={styles.title}>Reset Password</Text>
              <TextInput
                placeholder="New Password"
                secureTextEntry
                value={newPassword}
                onChangeText={setNewPassword}
                style={styles.input}
              />
              <TextInput
                placeholder="Confirm Password"
                secureTextEntry
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                style={styles.input}
              />
              <TouchableOpacity style={styles.button} onPress={updatePassword}>
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.buttonText}>Set New Password</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    padding: 25,
    borderRadius: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#388e3c",
    textAlign: "center",
    marginBottom: 20,
  },
  input: {
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#ccc",
    marginBottom: 12,
  },
  button: { backgroundColor: "#388e3c", padding: 14, borderRadius: 10 },
  buttonText: { color: "#fff", fontWeight: "bold", textAlign: "center" },
});
