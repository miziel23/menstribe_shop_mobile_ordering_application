package com.example.mentribe;

import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageView;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.recyclerview.widget.RecyclerView;

import java.util.List;

public class FavoriteAdapter extends RecyclerView.Adapter<FavoriteAdapter.ViewHolder> {

    private final List<FavoriteItem> favoriteList;

    public FavoriteAdapter(List<FavoriteItem> favoriteList) {
        this.favoriteList = favoriteList;
    }

    public static class ViewHolder extends RecyclerView.ViewHolder {
        ImageView imageProduct, heartIcon;
        TextView textTitle, textCategory, textPrice;

        public ViewHolder(View itemView) {
            super(itemView);
            imageProduct = itemView.findViewById(R.id.imgProduct);
            heartIcon = itemView.findViewById(R.id.imgFavorite);
            textTitle = itemView.findViewById(R.id.txtProductName);
            textCategory = itemView.findViewById(R.id.txtProductType);
            textPrice = itemView.findViewById(R.id.txtProductPrice);
        }
    }

    @NonNull
    @Override
    public FavoriteAdapter.ViewHolder onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
        View view = LayoutInflater.from(parent.getContext())
                .inflate(R.layout.item_favorite, parent, false);
        return new ViewHolder(view);
    }

    @Override
    public void onBindViewHolder(@NonNull FavoriteAdapter.ViewHolder holder, int position) {
        FavoriteItem item = favoriteList.get(position);
        holder.imageProduct.setImageResource(item.imageRes);
        holder.textTitle.setText(item.title);
        holder.textCategory.setText(item.category);
        holder.textPrice.setText(item.price);
    }

    @Override
    public int getItemCount() {
        return favoriteList.size();
    }
}
