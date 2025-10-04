// screens/LoadingScreen.js
import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { supabase } from '../lib/supabaseClient'; // adjust path if needed

export default function LoadingScreen() {
  const navigation = useNavigation();

  useEffect(() => {
    const checkUser = async () => {
      // Optional delay like in Flutter code
      await new Promise((resolve) => setTimeout(resolve, 10000));

      const { data: { session } } = await supabase.auth.getSession();

      if (session?.user) {
        navigation.replace('Homepage'); // if logged in
      } else {
        navigation.replace('Auth'); // if not logged in
      }
    };

    checkUser();
  }, [navigation]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#000" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
