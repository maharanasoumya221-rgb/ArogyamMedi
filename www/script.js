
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
}

function updateCheckoutTotal() {
  const subtotal = cart.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity, 0
  );

  const delivery =
    document.getElementById("deliveryType").value === "home_delivery"
      ? 40 : 0;

  document.getElementById("checkoutDelivery").textContent = "₹" + delivery;
  document.getElementById("checkoutGrandTotal").textContent =
    "₹" + (subtotal + delivery);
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
  const button = document.getElementById("confirmOrderBtn");

  if (!/^[6-9][0-9]{9}$/.test(mobile)) {
    alert("Enter a valid 10 digit mobile number.");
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
      p_items: items
    }
  );

  if (error) {
    alert("Order failed: " + error.message);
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

function uploadPrescription() {
  const fileInput = document.getElementById("prescriptionFile");
  const message = document.getElementById("uploadMessage");

  if (!fileInput || !message) return;

  const file = fileInput.files[0];

  if (!file) {
    message.textContent = "Please select a prescription image.";
    return;
  }

  if (!file.type.startsWith("image/")) {
    message.textContent = "Please select an image file only.";
    return;
  }

  message.textContent = "Image selected successfully.";
}

function contactSupport() {
  alert("WhatsApp support will be available soon.");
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

async function loginUser() {
  const email = document.getElementById("authEmail").value.trim();
  const password = document.getElementById("authPassword").value;
  const message = document.getElementById("authMessage");

  if (!email || !password) {
    message.textContent = "Please enter email and password.";
    return;
  }

  message.textContent = "Logging in...";

  const { data, error } = await supabaseClient.auth.signInWithPassword({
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

  message.textContent = "Creating account...";
  const { error } = await supabaseClient.auth.signUp({
    email,
    password,
    options: { data: { full_name: name } }
  });

  message.textContent = error
    ? error.message
    : "Account created. Please check your email to confirm.";
}

async function forgotPassword() {
  const email = document.getElementById("authEmail").value.trim();
  const message = document.getElementById("authMessage");

  if (!email) {
    message.textContent = "Please enter your email address first.";
    return;
  }

  const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
    redirectTo: "https://maharanasoumya221-rgb.github.io/ArogyamMedi/www/reset-password.html"
  });

  message.textContent = error
    ? error.message
    : "Password reset link sent. Please check your email.";
}


let currentRole = "customer";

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

  document.getElementById("auth-section").style.display = "none";
  document.getElementById("appHeader").style.display = "flex";

  document.getElementById("appMain").style.display =
    currentRole === "customer" ? "block" : "none";

  document.getElementById("staffDashboard").style.display =
    currentRole === "staff" ? "block" : "none";

  document.getElementById("ownerDashboard").style.display =
    currentRole === "owner" ? "block" : "none";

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
  const { data: { user } } = await supabaseClient.auth.getUser();

  if (!user) {
    alert("Please login first.");
    return;
  }

  const name = user.user_metadata?.full_name || "Customer";
  alert("My Account\n\nName: " + name + "\nEmail: " + user.email);
}

async function logoutUser() {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    alert(error.message);
    return;
  }

  document.getElementById("appMain").style.display = "none";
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
  document.getElementById("appMain").style.display = "block";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showNotifications() {
  alert("You have no new notifications.");
}
window.submitCustomerOrder = submitCustomerOrder;
