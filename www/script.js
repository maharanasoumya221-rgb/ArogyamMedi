
let deliveryCharge = 40;
let cart = [];
let currentCategory = "All";

let medicines = [];

async function loadMedicines() {
  const list = document.getElementById("medicineList");
  if (list) list.innerHTML = "<p>Loading medicines...</p>";

  const { data, error } = await supabaseClient
    .from("medicines")
    .select("*")
    .eq("is_active", true)
    .order("name");

  if (error) {
    console.error(error);
    if (list) list.innerHTML = "<p>Unable to load medicines.</p>";
    return;
  }

  medicines = data || [];
  displayMedicines();
}

function displayMedicines() {
  const list = document.getElementById("medicineList");
  const searchBox = document.getElementById("searchInput");
  if (!list || !searchBox) return;

  const search = searchBox.value.toLowerCase().trim();
  const filtered = medicines.filter(m =>
    (currentCategory === "All" || m.category === currentCategory) &&
    m.name.toLowerCase().includes(search)
  );

  list.innerHTML = "";

  if (!filtered.length) {
    list.innerHTML = "<p>No medicines found. Try another search.</p>";
    return;
  }

  filtered.forEach(m => {
    const icon = m.category === "Syrup" ? "🧴" :
      m.category === "Health" ? "❤️" : "💊";
    const out = Number(m.stock) <= 0;

    list.innerHTML += `
      <div class="medicine-card">
        <div class="medicine-icon">${icon}</div>
        <h3>${m.name}</h3>
        <p>${m.category || "General"}</p>
        <div class="price">₹${m.price}</div>
        <p>${out ? "Out of Stock" : "Stock: " + m.stock}</p>
        ${m.prescription_required ? "<p>Prescription required</p>" : ""}
        ${(() => {
          const item = cart.find(c => c.id === m.id);
          return item
            ? `<div class="quantity-control">
                <button onclick="changeCartQuantity('${m.id}', -1)">−</button>
                <span>${String(item.quantity).padStart(2, "0")}</span>
                <button onclick="changeCartQuantity('${m.id}', 1)">+</button>
              </div>`
            : `<button class="add-btn" onclick="addToCart('${m.id}')" ${out ? "disabled" : ""}>Add to Cart</button>`;
        })()}
      </div>`;
  });
}

function filterCategory(category) {
  currentCategory = category;
  displayMedicines();
}

function addToCart(id) {
  const medicine = medicines.find(m => m.id === id);

  if (!medicine) {
    alert("Medicine not found. Please refresh the page.");
    return;
  }

  if (Number(medicine.stock) <= 0) {
    alert("This medicine is out of stock.");
    return;
  }

  const existing = cart.find(m => m.id === id);

  if (existing) {
    if (existing.quantity >= Number(medicine.stock)) {
      alert("Available stock limit reached.");
      return;
    }
    existing.quantity++;
  } else {
    const icon = medicine.category === "Syrup" ? "🧴" :
      medicine.category === "Health" ? "❤️" : "💊";
    cart.push({...medicine, icon, quantity: 1});
  }

  updateCartCount();
  displayMedicines();
}

function updateCartCount() {
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  const element = document.getElementById("cartCount");
  if (element) element.textContent = count;
}

function showCart() {
  let modal = document.getElementById("cartModal");

  if (!modal) {
    modal = document.createElement("div");
    modal.id = "cartModal";
    modal.className = "cart-modal";
    document.body.appendChild(modal);
  }

  renderCart();
  modal.style.display = "flex";
}

function renderCart() {
  const modal = document.getElementById("cartModal");
  if (!modal) return;

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const delivery = cart.length ? deliveryCharge : 0;

  modal.innerHTML = `
    <div class="cart-panel">
      <div class="cart-heading">
        <div>
          <h2>My Shopping Cart</h2>
          <p>${cart.reduce((sum, item) => sum + item.quantity, 0)} items in your cart</p>
        </div>
        <button class="cart-close" onclick="closeCart()">✕</button>
      </div>

      <div class="cart-items">
        ${cart.length ? cart.map(item => `
          <div class="cart-item">
            <div class="cart-item-icon">${item.icon}</div>
            <div class="cart-item-info">
              <h3>${item.name}</h3>
              <p>₹${item.price} per item</p>
              <div class="quantity-control">
                <button onclick="changeCartQuantity('${item.id}', -1)">−</button>
                <span>${item.quantity}</span>
                <button onclick="changeCartQuantity('${item.id}', 1)">+</button>
              </div>
            </div>
            <div class="cart-item-end">
              <strong>₹${item.price * item.quantity}</strong>
              <button class="remove-item" onclick="removeCartItem('${item.id}')">Remove</button>
            </div>
          </div>
        `).join("") : `
          <div class="empty-cart">
            <div>🛒</div>
            <h3>Your cart is empty</h3>
            <p>Add medicines to get started.</p>
            <button onclick="closeCart()">Continue Shopping</button>
          </div>
        `}
      </div>

      ${cart.length ? `
        <div class="cart-summary">
          <div><span>Subtotal</span><strong>₹${subtotal}</strong></div>
          <div><span>Delivery Charge</span><strong>₹${delivery}</strong></div>
          <div class="cart-grand-total"><span>Grand Total</span><strong>₹${subtotal + delivery}</strong></div>
          <button class="checkout-btn" onclick="placeOrder()">Proceed to Checkout →</button>
          <p class="payment-note">Cash on Delivery available</p>
        </div>
      ` : ""}
    </div>
  `;
}

function changeCartQuantity(id, change) {
  const item = cart.find(m => m.id === id);
  if (!item) return;

  const newQuantity = item.quantity + change;

  if (newQuantity > Number(item.stock)) {
    alert("Available stock limit reached.");
    return;
  }

  if (newQuantity <= 0) {
    cart = cart.filter(m => m.id !== id);
  } else {
    item.quantity = newQuantity;
  }

  updateCartCount();
  renderCart();
  displayMedicines();
}

function removeCartItem(id) {
  cart = cart.filter(m => m.id !== id);
  updateCartCount();
  renderCart();
}

function closeCart() {
  const modal = document.getElementById("cartModal");
  if (modal) modal.style.display = "none";
}

async function placeOrder() {
  if (!cart.length) {
    alert("Your cart is empty.");
    return;
  }

  const { data: { user }, error } = await supabaseClient.auth.getUser();

  if (error || !user) {
    alert("Please login first.");
    return;
  }

  const modal = document.getElementById("cartModal");
  const name = user.user_metadata?.full_name ||
    user.email?.split("@")[0] || "Customer";

  const subtotal = cart.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity, 0
  );

  modal.innerHTML = `
    <div class="cart-panel">
      <div class="cart-heading">
        <h2>Checkout</h2>
        <button class="cart-close" onclick="renderCart()">✕</button>
      </div>

      <form id="checkoutForm" onsubmit="submitCustomerOrder(event)">
        <label>Customer Name</label>
        <input id="checkoutName" type="text" required>

        <label>Mobile Number</label>
        <input id="checkoutMobile" type="tel"
          inputmode="numeric" maxlength="10"
          pattern="[6-9][0-9]{9}"
          placeholder="10 digit mobile number" required>

        <label>Delivery Address</label>
        <textarea id="checkoutAddress"
          placeholder="Enter your full address" required></textarea>

        <label>Delivery Type</label>
        <select id="deliveryType" onchange="updateCheckoutTotal()">
          <option value="home_delivery">Home Delivery - ₹40</option>
          <option value="store_pickup">Store Pickup - Free</option>
        </select>

        <div id="checkoutPincodeGroup">
          <label for="checkoutPincode">Delivery PIN Code</label>
          <input id="checkoutPincode" type="text" inputmode="numeric"
            maxlength="6" pattern="[1-9][0-9]{5}"
            placeholder="Enter 6 digit PIN code" required
            oninput="clearCheckoutPincodeMessage()">
          <p id="checkoutPincodeMessage" class="checkout-field-message" role="status" aria-live="polite" hidden></p>
        </div>

        <div id="pickupBranchGroup" style="display:none;">
          <label for="pickupBranchSelect">Select Pickup Store</label>
          <select id="pickupBranchSelect">
            <option value="">Choose pickup store</option>
          </select>
        </div>

        <div class="cart-summary">
          <div><span>Subtotal</span><strong>₹${subtotal}</strong></div>
          <div><span>Delivery</span><strong id="checkoutDelivery">₹40</strong></div>
          <div class="cart-grand-total">
            <span>Total</span>
            <strong id="checkoutGrandTotal">₹${subtotal + 40}</strong>
          </div>
          <p class="payment-note">Payment Method: Cash on Delivery</p>
          <button class="checkout-btn" id="confirmOrderBtn" type="submit">
            Place Order
          </button>
        </div>
      </form>
    </div>
  `;

  document.getElementById("checkoutName").value = name;

  const pickupSelect = document.getElementById("pickupBranchSelect");
  if (activeBranches.length) {
    pickupSelect.replaceChildren(
      new Option("Choose pickup store", ""),
      ...activeBranches.map(branch => new Option(branch.branch_name, branch.id))
    );
  } else {
    pickupSelect.replaceChildren(new Option("No active stores available", ""));
  }

  updateCheckoutTotal();
}

function updateCheckoutTotal() {
  const subtotal = cart.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity, 0
  );

  const deliveryType = document.getElementById("deliveryType").value;
  const homeDelivery = deliveryType === "home_delivery";
  const delivery = homeDelivery ? 40 : 0;

  document.getElementById("checkoutPincodeGroup").style.display =
    homeDelivery ? "block" : "none";
  document.getElementById("pickupBranchGroup").style.display =
    homeDelivery ? "none" : "block";
  document.getElementById("checkoutPincode").required = homeDelivery;
  document.getElementById("pickupBranchSelect").required = !homeDelivery;

  document.getElementById("checkoutDelivery").textContent = "₹" + delivery;
  document.getElementById("checkoutGrandTotal").textContent =
    "₹" + (subtotal + delivery);
}

function clearCheckoutPincodeMessage() {
  const message = document.getElementById("checkoutPincodeMessage");
  if (message) {
    message.textContent = "";
    message.hidden = true;
  }
}

async function submitCustomerOrder(event) {
  event.preventDefault();

  if (!cart.length) {
    alert("Your cart is empty.");
    return;
  }

  const name = document.getElementById("checkoutName").value.trim();
  const mobile = document.getElementById("checkoutMobile").value.trim();
  const address = document.getElementById("checkoutAddress").value.trim();
  const deliveryType = document.getElementById("deliveryType").value;
  const deliveryPincode = document.getElementById("checkoutPincode").value.trim();
  const pickupBranchId = document.getElementById("pickupBranchSelect").value;
  const button = document.getElementById("confirmOrderBtn");

  if (!/^[6-9][0-9]{9}$/.test(mobile)) {
    alert("Enter a valid 10 digit mobile number.");
    return;
  }

  if (deliveryType === "home_delivery" &&
      !/^[1-9][0-9]{5}$/.test(deliveryPincode)) {
    alert("Enter a valid 6 digit PIN code.");
    return;
  }

  if (deliveryType === "store_pickup" && !pickupBranchId) {
    alert("Please select a pickup store.");
    return;
  }

  button.disabled = true;
  button.textContent = "Placing Order...";

  const items = cart.map(item => ({
    medicine_id: item.id,
    quantity: item.quantity
  }));

  const { data: orderId, error } = await supabaseClient.rpc(
    "place_customer_order",
    {
      p_customer_name: name,
      p_mobile: mobile,
      p_delivery_address: address,
      p_delivery_type: deliveryType,
      p_items: items,
      p_delivery_pincode: deliveryType === "home_delivery" ? deliveryPincode : null,
      p_pickup_branch_id: deliveryType === "store_pickup" ? pickupBranchId : null
    }
  );

  if (error) {
    if (error.message?.includes("Sorry, delivery is not available in your area yet.")) {
      const message = document.getElementById("checkoutPincodeMessage");
      if (message) {
        message.textContent = "Sorry, delivery is not available in your area yet.";
        message.hidden = false;
      }
      document.getElementById("checkoutPincode")?.focus();
    } else {
      alert("Order failed: " + error.message);
    }
    button.disabled = false;
    button.textContent = "Place Order";
    return;
  }

  cart = [];
  updateCartCount();
  await loadMedicines();

  document.getElementById("cartModal").innerHTML = `
    <div class="cart-panel">
      <h2>Order Placed Successfully! 🎉</h2>
      <p>Your order ID:</p>
      <p style="word-break:break-all">${orderId}</p>
      <p>Payment: Cash on Delivery</p>
      <button class="checkout-btn" onclick="closeCart()">
        Continue Shopping
      </button>
    </div>
  `;
}

async function loadPrescriptionOrderOptions(userId) {
  const select = document.getElementById("prescriptionOrder");
  if (!select) return;

  select.innerHTML = '<option value="">Loading your orders...</option>';

  const { data, error } = await supabaseClient
    .from("orders")
    .select("id, order_status, created_at")
    .eq("customer_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    select.innerHTML = '<option value="">Could not load orders</option>';
    console.error("Prescription order lookup failed:", error);
    return;
  }

  const availableOrders = (data || []).filter(
    order => order.order_status !== "cancelled"
  );

  if (!availableOrders.length) {
    select.innerHTML = '<option value="">No eligible orders available</option>';
    return;
  }

  select.innerHTML = '<option value="">Select an order</option>' +
    availableOrders.map(order => {
      const id = escapeProfileText(order.id);
      const shortId = escapeProfileText(String(order.id).slice(0, 8));
      const status = escapeProfileText(order.order_status || "Pending");
      const date = escapeProfileText(
        order.created_at ? new Date(order.created_at).toLocaleDateString() : ""
      );
      return `<option value="${id}">Order #${shortId} — ${status} — ${date}</option>`;
    }).join("");
}

async function uploadPrescription() {
  const fileInput = document.getElementById("prescriptionFile");
  const orderSelect = document.getElementById("prescriptionOrder");
  const message = document.getElementById("uploadMessage");

  if (!fileInput || !orderSelect || !message) return;

  const file = fileInput.files[0];
  const orderId = orderSelect.value;

  if (!orderId) {
    message.textContent = "Please select an order first.";
    return;
  }

  if (!file) {
    message.textContent = "Please select a prescription image or PDF.";
    return;
  }

  const allowedTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
  if (!allowedTypes.includes(file.type)) {
    message.textContent = "Only JPG, PNG, WEBP and PDF files are allowed.";
    return;
  }

  if (file.size > 10 * 1024 * 1024) {
    message.textContent = "File size must be 10 MB or less.";
    return;
  }

  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();

  if (userError || !user) {
    message.textContent = "Please log in again.";
    return;
  }

  const { data: selectedOrder, error: selectedOrderError } = await supabaseClient
    .from("orders")
    .select("id, order_status")
    .eq("id", orderId)
    .eq("customer_id", user.id)
    .maybeSingle();

  if (selectedOrderError || !selectedOrder) {
    message.textContent = "Could not verify this order. Please refresh and try again.";
    return;
  }

  if (selectedOrder.order_status === "cancelled") {
    message.textContent = "This order is cancelled and permanently locked. Prescription upload is not allowed.";
    return;
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const filePath = `${user.id}/${Date.now()}_${safeName}`;

  message.textContent = "Uploading prescription...";

  const { error: uploadError } = await supabaseClient.storage
    .from("prescriptions")
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type
    });

  if (uploadError) {
    message.textContent = "Upload failed: " + uploadError.message;
    return;
  }

  const { data: rejectedPrescription, error: rejectedLookupError } = await supabaseClient
    .from("prescriptions")
    .select("id, file_path")
    .eq("order_id", orderId)
    .eq("customer_id", user.id)
    .eq("status", "rejected")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (rejectedLookupError) {
    await supabaseClient.storage.from("prescriptions").remove([filePath]);
    message.textContent = "Could not check previous prescription: " + rejectedLookupError.message;
    return;
  }

  let saveError = null;

  if (rejectedPrescription) {
    const { data: updatedPrescription, error } = await supabaseClient
      .from("prescriptions")
      .update({
        file_path: filePath,
        status: "pending",
        rejection_reason: null,
        verified_by: null,
        verified_at: null,
        verified_by_name: null,
        verified_by_role: null,
        pharmacist_name: null
      })
      .eq("id", rejectedPrescription.id)
      .eq("customer_id", user.id)
      .eq("status", "rejected")
      .select("id")
      .maybeSingle();

    saveError = error;

    if (!saveError && !updatedPrescription) {
      saveError = new Error("The previous rejection has changed. Please refresh and try again.");
    }

    if (!saveError && rejectedPrescription.file_path) {
      const { error: oldFileError } = await supabaseClient.storage
        .from("prescriptions")
        .remove([rejectedPrescription.file_path]);

      if (oldFileError) {
        console.warn("Previous prescription file cleanup failed:", oldFileError);
      }
    }
  } else {
    const { error } = await supabaseClient
      .from("prescriptions")
      .insert({
        order_id: orderId,
        customer_id: user.id,
        file_path: filePath,
        status: "pending"
      });

    saveError = error;
  }

  if (saveError) {
    await supabaseClient.storage.from("prescriptions").remove([filePath]);
    message.textContent = "Could not save prescription: " + saveError.message;
    return;
  }

  message.textContent = "Prescription uploaded successfully. Status: Pending.";
  fileInput.value = "";
  await loadMyPrescriptions(user.id);
}

function contactSupport() {
  alert("WhatsApp support will be available soon.");
}

function openStaffOrders() {
  if (currentRole !== "staff" || !branchScopedClient || !selectedBranchId) {
    alert("Please verify your branch access first.");
    return;
  }

  document.getElementById("staffDashboard").style.display = "none";
  document.getElementById("staffOrdersPage").style.display = "block";



  document.getElementById("staffOrdersBranch").textContent =
    "Showing orders for " + (ownerBranchNames[selectedBranchId] || "Selected Branch");

  loadStaffOrders();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openStaffInventory() {
  if (currentRole !== "staff" || !branchScopedClient || !selectedBranchId) {
    alert("Please verify your branch access first.");
    return;
  }

  document.getElementById("staffDashboard").style.display = "none";
  document.getElementById("staffInventoryPage").style.display = "block";
  document.getElementById("staffInventoryBranch").textContent =
    "Managing inventory for " + (ownerBranchNames[selectedBranchId] || "Selected Branch");

  loadStaffInventory();
  loadStaffInventoryMovements();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function closeStaffManagement() {
  document.getElementById("staffOrdersPage").style.display = "none";
  document.getElementById("staffCustomersPage").style.display = "none";
  document.getElementById("staffInventoryPage").style.display = "none";
  document.getElementById("staffDashboard").style.display = "block";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function loadStaffOrders() {
  const box = document.getElementById("staffOrdersList");

  if (currentRole !== "staff" || !branchScopedClient || !selectedBranchId) {
    box.textContent = "Branch access is not verified.";
    return;
  }

  box.textContent = "Loading branch orders...";

  let query = branchScopedClient
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  const status = document.getElementById("staffOrderStatusFilter").value;
  if (status) query = query.eq("order_status", status);

  const { data, error } = await query;

  if (error) {
    box.textContent = "Could not load orders: " + error.message;
    return;
  }

  if (!data?.length) {
    box.textContent = "No orders found for this branch.";
    return;
  }

  box.replaceChildren();

  data.forEach(order => {
    const card = document.createElement("article");
    card.className = "dashboard-card";

    const heading = document.createElement("h3");
    heading.textContent = "Order #" + String(order.id).slice(0, 8);

    const details = document.createElement("p");
    const orderStatus = order.order_status || "Pending";
    const isCancelled = orderStatus === "cancelled";
    details.textContent =
      "Status: " + (isCancelled ? "CANCELLED · LOCKED" : orderStatus) +
      " | Total: ₹" + (order.total_amount ?? "N/A");
    if (isCancelled) card.classList.add("order-cancelled");

    const address = document.createElement("p");
    address.textContent = "Delivery: " + (order.delivery_address || "Address unavailable");

    const date = document.createElement("small");
    date.textContent = order.created_at
      ? new Date(order.created_at).toLocaleString()
      : "";

    const viewButton = document.createElement("button");
    viewButton.type = "button";
    viewButton.className = "order-view-details-btn";
    viewButton.textContent = "View Order Details";
    viewButton.addEventListener("click", () => openOrderDetails(order.id));

    card.append(heading, details, address, date, viewButton);
    box.appendChild(card);
  });
}


async function addStaffMedicine(event) {
  event.preventDefault();

  const form = document.getElementById("staffAddMedicineForm");
  const message = document.getElementById("staffAddMedicineMessage");
  const button = document.getElementById("staffAddMedicineButton");

  if (currentRole !== "staff" || !branchScopedClient || !selectedBranchId) {
    message.textContent = "Please verify your branch access first.";
    return;
  }

  const name = document.getElementById("staffMedicineName").value.trim();
  const category = document.getElementById("staffMedicineCategory").value.trim();
  const description = document.getElementById("staffMedicineDescription").value.trim();
  const price = Number(document.getElementById("staffMedicinePrice").value);
  const discount = Number(document.getElementById("staffMedicineDiscount").value || 0);
  const initialStock = Number(document.getElementById("staffMedicineStock").value);
  const prescriptionRequired = document.getElementById("staffMedicinePrescription").checked;
  const imageFile = document.getElementById("staffMedicineImage").files[0];

  if (!name || !Number.isFinite(price) || price < 0 ||
      !Number.isFinite(discount) || discount < 0 || discount > 100 ||
      !Number.isInteger(initialStock) || initialStock < 0) {
    message.textContent = "Please enter valid medicine details.";
    return;
  }

  if (imageFile && (!["image/jpeg", "image/png", "image/webp"].includes(imageFile.type) ||
      imageFile.size > 5 * 1024 * 1024)) {
    message.textContent = "Photo must be JPEG, PNG or WebP and under 5 MB.";
    return;
  }

  button.disabled = true;
  message.textContent = "Adding medicine...";

  try {
    let imageUrl = null;

    if (imageFile) {
      const safeName = imageFile.name.toLowerCase().replace(/[^a-z0-9._-]/g, "-");
      const filePath = selectedBranchId + "/" + Date.now() + "_" + safeName;

      const { error: uploadError } = await branchScopedClient.storage
        .from("medicine-images")
        .upload(filePath, imageFile, {
          cacheControl: "3600",
          upsert: false,
          contentType: imageFile.type
        });

      if (uploadError) throw uploadError;

      const { data: publicData } = branchScopedClient.storage
        .from("medicine-images")
        .getPublicUrl(filePath);

      imageUrl = publicData?.publicUrl || null;
    }

    const { error } = await branchScopedClient.rpc("add_branch_medicine", {
      p_branch_id: selectedBranchId,
      p_medicine_id: null,
      p_name: name,
      p_description: description || null,
      p_category: category || null,
      p_price: price,
      p_discount: discount,
      p_initial_stock: initialStock,
      p_prescription_required: prescriptionRequired,
      p_image_url: imageUrl
    });

    if (error) throw error;

    form.reset();
    document.getElementById("staffMedicineDiscount").value = "0";
    document.getElementById("staffMedicineStock").value = "0";
    message.textContent = "Medicine added successfully to this branch.";
    await loadStaffInventory();
  } catch (error) {
    message.textContent = "Could not add medicine: " + (error.message || "Unknown error");
  } finally {
    button.disabled = false;
  }
}

async function updateStaffMedicine(medicineId, stockValue, priceValue, discountValue, notes, button) {
  if (currentRole !== "staff" || !branchScopedClient || !selectedBranchId) {
    alert("Please verify your branch access first.");
    return;
  }

  const stockChange = Number(stockValue);
  const price = Number(priceValue);
  const discount = Number(discountValue);

  if (!Number.isInteger(stockChange) ||
      !Number.isFinite(price) || price < 0 ||
      !Number.isFinite(discount) || discount < 0 || discount > 100) {
    alert("Please enter valid stock, price and discount values.");
    return;
  }

  button.disabled = true;
  button.textContent = "Saving...";

  try {
    const { error } = await branchScopedClient.rpc("update_branch_medicine", {
      p_branch_id: selectedBranchId,
      p_medicine_id: medicineId,
      p_stock_change: stockChange,
      p_price: price,
      p_discount: discount,
      p_notes: notes.trim() || null
    });

    if (error) throw error;

    alert("Inventory updated successfully.");
    await loadStaffInventory();
  } catch (error) {
    alert("Inventory update failed: " + (error.message || "Unknown error"));
    button.disabled = false;
    button.textContent = "Save Stock & Price Update";
  }
}

async function toggleStaffMedicine(medicineId, isActive, button) {
  if (currentRole !== "staff" || !branchScopedClient || !selectedBranchId) {
    alert("Please verify your branch access first.");
    return;
  }

  button.disabled = true;

  try {
    const { error } = await branchScopedClient.rpc("set_branch_medicine_active", {
      p_branch_id: selectedBranchId,
      p_medicine_id: medicineId,
      p_is_active: isActive
    });

    if (error) throw error;

    await loadStaffInventory();
  } catch (error) {
    alert("Medicine status update failed: " + (error.message || "Unknown error"));
    button.disabled = false;
  }
}


async function loadStaffInventoryMovements() {
  const container = document.getElementById("staffInventoryMovements");
  if (!container) return;

  if (currentRole !== "staff" || !branchScopedClient || !selectedBranchId) {
    container.textContent = "Please verify your branch access first.";
    return;
  }

  container.textContent = "Loading inventory activity...";

  try {
    const { data, error } = await branchScopedClient
      .from("inventory_movements")
      .select("id,medicine_id,staff_user_id,movement_type,quantity,previous_value,new_value,notes,created_at,medicines(name)")
      .eq("branch_id", selectedBranchId)
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) throw error;

    container.replaceChildren();

    if (!data || data.length === 0) {
      container.textContent = "No inventory activity recorded yet.";
      return;
    }

    data.forEach((item) => {
      const card = document.createElement("div");
      card.className = "inventory-activity-card";

      const heading = document.createElement("h4");
      heading.textContent = item.medicines?.name || "Medicine";

      const type = document.createElement("p");
      type.textContent = "Activity: " + String(item.movement_type || "").replaceAll("_", " ");

      const quantity = document.createElement("p");
      quantity.textContent = "Quantity: " + (item.quantity ?? 0);

      const staff = document.createElement("p");
      staff.textContent = "Staff User ID: " + (item.staff_user_id || "Not recorded");

      const notes = document.createElement("p");
      notes.textContent = "Notes: " + (item.notes || "—");

      const date = document.createElement("p");
      date.textContent = "Date: " + new Date(item.created_at).toLocaleString();

      card.append(heading, type, quantity, staff, notes, date);
      container.appendChild(card);
    });
  } catch (error) {
    container.textContent = "Could not load inventory activity: " + (error.message || "Unknown error");
  }
}

async function loadStaffInventory() {
  const box = document.getElementById("staffInventoryList");

  if (!box) return;

  if (currentRole !== "staff" || !branchScopedClient || !selectedBranchId) {
    box.textContent = "Branch access is not verified.";
    return;
  }

  box.textContent = "Loading branch inventory...";

  const { data, error } = await branchScopedClient
    .from("branch_inventory")
    .select("id,medicine_id,stock,reserved_stock,price,discount,is_active,medicines(name,category,image_url,prescription_required)")
    .eq("branch_id", selectedBranchId)
    .order("created_at", { ascending: false });

  if (error) {
    box.textContent = "Could not load inventory: " + error.message;
    return;
  }

  box.replaceChildren();

  if (!data?.length) {
    box.textContent = "No medicines added to this branch yet.";
    return;
  }

  data.forEach(item => {
    const medicine = item.medicines || {};
    const card = document.createElement("article");
    card.className = "dashboard-card";

    const heading = document.createElement("h3");
    heading.textContent = medicine.name || "Unnamed Medicine";

    const details = document.createElement("p");
    const available = Number(item.stock || 0) - Number(item.reserved_stock || 0);
    const discount = Number(item.discount || 0);
    const price = Number(item.price || 0);
    const finalPrice = price * (1 - discount / 100);

    details.textContent =
      "Stock: " + item.stock +
      " | Reserved: " + item.reserved_stock +
      " | Available: " + available +
      " | Price: ₹" + price.toFixed(2) +
      " | Discount: " + discount + "%" +
      " | Selling Price: ₹" + finalPrice.toFixed(2);

    const category = document.createElement("p");
    category.textContent =
      "Category: " + (medicine.category || "Not specified") +
      (medicine.prescription_required ? " | Prescription required" : "");

    const status = document.createElement("p");
    status.textContent = item.is_active ? "Status: Active" : "Status: Inactive";

    const toggleButton = document.createElement("button");
    toggleButton.type = "button";
    toggleButton.textContent = item.is_active ? "Deactivate Medicine" : "Activate Medicine";
    toggleButton.addEventListener("click", () =>
      toggleStaffMedicine(item.medicine_id, !item.is_active, toggleButton)
    );

    if (medicine.image_url) {
      const image = document.createElement("img");
      image.src = medicine.image_url;
      image.alt = medicine.name || "Medicine photo";
      image.loading = "lazy";
      image.style.maxWidth = "110px";
      image.style.maxHeight = "110px";
      image.style.objectFit = "contain";
      card.appendChild(image);
    }

    const stockLabel = document.createElement("label");
    stockLabel.textContent = "Stock change (+ In / - Out)";
    const stockInput = document.createElement("input");
    stockInput.type = "number";
    stockInput.step = "1";
    stockInput.value = "0";

    const priceLabel = document.createElement("label");
    priceLabel.textContent = "Branch Price (₹)";
    const priceInput = document.createElement("input");
    priceInput.type = "number";
    priceInput.min = "0";
    priceInput.step = "0.01";
    priceInput.value = price.toFixed(2);

    const discountLabel = document.createElement("label");
    discountLabel.textContent = "Discount (%)";
    const discountInput = document.createElement("input");
    discountInput.type = "number";
    discountInput.min = "0";
    discountInput.max = "100";
    discountInput.step = "0.01";
    discountInput.value = discount.toString();

    const notesLabel = document.createElement("label");
    notesLabel.textContent = "Update notes (optional)";
    const notesInput = document.createElement("input");
    notesInput.type = "text";
    notesInput.maxLength = 250;
    notesInput.placeholder = "Reason for stock or price change";

    const saveButton = document.createElement("button");
    saveButton.type = "button";
    saveButton.textContent = "Save Stock & Price Update";
    saveButton.addEventListener("click", () =>
      updateStaffMedicine(item.medicine_id, stockInput.value,
        priceInput.value, discountInput.value, notesInput.value, saveButton)
    );

    card.append(
      heading, details, category, status, toggleButton,
      stockLabel, stockInput,
      priceLabel, priceInput,
      discountLabel, discountInput,
      notesLabel, notesInput,
      saveButton
    );
    box.appendChild(card);
  });
}

function openStaffCustomers() {
  if (currentRole !== "staff" || !branchScopedClient || !selectedBranchId) {
    alert("Please verify your branch access first.");
    return;
  }

  document.getElementById("staffDashboard").style.display = "none";
  document.getElementById("staffCustomersPage").style.display = "block";



  document.getElementById("staffCustomersBranch").textContent =
    "Showing customers who ordered from " + (ownerBranchNames[selectedBranchId] || "Selected Branch");

  loadStaffCustomers();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function loadStaffCustomers() {
  const box = document.getElementById("staffCustomersList");

  if (currentRole !== "staff" || !branchScopedClient || !selectedBranchId) {
    box.textContent = "Branch access is not verified.";
    return;
  }

  box.textContent = "Loading branch customers...";

  const { data, error } = await branchScopedClient
    .from("orders")
    .select("customer_id, customer_name, mobile, delivery_address, created_at")
    .order("created_at", { ascending: false })
    .limit(1000);

  if (error) {
    box.textContent = "Could not load customers: " + error.message;
    return;
  }

  const customers = new Map();

  (data || []).forEach(order => {
    const key = order.customer_id || order.mobile;
    if (!key) return;

    if (!customers.has(key)) {
      customers.set(key, {
        name: order.customer_name || "Customer",
        mobile: order.mobile || "Not available",
        address: order.delivery_address || "Address unavailable",
        orderCount: 0,
        latestOrder: order.created_at
      });
    }

    const customer = customers.get(key);
    customer.orderCount += 1;

    if (order.created_at &&
        (!customer.latestOrder || new Date(order.created_at) > new Date(customer.latestOrder))) {
      customer.latestOrder = order.created_at;
      customer.name = order.customer_name || customer.name;
      customer.mobile = order.mobile || customer.mobile;
      customer.address = order.delivery_address || customer.address;
    }
  });

  staffCustomersCache = Array.from(customers.values());
  filterStaffCustomers();
}

function filterStaffCustomers() {
  const box = document.getElementById("staffCustomersList");
  const search = (document.getElementById("staffCustomerSearch")?.value || "")
    .trim().toLowerCase();

  const filtered = staffCustomersCache.filter(customer =>
    customer.name.toLowerCase().includes(search) ||
    customer.mobile.toLowerCase().includes(search)
  );

  box.replaceChildren();

  if (!filtered.length) {
    box.textContent = staffCustomersCache.length
      ? "No customers match your search."
      : "No customers found for this branch.";
    return;
  }

  filtered.forEach(customer => {
    const card = document.createElement("article");
    card.className = "dashboard-card";

    const heading = document.createElement("h3");
    heading.textContent = customer.name;

    const mobile = document.createElement("p");
    mobile.textContent = "Mobile: " + customer.mobile;

    const address = document.createElement("p");
    address.textContent = "Latest delivery address: " + customer.address;

    const count = document.createElement("p");
    count.textContent = "Total Orders: " + customer.orderCount;

    const date = document.createElement("small");
    date.textContent = customer.latestOrder
      ? "Latest Order: " + new Date(customer.latestOrder).toLocaleString()
      : "";

    card.append(heading, mobile, address, count, date);
    box.appendChild(card);
  });
}


let ownerBranchNames = {};
let activeBranches = [];

async function loadActiveBranches() {
  activeBranches = [];
  const { data, error } = await supabaseClient
    .from("branches")
    .select("id, branch_name")
    .eq("is_active", true)
    .order("branch_name", { ascending: true });

  const selectors = [
    ["staffBranchSelect", "Choose your branch"],
    ["ownerBranchSelect", "Choose a branch"],
    ["serviceAreaBranchSelect", "Choose a branch"],
    ["ownerOrderBranchFilter", "All Branches"],
    ["ownerCustomerBranchFilter", "All Branches"]
  ];

  if (error) {
    console.error("Active branch loading failed:", error);
    selectors.forEach(([id, placeholder]) => {
      const select = document.getElementById(id);
      if (select) {
        select.replaceChildren(new Option("Could not load branches", ""));
      }
    });
    return;
  }

  activeBranches = data || [];

  ownerBranchNames = Object.fromEntries(
    activeBranches.map(branch => [branch.id, branch.branch_name])
  );

  selectors.forEach(([id, placeholder]) => {
    const select = document.getElementById(id);
    if (!select) return;

    const options = [new Option(placeholder, "")];

    (data || []).forEach(branch => {
      options.push(new Option(branch.branch_name, branch.id));
    });

    select.replaceChildren(...options);
  });
}

async function loadOwnerBranchStatus() {
  const list = document.getElementById("ownerBranchStatusList");
  if (!list || currentRole !== "owner") return;

  list.textContent = "Loading branch status...";

  const { data, error } = await supabaseClient.rpc("owner_get_branch_status");

  if (error) {
    console.error("Owner branch status loading failed:", error);
    list.textContent = "Unable to load branch status. Please refresh and try again.";
    return;
  }

  if (!data || data.length === 0) {
    list.textContent = "No branches found.";
    return;
  }

  list.replaceChildren();

  data.forEach(branch => {
    const card = document.createElement("div");
    card.className = "owner-branch-status-card";

    const details = document.createElement("div");
    details.className = "owner-branch-status-details";

    const name = document.createElement("strong");
    name.textContent = branch.branch_name;

    const status = document.createElement("span");
    status.className = branch.is_active ? "branch-status-active" : "branch-status-inactive";
    status.textContent = branch.is_active ? "Active" : "Inactive";

    details.append(name, status);

    const toggleLabel = document.createElement("label");
    toggleLabel.className = "branch-status-switch";

    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.checked = branch.is_active;
    toggle.setAttribute("aria-label", `Activate ${branch.branch_name}`);

    const slider = document.createElement("span");
    slider.className = "branch-status-slider";

    toggle.addEventListener("change", () => {
      setOwnerBranchActive(branch.id, toggle.checked, toggle, status);
    });

    toggleLabel.append(toggle, slider);
    card.append(details, toggleLabel);
    list.append(card);
  });
}

async function setOwnerBranchActive(branchId, isActive, toggle, statusElement) {
  if (currentRole !== "owner") {
    toggle.checked = !isActive;
    return;
  }

  toggle.disabled = true;

  const { data, error } = await supabaseClient.rpc("owner_set_branch_active", {
    p_branch_id: branchId,
    p_is_active: isActive
  });

  if (error || data !== true) {
    console.error("Branch status update failed:", error);
    toggle.checked = !isActive;
    alert(error?.message || "Branch status update failed. Please try again.");
    toggle.disabled = false;
    return;
  }

  statusElement.textContent = isActive ? "Active" : "Inactive";
  statusElement.className = isActive ? "branch-status-active" : "branch-status-inactive";

  await loadActiveBranches();
  await loadOwnerBranchStatus();
}

async function createNewBranch() {
  const nameInput = document.getElementById("newBranchName");
  const codeInput = document.getElementById("newBranchCode");
  const addressInput = document.getElementById("newBranchAddress");
  const message = document.getElementById("createBranchMessage");
  const button = document.getElementById("createBranchButton");

  if (currentRole !== "owner") {
    message.textContent = "Owner access required.";
    return;
  }

  const branchName = nameInput.value.trim();
  const branchCode = codeInput.value.trim().toLowerCase();
  const address = addressInput.value.trim();

  if (branchName.length < 2 || branchName.length > 80) {
    message.textContent = "Branch name must be 2 to 80 characters.";
    return;
  }

  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(branchCode) || branchCode.length > 40) {
    message.textContent = "Use a unique branch code with lowercase letters, numbers or hyphens.";
    return;
  }

  if (address.length > 250) {
    message.textContent = "Branch address cannot exceed 250 characters.";
    return;
  }

  button.disabled = true;
  message.textContent = "Creating branch securely...";

  try {
    const { data, error } = await supabaseClient.rpc(
      "owner_create_branch",
      {
        p_branch_name: branchName,
        p_branch_code: branchCode,
        p_shop_address: address || null
      }
    );

    if (error || !data) {
      console.error("Branch creation failed:", error);
      message.textContent = error?.message || "Could not create branch.";
      return;
    }

    nameInput.value = "";
    codeInput.value = "";
    addressInput.value = "";

    await loadActiveBranches();

    document.getElementById("serviceAreaBranchSelect").value = data;
    document.getElementById("ownerBranchSelect").value = data;
    await loadBranchServiceAreas();

    message.textContent = "Branch created successfully. Set its staff access code below.";
  } catch (error) {
    console.error("Branch creation error:", error);
    message.textContent = error.message || "Unexpected error creating branch.";
  } finally {
    button.disabled = false;
  }
}


async function loadBranchServiceAreas() {
  const branchId = document.getElementById("serviceAreaBranchSelect").value;
  const box = document.getElementById("branchServiceAreasList");

  if (currentRole !== "owner") {
    box.textContent = "Owner access required.";
    return;
  }

  if (!branchId) {
    box.textContent = "Select a branch to view its delivery PIN codes and areas.";
    return;
  }

  box.textContent = "Loading service areas...";

  const { data, error } = await supabaseClient
    .from("branch_service_areas")
    .select("id, pincode, area_name")
    .eq("branch_id", branchId)
    .order("pincode", { ascending: true })
    .order("area_name", { ascending: true });

  if (error) {
    console.error("Service area loading failed:", error);
    box.textContent = "Could not load service areas: " + error.message;
    return;
  }

  box.replaceChildren();

  const heading = document.createElement("h3");
  heading.textContent = "Registered Delivery Areas (" + (data || []).length + ")";
  box.appendChild(heading);

  if (!data || !data.length) {
    const empty = document.createElement("p");
    empty.textContent = "No delivery areas registered for this branch yet.";
    box.appendChild(empty);
    return;
  }

  data.forEach(area => {
    const item = document.createElement("div");
    item.className = "branch-service-area-item";

    const name = document.createElement("strong");
    name.textContent = area.area_name;

    const pin = document.createElement("span");
    pin.textContent = "PIN: " + area.pincode;

    item.append(name, pin);
    box.appendChild(item);
  });
}

async function addBranchServiceArea() {
  const branchId = document.getElementById("serviceAreaBranchSelect").value;
  const pinInput = document.getElementById("serviceAreaPincode");
  const areaInput = document.getElementById("serviceAreaName");
  const message = document.getElementById("serviceAreaMessage");
  const button = document.getElementById("addServiceAreaButton");

  if (currentRole !== "owner") {
    message.textContent = "Owner access required.";
    return;
  }

  const pincode = pinInput.value.trim();
  const areaName = areaInput.value.trim();

  if (!branchId) {
    message.textContent = "Please select a branch.";
    return;
  }

  if (!/^[1-9][0-9]{5}$/.test(pincode)) {
    message.textContent = "Enter a valid 6-digit PIN code.";
    return;
  }

  if (areaName.length < 2 || areaName.length > 100) {
    message.textContent = "Area name must be 2 to 100 characters.";
    return;
  }

  button.disabled = true;
  message.textContent = "Adding delivery area securely...";

  try {
    const { data, error } = await supabaseClient.rpc(
      "owner_add_branch_service_area",
      {
        p_branch_id: branchId,
        p_pincode: pincode,
        p_area_name: areaName
      }
    );

    if (error || !data) {
      console.error("Service area addition failed:", error);
      message.textContent = error?.message || "Could not add service area.";
      return;
    }

    pinInput.value = "";
    areaInput.value = "";
    message.textContent = "Delivery PIN code and area added successfully.";

    await loadBranchServiceAreas();
  } catch (error) {
    console.error("Service area addition error:", error);
    message.textContent = error.message || "Unexpected error adding service area.";
  } finally {
    button.disabled = false;
  }
}

let ownerOrdersCache = [];
let ownerCustomersCache = [];

function openOwnerOrders() {
  if (currentRole !== "owner") {
    alert("Owner access required.");
    return;
  }
  document.getElementById("ownerDashboard").style.display = "none";
  document.getElementById("ownerCustomersPage").style.display = "none";
  document.getElementById("ownerStaffManagementPage").style.display = "none";
  document.getElementById("ownerOrdersPage").style.display = "block";
  loadOwnerOrders();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openOwnerCustomers() {
  if (currentRole !== "owner") {
    alert("Owner access required.");
    return;
  }
  document.getElementById("ownerDashboard").style.display = "none";
  document.getElementById("ownerOrdersPage").style.display = "none";
  document.getElementById("ownerStaffManagementPage").style.display = "none";
  document.getElementById("ownerCustomersPage").style.display = "block";
  loadOwnerCustomers();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function closeOwnerManagement() {
  document.getElementById("ownerOrdersPage").style.display = "none";
  document.getElementById("ownerCustomersPage").style.display = "none";
  document.getElementById("ownerStaffManagementPage").style.display = "none";
  if (currentRole === "owner") {
    document.getElementById("ownerDashboard").style.display = "block";
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openBranchSettings() {
  if (currentRole !== "owner") {
    alert("Owner access required.");
    return;
  }

  document.getElementById("ownerDashboard").style.display = "none";
  document.getElementById("ownerOrdersPage").style.display = "none";
  document.getElementById("ownerCustomersPage").style.display = "none";
  document.getElementById("ownerStaffManagementPage").style.display = "none";
  document.getElementById("branchSettingsPage").style.display = "block";

  const serviceAreaSelect = document.getElementById("serviceAreaBranchSelect");

  if (!serviceAreaSelect.value && serviceAreaSelect.options.length > 1) {
    serviceAreaSelect.value = serviceAreaSelect.options[1].value;
  }

  loadBranchServiceAreas();
  loadOwnerBranchStatus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function closeBranchSettings() {
  document.getElementById("branchSettingsPage").style.display = "none";

  if (currentRole === "owner") {
    document.getElementById("ownerDashboard").style.display = "block";
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}


let ownerBranchStaffCache = [];

function openOwnerStaffManagement() {
  if (currentRole !== "owner") {
    showAppToast("Owner access required.", "error");
    return;
  }

  [
    "ownerDashboard", "ownerOrdersPage", "ownerCustomersPage",
    "branchSettingsPage", "ownerStaffManagementPage"
  ].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = "none";
  });

  document.getElementById("ownerStaffManagementPage").style.display = "block";
  cancelOwnerStaffForm();
  loadOwnerBranchStaffDetails();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function loadOwnerBranchStaffDetails() {
  if (currentRole !== "owner") return;

  const box = document.getElementById("ownerStaffBranchList");
  const summary = document.getElementById("ownerStaffManagementSummary");
  box.textContent = "Loading branch staff details...";
  summary.textContent = "";

  const { data: branches, error: branchError } = await supabaseClient
    .from("branches")
    .select("id, branch_name, is_active")
    .order("branch_name", { ascending: true });

  if (currentRole !== "owner") return;

  if (branchError) {
    box.textContent = "Could not load branches: " + branchError.message;
    return;
  }

  const { data: staffDetails, error: detailsError } = await supabaseClient
    .from("branch_staff_details")
    .select("branch_id, staff_name, mobile_number, designation, address, updated_at")
    .order("staff_name", { ascending: true });

  if (currentRole !== "owner") return;

  if (detailsError) {
    box.textContent = "Could not load staff details: " + detailsError.message;
    return;
  }

  ownerBranchStaffCache = staffDetails || [];
  const detailsByBranch = new Map(
    ownerBranchStaffCache.map(item => [item.branch_id, item])
  );

  const total = (branches || []).length;
  const assigned = (branches || []).filter(branch => detailsByBranch.has(branch.id)).length;
  const empty = total - assigned;

  summary.textContent = `${total} Branches  •  ${assigned} With Staff Details  •  ${empty} Without Staff Details`;

  box.replaceChildren();

  if (!total) {
    box.textContent = "No branches found.";
    return;
  }

  branches.forEach(branch => {
    const details = detailsByBranch.get(branch.id);
    const card = document.createElement("article");
    card.className = "dashboard-card staff-branch-card";

    const heading = document.createElement("h3");
    heading.textContent = branch.branch_name;
    card.appendChild(heading);

    const status = document.createElement("p");
    status.textContent = details
      ? "Staff details added"
      : "No staff details added";
    card.appendChild(status);

    if (details) {
      const name = document.createElement("p");
      name.textContent = "Name: " + details.staff_name;
      card.appendChild(name);

      const mobile = document.createElement("p");
      mobile.textContent = "Mobile: " + details.mobile_number;
      card.appendChild(mobile);

      const designation = document.createElement("p");
      designation.textContent = "Work: " + details.designation;
      card.appendChild(designation);

      if (details.address) {
        const address = document.createElement("p");
        address.textContent = "Address: " + details.address;
        card.appendChild(address);
      }

      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = "View / Edit Staff Details";
      edit.addEventListener("click", () => openOwnerStaffForm(branch, details));
      card.appendChild(edit);

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "secondary-action";
      remove.textContent = "Remove Staff Details";
      remove.addEventListener("click", () => removeOwnerBranchStaffDetails(branch));
      card.appendChild(remove);
    } else {
      const add = document.createElement("button");
      add.type = "button";
      add.textContent = "+ Add Staff Details";
      add.addEventListener("click", () => openOwnerStaffForm(branch, null));
      card.appendChild(add);
    }

    if (!branch.is_active) {
      const inactive = document.createElement("small");
      inactive.textContent = "Inactive branch";
      card.appendChild(inactive);
    }

    box.appendChild(card);
  });
}

function openOwnerStaffForm(branch, details) {
  if (currentRole !== "owner") return;

  document.getElementById("ownerStaffDetailsForm").style.display = "block";
  document.getElementById("ownerStaffFormTitle").textContent =
    details ? "Edit Staff Details" : "Add Staff Details";
  document.getElementById("ownerStaffFormBranch").textContent =
    "Branch: " + branch.branch_name;
  document.getElementById("ownerStaffFormBranchId").value = branch.id;
  document.getElementById("ownerStaffName").value = details?.staff_name || "";
  document.getElementById("ownerStaffMobile").value = details?.mobile_number || "";
  document.getElementById("ownerStaffDesignation").value = details?.designation || "";
  document.getElementById("ownerStaffAddress").value = details?.address || "";
  document.getElementById("ownerStaffFormMessage").textContent = "";
  document.getElementById("ownerStaffDetailsForm").scrollIntoView({
    behavior: "smooth", block: "center"
  });
}

function cancelOwnerStaffForm() {
  const form = document.getElementById("ownerStaffDetailsForm");
  if (form) form.style.display = "none";
}

async function saveOwnerBranchStaffDetails() {
  if (currentRole !== "owner") {
    showAppToast("Owner access required.", "error");
    return;
  }

  const branchId = document.getElementById("ownerStaffFormBranchId").value;
  const staffName = document.getElementById("ownerStaffName").value.trim();
  const mobile = document.getElementById("ownerStaffMobile").value.trim();
  const designation = document.getElementById("ownerStaffDesignation").value.trim();
  const address = document.getElementById("ownerStaffAddress").value.trim();
  const message = document.getElementById("ownerStaffFormMessage");

  if (!branchId || staffName.length < 2 || mobile.length < 10 ||
      mobile.length > 15 || designation.length < 2) {
    message.textContent = "Enter a valid name, mobile number (10–15 characters) and designation.";
    return;
  }

  message.textContent = "Saving staff details...";

  const { error } = await supabaseClient
    .from("branch_staff_details")
    .upsert({
      branch_id: branchId,
      staff_name: staffName,
      mobile_number: mobile,
      designation,
      address: address || null
    }, { onConflict: "branch_id" });

  if (currentRole !== "owner") return;

  if (error) {
    message.textContent = "Could not save details: " + error.message;
    return;
  }

  cancelOwnerStaffForm();
  showAppToast("Branch staff details saved successfully.", "success");
  await loadOwnerBranchStaffDetails();
}

let pendingStaffRemovalAction = null;

function openStaffRemoveModal(message, action) {
  const modal = document.getElementById("staffRemoveConfirmModal");
  const messageBox = document.getElementById("staffRemoveModalMessage");
  if (!modal || !messageBox) {
    showAppToast("Confirmation dialog could not open.", "error");
    return;
  }
  messageBox.textContent = message;
  pendingStaffRemovalAction = action;
  modal.style.display = "flex";
}

function closeStaffRemoveModal() {
  const button = document.getElementById("staffRemoveConfirmButton");
  if (button && button.disabled) return;
  const modal = document.getElementById("staffRemoveConfirmModal");
  if (modal) modal.style.display = "none";
  pendingStaffRemovalAction = null;
}

async function confirmStaffDetailsRemoval() {
  if (!pendingStaffRemovalAction) return;
  const button = document.getElementById("staffRemoveConfirmButton");
  const cancelButton = document.querySelector("#staffRemoveConfirmModal .prescription-cancel-btn");
  const action = pendingStaffRemovalAction;

  if (button) {
    button.disabled = true;
    button.textContent = "Removing...";
  }
  if (cancelButton) cancelButton.disabled = true;

  try {
    await action();
  } catch (error) {
    showAppToast("Could not remove staff details: " + error.message, "error");
  } finally {
    const modal = document.getElementById("staffRemoveConfirmModal");
    if (modal) modal.style.display = "none";
    pendingStaffRemovalAction = null;
    if (button) {
      button.disabled = false;
      button.textContent = "Remove Details";
    }
    if (cancelButton) cancelButton.disabled = false;
  }
}

async function removeOwnerBranchStaffDetails(branch) {
  if (currentRole !== "owner") {
    showAppToast("Owner access required.", "error");
    return;
  }

  openStaffRemoveModal(
    `Remove staff details for ${branch.branch_name}? The shared Staff login will remain unchanged.`,
    async () => {
      if (currentRole !== "owner") return;

      const { error } = await supabaseClient
        .from("branch_staff_details")
        .delete()
        .eq("branch_id", branch.id);

      if (currentRole !== "owner") return;

      if (error) {
        showAppToast("Could not remove details: " + error.message, "error");
        return;
      }

      cancelOwnerStaffForm();
      showAppToast("Branch staff details removed. Staff login remains unchanged.", "success");
      await loadOwnerBranchStaffDetails();
    }
  );
}

async function loadOwnerOrders() {
  const box = document.getElementById("ownerOrdersList");
  if (currentRole !== "owner") {
    box.textContent = "Owner access required.";
    return;
  }

  box.textContent = "Loading all branch orders...";
  let query = supabaseClient
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1000);

  const branch = document.getElementById("ownerOrderBranchFilter").value;
  const status = document.getElementById("ownerOrderStatusFilter").value;
  if (branch) query = query.eq("branch_id", branch);
  if (status) query = query.eq("order_status", status);

  const { data, error } = await query;
  if (currentRole !== "owner") return;

  if (error) {
    box.textContent = "Could not load orders: " + error.message;
    return;
  }

  ownerOrdersCache = data || [];
  filterOwnerOrders();
}

function filterOwnerOrders() {
  const box = document.getElementById("ownerOrdersList");
  if (currentRole !== "owner") return;

  const search = (document.getElementById("ownerOrderSearch")?.value || "")
    .trim().toLowerCase();

  const filtered = ownerOrdersCache.filter(order =>
    String(order.id || "").toLowerCase().includes(search) ||
    String(order.customer_name || "").toLowerCase().includes(search) ||
    String(order.mobile || "").toLowerCase().includes(search)
  );

  box.replaceChildren();

  if (!filtered.length) {
    box.textContent = ownerOrdersCache.length
      ? "No orders match your search."
      : "No orders found for the selected filters.";
    return;
  }

  filtered.forEach(order => {
    const card = document.createElement("article");
    card.className = "dashboard-card";

    const heading = document.createElement("h3");
    heading.textContent = "Order #" + String(order.id).slice(0, 8);

    const branch = document.createElement("p");
    branch.textContent = "Branch: " + (ownerBranchNames[order.branch_id] || "Unassigned");

    const customer = document.createElement("p");
    customer.textContent = "Customer: " + (order.customer_name || "Customer") +
      " | Mobile: " + (order.mobile || "Not available");

    const address = document.createElement("p");
    address.textContent = "Delivery: " + (order.delivery_address || "Address unavailable");

    const total = document.createElement("p");
    total.textContent = "Total: ₹" + (order.total_amount ?? "N/A") +
      " | Payment: " + (order.payment_method || "N/A") +
      " (" + (order.payment_status || "N/A") + ")";

    const statusLabel = document.createElement("label");
    statusLabel.textContent = "Update Order Status";

    const statusSelect = document.createElement("select");
    [
      ["placed", "Placed"],
      ["confirmed", "Confirmed"],
      ["processing", "Processing"],
      ["dispatched", "Dispatched"],
      ["delivered", "Delivered"],
      ["cancelled", "Cancelled"],
      ["prescription_pending", "Prescription Pending"]
    ].forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      statusSelect.appendChild(option);
    });

    const currentStatus = order.order_status || "placed";
    if (!Array.from(statusSelect.options).some(option => option.value === currentStatus)) {
      const option = document.createElement("option");
      option.value = currentStatus;
      option.textContent = currentStatus;
      statusSelect.appendChild(option);
    }
    statusSelect.value = currentStatus;
    statusSelect.dataset.previousStatus = currentStatus;

    if (currentStatus === "cancelled") {
      statusLabel.textContent = "Order Status · Permanently Locked";
      statusSelect.disabled = true;
      statusSelect.setAttribute("aria-label", "Cancelled order status is permanently locked");
      card.classList.add("order-cancelled");
    }
    statusSelect.addEventListener("change", () =>
      updateOwnerOrderStatus(order.id, statusSelect.value, statusSelect)
    );

    const date = document.createElement("small");
    date.textContent = order.created_at
      ? "Placed: " + new Date(order.created_at).toLocaleString()
      : "";

    const viewButton = document.createElement("button");
    viewButton.type = "button";
    viewButton.className = "order-view-details-btn";
    viewButton.textContent = "View Order Details";
    viewButton.addEventListener("click", () => openOrderDetails(order.id));

    card.append(heading, branch, customer, address, total, statusLabel, statusSelect, date, viewButton);
    box.appendChild(card);
  });
}


async function openOrderDetails(orderId) {
  const isOwner = currentRole === "owner";
  const isStaff = currentRole === "staff" && branchScopedClient && selectedBranchId;

  if (!isOwner && !isStaff) {
    alert("Owner or verified branch staff access required.");
    return;
  }

  const client = isOwner ? supabaseClient : branchScopedClient;
  const page = document.getElementById("orderDetailsPage");
  const content = document.getElementById("orderDetailsContent");
  if (!page || !content) return;

  ["ownerDashboard", "staffDashboard", "ownerOrdersPage",
   "staffOrdersPage", "ownerCustomersPage", "staffCustomersPage"]
    .forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = "none";
    });

  page.style.display = "block";
  content.replaceChildren();
  const loading = document.createElement("p");
  loading.textContent = "Loading secure order details...";
  content.appendChild(loading);
  window.scrollTo({ top: 0, behavior: "smooth" });

  try {
    let query = client.from("orders").select("*").eq("id", orderId);
    if (isStaff) query = query.eq("branch_id", selectedBranchId);

    const { data: order, error } = await query.maybeSingle();
    if (error || !order) throw new Error(error?.message || "Order not found or access denied.");
    if (currentRole !== (isOwner ? "owner" : "staff")) return;

    content.replaceChildren();

    const addSection = (heading) => {
      const section = document.createElement("section");
      section.className = "order-details-section";
      const title = document.createElement("h3");
      title.textContent = heading;
      section.appendChild(title);
      content.appendChild(section);
      return section;
    };

    const addRow = (parent, label, value) => {
      const row = document.createElement("p");
      row.className = "order-details-row";
      const strong = document.createElement("strong");
      strong.textContent = label + ": ";
      row.append(strong, document.createTextNode(String(value ?? "Not available")));
      parent.appendChild(row);
    };

    const heading = document.createElement("h2");
    heading.className = "order-details-number";
    heading.textContent = "Order #" + String(order.id).slice(0, 8).toUpperCase();
    content.appendChild(heading);

    const cancelled = order.order_status === "cancelled";
    const status = document.createElement("div");
    status.className = cancelled ? "order-details-status is-cancelled" : "order-details-status";
    status.textContent = cancelled
      ? "CANCELLED · PERMANENTLY LOCKED — No further processing or status changes allowed."
      : "Order Status: " + (order.order_status || "Pending");
    content.appendChild(status);

    const customer = addSection("Customer Information");
    addRow(customer, "Name", order.customer_name);
    addRow(customer, "Mobile", order.mobile);

    const delivery = addSection("Delivery Information");
    addRow(delivery, "Address", order.delivery_address);
    addRow(delivery, "Delivery Type", order.delivery_type);
    addRow(delivery, "PIN Code", order.delivery_pincode);
    addRow(delivery, "Area", order.delivery_area);
    if (isOwner) addRow(delivery, "Branch", ownerBranchNames[order.branch_id] || "Unassigned");

    const payment = addSection("Payment Information");
    addRow(payment, "Total", "₹" + (order.total_amount ?? "N/A"));
    addRow(payment, "Method", order.payment_method);
    addRow(payment, "Payment Status", order.payment_status);
    addRow(payment, "Placed", order.created_at ? new Date(order.created_at).toLocaleString() : "N/A");

    const itemsBox = addSection("Ordered Medicines");
    const { data: items, error: itemsError } = await client
      .from("order_items")
      .select("id, medicine_id, quantity, unit_price")
      .eq("order_id", orderId);

    if (itemsError) {
      addRow(itemsBox, "Items", "Could not load: " + itemsError.message);
    } else if (!items?.length) {
      addRow(itemsBox, "Items", "No item records found.");
    } else {
      const ids = [...new Set(items.map(item => item.medicine_id).filter(Boolean))];
      let names = {};
      if (ids.length) {
        const result = await client.from("medicines").select("id, name").in("id", ids);
        (result.data || []).forEach(m => names[m.id] = m.name);
      }

      items.forEach((item, index) => {
        const line = document.createElement("div");
        line.className = "order-details-item";
        const name = document.createElement("strong");
        name.textContent = (index + 1) + ". " + (names[item.medicine_id] || "Medicine item");
        const info = document.createElement("p");
        info.textContent = "Quantity: " + item.quantity +
          " | Unit price: ₹" + item.unit_price +
          " | Subtotal: ₹" + (Number(item.quantity || 0) * Number(item.unit_price || 0)).toFixed(2);
        line.append(name, info);
        itemsBox.appendChild(line);
      });
    }

    const prescriptionBox = addSection("Uploaded Prescription");
    const result = await client.from("prescriptions")
      .select("id, file_path, status, rejection_reason, created_at, verified_by_name, verified_by_role, verified_at, pharmacist_name")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false });

    if (result.error) {
      addRow(prescriptionBox, "Prescription", "Could not load: " + result.error.message);
    } else if (!result.data?.length) {
      addRow(prescriptionBox, "Prescription", "No prescription uploaded for this order.");
    } else {
      for (const item of result.data) {
        const card = document.createElement("div");
        card.className = "order-prescription-card";
        addRow(card, "Review Status", item.status || "Pending");
        if (item.pharmacist_name) addRow(card, "Pharmacist Name", item.pharmacist_name);
        if (item.verified_by_name) addRow(card, "Reviewed By", item.verified_by_name);
        if (item.verified_by_role) addRow(card, "Reviewer Role", item.verified_by_role);
        if (item.verified_at) addRow(card, "Decision Date & Time", new Date(item.verified_at).toLocaleString());
        if (item.rejection_reason) addRow(card, "Rejection Reason", item.rejection_reason);
        if (item.created_at) addRow(card, "Uploaded", new Date(item.created_at).toLocaleString());

        if (item.status === "pending" && !cancelled) {
          const reviewActions = document.createElement("div");
          reviewActions.className = "order-prescription-review-actions";

          const acceptButton = document.createElement("button");
          acceptButton.type = "button";
          acceptButton.className = "order-prescription-accept";
          acceptButton.textContent = "Accept Prescription";

          const rejectButton = document.createElement("button");
          rejectButton.type = "button";
          rejectButton.className = "order-prescription-reject";
          rejectButton.textContent = "Reject Prescription";

          acceptButton.addEventListener("click", () => {
            acceptButton.disabled = true;
            rejectButton.disabled = true;
            reviewPrescription(item.id, "approved", orderId);
          });

          rejectButton.addEventListener("click", () => {
            acceptButton.disabled = true;
            rejectButton.disabled = true;
            reviewPrescription(item.id, "rejected", orderId);
          });

          reviewActions.append(acceptButton, rejectButton);
          card.appendChild(reviewActions);
        }

        const signed = await client.storage.from("prescriptions")
          .createSignedUrl(item.file_path, 300);

        if (!signed.error && signed.data?.signedUrl) {
          const url = signed.data.signedUrl;
          const pdf = String(item.file_path).toLowerCase().endsWith(".pdf");

          if (pdf) {
            const frame = document.createElement("iframe");
            frame.className = "order-prescription-pdf";
            frame.src = url;
            frame.title = "Uploaded prescription PDF";
            frame.loading = "lazy";
            card.appendChild(frame);
          } else {
            const image = document.createElement("img");
            image.className = "order-prescription-image";
            image.src = url;
            image.alt = "Customer prescription";
            image.loading = "lazy";
            card.appendChild(image);
          }

          const link = document.createElement("a");
          link.href = url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = pdf ? "Open Prescription PDF" : "Open Full-size Prescription";
          card.appendChild(link);
        } else {
          addRow(card, "Preview", "Secure preview unavailable.");
        }
        prescriptionBox.appendChild(card);
      }
    }
  } catch (error) {
    content.replaceChildren();
    const message = document.createElement("p");
    message.className = "order-details-error";
    message.textContent = "Could not load order details: " + (error.message || "Unknown error");
    content.appendChild(message);
  }
}

function closeOrderDetails() {
  const page = document.getElementById("orderDetailsPage");
  if (page) page.style.display = "none";

  if (currentRole === "owner") {
    document.getElementById("ownerOrdersPage").style.display = "block";
  } else if (currentRole === "staff" && branchScopedClient && selectedBranchId) {
    document.getElementById("staffOrdersPage").style.display = "block";
  } else {
    alert("Your session has changed. Please sign in again.");
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function updateOwnerOrderStatus(orderId, newStatus, select) {
  const allowedStatuses = [
    "placed", "confirmed", "processing", "dispatched",
    "delivered", "cancelled", "prescription_pending"
  ];

  const cachedOrder = ownerOrdersCache.find(order => order.id === orderId);
  const previousStatus = select.dataset.previousStatus;

  if (currentRole !== "owner" || !allowedStatuses.includes(newStatus)) {
    alert("Invalid status or owner access required.");
    select.value = previousStatus;
    return;
  }

  if (previousStatus === "cancelled" || cachedOrder?.order_status === "cancelled") {
    select.value = "cancelled";
    select.disabled = true;
    alert("This order is cancelled and permanently locked.");
    return;
  }

  select.disabled = true;

  const { data, error } = await supabaseClient
    .from("orders")
    .update({ order_status: newStatus })
    .eq("id", orderId)
    .select("id, order_status")
    .maybeSingle();

  if (error || !data) {
    select.value = previousStatus;
    select.disabled = false;
    alert("Could not update order status: " + (error?.message || "No order was updated."));
    return;
  }

  select.dataset.previousStatus = data.order_status;

  if (cachedOrder) cachedOrder.order_status = data.order_status;

  if (data.order_status === "cancelled") {
    select.disabled = true;
    alert("Order cancelled and permanently locked.");
    return;
  }

  select.disabled = false;
  alert("Order status updated successfully.");
}

async function loadOwnerCustomers() {
  const box = document.getElementById("ownerCustomersList");
  if (currentRole !== "owner") {
    box.textContent = "Owner access required.";
    return;
  }

  box.textContent = "Loading customers from all branches...";
  let query = supabaseClient
    .from("orders")
    .select("customer_id, customer_name, mobile, delivery_address, created_at, branch_id")
    .order("created_at", { ascending: false })
    .limit(1000);

  const branch = document.getElementById("ownerCustomerBranchFilter").value;
  if (branch) query = query.eq("branch_id", branch);

  const { data, error } = await query;
  if (currentRole !== "owner") return;

  if (error) {
    box.textContent = "Could not load customers: " + error.message;
    return;
  }

  const customers = new Map();
  (data || []).forEach(order => {
    const key = order.customer_id || order.mobile;
    if (!key) return;

    if (!customers.has(key)) {
      customers.set(key, {
        name: order.customer_name || "Customer",
        mobile: order.mobile || "Not available",
        address: order.delivery_address || "Address unavailable",
        orderCount: 0,
        latestOrder: order.created_at,
        branches: new Set()
      });
    }

    const customer = customers.get(key);
    customer.orderCount += 1;
    if (order.branch_id) customer.branches.add(ownerBranchNames[order.branch_id] || "Other");
    if (order.created_at && (!customer.latestOrder ||
        new Date(order.created_at) > new Date(customer.latestOrder))) {
      customer.latestOrder = order.created_at;
      customer.name = order.customer_name || customer.name;
      customer.mobile = order.mobile || customer.mobile;
      customer.address = order.delivery_address || customer.address;
    }
  });

  ownerCustomersCache = Array.from(customers.values()).map(customer => ({
    ...customer,
    branches: Array.from(customer.branches).join(", ")
  }));
  filterOwnerCustomers();
}

function filterOwnerCustomers() {
  const box = document.getElementById("ownerCustomersList");
  if (currentRole !== "owner") return;

  const search = (document.getElementById("ownerCustomerSearch")?.value || "")
    .trim().toLowerCase();

  const filtered = ownerCustomersCache.filter(customer =>
    customer.name.toLowerCase().includes(search) ||
    customer.mobile.toLowerCase().includes(search)
  );

  box.replaceChildren();

  if (!filtered.length) {
    box.textContent = ownerCustomersCache.length
      ? "No customers match your search."
      : "No customers found for the selected branch.";
    return;
  }

  filtered.forEach(customer => {
    const card = document.createElement("article");
    card.className = "dashboard-card";

    const heading = document.createElement("h3");
    heading.textContent = customer.name;

    const mobile = document.createElement("p");
    mobile.textContent = "Mobile: " + customer.mobile;

    const address = document.createElement("p");
    address.textContent = "Latest delivery address: " + customer.address;

    const count = document.createElement("p");
    count.textContent = "Total Orders: " + customer.orderCount;

    const branches = document.createElement("p");
    branches.textContent = "Branches: " + (customer.branches || "Not available");

    const date = document.createElement("small");
    date.textContent = customer.latestOrder
      ? "Latest Order: " + new Date(customer.latestOrder).toLocaleString()
      : "";

    card.append(heading, mobile, address, count, branches, date);
    box.appendChild(card);
  });
}

function showOrders() {
  alert("Please log in. Order history will be available soon.");
}

document.addEventListener("DOMContentLoaded", () => {
  const searchBox = document.getElementById("searchInput");
  if (searchBox) {
    searchBox.addEventListener("input", displayMedicines);
  }
  loadMedicines();
});

function updateDeliveryCharge() {
  const input = document.getElementById("adminDeliveryCharge");
  const message = document.getElementById("adminMessage");

  const charge = Number(input.value);

  if (input.value === "" || !Number.isFinite(charge) || charge < 0) {
    message.textContent = "Please enter a valid delivery charge.";
    return;
  }

  deliveryCharge = charge;
  message.textContent = "Delivery charge updated successfully!";
}

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

let pendingSignupEmail = "";
let pendingResetEmail = "";

async function loginUser() {
  const email = document.getElementById("authEmail").value.trim();
  const password = document.getElementById("authPassword").value;
  const message = document.getElementById("authMessage");

  if (!email || !password) {
    message.textContent = "Please enter email and password.";
    return;
  }

  message.textContent = "Logging in...";

  const { error } = await supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    message.textContent = error.message;
    return;
  }

  message.textContent = "Login successful!";
  showApp();
}

function showAuthForm(form) {
  const login = form === "login";

  ["signupOtpForm", "resetOtpForm", "newPasswordForm"].forEach(id => {
    document.getElementById(id).style.display = "none";
  });

  document.getElementById("loginForm").style.display = login ? "block" : "none";
  document.getElementById("signupForm").style.display = login ? "none" : "block";
  document.getElementById("loginTab").classList.toggle("active", login);
  document.getElementById("signupTab").classList.toggle("active", !login);
  document.getElementById("authMessage").textContent = "";
}

async function signupUser() {
  const name = document.getElementById("signupName").value.trim();
  const email = document.getElementById("signupEmail").value.trim();
  const password = document.getElementById("signupPassword").value;
  const confirmPassword = document.getElementById("signupConfirmPassword").value;
  const message = document.getElementById("authMessage");

  if (!name || !email || !password || !confirmPassword) {
    message.textContent = "Please fill in all fields.";
    return;
  }
  if (password.length < 6) {
    message.textContent = "Password must be at least 6 characters.";
    return;
  }
  if (password !== confirmPassword) {
    message.textContent = "Passwords do not match.";
    return;
  }

  message.textContent = "Creating your account...";
  const { data, error } = await supabaseClient.auth.signUp({
    email,
    password,
    options: { data: { full_name: name } }
  });

  if (error) {
    message.textContent = error.message;
    return;
  }

  if (data.session) {
    message.textContent = "Account created successfully!";
    showApp();
    return;
  }

  pendingSignupEmail = email;
  document.getElementById("signupForm").style.display = "none";
  document.getElementById("signupOtpForm").style.display = "block";
  message.textContent = "A 6-digit verification code has been sent to your email.";
}

async function verifySignupOtp() {
  const token = document.getElementById("signupOtp").value.trim();
  const message = document.getElementById("authMessage");

  if (!pendingSignupEmail || !/^\d{6}$/.test(token)) {
    message.textContent = "Please enter the valid 6-digit code.";
    return;
  }

  message.textContent = "Verifying code...";
  const { error } = await supabaseClient.auth.verifyOtp({
    email: pendingSignupEmail,
    token,
    type: "signup"
  });

  if (error) {
    message.textContent = error.message;
    return;
  }

  message.textContent = "Email verified successfully!";
  showApp();
}

async function resendSignupOtp() {
  const message = document.getElementById("authMessage");

  if (!pendingSignupEmail) {
    message.textContent = "Please start signup again.";
    return;
  }

  message.textContent = "Sending a new code...";
  const { error } = await supabaseClient.auth.resend({
    type: "signup",
    email: pendingSignupEmail
  });

  message.textContent = error
    ? error.message
    : "A new verification code has been sent.";
}

async function forgotPassword() {
  const email = document.getElementById("authEmail").value.trim();
  const message = document.getElementById("authMessage");

  if (!email) {
    message.textContent = "Please enter your email address first.";
    return;
  }

  message.textContent = "Sending password reset code...";
  const { error } = await supabaseClient.auth.resetPasswordForEmail(email);

  if (error) {
    message.textContent = error.message;
    return;
  }

  pendingResetEmail = email;
  document.getElementById("loginForm").style.display = "none";
  document.getElementById("signupForm").style.display = "none";
  document.getElementById("resetOtpForm").style.display = "block";
  document.getElementById("resetEmail").value = email;
  message.textContent = "A 6-digit password reset code has been sent to your email.";
}

async function verifyResetOtp() {
  const email = document.getElementById("resetEmail").value.trim();
  const token = document.getElementById("resetOtp").value.trim();
  const message = document.getElementById("authMessage");

  if (!email || !/^\d{6}$/.test(token)) {
    message.textContent = "Please enter your email and valid 6-digit code.";
    return;
  }

  message.textContent = "Verifying reset code...";
  const { error } = await supabaseClient.auth.verifyOtp({
    email,
    token,
    type: "recovery"
  });

  if (error) {
    message.textContent = error.message;
    return;
  }

  pendingResetEmail = email;
  document.getElementById("resetOtpForm").style.display = "none";
  document.getElementById("newPasswordForm").style.display = "block";
  message.textContent = "Code verified. Please create your new password.";
}

async function saveNewPassword() {
  const password = document.getElementById("newPassword").value;
  const confirmPassword = document.getElementById("confirmNewPassword").value;
  const message = document.getElementById("authMessage");

  if (!password || !confirmPassword) {
    message.textContent = "Please enter and confirm your new password.";
    return;
  }
  if (password.length < 6) {
    message.textContent = "Password must be at least 6 characters.";
    return;
  }
  if (password !== confirmPassword) {
    message.textContent = "Passwords do not match.";
    return;
  }

  message.textContent = "Updating your password...";
  const { error } = await supabaseClient.auth.updateUser({ password });

  if (error) {
    message.textContent = error.message;
    return;
  }

  document.getElementById("newPasswordForm").style.display = "none";
  document.getElementById("loginForm").style.display = "block";
  document.getElementById("authEmail").value = pendingResetEmail;
  document.getElementById("authPassword").value = "";
  message.textContent = "Password updated successfully. You can now login.";
}

let currentRole = "customer";
let branchSessionToken = null;
let branchScopedClient = null;
let selectedBranchId = null;
let staffCustomersCache = [];

// ArogyamMedi Support Chat state
let supportUser = null;
let supportConversationId = null;
let supportRealtimeChannel = null;
let supportInboxMode = false;
let supportSelectedCustomerId = null;

async function verifyStaffBranch() {
  const branchId = document.getElementById("staffBranchSelect").value;
  const codeInput = document.getElementById("staffBranchCode");
  const message = document.getElementById("staffBranchMessage");
  const code = codeInput.value;

  if (!branchId || !code) {
    message.textContent = "Please select a branch and enter its access code.";
    return;
  }

  message.textContent = "Verifying branch access...";

  const { data: token, error } = await supabaseClient.rpc(
    "staff_verify_branch_code",
    { p_branch_id: branchId, p_code: code }
  );

  if (error || !token) {
    message.textContent = error?.message || "Branch verification failed.";
    return;
  }

  branchSessionToken = token;
  selectedBranchId = branchId;

  branchScopedClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY,
    {
      global: {
        headers: { "x-branch-session": branchSessionToken }
      },
      accessToken: async () => {
        const { data: { session } } = await supabaseClient.auth.getSession();
        return session?.access_token || null;
      }
    }
  );

  codeInput.value = "";
  document.getElementById("staffBranchGate").style.display = "none";
  document.getElementById("staffDashboard").style.display = "block";
  message.textContent = "";
  await loadStaffBranchDetails();
  window.scrollTo({ top: 0, behavior: "smooth" });
}


async function loadStaffBranchDetails() {
  const view = document.getElementById("staffBranchDetailsView");
  const branchLabel = document.getElementById("staffBranchDetailsBranch");

  if (currentRole !== "staff" || !selectedBranchId || !branchScopedClient) {
    view.textContent = "Verify your branch access to view staff details.";
    return;
  }

  const branch = activeBranches.find(item => item.id === selectedBranchId);
  branchLabel.textContent = branch
    ? "Active branch: " + branch.branch_name
    : "Your active branch";

  view.textContent = "Loading staff details...";

  const { data, error } = await branchScopedClient
    .from("branch_staff_details")
    .select("branch_id, staff_name, mobile_number, designation, address")
    .eq("branch_id", selectedBranchId)
    .maybeSingle();

  if (currentRole !== "staff" || !selectedBranchId) return;

  view.replaceChildren();

  if (error) {
    view.textContent = "Could not load staff details: " + error.message;
    return;
  }

  if (!data) {
    const empty = document.createElement("p");
    empty.textContent = "No staff details have been added for this branch yet.";
    view.appendChild(empty);
    openStaffBranchDetailsForm(null);
    return;
  }

  const card = document.createElement("article");
  card.className = "dashboard-card staff-branch-card";

  [
    ["Staff Name", data.staff_name],
    ["Mobile", data.mobile_number],
    ["Designation / Work", data.designation],
    ["Address", data.address || "Not provided"]
  ].forEach(([label, value]) => {
    const line = document.createElement("p");
    line.textContent = label + ": " + value;
    card.appendChild(line);
  });

  const edit = document.createElement("button");
  edit.type = "button";
  edit.textContent = "Edit My Branch Staff Details";
  edit.addEventListener("click", () => openStaffBranchDetailsForm(data));
  card.appendChild(edit);

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "secondary-action";
  remove.textContent = "Remove My Branch Staff Details";
  remove.addEventListener("click", removeStaffBranchDetails);
  card.appendChild(remove);

  view.appendChild(card);
  cancelStaffBranchDetailsForm();
}

function openStaffBranchDetailsForm(details) {
  if (currentRole !== "staff" || !selectedBranchId || !branchScopedClient) return;

  document.getElementById("staffBranchDetailsForm").style.display = "block";
  document.getElementById("staffBranchDetailsFormTitle").textContent =
    details ? "Edit Staff Details" : "Add Staff Details";
  document.getElementById("staffBranchStaffName").value = details?.staff_name || "";
  document.getElementById("staffBranchStaffMobile").value = details?.mobile_number || "";
  document.getElementById("staffBranchStaffDesignation").value = details?.designation || "";
  document.getElementById("staffBranchStaffAddress").value = details?.address || "";
  document.getElementById("staffBranchDetailsMessage").textContent = "";
}

function cancelStaffBranchDetailsForm() {
  const form = document.getElementById("staffBranchDetailsForm");
  if (form) form.style.display = "none";
}

async function saveStaffBranchDetails() {
  if (currentRole !== "staff" || !selectedBranchId || !branchScopedClient) {
    showAppToast("Verify your active branch first.", "error");
    return;
  }

  const staffName = document.getElementById("staffBranchStaffName").value.trim();
  const mobile = document.getElementById("staffBranchStaffMobile").value.trim();
  const designation = document.getElementById("staffBranchStaffDesignation").value.trim();
  const address = document.getElementById("staffBranchStaffAddress").value.trim();
  const message = document.getElementById("staffBranchDetailsMessage");

  if (staffName.length < 2 || mobile.length < 10 ||
      mobile.length > 15 || designation.length < 2) {
    message.textContent = "Enter a valid name, mobile number (10–15 characters) and designation.";
    return;
  }

  message.textContent = "Saving staff details...";

  const { error } = await branchScopedClient
    .from("branch_staff_details")
    .upsert({
      branch_id: selectedBranchId,
      staff_name: staffName,
      mobile_number: mobile,
      designation,
      address: address || null
    }, { onConflict: "branch_id" });

  if (currentRole !== "staff" || !selectedBranchId) return;

  if (error) {
    message.textContent = "Could not save details: " + error.message;
    return;
  }

  cancelStaffBranchDetailsForm();
  showAppToast("Branch staff details saved successfully.", "success");
  await loadStaffBranchDetails();
}

async function removeStaffBranchDetails() {
  if (currentRole !== "staff" || !selectedBranchId || !branchScopedClient) {
    showAppToast("Verify your active branch first.", "error");
    return;
  }

  const branchId = selectedBranchId;
  const scopedClient = branchScopedClient;

  openStaffRemoveModal(
    "Remove staff details for this branch? Your shared Staff login will remain unchanged.",
    async () => {
      if (currentRole !== "staff" || selectedBranchId !== branchId || !branchScopedClient) {
        showAppToast("Your active branch session has changed. Please try again.", "error");
        return;
      }

      const { error } = await scopedClient
        .from("branch_staff_details")
        .delete()
        .eq("branch_id", branchId);

      if (currentRole !== "staff" || selectedBranchId !== branchId) return;

      if (error) {
        showAppToast("Could not remove details: " + error.message, "error");
        return;
      }

      showAppToast("Branch staff details removed. Your Staff login remains unchanged.", "success");
      await loadStaffBranchDetails();
    }
  );
}

async function setOwnerBranchCode() {
  const branchSelect = document.getElementById("ownerBranchSelect");
  const codeInput = document.getElementById("ownerBranchCode");
  const message = document.getElementById("ownerBranchCodeMessage");

  const branchId = branchSelect.value;
  const code = codeInput.value;

  if (currentRole !== "owner") {
    message.textContent = "Only the owner can manage branch access codes.";
    return;
  }

  if (!branchId) {
    message.textContent = "Please select a branch.";
    return;
  }

  if (code.length < 8 || code.length > 64) {
    message.textContent = "Access code must be 8 to 64 characters.";
    return;
  }

  message.textContent = "Saving secure branch code...";

  const { data, error } = await supabaseClient.rpc(
    "owner_set_branch_code",
    {
      p_branch_id: branchId,
      p_code: code
    }
  );

  if (error || data !== true) {
    console.error("Branch code update failed:", error);
    message.textContent = error?.message || "Could not save branch code.";
    return;
  }

  codeInput.value = "";
  message.textContent = "Branch access code saved successfully.";
}

async function showApp() {
  const { data: { user }, error: userError } =
    await supabaseClient.auth.getUser();

  if (userError || !user) {
    console.error("User session error:", userError);
    return;
  }

  const { data: admin, error: roleError } = await supabaseClient
    .from("admin_users")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (roleError) {
    console.error("Role lookup failed:", roleError);
    alert("Could not verify your account role. Please try again.");
    return;
  }

  currentRole = admin?.role || "customer";

  if (currentRole === "owner" || currentRole === "staff") {
    await loadActiveBranches();
  }

  if (currentRole === "customer") {
    await loadActiveBranches();
    await loadPrescriptionOrderOptions(user.id);
  }

  document.getElementById("auth-section").style.display = "none";
  document.getElementById("appHeader").style.display = "flex";

  document.getElementById("appMain").style.display =
    currentRole === "customer" ? "block" : "none";
    document.getElementById("profileDashboard").style.display = "none";
  document.getElementById("supportChatPage").style.display = "none";
  document.getElementById("ownerOrdersPage").style.display = "none";
  document.getElementById("ownerCustomersPage").style.display = "none";
  document.getElementById("ownerStaffManagementPage").style.display = "none";
  document.getElementById("branchSettingsPage").style.display = "none";
  document.getElementById("adminDashboard").style.display = "none";
  document.getElementById("prescriptionReviewsPage").style.display = "none";

  document.getElementById("staffDashboard").style.display = "none";
  document.getElementById("staffBranchGate").style.display =
    currentRole === "staff" ? "block" : "none";

  document.getElementById("ownerDashboard").style.display =
    currentRole === "owner" ? "block" : "none";
  document.getElementById("adminDashboard").style.display =
    currentRole === "admin" ? "block" : "none";

  document.getElementById("appNav").style.display =
    currentRole === "customer" ? "flex" : "none";

  const welcomeName = document.getElementById("welcomeName");
  if (welcomeName) {
    const name = user.user_metadata?.full_name ||
      user.email?.split("@")[0] || "User";
    welcomeName.textContent = "Hello, " + name + "!";
  }

  console.log("ArogyamMedi dashboard:", currentRole);
}

supabaseClient.auth.getSession().then(({ data }) => {
  if (data.session) showApp();
});

// ArogyamMedi account navigation

async function showProfile() {
  const { data: { user }, error } = await supabaseClient.auth.getUser();

  if (error || !user) {
    alert("Please login first.");
    return;
  }

  document.getElementById("appMain").style.display = "none";
  document.getElementById("notificationPage").style.display = "none";
  document.getElementById("staffDashboard").style.display = "none";
  document.getElementById("ownerDashboard").style.display = "none";
  document.getElementById("appNav").style.display = "none";
  document.getElementById("profileDashboard").style.display = "block";
  showProfileHomeView();

  await loadProfileDashboard(user);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showProfileHomeView() {
  document.getElementById("profileHomeView").style.display = "block";
  document.getElementById("profileOrdersPage").style.display = "none";
  document.getElementById("profileAddressPage").style.display = "none";
  document.getElementById("customerOrderDetailsPage").style.display = "none";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openMyOrders() {
  document.getElementById("profileHomeView").style.display = "none";
  document.getElementById("profileAddressPage").style.display = "none";
  document.getElementById("customerOrderDetailsPage").style.display = "none";
  document.getElementById("profileOrdersPage").style.display = "block";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function openMyAddress() {
  document.getElementById("profileHomeView").style.display = "none";
  document.getElementById("profileAddressPage").style.display = "block";
  window.scrollTo({ top: 0, behavior: "smooth" });
  await loadSavedAddresses();
}

async function loadProfileDashboard(user) {
  const metadata = user.user_metadata || {};
  const name = metadata.full_name || "Customer";

  document.getElementById("profileDisplayName").textContent = name;
  document.getElementById("profileDisplayEmail").textContent = user.email || "";
  document.getElementById("profileNameInput").value = metadata.full_name || "";
  document.getElementById("profileAgeInput").value = metadata.age || "";
  document.getElementById("profileGenderInput").value = metadata.gender || "";

  const message = document.getElementById("profileMessage");
  message.textContent = "";

  // Load prescriptions immediately without waiting for other profile requests.
  void loadMyPrescriptions(user.id);

  const avatar = document.getElementById("profileAvatar");
  avatar.removeAttribute("src");
  const avatarPath = metadata.avatar_path;
  if (avatarPath) {
    try {
      const { data } = await supabaseClient.storage
        .from("avatars")
        .createSignedUrl(avatarPath, 3600);
      if (data?.signedUrl) avatar.src = data.signedUrl;
    } catch (error) {
      console.warn("Profile avatar loading error:", error);
    }
  }

  await loadMyOrders(user.id);
}

async function saveProfileDetails() {
  const name = document.getElementById("profileNameInput").value.trim();
  const ageValue = document.getElementById("profileAgeInput").value.trim();
  const gender = document.getElementById("profileGenderInput").value;
  const message = document.getElementById("profileMessage");

  if (!name) {
    message.textContent = "Please enter your full name.";
    return;
  }

  const age = Number(ageValue);
  if (!ageValue || !Number.isInteger(age) || age < 1 || age > 120) {
    message.textContent = "Please enter a valid age between 1 and 120.";
    return;
  }

  if (!gender) {
    message.textContent = "Please select your gender.";
    return;
  }

  const { data, error } = await supabaseClient.auth.updateUser({
    data: {
      full_name: name,
      age: age,
      gender: gender
    }
  });

  if (error) {
    message.textContent = "Update failed: " + error.message;
    return;
  }

  document.getElementById("profileDisplayName").textContent =
    data.user.user_metadata?.full_name || name;

  message.textContent = "Profile details saved successfully.";
}

function removeProfilePhoto() {
  const modal = document.getElementById("removePhotoModal");
  if (modal) modal.style.display = "flex";
}

function closeRemovePhotoModal() {
  const modal = document.getElementById("removePhotoModal");
  if (modal) modal.style.display = "none";
}

async function confirmRemoveProfilePhoto() {
  const message = document.getElementById("profileMessage");
  const button = document.querySelector(".photo-confirm-btn");

  if (button) {
    button.disabled = true;
    button.textContent = "Removing...";
  }

  const { data: { user }, error: userError } =
    await supabaseClient.auth.getUser();

  if (userError || !user) {
    if (message) message.textContent = "Please login again.";
    closeRemovePhotoModal();
    if (button) {
      button.disabled = false;
      button.textContent = "Remove Photo";
    }
    return;
  }

  const oldPath = user.user_metadata?.avatar_path;

  if (!oldPath) {
    if (message) message.textContent = "No profile photo to remove.";
    closeRemovePhotoModal();
    if (button) {
      button.disabled = false;
      button.textContent = "Remove Photo";
    }
    return;
  }

  const { error: updateError } = await supabaseClient.auth.updateUser({
    data: { avatar_path: null }
  });

  if (updateError) {
    if (message) message.textContent =
      "Could not remove photo: " + updateError.message;
    closeRemovePhotoModal();
    if (button) {
      button.disabled = false;
      button.textContent = "Remove Photo";
    }
    return;
  }

  const { error: deleteError } = await supabaseClient.storage
    .from("avatars")
    .remove([oldPath]);

  if (deleteError) {
    if (message) message.textContent =
      "Photo removed from profile, but storage cleanup failed: " +
      deleteError.message;
  } else {
    if (message) message.textContent = "Profile photo removed successfully.";
  }

  document.getElementById("profileAvatar").removeAttribute("src");
  document.getElementById("profilePhotoInput").value = "";

  closeRemovePhotoModal();

  if (button) {
    button.disabled = false;
    button.textContent = "Remove Photo";
  }
}

async function uploadProfilePhoto() {
  const input = document.getElementById("profilePhotoInput");
  const file = input.files?.[0];
  const message = document.getElementById("profileMessage");

  if (!file) return;

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    message.textContent = "Please select a JPG, PNG or WebP image.";
    input.value = "";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    message.textContent = "Photo must be smaller than 5 MB.";
    input.value = "";
    return;
  }

  const { data: { user }, error: userError } =
    await supabaseClient.auth.getUser();

  if (userError || !user) {
    message.textContent = "Please login again.";
    return;
  }

  message.textContent = "Uploading photo...";

  const oldPath = user.user_metadata?.avatar_path;
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const newPath = user.id + "/" + Date.now() + "-" + safeName;

  const { error: uploadError } = await supabaseClient.storage
    .from("avatars")
    .upload(newPath, file, {
      upsert: false,
      contentType: file.type
    });

  if (uploadError) {
    message.textContent = "Photo upload failed: " + uploadError.message;
    input.value = "";
    return;
  }

  const { data, error: updateError } =
    await supabaseClient.auth.updateUser({
      data: { avatar_path: newPath }
    });

  if (updateError) {
    await supabaseClient.storage.from("avatars").remove([newPath]);
    message.textContent = "Could not save photo: " + updateError.message;
    input.value = "";
    return;
  }

  const { data: signedData, error: signedError } =
    await supabaseClient.storage.from("avatars")
      .createSignedUrl(newPath, 3600);

  if (!signedError && signedData?.signedUrl) {
    document.getElementById("profileAvatar").src = signedData.signedUrl;
  }

  if (oldPath && oldPath !== newPath) {
    await supabaseClient.storage.from("avatars").remove([oldPath]);
  }

  message.textContent = "Profile photo updated successfully.";
  input.value = "";
}

async function loadMyOrders(userId) {
  const box = document.getElementById("profileOrders");
  box.textContent = "Loading orders...";

  const { data, error } = await supabaseClient
    .from("orders")
    .select("id, order_status, total_amount, delivery_address, created_at")
    .eq("customer_id", userId)
    .order("created_at", { ascending: false })
    .limit(10);

  if (error) {
    box.textContent = "Could not load orders: " + error.message;
    return;
  }

  if (!data?.length) {
    box.textContent = "You have no orders yet.";
    document.getElementById("profileAddress").textContent =
      "No delivery address available yet.";
    return;
  }

  box.innerHTML = data.map(order => `
    <div class="profile-order-item customer-order-card"
      data-order-id="${escapeProfileText(order.id)}"
      role="button" tabindex="0" aria-label="View order details">
      <strong>Order #${escapeProfileText(String(order.id).slice(0, 8))}</strong>
      <p>Status: ${escapeProfileText(order.order_status || "Pending")}</p>
      <p>Amount: ₹${escapeProfileText(order.total_amount ?? "0")}</p>
      <small>${escapeProfileText(order.created_at ? new Date(order.created_at).toLocaleDateString() : "")}</small>
      <p class="customer-order-view-hint">View order details →</p>
      ${order.order_status === "placed" ? `
        <button type="button" class="profile-back-btn customer-order-cancel-btn">
          Cancel Order
        </button>
      ` : ""}
    </div>
  `).join("");

  box.querySelectorAll(".customer-order-card").forEach(card => {
    const orderId = card.dataset.orderId;

    card.addEventListener("click", event => {
      if (event.target.closest(".customer-order-cancel-btn")) return;
      openCustomerOrderDetails(orderId);
    });

    card.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        if (event.target.closest(".customer-order-cancel-btn")) return;
        event.preventDefault();
        openCustomerOrderDetails(orderId);
      }
    });

    const cancelButton = card.querySelector(".customer-order-cancel-btn");
    if (cancelButton) {
      cancelButton.addEventListener("click", event => {
        event.stopPropagation();
        cancelMyOrder(orderId);
      });
    }
  });

  document.getElementById("profileAddress").textContent =
    data[0].delivery_address || "No delivery address available.";
}

async function openCustomerOrderDetails(orderId) {
  const { data: { user }, error: userError } =
    await supabaseClient.auth.getUser();

  if (userError || !user) {
    alert("Please login first.");
    return;
  }

  document.getElementById("profileHomeView").style.display = "none";
  document.getElementById("profileOrdersPage").style.display = "none";
  document.getElementById("profileAddressPage").style.display = "none";
  document.getElementById("customerOrderDetailsPage").style.display = "block";

  const content = document.getElementById("customerOrderDetailsContent");
  content.textContent = "Loading order details...";
  window.scrollTo({ top: 0, behavior: "smooth" });

  const { data: order, error } = await supabaseClient
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .eq("customer_id", user.id)
    .maybeSingle();

  if (error || !order) {
    content.textContent = error
      ? "Could not load order: " + error.message
      : "Order not found.";
    return;
  }

  const safe = value => escapeProfileText(value ?? "—");
  const dateText = order.created_at
    ? new Date(order.created_at).toLocaleString()
    : "—";

  let customerBranchName = "—";
  if (order.branch_id) {
    const { data: branchData } = await supabaseClient
      .from("branches")
      .select("branch_name")
      .eq("id", order.branch_id)
      .maybeSingle();

    customerBranchName =
      branchData?.branch_name || ownerBranchNames[order.branch_id] || "Branch details unavailable";
  }

  content.innerHTML = `
    <section class="customer-order-detail-section">
      <h3>Order Information</h3>
      <p><strong>Order ID:</strong> ${safe(order.id)}</p>
      <p><strong>Order Date:</strong> ${safe(dateText)}</p>
      <p><strong>Status:</strong> <span class="customer-order-status">${safe(order.order_status || "Pending")}</span></p>
    </section>
    <section class="customer-order-detail-section">
      <h3>Delivery Information</h3>
      <p><strong>Address:</strong> ${safe(order.delivery_address)}</p>
      <p><strong>PIN Code:</strong> ${safe(order.delivery_pincode)}</p>
      <p><strong>Delivery Area:</strong> ${safe(order.delivery_area)}</p>
      <p><strong>Assigned Branch:</strong> ${safe(customerBranchName)}</p>
    </section>
    <section class="customer-order-detail-section">
      <h3>Payment Information</h3>
      <p><strong>Method:</strong> ${safe(order.payment_method)}</p>
      <p><strong>Payment Status:</strong> ${safe(order.payment_status)}</p>
      <p><strong>Total Amount:</strong> ₹${safe(order.total_amount ?? "0")}</p>
    </section>
    <section class="customer-order-detail-section">
      <h3>Ordered Medicines</h3>
      <div id="customerOrderItems">Loading items...</div>
    </section>
    <section class="customer-order-detail-section">
      <h3>Prescription</h3>
      <div id="customerOrderPrescription">Loading prescription...</div>
    </section>
  `;

  const { data: items, error: itemsError } = await supabaseClient
    .from("order_items")
    .select("id, medicine_id, quantity, unit_price")
    .eq("order_id", orderId);

  const itemsBox = document.getElementById("customerOrderItems");

  if (itemsError) {
    itemsBox.textContent = "Could not load medicines: " + itemsError.message;
  } else if (!items?.length) {
    itemsBox.textContent = "No medicine items found.";
  } else {
    const medicineIds = [...new Set(items.map(item => item.medicine_id).filter(Boolean))];
    let medicines = [];

    if (medicineIds.length) {
      const { data: medicineData } = await supabaseClient
        .from("medicines")
        .select("id, name")
        .in("id", medicineIds);
      medicines = medicineData || [];
    }

    const medicineNames = new Map(medicines.map(m => [String(m.id), m.name]));

    itemsBox.innerHTML = items.map(item => {
      const name = medicineNames.get(String(item.medicine_id)) || "Medicine";
      const quantity = Number(item.quantity) || 0;
      const price = Number(item.unit_price) || 0;
      return `
        <div class="customer-order-medicine-item">
          <strong>${safe(name)}</strong>
          <p>Quantity: ${safe(quantity)} × ₹${safe(price.toFixed(2))}</p>
          <p><strong>Subtotal: ₹${safe((quantity * price).toFixed(2))}</strong></p>
        </div>
      `;
    }).join("");
  }

  const prescriptionBox = document.getElementById("customerOrderPrescription");
  const { data: prescriptions, error: prescriptionError } = await supabaseClient
    .from("prescriptions")
    .select("id, file_path, status, rejection_reason, created_at, verified_by_name, verified_by_role, verified_at, pharmacist_name")
    .eq("order_id", orderId)
    .order("created_at", { ascending: false });

  if (prescriptionError) {
    prescriptionBox.textContent =
      "Could not load prescription: " + prescriptionError.message;
  } else if (!prescriptions?.length) {
    prescriptionBox.textContent = "No prescription uploaded for this order.";
  } else {
    prescriptionBox.innerHTML = prescriptions.map((item, index) => `
      <div class="customer-order-prescription-item" data-prescription-index="${index}">
        <p><strong>Status:</strong> ${safe(item.status || "Pending")}</p>
        <p><strong>Uploaded:</strong> ${safe(item.created_at ? new Date(item.created_at).toLocaleString() : "—")}</p>
        ${item.pharmacist_name ? `<p><strong>Pharmacist:</strong> ${safe(item.pharmacist_name)}</p>` : ""}
        ${item.verified_by_name ? `<p><strong>Reviewed by:</strong> ${safe(item.verified_by_name)}${item.verified_by_role ? " (" + safe(item.verified_by_role) + ")" : ""}</p>` : ""}
        ${item.verified_at ? `<p><strong>Review Date:</strong> ${safe(new Date(item.verified_at).toLocaleString())}</p>` : ""}
        ${item.rejection_reason ? `<p class="customer-prescription-rejection"><strong>Rejection Reason:</strong> ${safe(item.rejection_reason)}</p>` : ""}
        ${item.status === "rejected" ? `<button type="button" class="profile-back-btn customer-prescription-resubmit-btn">Resubmit Prescription</button>` : ""}
        <div class="customer-prescription-preview">Loading secure file preview...</div>
      </div>
    `).join("");

    prescriptionBox.querySelectorAll(".customer-prescription-resubmit-btn")
      .forEach(button => {
        button.addEventListener("click", () => {
          resubmitCustomerPrescription(order.id);
        });
      });

    for (let index = 0; index < prescriptions.length; index++) {
      const item = prescriptions[index];
      const preview = prescriptionBox.querySelector(
        `[data-prescription-index="${index}"] .customer-prescription-preview`
      );

      if (!item.file_path) {
        preview.textContent = "Prescription file is unavailable.";
        continue;
      }

      const { data: signedData, error: signedError } =
        await supabaseClient.storage.from("prescriptions")
          .createSignedUrl(item.file_path, 300);

      if (signedError || !signedData?.signedUrl) {
        preview.textContent = "Could not securely load prescription preview.";
        continue;
      }

      const url = signedData.signedUrl;
      if (String(item.file_path).toLowerCase().endsWith(".pdf")) {
        preview.innerHTML = `
          <iframe title="Prescription PDF" src="${safe(url)}"
            class="customer-prescription-pdf"></iframe>
          <a href="${safe(url)}" target="_blank" rel="noopener">Open PDF</a>
        `;
      } else {
        preview.innerHTML = `
          <a href="${safe(url)}" target="_blank" rel="noopener">
            <img src="${safe(url)}" alt="Uploaded prescription"
              class="customer-prescription-image">
          </a>
        `;
      }
    }
  }

  if (order.order_status === "placed") {
    const cancelWrap = document.createElement("div");
    cancelWrap.className = "customer-order-cancel-wrap";
    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "profile-back-btn";
    cancelButton.textContent = "Cancel Order";
    cancelButton.addEventListener("click", () => cancelMyOrder(order.id));
    cancelWrap.appendChild(cancelButton);
    content.appendChild(cancelWrap);
  }

  const supportButton = document.createElement("button");
  supportButton.type = "button";
  supportButton.className = "customer-prescription-resubmit-btn";
  supportButton.textContent = "💬 Contact Support";
  supportButton.addEventListener("click", openCustomerSupport);
  content.appendChild(supportButton);
}

function closeCustomerOrderDetails() {
  document.getElementById("customerOrderDetailsPage").style.display = "none";
  document.getElementById("profileOrdersPage").style.display = "block";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function resubmitCustomerPrescription(orderId) {
  const { data: { user }, error } = await supabaseClient.auth.getUser();

  if (error || !user) {
    alert("Please login first.");
    return;
  }

  await loadPrescriptionOrderOptions(user.id);

  const orderSelect = document.getElementById("prescriptionOrder");
  if (!orderSelect || !Array.from(orderSelect.options).some(option => option.value === String(orderId))) {
    alert("This order is not available for prescription upload. Please refresh and try again.");
    return;
  }

  showHome();
  orderSelect.value = String(orderId);

  const message = document.getElementById("uploadMessage");
  if (message) {
    message.textContent = "Select your new prescription file for this rejected order.";
  }

  const section = document.querySelector(".prescription");
  if (section) {
    section.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

async function loadSavedAddresses() {
  const box = document.getElementById("savedAddresses");
  box.textContent = "Loading addresses...";

  const { data: { user }, error: userError } =
    await supabaseClient.auth.getUser();

  if (userError || !user) {
    box.textContent = "Please login again.";
    return;
  }

  const { data, error } = await supabaseClient
    .from("user_addresses")
    .select("id, full_name, mobile, full_address, is_default")
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    box.textContent = "Could not load addresses: " + error.message;
    return;
  }

  if (!data?.length) {
    box.textContent = "No saved addresses yet. Add your first address above.";
    return;
  }

  box.innerHTML = data.map(address => `
    <div class="profile-order-item">
      <strong>${escapeProfileText(address.full_name)}</strong>
      <p>Mobile: ${escapeProfileText(address.mobile)}</p>
      <p>${escapeProfileText(address.full_address)}</p>
      <button type="button" class="checkout-btn"
        onclick="editMyAddress('${address.id}')">Edit</button>
      <button type="button" class="profile-back-btn"
        onclick="removeMyAddress('${address.id}')">Remove</button>
    </div>
  `).join("");
}

function resetAddressForm() {
  document.getElementById("addressForm").reset();
  document.getElementById("editAddressId").value = "";
  document.getElementById("saveAddressBtn").textContent = "Add Address";
  document.getElementById("addressMessage").textContent = "";
}

async function saveMyAddress(event) {
  event.preventDefault();

  const name = document.getElementById("addressName").value.trim();
  const mobile = document.getElementById("addressMobile").value.trim();
  const address = document.getElementById("addressFull").value.trim();
  const editId = document.getElementById("editAddressId").value;
  const message = document.getElementById("addressMessage");
  const button = document.getElementById("saveAddressBtn");

  if (!name || !address || !/^[6-9][0-9]{9}$/.test(mobile)) {
    message.textContent = "Enter a valid name, address and 10 digit mobile number.";
    return;
  }

  const { data: { user }, error: userError } =
    await supabaseClient.auth.getUser();

  if (userError || !user) {
    message.textContent = "Please login again.";
    return;
  }

  button.disabled = true;
  button.textContent = "Saving...";

  const values = {
    full_name: name,
    mobile: mobile,
    full_address: address
  };

  let result;

  if (editId) {
    result = await supabaseClient
      .from("user_addresses")
      .update(values)
      .eq("id", editId)
      .eq("customer_id", user.id);
  } else {
    result = await supabaseClient
      .from("user_addresses")
      .insert({ ...values, customer_id: user.id });
  }

  button.disabled = false;
  button.textContent = editId ? "Update Address" : "Add Address";

  if (result.error) {
    message.textContent = "Save failed: " + result.error.message;
    return;
  }

  message.textContent = editId
    ? "Address updated successfully."
    : "Address added successfully.";

  resetAddressForm();
  await loadSavedAddresses();
}

async function editMyAddress(id) {
  const { data, error } = await supabaseClient
    .from("user_addresses")
    .select("id, full_name, mobile, full_address")
    .eq("id", id)
    .single();

  if (error || !data) {
    alert("Could not load this address.");
    return;
  }

  document.getElementById("editAddressId").value = data.id;
  document.getElementById("addressName").value = data.full_name;
  document.getElementById("addressMobile").value = data.mobile;
  document.getElementById("addressFull").value = data.full_address;
  document.getElementById("saveAddressBtn").textContent = "Update Address";
  document.getElementById("addressMessage").textContent = "Editing saved address.";
  document.getElementById("addressForm").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

async function removeMyAddress(id) {
  if (!confirm("Are you sure you want to remove this address?")) return;

  const { error } = await supabaseClient
    .from("user_addresses")
    .delete()
    .eq("id", id);

  if (error) {
    alert("Could not remove address: " + error.message);
    return;
  }

  resetAddressForm();
  alert("Address removed successfully.");
  await loadSavedAddresses();
}

async function cancelMyOrder(orderId) {
  const confirmed = confirm(
    "Are you sure you want to cancel this order?"
  );

  if (!confirmed) return;

  const { data, error } = await supabaseClient.rpc(
    "cancel_my_order",
    { p_order_id: orderId }
  );

  if (error) {
    alert("Order cancellation failed: " + error.message);
    return;
  }

  alert("Order cancelled successfully.");
  const { data: { user } } = await supabaseClient.auth.getUser();
  if (user) await loadMyOrders(user.id);

  const detailsPage = document.getElementById("customerOrderDetailsPage");
  if (detailsPage && detailsPage.style.display !== "none") {
    closeCustomerOrderDetails();
  }
}

async function loadMyPrescriptions(userId, successMessage = "") {
  const box = document.getElementById("profilePrescriptions");
  if (!box) return;

  box.textContent = "Loading prescriptions...";

  const withTimeout = (promise, label) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(label + " timed out. Please check your internet connection and try again."));
    }, 15000);

    Promise.resolve(promise).then(
      value => { clearTimeout(timer); resolve(value); },
      error => { clearTimeout(timer); reject(error); }
    );
  });

  try {
    const { data, error } = await withTimeout(
      supabaseClient
        .from("prescriptions")
        .select("id, file_path, status, rejection_reason, created_at, verified_by_name, verified_by_role, verified_at, pharmacist_name")
        .eq("customer_id", userId)
        .order("created_at", { ascending: false })
        .limit(10),
      "Prescription loading"
    );

    if (error) {
      box.textContent = "Could not load prescriptions: " + error.message;
      return;
    }

    if (!data || data.length === 0) {
      box.innerHTML = (successMessage
        ? `<span class="prescription-inline-success">✓ ${escapeProfileText(successMessage)}</span>`
        : "") + "No prescriptions uploaded yet.";
      return;
    }

    const items = await Promise.all(data.map(async item => {
      let viewLink = "<p>Prescription preview unavailable.</p>";

      try {
        const { data: signed, error: signedError } = await withTimeout(
          supabaseClient.storage
            .from("prescriptions")
            .createSignedUrl(item.file_path, 300),
          "Prescription preview"
        );

        if (!signedError && signed?.signedUrl) {
          viewLink = `<a href="${escapeProfileText(signed.signedUrl)}" target="_blank" rel="noopener noreferrer">View Prescription</a>`;
        }
      } catch (previewError) {
        console.warn("Prescription preview error:", previewError);
      }

      return `
        <div class="profile-order-item" data-prescription-id="${escapeProfileText(item.id)}">
          <strong>Prescription #${escapeProfileText(String(item.id).slice(0, 8))}</strong>
          <p>Status: ${escapeProfileText(item.status || "Pending")}</p>
          ${item.pharmacist_name ? `<p>Pharmacist Name: ${escapeProfileText(item.pharmacist_name)}</p>` : ""}
            ${item.rejection_reason ? `<p>Rejection Reason: ${escapeProfileText(item.rejection_reason)}</p>` : ""}
            ${item.verified_by_name ? `<p>Reviewed By: ${escapeProfileText(item.verified_by_name)}</p>` : ""}
            ${item.verified_by_role ? `<p>Reviewer Role: ${escapeProfileText(item.verified_by_role)}</p>` : ""}
            ${item.verified_at ? `<p>Decision Date & Time: ${escapeProfileText(new Date(item.verified_at).toLocaleString())}</p>` : ""}
          <small>${escapeProfileText(item.created_at ? new Date(item.created_at).toLocaleDateString() : "")}</small>
          <p>${viewLink}</p>
          ${["pending", "rejected"].includes(String(item.status || "").toLowerCase()) ? `<button type="button" onclick="deleteMyPrescription('${escapeProfileText(item.id)}')">Remove Prescription</button>` : ""}
        </div>
      `;
    }));

    box.innerHTML = (successMessage
      ? `<span class="prescription-inline-success">✓ ${escapeProfileText(successMessage)}</span>`
      : "") + items.join("");
  } catch (error) {
    console.error("Prescription loading error:", error);
    box.textContent = "Could not load prescriptions: " + (error.message || "Unknown error. Please try again.");
  }
}

function showAppToast(message, type = "success") {
  const toast = document.getElementById("appToast");
  const icon = document.getElementById("appToastIcon");
  const text = document.getElementById("appToastMessage");

  if (!toast || !icon || !text) {
    console.warn(message);
    return;
  }

  if (window.appToastTimer) clearTimeout(window.appToastTimer);

  toast.classList.remove("error", "show");
  toast.classList.toggle("error", type === "error");
  icon.textContent = type === "error" ? "!" : "✓";
  text.textContent = message;

  requestAnimationFrame(() => toast.classList.add("show"));

  window.appToastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

let pendingPrescriptionRemovalId = null;

function deleteMyPrescription(prescriptionId) {
  const modal = document.getElementById("prescriptionConfirmModal");
  if (!modal) return;
  pendingPrescriptionRemovalId = prescriptionId;
  modal.style.display = "flex";
}

function closePrescriptionModal() {
  const modal = document.getElementById("prescriptionConfirmModal");
  if (modal) modal.style.display = "none";
  pendingPrescriptionRemovalId = null;
}

async function confirmPrescriptionRemoval() {
  const prescriptionId = pendingPrescriptionRemovalId;
  if (!prescriptionId) return;

  const button = document.querySelector(".prescription-remove-btn");
  if (button) {
    button.disabled = true;
    button.textContent = "Removing...";
  }

  closePrescriptionModal();

  try {
    await performPrescriptionRemoval(prescriptionId);
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = "Yes, Remove";
    }
  }
}

async function performPrescriptionRemoval(prescriptionId) {
  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();

  if (userError || !user) {
    showAppToast("Please log in again.", "error");
    return;
  }

  const { data: prescription, error: fetchError } = await supabaseClient
    .from("prescriptions")
    .select("id, file_path, status")
    .eq("id", prescriptionId)
    .eq("customer_id", user.id)
    .in("status", ["pending", "rejected"])
    .maybeSingle();

  if (fetchError || !prescription) {
    showAppToast("Prescription not found or it can no longer be removed.", "error");
    await loadMyPrescriptions(user.id);
    return;
  }

  const { error: storageError } = await supabaseClient.storage
    .from("prescriptions")
    .remove([prescription.file_path]);

  if (storageError) {
    showAppToast("Could not remove prescription file: " + storageError.message, "error");
    await loadMyPrescriptions(user.id);
    return;
  }

  const { error: deleteError } = await supabaseClient
    .from("prescriptions")
    .delete()
    .eq("id", prescriptionId)
    .eq("customer_id", user.id)
    .in("status", ["pending", "rejected"]);

  if (deleteError) {
    showAppToast("File removed, but prescription record could not be deleted: " + deleteError.message, "error");
    await loadMyPrescriptions(user.id);
    return;
  }

  const box = document.getElementById("profilePrescriptions");
  if (box) {
    const cards = box.querySelectorAll(".profile-order-item");
    cards.forEach(card => {
      if (card.dataset.prescriptionId === String(prescriptionId)) {
        card.remove();
      }
    });

    box.querySelector(".prescription-inline-success")?.remove();

    const notice = document.createElement("div");
    notice.className = "prescription-inline-success";
    notice.textContent = "✓ Prescription removed successfully.";
    box.insertBefore(notice, box.firstChild);
  }
}

function escapeProfileText(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

async function logoutUser() {
  branchSessionToken = null;
  branchScopedClient = null;
  selectedBranchId = null;

  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    alert(error.message);
    return;
  }

  document.getElementById("appMain").style.display = "none";
  document.getElementById("profileDashboard").style.display = "none";
  document.getElementById("notificationPage").style.display = "none";
  document.getElementById("supportChatPage").style.display = "none";
  document.getElementById("ownerOrdersPage").style.display = "none";
  document.getElementById("ownerCustomersPage").style.display = "none";
  document.getElementById("ownerStaffManagementPage").style.display = "none";
  document.getElementById("branchSettingsPage").style.display = "none";
  document.getElementById("staffOrdersPage").style.display = "none";
  document.getElementById("staffCustomersPage").style.display = "none";
  document.getElementById("orderDetailsPage").style.display = "none";
  document.getElementById("orderDetailsContent").replaceChildren();
  document.getElementById("staffDashboard").style.display = "none";
  document.getElementById("ownerDashboard").style.display = "none";
  document.getElementById("appHeader").style.display = "none";
  document.getElementById("appNav").style.display = "none";
  document.getElementById("auth-section").style.display = "block";
  document.getElementById("authMessage").textContent = "Logged out successfully.";
  currentRole = "customer";
}

function showHome() {
  if (currentRole !== "customer") return;
  document.getElementById("profileDashboard").style.display = "none";
  document.getElementById("notificationPage").style.display = "none";
  document.getElementById("appMain").style.display = "block";
  document.getElementById("appNav").style.display = "flex";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showNotifications() {
  if (currentRole !== "customer") return;

  document.getElementById("appMain").style.display = "none";
  document.getElementById("profileDashboard").style.display = "none";
  document.getElementById("staffDashboard").style.display = "none";
  document.getElementById("ownerDashboard").style.display = "none";
  document.getElementById("notificationPage").style.display = "block";
  document.getElementById("appNav").style.display = "flex";

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ==========================================
// AROGYAMMEDI SUPPORT CHAT
// ==========================================

let supportReturnPage = "home";

function hideSupportBackground() {
  ["appMain", "profileDashboard", "notificationPage",
   "staffDashboard", "ownerDashboard"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = "none";
  });

  const nav = document.getElementById("appNav");
  if (nav) nav.style.display = "none";

  const page = document.getElementById("supportChatPage");
  if (page) page.style.display = "block";

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function closeSupportChat() {
  const page = document.getElementById("supportChatPage");
  if (page) page.style.display = "none";

  if (supportRealtimeChannel) {
    supabaseClient.removeChannel(supportRealtimeChannel);
    supportRealtimeChannel = null;
  }

  if (currentRole === "staff") {
    document.getElementById("staffDashboard").style.display = "block";
  } else if (currentRole === "owner") {
    document.getElementById("ownerDashboard").style.display = "block";
  } else if (supportReturnPage === "profile") {
    document.getElementById("profileDashboard").style.display = "block";
  } else if (supportReturnPage === "notifications") {
    document.getElementById("notificationPage").style.display = "block";
    document.getElementById("appNav").style.display = "flex";
  } else {
    document.getElementById("appMain").style.display = "block";
    document.getElementById("appNav").style.display = "flex";
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function openCustomerSupport() {
  const { data: { user }, error } = await supabaseClient.auth.getUser();

  if (error || !user) {
    alert("Please login to contact support.");
    return;
  }

  supportReturnPage =
    document.getElementById("profileDashboard").style.display === "block"
      ? "profile"
      : document.getElementById("notificationPage").style.display === "block"
        ? "notifications" : "home";

  supportUser = user;
  supportInboxMode = false;
  supportConversationId = null;
  supportSelectedCustomerId = null;

  hideSupportBackground();

  document.getElementById("supportChatTitle").textContent = "Customer Support";
  document.getElementById("supportChatSubtitle").textContent =
    "Send us a message. Our team will reply as soon as possible.";
  document.getElementById("supportInboxPanel").style.display = "none";
  document.getElementById("supportActiveChat").style.display = "block";
  document.getElementById("supportContactName").textContent = "ArogyamMedi Support";
  document.getElementById("supportContactStatus").textContent = "Customer Care Team";
  document.getElementById("supportMessages").innerHTML =
    '<div class="support-chat-loading">Loading your conversation...</div>';

  await loadCustomerConversation();
}

async function loadCustomerConversation() {
  const { data, error } = await supabaseClient
    .from("support_conversations")
    .select("id")
    .eq("customer_id", supportUser.id)
    .maybeSingle();

  if (error) {
    console.error("Support conversation load failed:", error);
    document.getElementById("supportMessages").textContent =
      "Unable to load chat. Please try again.";
    return;
  }

  if (data) {
    supportConversationId = data.id;
  } else {
    const { data: created, error: createError } = await supabaseClient
      .from("support_conversations")
      .insert({ customer_id: supportUser.id })
      .select("id")
      .single();

    if (createError) {
      // Handle a possible simultaneous conversation creation.
      const { data: existing, error: retryError } = await supabaseClient
        .from("support_conversations")
        .select("id")
        .eq("customer_id", supportUser.id)
        .maybeSingle();

      if (retryError || !existing) {
        console.error("Support conversation creation failed:", createError);
        document.getElementById("supportMessages").textContent =
          "Unable to start chat. Please try again.";
        return;
      }
      supportConversationId = existing.id;
    } else {
      supportConversationId = created.id;
    }
  }

  await loadSupportMessages();
  subscribeSupportMessages(supportConversationId);
}

async function loadSupportMessages() {
  if (!supportConversationId) return;

  const container = document.getElementById("supportMessages");
  const { data, error } = await supabaseClient
    .from("support_messages")
    .select("id, sender_id, message, created_at")
    .eq("conversation_id", supportConversationId)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Support messages load failed:", error);
    container.textContent = "Unable to load messages.";
    return;
  }

  container.replaceChildren();

  if (!data || data.length === 0) {
    const empty = document.createElement("div");
    empty.className = "support-chat-empty";
    const icon = document.createElement("span");
    icon.textContent = "💬";
    const heading = document.createElement("h3");
    heading.textContent = "How can we help you?";
    const description = document.createElement("p");
    description.textContent = "Send us a message. Our support team will reply here.";
    empty.append(icon, heading, description);
    container.appendChild(empty);
    return;
  }

  data.forEach(item => {
    const bubble = document.createElement("div");
    const customerId = supportInboxMode
      ? supportSelectedCustomerId
      : supportUser.id;
    bubble.className = "support-message " +
      (item.sender_id === customerId ? "customer" : "staff");

    const message = document.createElement("div");
    message.textContent = item.message;

    const time = document.createElement("time");
    const date = new Date(item.created_at);
    time.textContent = date.toLocaleString([], {
      day: "2-digit", month: "short",
      hour: "2-digit", minute: "2-digit"
    });

    bubble.append(message, time);
    container.appendChild(bubble);
  });

  container.scrollTop = container.scrollHeight;
}

function subscribeSupportMessages(conversationId) {
  if (supportRealtimeChannel) {
    supabaseClient.removeChannel(supportRealtimeChannel);
  }

  supportRealtimeChannel = supabaseClient
    .channel("support-chat-" + conversationId)
    .on("postgres_changes", {
      event: "INSERT",
      schema: "public",
      table: "support_messages",
      filter: "conversation_id=eq." + conversationId
    }, () => {
      loadSupportMessages();
    })
    .subscribe(status => {
      console.log("Support chat realtime:", status);
    });
}

async function sendSupportMessage(event) {
  event.preventDefault();

  const input = document.getElementById("supportMessageInput");
  const button = document.getElementById("supportSendButton");
  const message = input.value.trim();

  if (!message || !supportConversationId || !supportUser) return;

  button.disabled = true;

  const { error } = await supabaseClient
    .from("support_messages")
    .insert({
      conversation_id: supportConversationId,
      sender_id: supportUser.id,
      message: message
    });

  button.disabled = false;

  if (error) {
    console.error("Support message send failed:", error);
    alert("Message could not be sent. Please try again.");
    return;
  }

  input.value = "";
  await loadSupportMessages();
}

async function openSupportInbox() {
  if (currentRole !== "staff" && currentRole !== "owner") {
    alert("Access denied.");
    return;
  }

  const { data: { user }, error } = await supabaseClient.auth.getUser();
  if (error || !user) {
    alert("Please login again.");
    return;
  }

  supportUser = user;
  supportInboxMode = true;
  supportConversationId = null;
  supportSelectedCustomerId = null;

  hideSupportBackground();

  document.getElementById("supportChatTitle").textContent = "Support Inbox";
  document.getElementById("supportChatSubtitle").textContent =
    "Manage customer conversations and replies.";
  document.getElementById("supportInboxPanel").style.display = "block";
  document.getElementById("supportActiveChat").style.display = "none";

  await loadSupportInbox();
  subscribeSupportInbox();
}

async function loadSupportInbox() {
  const list = document.getElementById("supportConversationList");
  list.textContent = "Loading conversations...";

  const { data, error } = await supabaseClient
    .from("support_conversations")
    .select("id, customer_id, status, last_message_at")
    .order("last_message_at", { ascending: false });

  if (error) {
    console.error("Support inbox load failed:", error);
    list.textContent = "Unable to load conversations.";
    return;
  }

  list.replaceChildren();

  if (!data || data.length === 0) {
    list.textContent = "No customer conversations yet.";
    return;
  }

  data.forEach(conversation => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "support-conversation-item";

    const name = document.createElement("strong");
    name.textContent = "Customer · " + conversation.customer_id.slice(0, 8);

    const details = document.createElement("small");
    details.textContent =
      (conversation.status === "open" ? "Open" : "Closed") +
      " · " + new Date(conversation.last_message_at).toLocaleString();

    item.append(name, details);
    item.addEventListener("click", () => {
      openSupportConversation(conversation.id, conversation.customer_id);
    });
    list.appendChild(item);
  });
}

async function openSupportConversation(conversationId, customerId) {
  supportConversationId = conversationId;
  supportSelectedCustomerId = customerId;

  document.getElementById("supportActiveChat").style.display = "block";
  document.getElementById("supportContactName").textContent =
    "Customer · " + customerId.slice(0, 8);
  document.getElementById("supportContactStatus").textContent =
    "Customer Support Conversation";
  document.getElementById("supportMessages").textContent = "Loading messages...";

  await loadSupportMessages();
  subscribeSupportMessages(conversationId);
}

function subscribeSupportInbox() {
  if (supportRealtimeChannel) {
    supabaseClient.removeChannel(supportRealtimeChannel);
  }

  supportRealtimeChannel = supabaseClient
    .channel("support-inbox-updates")
    .on("postgres_changes", {
      event: "*",
      schema: "public",
      table: "support_conversations"
    }, () => {
      loadSupportInbox();
    })
    .on("postgres_changes", {
      event: "INSERT",
      schema: "public",
      table: "support_messages"
    }, () => {
      loadSupportInbox();
    })
    .subscribe(status => {
      console.log("Support inbox realtime:", status);
    });
}

window.submitCustomerOrder = submitCustomerOrder;

// Mark all notifications as read
function markAllNotificationsRead() {
  const list = document.getElementById("notificationList");
  if (!list) return;

  const unreadItems = list.querySelectorAll(".notification-item.unread");
  unreadItems.forEach(item => item.classList.remove("unread"));

  const button = document.getElementById("markAllReadBtn");
  if (button) {
    button.textContent = "All caught up";
    button.disabled = true;
  }
}


// ArogyamMedi Prescription Review Workspace
function openPrescriptionReviews() {
  if (currentRole !== "owner" && currentRole !== "admin") {
    showAppToast("Owner or Admin access required.", "error");
    return;
  }

  ["ownerDashboard", "adminDashboard", "prescriptionReviewsPage",
   "ownerOrdersPage", "ownerCustomersPage", "ownerStaffManagementPage",
   "branchSettingsPage", "staffDashboard", "staffOrdersPage", "staffCustomersPage",
   "orderDetailsPage"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = "none";
  });

  const page = document.getElementById("prescriptionReviewsPage");
  if (page) page.style.display = "block";
  window.scrollTo({ top: 0, behavior: "smooth" });
  loadPrescriptionReviews();
}

function closePrescriptionReviews() {
  const page = document.getElementById("prescriptionReviewsPage");
  if (page) page.style.display = "none";

  if (currentRole === "owner") {
    document.getElementById("ownerDashboard").style.display = "block";
  } else if (currentRole === "admin") {
    document.getElementById("adminDashboard").style.display = "block";
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function loadPrescriptionReviews() {
  if (currentRole !== "owner" && currentRole !== "admin") {
    showAppToast("Owner or Admin access required.", "error");
    return;
  }

  const list = document.getElementById("prescriptionReviewsList");
  const filter = document.getElementById("prescriptionReviewFilter");
  if (!list) return;

  list.replaceChildren();
  const loading = document.createElement("p");
  loading.textContent = "Loading prescriptions securely...";
  list.appendChild(loading);

  try {
    let query = supabaseClient
      .from("prescriptions")
      .select("id, order_id, customer_id, file_path, status, rejection_reason, created_at, verified_by_name, verified_by_role, verified_at")
      .order("created_at", { ascending: false })
      .limit(100);

    if (filter && filter.value) query = query.eq("status", filter.value);

    const { data, error } = await query;
    if (error) throw error;

    list.replaceChildren();

    if (!data || !data.length) {
      const empty = document.createElement("p");
      empty.className = "prescription-review-empty";
      empty.textContent = "No prescriptions found for this filter.";
      list.appendChild(empty);
      return;
    }

    for (const item of data) {
      const card = document.createElement("article");
      card.className = "order-prescription-card prescription-review-card";

      const heading = document.createElement("h3");
      heading.textContent = "Prescription #" + String(item.id).slice(0, 8).toUpperCase();
      card.appendChild(heading);

      const addInfo = (label, value) => {
        const row = document.createElement("p");
        row.className = "order-details-row";
        const strong = document.createElement("strong");
        strong.textContent = label + ": ";
        row.append(strong, document.createTextNode(String(value || "Not available")));
        card.appendChild(row);
      };

      addInfo("Order ID", item.order_id);
      addInfo("Customer ID", item.customer_id);
      addInfo("Uploaded", item.created_at ? new Date(item.created_at).toLocaleString() : "");
      addInfo("Review Status", item.status || "pending");

      if (item.rejection_reason) addInfo("Rejection Reason", item.rejection_reason);

      if (item.verified_by_name) {
        addInfo("Reviewed By", item.verified_by_name);
        addInfo("Reviewer Role", item.verified_by_role);
        addInfo("Reviewed At", item.verified_at ? new Date(item.verified_at).toLocaleString() : "");
      }

      const signed = await supabaseClient.storage
        .from("prescriptions")
        .createSignedUrl(item.file_path, 300);

      if (!signed.error && signed.data?.signedUrl) {
        const url = signed.data.signedUrl;
        const isPdf = String(item.file_path).toLowerCase().endsWith(".pdf");

        if (isPdf) {
          const frame = document.createElement("iframe");
          frame.className = "order-prescription-pdf";
          frame.src = url;
          frame.title = "Customer prescription PDF";
          frame.loading = "lazy";
          card.appendChild(frame);
        } else {
          const image = document.createElement("img");
          image.className = "order-prescription-image";
          image.src = url;
          image.alt = "Customer prescription";
          image.loading = "lazy";
          card.appendChild(image);
        }

        const link = document.createElement("a");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = isPdf ? "Open Full Prescription PDF" : "Open Full-size Prescription";
        card.appendChild(link);
      } else {
        addInfo("Preview", "Secure preview unavailable.");
      }

      if (item.status === "pending") {
        const actions = document.createElement("div");
        actions.className = "prescription-review-actions";

        const approve = document.createElement("button");
        approve.type = "button";
        approve.className = "prescription-approve-btn";
        approve.textContent = "✓ Accept Prescription";
        approve.addEventListener("click", () => reviewPrescription(item.id, "approved"));

        const reject = document.createElement("button");
        reject.type = "button";
        reject.className = "prescription-reject-btn";
        reject.textContent = "✕ Reject Prescription";
        reject.addEventListener("click", () => reviewPrescription(item.id, "rejected"));

        actions.append(approve, reject);
        card.appendChild(actions);
      } else {
        const locked = document.createElement("p");
        locked.className = "prescription-review-locked";
        locked.textContent = "Final decision recorded. This prescription is locked against further review.";
        card.appendChild(locked);
      }

      list.appendChild(card);
    }
  } catch (error) {
    console.error("Prescription review loading error:", error);
    list.replaceChildren();
    const message = document.createElement("p");
    message.textContent = "Could not load prescriptions: " + (error.message || "Please try again.");
    list.appendChild(message);
    showAppToast("Could not load prescriptions.", "error");
  }
}

function showPrescriptionDecisionDialog(decision) {
  return new Promise(resolve => {
    const overlay = document.createElement("div");
    overlay.className = "prescription-decision-overlay";
    overlay.setAttribute("role", "presentation");

    const dialog = document.createElement("section");
    dialog.className = "prescription-decision-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "prescriptionDecisionTitle");

    const title = document.createElement("h3");
    title.id = "prescriptionDecisionTitle";
    title.textContent = decision === "approved"
      ? "Accept Prescription?"
      : "Reject Prescription?";

    const description = document.createElement("p");
    description.textContent = decision === "approved"
      ? "Enter the pharmacist's name before accepting. This final decision cannot be changed."
      : "Enter the pharmacist's name and a clear rejection reason. This final decision cannot be changed.";

    const pharmacistLabel = document.createElement("label");
    pharmacistLabel.textContent = "Pharmacist Name";
    pharmacistLabel.htmlFor = "prescriptionPharmacistName";

    const pharmacistInput = document.createElement("input");
    pharmacistInput.type = "text";
    pharmacistInput.id = "prescriptionPharmacistName";
    pharmacistInput.maxLength = 120;
    pharmacistInput.autocomplete = "name";
    pharmacistInput.placeholder = "Enter pharmacist's full name";
    pharmacistInput.className = "prescription-decision-pharmacist";
    pharmacistInput.required = true;

    let reasonInput = null;
    const errorText = document.createElement("p");
    errorText.className = "prescription-decision-error";
    errorText.setAttribute("aria-live", "polite");

    dialog.append(title, description, pharmacistLabel, pharmacistInput);

    if (decision === "rejected") {
      const reasonLabel = document.createElement("label");
      reasonLabel.textContent = "Reason for rejection";
      reasonLabel.htmlFor = "prescriptionRejectionReason";

      reasonInput = document.createElement("textarea");
      reasonInput.id = "prescriptionRejectionReason";
      reasonInput.rows = 4;
      reasonInput.maxLength = 1000;
      reasonInput.placeholder = "Explain why this prescription is being rejected...";
      reasonInput.className = "prescription-decision-reason";
      reasonInput.required = true;

      dialog.append(reasonLabel, reasonInput);
    }

    dialog.appendChild(errorText);

    const actions = document.createElement("div");
    actions.className = "prescription-decision-actions";

    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "prescription-decision-cancel";
    cancel.textContent = "Cancel";

    const confirmButton = document.createElement("button");
    confirmButton.type = "button";
    confirmButton.className = decision === "approved"
      ? "prescription-decision-confirm"
      : "prescription-decision-reject";
    confirmButton.textContent = decision === "approved"
      ? "Confirm Acceptance"
      : "Confirm Rejection";

    actions.append(cancel, confirmButton);
    dialog.appendChild(actions);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);

    const finish = result => {
      document.removeEventListener("keydown", onKeyDown);
      overlay.remove();
      resolve(result);
    };

    const onKeyDown = event => {
      if (event.key === "Escape") finish(null);
    };

    cancel.addEventListener("click", () => finish(null));
    overlay.addEventListener("click", event => {
      if (event.target === overlay) finish(null);
    });

    confirmButton.addEventListener("click", () => {
      const pharmacistName = pharmacistInput.value.trim();
      const reason = reasonInput ? reasonInput.value.trim() : null;

      if (!pharmacistName) {
        errorText.textContent = "Pharmacist name is required.";
        pharmacistInput.focus();
        return;
      }

      if (decision === "rejected" && !reason) {
        errorText.textContent = "A rejection reason is required.";
        reasonInput.focus();
        return;
      }

      finish({ confirmed: true, pharmacistName, reason });
    });

    document.addEventListener("keydown", onKeyDown);
    pharmacistInput.focus();
  });
}

async function reviewPrescription(prescriptionId, decision, orderId = null) {
  const isOwnerOrAdmin = currentRole === "owner" || currentRole === "admin";
  const isStaff = currentRole === "staff" && branchScopedClient && selectedBranchId;

  if (!isOwnerOrAdmin && !isStaff) {
    showAppToast("Owner, Admin or verified branch Staff access required.", "error");
    return;
  }

  if (!["approved", "rejected"].includes(decision)) return;

  const result = await showPrescriptionDecisionDialog(decision);
  if (!result || !result.confirmed) return;

  try {
    const client = isStaff ? branchScopedClient : supabaseClient;
    const updateData = {
      status: decision,
      pharmacist_name: result.pharmacistName,
      rejection_reason: result.reason
    };

    let query = client
      .from("prescriptions")
      .update(updateData)
      .eq("id", prescriptionId)
      .eq("status", "pending");

    const { data, error } = await query
      .select("id")
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      showAppToast("This prescription was already reviewed. The decision is locked.", "error");
      if (orderId) await openOrderDetails(orderId);
      else if (typeof loadPrescriptionReviews === "function") await loadPrescriptionReviews();
      return;
    }

    showAppToast(
      decision === "approved"
        ? "Prescription accepted successfully."
        : "Prescription rejected successfully."
    );

    if (orderId) {
      await openOrderDetails(orderId);
    } else if (typeof loadPrescriptionReviews === "function") {
      await loadPrescriptionReviews();
    }
  } catch (error) {
    console.error("Prescription review update error:", error);
    showAppToast("Could not save review: " + (error.message || "Please try again."), "error");
  }
}

window.openPrescriptionReviews = openPrescriptionReviews;
window.closePrescriptionReviews = closePrescriptionReviews;
window.loadPrescriptionReviews = loadPrescriptionReviews;
window.reviewPrescription = reviewPrescription;


// ArogyamMedi Support Chat global handlers
window.openCustomerSupport = openCustomerSupport;
window.openSupportInbox = openSupportInbox;
window.closeSupportChat = closeSupportChat;
window.sendSupportMessage = sendSupportMessage;
window.loadSupportInbox = loadSupportInbox;
