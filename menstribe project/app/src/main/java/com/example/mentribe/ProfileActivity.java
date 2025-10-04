package com.example.mentribe;

import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;

import com.google.android.material.bottomnavigation.BottomNavigationView;
import com.google.android.material.textfield.TextInputEditText;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.firestore.DocumentReference;
import com.google.firebase.firestore.FirebaseFirestore;

import java.util.HashMap;
import java.util.Map;

public class ProfileActivity extends AppCompatActivity {

    private ImageView backArrow, settingsIcon;
    private TextView nameEditText;
    private TextView editProfile;

    private TextInputEditText emailEditText, phoneEditText, birthdayEditText, usernameEditText;
    private Button logoutButton;

    private FirebaseAuth auth;
    private FirebaseFirestore db;
    private boolean isEditMode = false;

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_profile);

        // Firebase
        auth = FirebaseAuth.getInstance();
        db = FirebaseFirestore.getInstance();

        // UI Bindings
        backArrow = findViewById(R.id.backArrow);
        settingsIcon = findViewById(R.id.settingsIcon);
        nameEditText = findViewById(R.id.nameEditText);
        editProfile = findViewById(R.id.editProfile);
        emailEditText = findViewById(R.id.emailEditText);
        phoneEditText = findViewById(R.id.phoneEditText);
        birthdayEditText = findViewById(R.id.birthdayEditText);
        usernameEditText = findViewById(R.id.usernameEditText);
        logoutButton = findViewById(R.id.logoutButton);

        disableEditing();

        if (auth.getCurrentUser() != null) {
            loadUserData();
        } else {
            Toast.makeText(this, "User not logged in", Toast.LENGTH_SHORT).show();
            finish();
        }

        backArrow.setOnClickListener(v -> finish());

        settingsIcon.setOnClickListener(v ->
                Toast.makeText(this, "Settings clicked", Toast.LENGTH_SHORT).show()
        );

        editProfile.setOnClickListener(v -> toggleEditMode());

        logoutButton.setOnClickListener(v -> {
            auth.signOut();
            Toast.makeText(this, "Logged out", Toast.LENGTH_SHORT).show();
            startActivity(new Intent(ProfileActivity.this, LoginActivity.class));
            finish();
        });

        BottomNavigationView bottomNavigationView = findViewById(R.id.bottomNavigation);
        bottomNavigationView.setSelectedItemId(R.id.menu_profile);

        bottomNavigationView.setOnItemSelectedListener(item -> {
            int id = item.getItemId();
            if (id == R.id.menu_home) {
                startActivity(new Intent(ProfileActivity.this, DashboardActivity.class));
                return true;
            } else if (id == R.id.menu_order) {
                Toast.makeText(this, "My Order", Toast.LENGTH_SHORT).show();
                return true;
            } else if (id == R.id.menu_favorite) {
                startActivity(new Intent(ProfileActivity.this, FavoriteActivity.class));
                return true;
            } else if (id == R.id.menu_profile) {
                Toast.makeText(this, "Profile", Toast.LENGTH_SHORT).show();
                return true;
            }
            return false;
        });
    }

    private void loadUserData() {
        String uid = auth.getCurrentUser().getUid();
        DocumentReference docRef = db.collection("users").document(uid);

        docRef.get().addOnSuccessListener(documentSnapshot -> {
            if (documentSnapshot.exists()) {
                String name = documentSnapshot.getString("username");
                String email = documentSnapshot.getString("email");
                String phone = documentSnapshot.getString("phone");
                String birthday = documentSnapshot.getString("birthday");
                String username = documentSnapshot.getString("username");

                nameEditText.setText(name != null ? name : "");
                emailEditText.setText(email != null ? email : "");
                phoneEditText.setText(phone != null ? phone : "");
                birthdayEditText.setText(birthday != null ? birthday : "");
                usernameEditText.setText(username != null ? username : "");

            }
        }).addOnFailureListener(e ->
                Toast.makeText(this, "Failed to load profile", Toast.LENGTH_SHORT).show()
        );
    }

    private void toggleEditMode() {
        isEditMode = !isEditMode;

        emailEditText.setEnabled(isEditMode);
        phoneEditText.setEnabled(isEditMode);
        birthdayEditText.setEnabled(isEditMode);
        usernameEditText.setEnabled(isEditMode);

        editProfile.setText(isEditMode ? "Save" : "Edit");

        if (!isEditMode) {
            saveProfileChanges();
        }
    }

    private void saveProfileChanges() {
        String uid = auth.getCurrentUser().getUid();

        Map<String, Object> updates = new HashMap<>();
        updates.put("email", emailEditText.getText().toString().trim());
        updates.put("phone", phoneEditText.getText().toString().trim());
        updates.put("birthday", birthdayEditText.getText().toString().trim());
        updates.put("username", nameEditText.getText().toString().trim());


        db.collection("users").document(uid)
                .update(updates)
                .addOnSuccessListener(aVoid ->
                        Toast.makeText(this, "Profile updated", Toast.LENGTH_SHORT).show()
                )
                .addOnFailureListener(e ->
                        Toast.makeText(this, "Failed to update", Toast.LENGTH_SHORT).show()
                );
    }

    private void disableEditing() {
        emailEditText.setEnabled(false);
        phoneEditText.setEnabled(false);
        birthdayEditText.setEnabled(false);
        usernameEditText.setEnabled(false);
    }
}
