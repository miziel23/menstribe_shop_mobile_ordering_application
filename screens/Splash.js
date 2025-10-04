// screens/Splash.js
import React, { useEffect } from 'react';
import { View, Image, StyleSheet } from 'react-native';

export default function Splash({ navigation }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      navigation.replace('Auth'); // navigate to Auth screen after 2 seconds
    }, 2500);

    return () => clearTimeout(timer);
  }, [navigation]);

  return (
    <View style={styles.container}>
      <Image
        source={require('../assets/menstribe_logo.png')} // make sure you have the logo in assets
        style={styles.logo}
        resizeMode="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff', // ✅ white background
    justifyContent: 'center',
    alignItems: 'center',
  },
  logo: {
    width: 350,
    height: 180,
  },
});
