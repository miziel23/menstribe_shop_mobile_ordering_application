package com.example.mentribe;

public class Product {
    private String name;
    private String price;
    private String imageUrl; // ✅ now using String instead of int

    public Product() {
        // Required empty constructor for Firestore
    }

    public Product(String name, String price, String imageUrl) {
        this.name = name;
        this.price = price;
        this.imageUrl = imageUrl;
    }

    public String getName() {
        return name;
    }

    public String getPrice() {
        return price;
    }

    public String getImageUrl() {
        return imageUrl;
    }
}
