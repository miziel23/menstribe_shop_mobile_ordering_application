// App.js
import React, { useState, useEffect } from "react";
import { View, Text } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Linking } from "react-native";
import { supabase } from "./lib/supabaseClient";

import { CartProvider } from "./context/CartContext";
import { OrdersProvider } from "./context/OrdersContext"; // ✅ import OrdersProvider

// Screens
import Splash from "./screens/Splash";
import AuthScreen from "./screens/authScreen";
import ForgotPasswordOTP from "./screens/ForgotPasswordOTP";
import Profile from "./screens/Profile";
import Homepage from "./screens/homepage";
import Favorite from "./screens/Favorite";
import ProductDetails from "./screens/ProductDetails";
import Cart from "./screens/Cart";
import MessageScreen from "./screens/MessageScreen";
import Checkout from "./screens/Checkout";
import EmailVerificationScreen from "./screens/EmailVerificationScreen";
import AddressBook from "./screens/AddressBook.js";
import HelpCenter from "./screens/HelpCenter.js";
import NotificationsScreen from "./screens/NotificationsScreen";
import Orders from "./screens/Orders.js";
import OrderDetails from "./screens/OrderDetails";

const Stack = createNativeStackNavigator();

// ✅ Linking config
const linking = {
  prefixes: ["menstribenativeapp://"],
  config: {
    screens: {
      Splash: "Splash",
      Auth: "Auth",
      ForgotPasswordOTP: "ForgotPasswordOTP",
      Profile: "Profile",
      AddressBook: "AddressBook",
      HelpCenter: "HelpCenter",
      Homepage: "Homepage",
      Favorite: "Favorite",
      ProductDetails: "ProductDetails",
      Cart: "Cart",
      MessageScreen: "MessageScreen",
      Checkout: "Checkout",
      EmailVerificationScreen: "EmailVerificationScreen",
      Notifications: "Notifications",
      Orders: "Orders",
      OrderDetails: "OrderDetails",
    },
  },
  async getInitialURL() {
    const url = await Linking.getInitialURL();
    return url;
  },
  subscribe(listener) {
    const onReceiveURL = ({ url }) => listener(url);
    const subscription = Linking.addEventListener("url", onReceiveURL);
    return () => subscription.remove();
  },
};

export default function App() {
  const [session, setSession] = useState(null);

  // Track Supabase auth state
  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (mounted) setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) setSession(session);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  return (
    <CartProvider user={session?.user}>
      <OrdersProvider> {/* ✅ wrap app in OrdersProvider */}
        <NavigationContainer
          linking={linking}
          fallback={
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
              <Text>Loading...</Text>
            </View>
          }
        >
          <Stack.Navigator initialRouteName="Splash" screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Splash" component={Splash} />
            <Stack.Screen name="Auth" component={AuthScreen} />
            <Stack.Screen name="ForgotPasswordOTP" component={ForgotPasswordOTP} />
            <Stack.Screen name="Profile" component={Profile} />
            <Stack.Screen name="AddressBook" component={AddressBook} />
            <Stack.Screen name="HelpCenter" component={HelpCenter} />
            <Stack.Screen name="Homepage" component={Homepage} />
            <Stack.Screen name="Orders" component={Orders} />
            <Stack.Screen name="OrderDetails" component={OrderDetails} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="Favorite" component={Favorite} />
            <Stack.Screen name="ProductDetails" component={ProductDetails} />
            <Stack.Screen name="Cart" component={Cart} />
            <Stack.Screen name="MessageScreen" component={MessageScreen} />
            <Stack.Screen name="Checkout" component={Checkout} />
            <Stack.Screen name="EmailVerificationScreen" component={EmailVerificationScreen} />
          </Stack.Navigator>
        </NavigationContainer>
      </OrdersProvider>
    </CartProvider>
  );
}
