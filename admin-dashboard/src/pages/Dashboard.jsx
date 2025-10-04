// deno-lint-ignore-file no-case-declarations
// src/Dashboard.jsx
import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabaseClient.js';
import AdminOrders from "./AdminOrders.jsx";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar
} from 'recharts';
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";


export default function Dashboard() {
  const [adminName, setAdminName] = useState('Admin');
  const [activeTab, setActiveTab] = useState('Home');
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [movements, setMovements] = useState([]);
  const [salesData, setSalesData] = useState([]);
  const [movementData, setMovementData] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showProductModal, setShowProductModal] = useState(false);
  const [newProduct, setNewProduct] = useState({
    id: null,
    name: '',
    description: '',
    price: '',
    stock: '',
    category: 'Perfume',
    imageFile: null,
    image_url: ''
  });

  const LOW_STOCK_THRESHOLD = 5;
  const adminId = '5e3bc58c-befc-4eee-8d5d-a615444e9a30'; // Admin ID

  // -------------------- FETCH FUNCTIONS --------------------
  const fetchAdminName = async () => {
    const { data, error } = await supabase.auth.getUser();
    if (!error && data?.user?.user_metadata?.full_name) {
      setAdminName(data.user.user_metadata.full_name);
    }
  };

  const fetchProducts = async () => {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error) setProducts(data || []);
  };

  const fetchCustomers = async () => {
    const { data, error } = await supabase.from('customers').select('*');
    if (!error) setCustomers(data || []);
  };

  const fetchMovements = async () => {
    const { data, error } = await supabase
      .from('stock_movements')
      .select('*')
      .order('created_at', { ascending: true });
    if (!error) setMovements(data || []);
  };

  const fetchAllData = async () => {
    setLoading(true);
    await Promise.all([fetchAdminName(), fetchProducts(), fetchCustomers(), fetchMovements()]);
    setLoading(false);
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  // -------------------- CHART DATA --------------------
  const prepareChartData = () => {
    const stockMovement = movements.map(m => ({
      date: new Date(m.created_at).toLocaleDateString(),
      stockChange: Math.abs(m.delta)
    }));

    setMovementData(stockMovement);

    const sales = movements.map(m => ({
      date: new Date(m.created_at).toLocaleDateString(),
      total: m.delta * (products.find(p => p.id === m.product_id)?.price || 0)
    }));
    setSalesData(sales);
  };

  useEffect(() => {
    if (movements.length > 0 && products.length > 0) prepareChartData();
  }, [movements, products]);

 // ✅ Logout function with confirmation
const handleLogout = async () => {
  const confirmLogout = window.confirm("Are you sure you want to log out?");
  if (!confirmLogout) return;

  try {
    await supabase.auth.signOut();
    alert("You have been logged out.");
    window.location.href = "/"; // redirect to login page
  } catch (error) {
    console.error("Logout error:", error.message);
    alert("Failed to log out. Please try again.");
  }
};

// -------------------- PRODUCT FUNCTIONS --------------------
const addStock = async (id) => {
  const product = products.find(p => p.id === id);
  if (!product) return alert('Product not found');

  const stockInput = prompt(`Enter stock to add for ${product.name}:`);
  if (!stockInput) return;

  const addedUnits = parseInt(stockInput, 10);
  if (isNaN(addedUnits) || addedUnits <= 0) {
    return alert('Please enter a valid number of units');
  }

  const newStock = product.stock + addedUnits;

  try {
    // Update stock in database
    const { error } = await supabase
      .from('products')
      .update({ stock: newStock })
      .eq('id', id);

    if (error) return alert('Failed to update stock');

    // ✅ Send playful notification to all customers
    const message = `${addedUnits} new units of "${product.name}" are now available! Grab yours before it runs out!`;
    await sendProductNotification(message);

    // Refresh local product list
    fetchProducts();
    alert(`Stock updated! ${addedUnits} units added to "${product.name}".`);
  } catch (err) {
    console.error(err);
    alert('An unexpected error occurred while adding stock.');
  }
};

const openProductModal = (product = null) => {
  if (product) {
    setNewProduct({ ...product, imageFile: null }); // for editing
  } else {
    setNewProduct({ id: null, name: '', description: '', price: '', stock: '', category: 'Perfume', imageFile: null, image_url: '' });
  }
  setShowProductModal(true);
};

const deleteProduct = async (id) => {
  if (!window.confirm('Are you sure you want to delete this product?')) return;

  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) alert('Failed to delete product');
  else fetchProducts();
};

const handleFileChange = (e) => {
  if (e.target.files && e.target.files[0]) {
    setNewProduct({ ...newProduct, imageFile: e.target.files[0] });
  }
};



  // -------------------- UPLOAD IMAGE TO BUCKET --------------------
  const uploadImage = async () => {
    try {
      if (!newProduct.imageFile) return newProduct.image_url;

      const ext = newProduct.imageFile.name.split('.').pop();
      const fileName = `${Date.now()}.${ext}`;
      const filePath = `uploads/${fileName}`;

      const blob = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(new Blob([reader.result], { type: newProduct.imageFile.type }));
        reader.onerror = reject;
        reader.readAsArrayBuffer(newProduct.imageFile);
      });

      const { error } = await supabase.storage.from('product-images').upload(filePath, blob, { upsert: true });
      if (error) throw error;

      const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
      return data.publicUrl;
    } catch (error) {
      console.error('Image upload error:', error.message);
      alert('Image upload failed');
      return null;
    }
  };

// -------------------- ADD / EDIT PRODUCT --------------------
const saveProduct = async () => {
  const { id, name, description, price, stock, category } = newProduct;
  if (!name || !price || !stock) return alert('Please fill all fields');

  const imageUrl = await uploadImage();
  if (!imageUrl) return;

  const payload = {
    name,
    description,
    price: parseFloat(price),
    stock: parseInt(stock, 10),
    category,
    image_url: imageUrl
  };

  try {
    let action = '';
    let notifMessage = '';

    if (id) {
      // Fetch existing product for comparison
      const { data: existing, error: fetchError } = await supabase
        .from('products')
        .select('*')
        .eq('id', id)
        .single();

      if (fetchError) return alert('Failed to fetch existing product');

      // Determine what changed
      const changes = [];
      if (existing.name !== name) changes.push(`Name: "${existing.name}" → "${name}"`);
      if (existing.price !== parseFloat(price)) changes.push(`Price: ₱${existing.price} → ₱${price}`);
      if (existing.stock !== parseInt(stock, 10)) changes.push(`Stock: ${existing.stock} → ${stock}`);
      if (existing.description !== description) changes.push('Description updated');
      if (existing.category !== category) changes.push(`Category: ${existing.category} → ${category}`);

      // Update product
      const { error } = await supabase.from('products').update(payload).eq('id', id);
      if (error) return alert('Failed to update product');

      action = 'updated';
      notifMessage = changes.length > 0
        ? `✏️ Product "${name}" has been updated:\n• ${changes.join('\n• ')}`
        : `✏️ Product "${name}" has been updated.`;
    } else {
      // Add new product
      const { error } = await supabase.from('products').insert([payload]);
      if (error) return alert('Failed to add product');

      action = 'added';
      notifMessage = `🛍️ New product alert! "${name}" is now available with ${stock} in stock. Check it out!`;
    }

    // ✅ Send notification
    await sendProductNotification(notifMessage);

    alert(`Product successfully ${action}!`);
    fetchProducts();
    setShowProductModal(false);
    setNewProduct({ id: null, name: '', description: '', price: '', stock: '', category: 'Perfume', imageFile: null, image_url: '' });
  } catch (error) {
    console.error(error);
    alert('An unexpected error occurred.');
  }
};

// -------------------- SEND NOTIFICATION TO ALL USERS --------------------
const sendProductNotification = async (message) => {
  if (!message || typeof message !== 'string') return;
  try {
    const { data: customers, error } = await supabase.from('customers').select('user_id');
    if (error) throw error;

    const notifications = customers.map(c => ({
      user_id: c.user_id,
      message: String(message), // ensure it's always string
      read: false
    }));

    if (notifications.length > 0) {
      const { error: notifError } = await supabase.from('notifications').insert(notifications);
      if (notifError) console.error('Failed to send notifications:', notifError.message);
    }
  } catch (err) {
    console.error('Notification error:', err.message);
  }
};



// -------------------- PDF DOWNLOAD: PRODUCTS (NO IMAGES) --------------------
const downloadProductsPDF = () => {
  try {
    const doc = new jsPDF();
    doc.text("Products List", 14, 20);

    const tableColumn = ["Name", "Description", "Category", "Price", "Stock"];
    const tableRows = [];

    products.forEach((product) => {
      tableRows.push([
        product.name,
        product.description || "",
        product.category,
        `$${product.price}`,
        product.stock,
      ]);
    });

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 30,
      styles: { cellWidth: "wrap", fontSize: 10 },
      headStyles: { fillColor: [76, 175, 80], textColor: 255 },
    });

    doc.save("products.pdf");
  } catch (err) {
    console.error("PDF download error:", err);
    alert("Failed to download PDF. Check console for details.");
  }
};

// -------------------- PDF DOWNLOAD: CUSTOMERS --------------------
const downloadCustomersPDF = () => {
  try {
    const doc = new jsPDF();
    doc.text("Customers List", 14, 20);

    const tableColumn = ["Username", "Full Name", "Email", "Phone", "Status"];
    const tableRows = customers.map((c) => [
      c.username || "",
      c.full_name || "",
      c.email || "",
      c.phone_number || "",
      c.status,
    ]);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 30,
      styles: { cellWidth: "wrap", fontSize: 10 },
      headStyles: { fillColor: [76, 175, 80], textColor: 255 },
    });

    doc.save("customers.pdf");
  } catch (err) {
    console.error("Customers PDF download error:", err);
    alert("Failed to download customers PDF. Check console for details.");
  }
};

// -------------------- TOGGLE CUSTOMER STATUS --------------------
const toggleCustomerStatus = async (id, currentStatus) => {
  const newStatus = currentStatus === 'active' ? 'blocked' : 'active';
  const { error } = await supabase.from('customers').update({ status: newStatus }).eq('id', id);
  if (error) alert('Failed to update status');
  else fetchCustomers();
};


// -------------------- MESSAGE SYSTEM --------------------
const [showInbox, setShowInbox] = useState(false);
const [inboxUsers, setInboxUsers] = useState([]);
const [chatMessages, setChatMessages] = useState({});
const [newMessage, setNewMessage] = useState({});
const [unreadCounts, setUnreadCounts] = useState({});
const chatEndRefs = useRef({}); // per-chat refs
const channelRef = useRef(null);
const [openChats, setOpenChats] = useState([]);

const totalUnread = Object.values(unreadCounts).reduce((a, b) => a + b, 0);


// -------------------- FETCH INBOX --------------------
const fetchInbox = async () => {
  try {
    const { data: messages, error } = await supabase
      .from("messages")
      .select("*")
      .or(`sender_id.eq.${adminId},receiver_id.eq.${adminId}`)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const uniqueIds = new Set();
    const counts = {};

    messages.forEach((msg) => {
      const otherId =
        msg.sender_id === adminId ? msg.receiver_id : msg.sender_id;
      if (otherId) uniqueIds.add(otherId);

      if (msg.receiver_id === adminId && !msg.read) {
        counts[msg.sender_id] = (counts[msg.sender_id] || 0) + 1;
      }
    });

    setUnreadCounts(counts);

    if (uniqueIds.size > 0) {
      const { data: users } = await supabase
        .from("customers")
        .select("user_id, username, full_name")
        .in("user_id", Array.from(uniqueIds));

      const mappedUsers = Array.from(uniqueIds).map((id) => {
        const user = users?.find((u) => u.user_id === id);
        const lastMsg = messages.find(
          (m) => m.sender_id === id || m.receiver_id === id
        );
        return {
          id,
          name: user ? user.username || user.full_name : id.substring(0, 6),
          lastMessage: lastMsg?.message || "",
          lastTime: lastMsg?.created_at || null,
        };
      });

      setInboxUsers(mappedUsers);
    } else {
      setInboxUsers([]);
    }
  } catch (err) {
    console.error("Fetch inbox error:", err);
    setInboxUsers([]);
    setUnreadCounts({});
  }
};

// -------------------- FETCH CHAT --------------------
const fetchChatMessages = async (customer) => {
  try {
    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .or(
        `and(sender_id.eq.${customer.id},receiver_id.eq.${adminId}),and(sender_id.eq.${adminId},receiver_id.eq.${customer.id})`
      )
      .order("created_at", { ascending: true });

    if (!error) {
      setChatMessages((prev) => ({ ...prev, [customer.id]: data || [] }));
    }

    // Mark as read
    await supabase
      .from("messages")
      .update({ read: true })
      .eq("sender_id", customer.id)
      .eq("receiver_id", adminId)
      .eq("read", false);

    setUnreadCounts((prev) => ({ ...prev, [customer.id]: 0 }));

    // Scroll to bottom
    setTimeout(
      () =>
        chatEndRefs.current[customer.id]?.scrollIntoView({ behavior: "smooth" }),
      100
    );
  } catch (err) {
    console.error("Fetch chat error:", err);
  }
};

// -------------------- OPEN CHAT --------------------
const openChat = async (customer) => {
  setOpenChats((prev) =>
    prev.find((c) => c.id === customer.id) ? prev : [...prev, customer]
  );
  await fetchChatMessages(customer);
  setShowInbox(false);
};

// -------------------- SEND MESSAGE --------------------
const sendMessage = async (customerId) => {
  const msgText = newMessage[customerId]?.trim();
  if (!msgText) return;

  try {
    const payload = {
      sender_id: adminId,
      receiver_id: customerId,
      message: msgText,
      read: false, // let Supabase set created_at automatically
    };

    const { error } = await supabase.from("messages").insert([payload]);
    if (!error)
      setNewMessage((prev) => ({ ...prev, [customerId]: "" }));
    else console.error("Send message error:", error);
  } catch (err) {
    console.error("Send message exception:", err);
  }
};

// -------------------- REAL-TIME UPDATES --------------------
useEffect(() => {
  fetchInbox();
  fetchCustomers(); // Initial fetch of customers

  // ---- CHAT REAL-TIME ----
  const chatChannel = supabase
    .channel("messages_admin_dashboard")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "messages" },
      async ({ new: newMsg }) => {
        if (
          newMsg.sender_id !== adminId &&
          newMsg.receiver_id !== adminId
        )
          return;

        const otherId =
          newMsg.sender_id === adminId
            ? newMsg.receiver_id
            : newMsg.sender_id;

        // Add to chat messages
        setChatMessages((prev) => {
          const updated = [...(prev[otherId] || []), newMsg].sort(
            (a, b) => new Date(a.created_at) - new Date(b.created_at)
          );
          return { ...prev, [otherId]: updated };
        });

        // Update inbox users safely
        setInboxUsers((prev) => {
          const exists = prev.find((u) => u.id === otherId);
          if (exists) {
            return prev.map((u) =>
              u.id === otherId
                ? {
                    ...u,
                    lastMessage: newMsg.message,
                    lastTime: newMsg.created_at,
                  }
                : u
            );
          } else {
            return [
              ...prev,
              {
                id: otherId,
                name: otherId.substring(0, 6),
                lastMessage: newMsg.message,
                lastTime: newMsg.created_at,
              },
            ];
          }
        });

        // Fetch proper username/full_name if new
        const { data: userData } = await supabase
          .from("customers")
          .select("user_id, username, full_name")
          .eq("user_id", otherId)
          .single();

        if (userData) {
          setInboxUsers((prev) =>
            prev.map((u) =>
              u.id === otherId
                ? { ...u, name: userData.username || userData.full_name }
                : u
            )
          );
        }

        // Increment unread if chat not open
        if (
          newMsg.receiver_id === adminId &&
          !openChats.find((c) => c.id === otherId)
        ) {
          setUnreadCounts((prev) => ({
            ...prev,
            [otherId]: (prev[otherId] || 0) + 1,
          }));
        }

        // Scroll to bottom
        setTimeout(
          () =>
            chatEndRefs.current[otherId]?.scrollIntoView({
              behavior: "smooth",
            }),
          100
        );
      }
    )
    .subscribe();

  // ---- CUSTOMERS REAL-TIME ----
  const customerChannel = supabase
    .channel("customers_admin_dashboard")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "customers" },
      ({ new: newCustomer }) => {
        setCustomers((prev) => {
          // Avoid duplicates
          if (prev.find((c) => c.user_id === newCustomer.user_id)) return prev;
          return [...prev, newCustomer];
        });
      }
    )
    .subscribe();

  // Store channels in ref for cleanup
  channelRef.current = { chatChannel, customerChannel };

  return () => {
    // Cleanup both channels
    supabase.removeChannel(channelRef.current.chatChannel);
    supabase.removeChannel(channelRef.current.customerChannel);
  };
}, [openChats]);


// -------------------- UI PART: INBOX --------------------
const renderInboxDropdown = () => (
  <div className="absolute right-4 top-12 bg-white border rounded shadow-lg w-80 max-h-96 overflow-auto z-50">
    <div className="p-2 font-bold border-b">Messages</div>
    {inboxUsers.length > 0 ? (
      inboxUsers.map((c) => (
        <div
          key={c.id}
          className="p-2 border-b cursor-pointer hover:bg-gray-100 flex justify-between items-center"
          onClick={() => openChat(c)}
        >
          <div>
            <div className="font-bold">{c.name}</div>
            <div className="text-sm text-gray-600 truncate max-w-xs">
              {c.lastMessage}
            </div>
          </div>
          {unreadCounts[c.id] > 0 && (
            <div className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
              {unreadCounts[c.id]}
            </div>
          )}
        </div>
      ))
    ) : (
      <p className="text-center text-gray-500 py-4">No messages yet.</p>
    )}
  </div>
);

// -------------------- UI PART: CHAT --------------------
const renderChatBoxes = () =>
  openChats.map((customer, index) => (
    <div
      key={customer.id}
      className="fixed bottom-0 right-0 bg-white border rounded-t-lg shadow-lg w-80 h-[400px] flex flex-col z-50"
      style={{ right: `${index * 380 + 20}px` }}
    >
      {/* Header */}
<div className="flex items-center justify-between px-4 py-2 bg-green-600 text-white rounded-t-lg relative">
  <span className="font-semibold">{customer.name}</span>
  <button
    className="absolute right-2 top-2 bg-white text-green-600 rounded-full w-6 h-6 flex items-center justify-center shadow-md hover:bg-gray-100 z-50"
    onClick={() =>
      setOpenChats((prev) => prev.filter((c) => c.id !== customer.id))
    }
  >
    ✖
  </button>
</div>


      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 bg-gray-50">
        {(chatMessages[customer.id] || [])
          .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
          .map((msg, idx) => {
            const isAdmin = msg.sender_id === adminId;
            return (
              <div
                key={idx}
                className={`flex mb-2 ${
                  isAdmin ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`px-4 py-2 rounded-2xl max-w-[70%] text-sm shadow ${
                    isAdmin
                      ? "bg-green-500 text-white rounded-br-none"
                      : "bg-gray-200 text-gray-800 rounded-bl-none"
                  }`}
                >
                  {msg.message}
                  <div className="text-[10px] text-gray-500 mt-1 text-right">
                    {new Date(msg.created_at).toLocaleTimeString("en-PH", {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: true,
                      timeZone: "Asia/Manila",
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        <div ref={(el) => (chatEndRefs.current[customer.id] = el)} />
      </div>

      {/* Input */}
      <div className="flex items-center gap-2 p-2 border-t bg-white">
        <input
          className="flex-1 px-3 py-2 border rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
          placeholder="Aa"
          value={newMessage[customer.id] || ""}
          onChange={(e) =>
            setNewMessage((prev) => ({
              ...prev,
              [customer.id]: e.target.value,
            }))
          }
          onKeyDown={(e) => e.key === "Enter" && sendMessage(customer.id)}
        />
        <button
          className="px-3 py-2 bg-green-500 text-white rounded-full hover:bg-green-600"
          onClick={() => sendMessage(customer.id)}
        >
          ➤
        </button>
      </div>
    </div>
  ));





  // -------------------- RENDER CONTENT --------------------
  const renderContent = () => {
    switch (activeTab) {
      case 'Home':
        const lowStockProducts = products.filter(p => p.stock <= LOW_STOCK_THRESHOLD);
        return (
          <div className="p-6 relative">
            <button
              className="text-white rounded-full hover:text-gray-300 absolute right-8 top-5"
              onClick={() => {
                setShowInbox(!showInbox);
                fetchInbox();
              }}
            >
              💬
            </button>
            {showInbox && renderInboxDropdown()}
            {renderChatBoxes()}

            <div className="relative">
               {totalUnread > 0 && (
                 <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full">
                  {totalUnread}
                </span>
               )}
            </div>


           {/* Stats */}
<div className="grid grid-cols-1 md:grid-cols-3 gap-12 mt-12">
  <div className="bg-blue-300 p-4 rounded shadow text-center">
    <h3 className="font-bold text-lg text-blue-700">Total Products</h3>
    <p className="text-2xl">{products.length}</p>
  </div>
  <div className="bg-yellow-300 p-4 rounded shadow text-center">
    <h3 className="font-bold text-lg text-yellow-700">Total Customers</h3>
    <p className="text-2xl">{customers.length}</p>
  </div>
  <div className="bg-red-300 p-4 rounded shadow text-center">
    <h3 className="font-bold text-lg text-red-700">Low Stock Products</h3>
    <p className="text-2xl">{lowStockProducts.length}</p>
  </div>
</div>


            {/* Graphs */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
              <div className="bg-white p-4 rounded shadow">
                <h3 className="font-bold text-center text-lg text-green-700 mb-2">Stock Movements Over Time</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={movementData}>
                    <CartesianGrid stroke="#ccc" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="stockChange" fill="#4CAF50" />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="bg-white p-4 rounded shadow">
                <h3 className="font-bold text-center text-lg text-green-700 mb-2">Sales Over Time</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={salesData}>
                    <XAxis dataKey="date" />
                    <YAxis reversed />
                    <CartesianGrid stroke="#ccc" />
                    <Tooltip />
                    <Line type="monotone" dataKey="total" stroke="#FF6B6B" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        );

      case 'Products':
        return (
          <div className="p-6">
            <div className="flex justify-between mb-4">
              <h2 className="text-2xl font-bold text-green-700">Products</h2>
              <div className="flex gap-2">
                <button
                  onClick={() => openProductModal()}
                  className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                >
                  Add Product
                </button>
                <button
  onClick={async () => await downloadProductsPDF()}
  className="bg-green-700 text-white px-4 py-2 rounded hover:bg-green-800"
>
  Download PDF
</button>


              </div>
            </div>

            <div className="bg-white rounded shadow p-4 overflow-auto">
              <table className="min-w-full table-auto border-collapse">
                <thead>
                  <tr className="bg-green-100">
                    <th className="border px-4 py-2">Image</th>
                    <th className="border px-4 py-2">Name</th>
                    <th className="border px-4 py-2">Description</th>
                    <th className="border px-4 py-2">Category</th>
                    <th className="border px-4 py-2">Price</th>
                    <th className="border px-4 py-2">Stock</th>
                    <th className="border px-4 py-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map(product => (
                    <tr key={product.id}>
                      <td className="border px-4 py-2">
                        {product.image_url ? <img src={product.image_url} alt={product.name} className="h-12 w-12 object-cover" /> : 'No Image'}
                      </td>
                      <td className="border px-4 py-2">{product.name}</td>
                      <td className="border px-4 py-2">{product.description}</td>
                      <td className="border px-4 py-2">{product.category}</td>
                      <td className="border px-4 py-2">${product.price}</td>
                      <td className="border px-4 py-2">{product.stock}</td>
                      <td className="border px-4 py-2 space-x-2">
                        <button
                          onClick={() => addStock(product.id)}
                          className="bg-green-500 text-white px-2 py-1 rounded hover:bg-green-600"
                        >
                          Add Stock
                        </button>
                        <button
                          onClick={() => openProductModal(product)}
                          className="bg-yellow-500 text-white px-2 py-1 rounded hover:bg-yellow-600"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => deleteProduct(product.id)}
                          className="bg-red-500 text-white px-2 py-1 rounded hover:bg-red-600"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Add/Edit Product Modal */}
            {showProductModal && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50">
                <div className="bg-white p-6 rounded shadow-lg w-96">
                  <h2 className="text-xl font-bold mb-4 text-green-700">{newProduct.id ? 'Edit Product' : 'Add Product'}</h2>
                  <input
                    type="text"
                    placeholder="Name"
                    className="border p-2 w-full mb-2"
                    value={newProduct.name}
                    onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                  />
                  <textarea
                    placeholder="Description"
                    className="border p-2 w-full mb-2"
                    value={newProduct.description}
                    onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
                  />
                  <input
                    type="number"
                    placeholder="Price"
                    className="border p-2 w-full mb-2"
                    value={newProduct.price}
                    onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })}
                  />
                  <input
                    type="number"
                    placeholder="Stock"
                    className="border p-2 w-full mb-2"
                    value={newProduct.stock}
                    onChange={(e) => setNewProduct({ ...newProduct, stock: e.target.value })}
                  />
                  <select
                    className="border p-2 w-full mb-2"
                    value={newProduct.category}
                    onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                  >
                    <option value="Perfume">Perfume</option>
                    <option value="Hair Care">Hair Care</option>
                    <option value="Hair Cutting Tools">Hair Cutting Tools</option>
                  </select>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="mb-4"
                  />
                  {newProduct.image_url && !newProduct.imageFile && (
                    <img src={newProduct.image_url} alt="Current" className="mb-2 h-24 w-24 object-cover" />
                  )}
                  <div className="flex justify-end gap-2">
                    <button
                      className="bg-gray-300 px-4 py-2 rounded hover:bg-gray-400"
                      onClick={() => setShowProductModal(false)}
                    >
                      Cancel
                    </button>
                    <button
                      className="bg-green-700 text-white px-4 py-2 rounded hover:bg-green-800"
                      onClick={saveProduct}
                    >
                      {newProduct.id ? 'Save' : 'Add'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      
     case "Orders":
  return (
    <div className="p-6">
      <AdminOrders />
    </div>
  );
      case 'Customers':
        return (
          <div className="p-6">
            <div className="flex justify-between mb-4">
              <h2 className="text-2xl font-bold text-green-700">Customers</h2>
              <button
                onClick={downloadCustomersPDF}
                className="bg-green-700 text-white px-4 py-2 rounded hover:bg-green-800"
              >
                Download PDF
              </button>
            </div>

            <div className="bg-white rounded shadow p-4 overflow-auto">
              <table className="min-w-full table-auto border-collapse">
                <thead>
                  <tr className="bg-green-100">
                    <th className="border px-4 py-2">Username</th>
                    <th className="border px-4 py-2">Full Name</th>
                    <th className="border px-4 py-2">Email</th>
                    <th className="border px-4 py-2">Phone</th>
                    <th className="border px-4 py-2">Status</th>
                    <th className="border px-4 py-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map(c => (
                    <tr key={c.id}>
                      <td className="border px-4 py-2">{c.username || ''}</td>
                      <td className="border px-4 py-2">{c.full_name || ''}</td>
                      <td className="border px-4 py-2">{c.email}</td>
                      <td className="border px-4 py-2">{c.phone_number}</td>
                      <td className="border px-4 py-2">{c.status}</td>
                      <td className="border px-4 py-2">
                        <button
                          onClick={() => toggleCustomerStatus(c.id, c.status)}
                          className={`px-2 py-1 rounded text-white ${c.status === 'active' ? 'bg-red-500 hover:bg-red-600' : 'bg-green-500 hover:bg-green-600'}`}
                        >
                          {c.status === 'active' ? 'Block' : 'Unblock'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );

      default:
        return <div className="p-6">Select a tab to view content</div>;
      }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen w-screen bg-gray-100">
        <div className="flex flex-col items-center">
          <div className="w-16 h-16 border-4 border-green-700 border-t-transparent rounded-full animate-spin mb-4"></div>
          <div className="text-green-700 text-lg font-bold">Loading Dashboard...</div>
        </div>
      </div>
    );
  }

  return (
   <div className="flex min-h-screen w-screen bg-gray-100">
      {/* Sidebar */}
      <aside className="w-64 bg-green-800 text-white flex flex-col">
        <div className="p-6 text-xl font-bold border-b border-green-700">{adminName}</div>
        <nav className="flex-1 p-4 flex flex-col gap-4">
          {['Home', 'Products', 'Customers', 'Orders', 'Sales'].map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`text-center px-4 py-2 rounded font-bold ${
                activeTab === tab
                  ? 'bg-green-700 text-white'
                  : 'bg-green-500 text-white hover:bg-green-700'
              }`}
            >
              {tab}
            </button>
          ))}
        </nav>


        <button
          onClick={handleLogout}
          className="m-4 bg-red-500 px-4 py-2 rounded hover:bg-red-600"
        >
          Logout
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">{renderContent()}</main>
    </div>
  );
}
