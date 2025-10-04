// src/Login.jsx
import React, { useState } from 'react';
import { supabase } from '../lib/supabaseClient.js';
import logo from '../assets/menstribe_product_logo.png'; 
import { AiFillEye, AiFillEyeInvisible } from 'react-icons/ai'; 

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false); 

  const handleLogin = async () => {
    if (!email || !password) return alert('Please enter email and password');
    setLoading(true);

    try {
      // Supabase auth sign in
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      // Fetch user role from user_roles table
      const { data: roleData, error: roleError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', data.user.id)
        .single();

      if (roleError) throw roleError;

      if (roleData.role !== 'admin') {
        alert('You are not authorized as admin');
        await supabase.auth.signOut();
        setLoading(false);
        return;
      }

      onLogin(); // Trigger dashboard load
    } catch (err) {
      console.error(err);
      alert(err.message || 'Login failed');
    }

    setLoading(false);
  };

  return (
    <div className="flex min-h-screen">
      {/* Left Side - Login Form */}
      <div className="flex flex-col justify-center items-center w-1/8 bg-green-50 p-8">
        <div className="bg-white p-10 rounded-2xl shadow-md w-full max-w-md">
          <h2 className="text-3xl font-bold mb-6 text-green-700 text-center">
            Admin Login
          </h2>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="w-full border p-3 rounded mb-4"
          />

          {/* Password Field with Eye Toggle */}
          <div className="relative mb-6">
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full border p-3 rounded pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-600"
            >
              {showPassword ? <AiFillEyeInvisible size={22} /> : <AiFillEye size={22} />}
            </button>
          </div>

          <button
            onClick={handleLogin}
            disabled={loading}
            className="w-full bg-green-700 text-white py-3 rounded-lg hover:bg-green-800 transition"
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </div>
      </div>

      {/* Right Side - Fullscreen Logo */}
      <div className="w-3/4 h-screen flex items-center justify-center bg-white-100">
        <img
          src={logo}
          alt="Admin Logo"
          className="w-45 h-45 object-contain"
        />
      </div>
    </div>
  );
}
