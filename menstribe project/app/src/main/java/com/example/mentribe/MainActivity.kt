package com.example.mentribe

import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Log.d("MainActivity", "onCreate started")
        setContentView(R.layout.activity_splash)

        Handler(Looper.getMainLooper()).postDelayed({
            Log.d("MainActivity", "Navigating to LoginActivity")
            startActivity(Intent(this@MainActivity, LoginActivity::class.java))
            finish()
        }, 1500) // 1.5-second splash duration
    }
}
