import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
} from "react-native";
import { supabase } from "../lib/supabaseClient";
import AsyncStorage from "@react-native-async-storage/async-storage";

export default function EmailVerificationScreen({ route, navigation }) {
  const { email, isSignUp, extraData, password, rememberMe } = route.params;
  const [code, setCode] = useState("");
  const [message, setMessage] = useState(""); // ✅ holds success/error messages
  const [messageType, setMessageType] = useState("info"); // success | error | info

  const showMessage = (text, type = "info") => {
    setMessage(text);
    setMessageType(type);
  };

  const handleVerify = async () => {
    if (!code) {
      showMessage("Enter the 6-digit verification code.", "error");
      return;
    }

    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: "email",
    });

    if (error) {
      showMessage("Verification Failed: " + error.message, "error");
      return;
    }

    const userId = data?.user?.id;
    if (!userId) {
      showMessage("Error: User ID missing after verification.", "error");
      return;
    }

    if (isSignUp) {
      // Save to database (customers table)
      await supabase.from("customers").insert([
        {
          user_id: userId,
          full_name: extraData.fullName,
          username: extraData.username,
          email: email,
          status: "active",
          created_at: new Date().toISOString(),
        },
      ]);

      // Default role = customer
      await supabase.from("user_roles").insert([
        {
          user_id: userId,
          role: "customer",
          created_at: new Date().toISOString(),
        },
      ]);

      // Update auth metadata
      await supabase.auth.updateUser({
        data: {
          full_name: extraData.fullName,
          username: extraData.username,
        },
      });

      showMessage("✅ Email verified! Please log in.", "success");
      navigation.navigate("Auth", { screen: "login" });
      return;
    }

    // ✅ Login flow
    if (!isSignUp) {
      // Save credentials if Remember Me
      if (rememberMe) {
        await AsyncStorage.setItem("savedEmail", email);
        await AsyncStorage.setItem("savedPassword", password);
      }

      // Fetch role from user_roles
      const { data: roleData, error: roleError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .single();

      if (roleError) {
        showMessage("Error: Unable to fetch user role.", "error");
        return;
      }

      const role = roleData?.role;

      if (role === "admin") {
        navigation.replace("AdminDashboard");
      } else if (role === "customer") {
        navigation.replace("Homepage");
      } else {
        showMessage("Error: No valid role assigned. Contact support.", "error");
      }
    }
  };

  const handleResend = async () => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false },
    });
    if (error) showMessage("Error: " + error.message, "error");
    else showMessage("📩 New code sent to your email.", "success");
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
          alignItems: "center",
          padding: 20,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <Image
          source={require("../assets/menstribe_logo2.png")}
          style={styles.logo}
          resizeMode="contain"
        />

        {/* ✅ Message below the logo */}
        {message ? (
          <Text
            style={[
              styles.message,
              messageType === "error" && { color: "red" },
              messageType === "success" && { color: "green" },
              messageType === "info" && { color: "#333" },
            ]}
          >
            {message}
          </Text>
        ) : null}

        <View style={styles.formCard}>
          <Text style={styles.title}>Verification Required</Text>
          <Text style={styles.subtitle}>We’ve sent a code to</Text>
          <Text style={styles.email}>{email}</Text>
          <Text style={styles.subtitle}>
            Enter the code to verify your account
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Enter 6-digit code"
            keyboardType="numeric"
            value={code}
            onChangeText={setCode}
            maxLength={6}
          />
          <TouchableOpacity style={styles.button} onPress={handleVerify}>
            <Text style={styles.buttonText}>Verify Email</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleResend}>
            <Text style={styles.resend}>Didn’t receive the code? Resend</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  logo: { width: "100%", height: 100, alignSelf: "center", marginBottom: 10 },
  message: {
    marginBottom: 15,
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
  formCard: {
    width: "100%",
    backgroundColor: "#fff",
    padding: 25,
    borderRadius: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
    alignItems: "center",
  },
  title: { fontSize: 20, fontWeight: "bold", marginBottom: 10, color: "#388e3c" },
  subtitle: { fontSize: 14, color: "#555", textAlign: "center" },
  email: { fontWeight: "bold", marginVertical: 8, color: "#333" },
  input: {
    width: "80%",
    borderColor: "#ccc",
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginVertical: 15,
    textAlign: "center",
  },
  button: {
    backgroundColor: "#388e3c",
    width: "80%",
    padding: 14,
    borderRadius: 10,
    marginVertical: 10,
  },
  buttonText: { color: "#fff", textAlign: "center", fontWeight: "bold" },
  resend: { color: "#007BFF", marginTop: 10 },
});
