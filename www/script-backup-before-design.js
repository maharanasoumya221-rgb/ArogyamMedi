
let deliveryCharge = 40;
let cart = [];
let currentCategory = "All";

const medicines = [
  {id:1,name:"Paracetamol 500mg",category:"Tablet",price:25,icon:"💊"},
  {id:2,name:"Vitamin C",category:"Tablet",price:60,icon:"🍊"},
  {id:3,name:"Cough Syrup",category:"Syrup",price:85,icon:"🧴"},
  {id:4,name:"Health Supplement",category:"Health",price:120,icon:"❤️"},
  {id:5,name:"Calcium Tablet",category:"Tablet",price:75,icon:"💊"},
  {id:6,name:"Digestive Syrup",category:"Syrup",price:95,icon:"🧴"}
];

function displayMedicines() {
  const list = document.getElementById("medicineList");
  const searchBox = document.getElementById("searchInput");
  if (!list || !searchBox) return;

  const search = searchBox.value.toLowerCase();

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
    list.innerHTML += `
      <div class="medicine-card">
        <div class="medicine-icon">${m.icon}</div>
        <h3>${m.name}</h3>
        <p>${m.category}</p>
        <div class="price">₹${m.price}</div>
        <button class="add-btn" onclick="addToCart(${m.id})">
          Add to Cart
        </button>
      </div>`;
  });
}

function filterCategory(category) {
  currentCategory = category;
  displayMedicines();
}

function addToCart(id) {
  const medicine = medicines.find(m => m.id === id);
  const existing = cart.find(m => m.id === id);

  if (existing) existing.quantity++;
  else cart.push({...medicine, quantity:1});

  updateCartCount();
  alert(medicine.name + " Cart ରେ ଯୋଡ଼ା ହେଲା!");
}

function updateCartCount() {
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  const element = document.getElementById("cartCount");
  if (element) element.textContent = count;
}

function showCart() {
  if (!cart.length) {
    alert("ତୁମର Cart ଖାଲି ଅଛି।");
    return;
  }

  let message = "YOUR CART\n\n";
  let total = 0;

  cart.forEach(item => {
    const subtotal = item.price * item.quantity;
    total += subtotal;
    message += `${item.name} x ${item.quantity} = ₹${subtotal}\n`;
  });
  message += `\nSubtotal: ₹${total}\nDelivery Charge: ₹${deliveryCharge}\nGrand Total: ₹${total + deliveryCharge}\nPayment: Cash on Delivery`;
  alert(message);
}

function uploadPrescription() {
  const fileInput = document.getElementById("prescriptionFile");
  const message = document.getElementById("uploadMessage");

  if (!fileInput || !message) return;

  const file = fileInput.files[0];

  if (!file) {
    message.textContent = "ଦୟାକରି Prescription Image ବାଛନ୍ତୁ।";
    return;
  }

  if (!file.type.startsWith("image/")) {
    message.textContent = "କେବଳ Image File ବାଛନ୍ତୁ।";
    return;
  }

  message.textContent = "Image ବାଛା ହୋଇଛି।";
}

function contactSupport() {
  alert("WhatsApp Support Number ଯୋଡ଼ିବା ପରେ ଯୋଗାଯୋଗ କରିପାରିବେ।");
}

function showOrders() {
  alert("Order History ପାଇଁ Login ଓ Database ଯୋଡ଼ିବା ଆବଶ୍ୟକ।");
}

document.addEventListener("DOMContentLoaded", () => {
  const searchBox = document.getElementById("searchInput");
  if (searchBox) {
    searchBox.addEventListener("input", displayMedicines);
  }
  displayMedicines();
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
    redirectTo: "https://maharanasoumya221-rgb.github.io/ArogyamMedi/reset-password.html"
  });

  message.textContent = error
    ? error.message
    : "Password reset link sent. Please check your email.";
}


async function showApp() {
  document.getElementById("auth-section").style.display = "none";
  document.getElementById("appMain").style.display = "block";
  document.getElementById("appHeader").style.display = "flex";
  document.getElementById("appNav").style.display = "flex";

  const adminPanel = document.getElementById("adminPanel");
  adminPanel.style.display = "none";

  const { data: { user }, error: userError } = await supabaseClient.auth.getUser();

  if (userError || !user) return;

  const { data: admin, error } = await supabaseClient
    .from("admin_users")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!error && admin && ["owner", "admin"].includes(admin.role)) {
    adminPanel.style.display = "block";
  }
}

supabaseClient.auth.getSession().then(({ data }) => {
  if (data.session) showApp();
});
