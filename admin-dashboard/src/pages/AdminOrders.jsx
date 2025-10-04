// pages/AdminOrders.jsx
import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient.js";

const ORDER_TABS = [
  "Pending",
  "To Ship",
  "To Receive",
  "To Review",
  "Return/Refund",
  "Cancelled",
];

const STATUS_COLORS = {
  Pending: "bg-yellow-100 text-yellow-800",
  "To Ship": "bg-blue-100 text-blue-800",
  "To Receive": "bg-purple-100 text-purple-800",
  "To Review": "bg-pink-100 text-pink-800",
  "Return/Refund": "bg-red-100 text-red-800",
  Cancelled: "bg-gray-200 text-gray-600",
};

export default function AdminOrders() {
  const [activeTab, setActiveTab] = useState("Pending");
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchOrders();
  }, [activeTab]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      let { data: ordersData, error: ordersError } = await supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false });

      if (ordersError) throw ordersError;

      let { data: customersData, error: customersError } = await supabase
        .from("customers")
        .select("user_id, username, email");

      if (customersError) throw customersError;

      const mergedOrders = (ordersData || []).map((order) => {
        const customer = customersData.find((c) => c.user_id === order.user_id);
        return {
          ...order,
          customer_name: customer?.username ||" Guest",
          customer_email: customer?.email || "",
        };
      });

      if (activeTab !== "All") {
        setOrders(mergedOrders.filter((o) => o.status === activeTab));
      } else {
        setOrders(mergedOrders);
      }
    } catch (err) {
      console.error("Error fetching orders:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      const { error } = await supabase
        .from("orders")
        .update({ status: newStatus })
        .eq("id", orderId);

      if (error) throw error;
      fetchOrders();
    } catch (err) {
      console.error("Error updating status:", err.message);
    }
  };

  return (
    <div className="w-full h-full flex flex-col">
      {/* Tabs */}
      <div className="bg-white border-b px-6 py-3  flex gap-12 overflow-x-auto justify-center ">
        {ORDER_TABS.map((tab) => (
          <button
            key={tab}
            className={`px-4 py-2 rounded-lg font-medium ${
              activeTab === tab
                ? "bg-green-600 text-white shadow"
                : "bg-gray-100 text-gray-700"
            }`}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Orders Content */}
      <main className="flex-1 overflow-y-auto p-6">
        {loading ? (
          <p>Loading...</p>
        ) : orders.length === 0 ? (
          <p className="text-gray-500">No orders in {activeTab}</p>
        ) : (
          <div className="space-y-6">
            {orders.map((order) => (
              <div
                key={order.id}
                className="bg-white rounded-lg shadow border p-5"
              >
                {/* Header */}
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h2 className="font-semibold">
                      Order #{order.id.slice(0, 8).toUpperCase()}
                    </h2>
                    <p className="text-sm text-gray-500">
                      Placed on {new Date(order.created_at).toLocaleString()}
                    </p>
                    <p className="text-sm text-gray-700">
                      Buyer: {order.customer_name}{" "}
                      {order.customer_email && (
                        <span className="text-gray-500">
                          ({order.customer_email})
                        </span>
                      )}
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-sm font-semibold ${
                      STATUS_COLORS[order.status] || "bg-gray-100"
                    }`}
                  >
                    {order.status}
                  </span>
                </div>

                {/* Items */}
                <div className="divide-y">
                  {Array.isArray(order.items) &&
                    order.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between py-3"
                      >
                        <div className="flex items-center">
                          <img
                            src={
                              item.image_url || "https://via.placeholder.com/48"
                            }
                            alt={item.name}
                            className="w-14 h-14 rounded-md mr-3 border"
                          />
                          <div>
                            <p className="font-medium">{item.name}</p>
                            <p className="text-sm text-gray-500">
                              Qty: {item.quantity}
                            </p>
                          </div>
                        </div>
                        <p className="font-semibold text-gray-700">
                          ₱{item.price * item.quantity}
                        </p>
                      </div>
                    ))}
                </div>

                {/* Total + Actions */}
                <div className="flex justify-between items-center mt-4">
                  <div className="font-bold text-lg">
                    Total: ₱{order.total || 0}
                  </div>
                  <div className="flex gap-2">
                    {order.status === "Pending" && (
                      <>
                        <button
                          onClick={() =>
                            handleStatusChange(order.id, "To Ship")
                          }
                          className="bg-green-600 text-white px-3 py-1 rounded-md"
                        >
                          Mark as Shipped
                        </button>
                        <button
                          onClick={() =>
                            handleStatusChange(order.id, "Cancelled")
                          }
                          className="bg-red-500 text-white px-3 py-1 rounded-md"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {order.status === "To Ship" && (
                      <button
                        onClick={() =>
                          handleStatusChange(order.id, "To Receive")
                        }
                        className="bg-blue-600 text-white px-3 py-1 rounded-md"
                      >
                        Mark as In Transit
                      </button>
                    )}
                    {order.status === "Return/Refund" && (
                      <button
                        onClick={() =>
                          handleStatusChange(order.id, "Refunded")
                        }
                        className="bg-yellow-600 text-white px-3 py-1 rounded-md"
                      >
                        Process Refund
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
