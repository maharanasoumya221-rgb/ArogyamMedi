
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

