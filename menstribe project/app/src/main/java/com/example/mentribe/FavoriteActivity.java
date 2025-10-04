package com.example.mentribe;

import android.content.Intent;
import android.os.Bundle;
import android.widget.ImageView;
import android.widget.Toast;
import androidx.appcompat.app.AppCompatActivity;
import androidx.recyclerview.widget.GridLayoutManager;
import androidx.recyclerview.widget.RecyclerView;
import com.google.android.material.bottomnavigation.BottomNavigationView;
import java.util.ArrayList;
import java.util.List;

public class FavoriteActivity extends AppCompatActivity {

    RecyclerView recyclerView;
    FavoriteAdapter adapter;
    List<FavoriteItem> favoriteList;
    ImageView backButton;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_favorite);

        // Back button setup
        backButton = findViewById(R.id.backButton);
        backButton.setOnClickListener(v -> finish());

        // RecyclerView setup
        recyclerView = findViewById(R.id.recyclerViewFavorites);
        recyclerView.setLayoutManager(new GridLayoutManager(this, 2));

        // Dummy favorite items
        favoriteList = new ArrayList<>();
        favoriteList.add(new FavoriteItem(R.drawable.product1, "Lavender", "Perfume", "$700.00"));
        favoriteList.add(new FavoriteItem(R.drawable.product2, "Rose", "Perfume", "$650.00"));
        favoriteList.add(new FavoriteItem(R.drawable.product3, "Ocean Breeze", "Perfume", "$720.00"));

        adapter = new FavoriteAdapter(favoriteList);
        recyclerView.setAdapter(adapter);

        // ✅ Bottom Navigation Setup
        BottomNavigationView bottomNavigationView = findViewById(R.id.bottomNavigation);
        bottomNavigationView.setSelectedItemId(R.id.menu_favorite); // Set Favorite as selected

        bottomNavigationView.setOnItemSelectedListener(item -> {
            int id = item.getItemId();
            if (id == R.id.menu_home) {
                startActivity(new Intent(FavoriteActivity.this, DashboardActivity.class));
                return true;
            } else if (id == R.id.menu_order) {
                Toast.makeText(this, "My Order", Toast.LENGTH_SHORT).show(); // Change if OrderActivity exists
                return true;
            } else if (id == R.id.menu_favorite) {
                Toast.makeText(this, "Favorite", Toast.LENGTH_SHORT).show();
                return true;
            } else if (id == R.id.menu_profile) {
                startActivity(new Intent(FavoriteActivity.this, ProfileActivity.class));
                return true;
            }
            return false;
        });
    }
}
