/* =========================================================
   ContactHub - main.js
   Add / Update / Delete / Search / Favorites / Emergency
   Validation + LocalStorage + SweetAlert2
   ========================================================= */

const STORAGE_KEY = "contacthub_contacts";
const AVATAR_COLORS = [
  "#3b82f6",
  "#6366f1",
  "#ec4899",
  "#10b981",
  "#f97316",
  "#ef4444",
  "#eab308",
  "#14b8a6",
];

/* ---------- DOM Elements ---------- */
const rowData = document.getElementById("rowData");
const favoritesList = document.getElementById("favoritesList");
const emergencyList = document.getElementById("emergencyList");
const searchInput = document.getElementById("searchInput");

const totalContacts = document.getElementById("totalContacts");
const favoritesCount = document.getElementById("favoritesCount");
const emergencyCount = document.getElementById("emergencyCount");
const contactsCount = document.getElementById("contactsCount");

const modalEl = document.getElementById("addContactModal");
const modalTitle = document.getElementById("addContactModalLabel");
const addModal = bootstrap.Modal.getOrCreateInstance(modalEl);

const saveBtn = document.getElementById("saveContactBtn");
const updateBtn = document.getElementById("updateContactBtn");

const fullName = document.getElementById("fullName");
const phoneNumber = document.getElementById("phoneNumber");
const emailAddress = document.getElementById("emailAddress");
const addressInput = document.getElementById("address");
const groupInput = document.getElementById("group");
const notesInput = document.getElementById("notes");
const isFavorite = document.getElementById("isFavorite");
const isEmergency = document.getElementById("isEmergency");
const photoInput = document.getElementById("photoInput");
const photoPreview = document.querySelector(".contact-photo-preview");

/* ---------- State ---------- */
let contacts = loadContacts();
let editingId = null;
let currentPhoto = "";

/* =========================================================LocalStorage========================================================= */
function loadContacts() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveContacts() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(contacts));
  } catch {
    Swal.fire({
      icon: "error",
      title: "Storage Full",
      text: "Couldn't save data. Try using a smaller photo.",
    });
  }
}

/* =========================================================Helpers========================================================= */
function escapeHtml(str = "") {
  return String(str).replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c],
  );
}

function getInitials(name) {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] || "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

function groupLabel(group) {
  return group ? group.charAt(0).toUpperCase() + group.slice(1) : "";
}

function toast(icon, title) {
  Swal.fire({
    icon,
    title,
    timer: 1600,
    showConfirmButton: false,
    toast: true,
    position: "top-end",
  });
}

function compressImage(file, size = 200) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const min = Math.min(img.width, img.height);
        canvas.width = canvas.height = size;

        const sx = (img.width - min) / 2;
        const sy = (img.height - min) / 2;
        canvas
          .getContext("2d")
          .drawImage(img, sx, sy, min, min, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* =========================================================Validation========================================================= */
function validateForm() {
  const errors = [];
  const name = fullName.value.trim();
  const phone = phoneNumber.value.replace(/[\s-]/g, "");
  const email = emailAddress.value.trim();

  if (!/^[\p{L}][\p{L}\s.'-]{1,49}$/u.test(name)) {
    errors.push("Name must be 2-50 characters (letters only).");
  }

  if (!/^(?:\+20|0020|0)?1[0125]\d{8}$/.test(phone)) {
    errors.push("Enter a valid Egyptian phone number (e.g. 01012345678).");
  } else {
    const normalized = normalizePhone(phone);
    const duplicate = contacts.some(
      (c) => normalizePhone(c.phone) === normalized && c.id !== editingId,
    );
    if (duplicate) errors.push("This phone number already exists.");
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors.push("Email address is not valid.");
  }

  if (errors.length) {
    Swal.fire({
      icon: "error",
      title: "Invalid Data",
      html: errors.map((e) => `<div>• ${escapeHtml(e)}</div>`).join(""),
    });
    return false;
  }
  return true;
}

function normalizePhone(phone) {
  return phone
    .replace(/[\s-]/g, "")
    .replace(/^(\+20|0020)/, "0")
    .replace(/^1/, "01");
}

/* =========================================================Rendering========================================================= */
function renderAll() {
  const term = searchInput.value.trim().toLowerCase();
  const filtered = contacts.filter(
    (c) =>
      c.name.toLowerCase().includes(term) ||
      c.phone.includes(term) ||
      (c.email || "").toLowerCase().includes(term),
  );

  renderContacts(filtered);
  renderSidebar();
  updateStats();
}

function renderContacts(list) {
  if (!list.length) {
    rowData.innerHTML = `<p class="alert alert-danger text-center">No contacts found</p>`;
    return;
  }

  rowData.innerHTML = list
    .map((c) => {
      const avatarClasses = [
        "contact-avatar",
        c.isFavorite ? "favorite" : "",
        c.isEmergency ? "emergency" : "",
      ].join(" ");

      const avatarContent = c.photo
        ? `<img src="${c.photo}" alt="${escapeHtml(c.name)}" style="border-radius:12px" />`
        : escapeHtml(getInitials(c.name));

      return `
      <div class="col-md-6">
        <div class="contact-card">
          <div class="contact-header">
            <div class="${avatarClasses}" style="background:${c.color}">${avatarContent}</div>
            <div class="contact-info"><h4>${escapeHtml(c.name)}</h4></div>
          </div>

          <div class="contact-details">
            <div class="contact-detail phone">
              <i class="fas fa-phone"></i><span>${escapeHtml(c.phone)}</span>
            </div>
            ${
              c.email
                ? `
            <div class="contact-detail email">
              <i class="fas fa-envelope"></i><span>${escapeHtml(c.email)}</span>
            </div>`
                : ""
            }
            ${
              c.address
                ? `
            <div class="contact-detail address">
              <i class="fas fa-map-marker-alt"></i><span>${escapeHtml(c.address)}</span>
            </div>`
                : ""
            }
          </div>

          <div class="contact-tags">
            ${c.group ? `<span class="tag ${c.group}">${groupLabel(c.group)}</span>` : ""}
            ${c.isEmergency ? `<span class="tag emergency"><i class="fas fa-heartbeat"></i> Emergency</span>` : ""}
          </div>

          <div class="contact-actions">
            <a href="tel:${escapeHtml(c.phone)}" class="contact-action call text-decoration-none" title="Call">
              <i class="fas fa-phone"></i>
            </a>
            ${
              c.email
                ? `
            <a href="mailto:${escapeHtml(c.email)}" class="contact-action email text-decoration-none" title="Email">
              <i class="fas fa-envelope"></i>
            </a>`
                : ""
            }
            <button class="contact-action favorite ${c.isFavorite ? "active" : ""}" data-action="favorite" data-id="${c.id}" title="Favorite">
              <i class="${c.isFavorite ? "fas" : "far"} fa-star"></i>
            </button>
            <button class="contact-action emergency ${c.isEmergency ? "active" : ""}" data-action="emergency" data-id="${c.id}" title="Emergency">
              <i class="${c.isEmergency ? "fas" : "far"} fa-heart"></i>
            </button>
            <button class="contact-action" data-action="edit" data-id="${c.id}" title="Edit">
              <i class="fas fa-edit"></i>
            </button>
            <button class="contact-action delete" data-action="delete" data-id="${c.id}" title="Delete">
              <i class="fas fa-trash"></i>
            </button>
          </div>
        </div>
      </div>`;
    })
    .join("");
}

function sidebarCard(c, btnClass) {
  const avatar = c.photo
    ? `<img src="${c.photo}" alt="${escapeHtml(c.name)}" />`
    : escapeHtml(getInitials(c.name));

  return `
    <div class="sidebar-contact-card">
      <div class="sidebar-contact-avatar" style="background:${c.color}">${avatar}</div>
      <div class="sidebar-contact-info">
        <h5>${escapeHtml(c.name)}</h5>
        <p>${escapeHtml(c.phone)}</p>
      </div>
      <a href="tel:${escapeHtml(c.phone)}" class="sidebar-call-btn ${btnClass} text-decoration-none" title="Call">
        <i class="fas fa-phone"></i>
      </a>
    </div>`;
}

function renderSidebar() {
  const favs = contacts.filter((c) => c.isFavorite);
  const emergencies = contacts.filter((c) => c.isEmergency);

  favoritesList.innerHTML = favs.length
    ? favs.map((c) => sidebarCard(c, "favorites-call")).join("")
    : `<p class="empty-state">No favorites yet</p>`;

  emergencyList.innerHTML = emergencies.length
    ? emergencies.map((c) => sidebarCard(c, "emergency-call")).join("")
    : `<p class="empty-state">No emergency contacts</p>`;
}

function updateStats() {
  totalContacts.textContent = contacts.length;
  contactsCount.textContent = contacts.length;
  favoritesCount.textContent = contacts.filter((c) => c.isFavorite).length;
  emergencyCount.textContent = contacts.filter((c) => c.isEmergency).length;
}

/* =========================================================(Add / Edit)========================================================= */
function setPhotoPreview(photo) {
  photoPreview.innerHTML = photo
    ? `<img src="${photo}" alt="Preview" />`
    : `<i class="fas fa-user"></i>`;
}

function resetForm() {
  document.getElementById("contactForm").reset();
  editingId = null;
  currentPhoto = "";
  setPhotoPreview("");
  modalTitle.textContent = "Add New Contact";
  saveBtn.classList.remove("d-none");
  updateBtn.classList.add("d-none");
}

function openEditModal(id) {
  const c = contacts.find((x) => x.id === id);
  if (!c) return;

  editingId = id;
  currentPhoto = c.photo || "";

  fullName.value = c.name;
  phoneNumber.value = c.phone;
  emailAddress.value = c.email || "";
  addressInput.value = c.address || "";
  groupInput.value = c.group || "";
  notesInput.value = c.notes || "";
  isFavorite.checked = c.isFavorite;
  isEmergency.checked = c.isEmergency;
  setPhotoPreview(currentPhoto);

  modalTitle.textContent = "Edit Contact";
  saveBtn.classList.add("d-none");
  updateBtn.classList.remove("d-none");
  addModal.show();
}

function readForm() {
  return {
    name: fullName.value.trim().replace(/\s+/g, " "),
    phone: phoneNumber.value.replace(/[\s-]/g, ""),
    email: emailAddress.value.trim(),
    address: addressInput.value.trim(),
    group: groupInput.value,
    notes: notesInput.value.trim(),
    photo: currentPhoto,
    isFavorite: isFavorite.checked,
    isEmergency: isEmergency.checked,
  };
}

/* =========================================================CRUD========================================================= */
function addContact() {
  if (!validateForm()) return;

  const contact = {
    id: Date.now().toString(),
    color: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
    ...readForm(),
  };

  contacts.unshift(contact);
  saveContacts();
  renderAll();
  addModal.hide();

  Swal.fire({
    icon: "success",
    title: "Added!",
    text: `${contact.name} has been added successfully.`,
    timer: 1800,
    showConfirmButton: false,
  });
}

function updateContact() {
  if (!validateForm()) return;

  const index = contacts.findIndex((c) => c.id === editingId);
  if (index === -1) return;

  contacts[index] = { ...contacts[index], ...readForm() };
  saveContacts();
  renderAll();
  addModal.hide();

  Swal.fire({
    icon: "success",
    title: "Updated!",
    text: "Contact has been updated successfully.",
    timer: 1800,
    showConfirmButton: false,
  });
}

async function deleteContact(id) {
  const c = contacts.find((x) => x.id === id);
  if (!c) return;

  const result = await Swal.fire({
    icon: "warning",
    title: "Are you sure?",
    text: `Do you really want to delete ${c.name}? You can't undo this.`,
    showCancelButton: true,
    confirmButtonColor: "#ef4444",
    cancelButtonColor: "#718096",
    confirmButtonText: "Yes, delete it!",
  });

  if (!result.isConfirmed) return;

  contacts = contacts.filter((x) => x.id !== id);
  saveContacts();
  renderAll();

  Swal.fire({
    icon: "success",
    title: "Deleted!",
    text: "Contact has been deleted.",
    timer: 1500,
    showConfirmButton: false,
  });
}

function toggleFlag(id, flag) {
  const c = contacts.find((x) => x.id === id);
  if (!c) return;

  c[flag] = !c[flag];
  saveContacts();
  renderAll();

  const label = flag === "isFavorite" ? "favorites" : "emergency contacts";
  toast("success", c[flag] ? `Added to ${label}` : `Removed from ${label}`);
}

/* =========================================================Events========================================================= */
saveBtn.addEventListener("click", addContact);
updateBtn.addEventListener("click", updateContact);
searchInput.addEventListener("input", renderAll);

rowData.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;

  const { action, id } = btn.dataset;
  if (action === "edit") openEditModal(id);
  else if (action === "delete") deleteContact(id);
  else if (action === "favorite") toggleFlag(id, "isFavorite");
  else if (action === "emergency") toggleFlag(id, "isEmergency");
});

photoInput.addEventListener("change", async () => {
  const file = photoInput.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    Swal.fire({
      icon: "error",
      title: "Invalid file",
      text: "Please choose an image.",
    });
    photoInput.value = "";
    return;
  }

  try {
    currentPhoto = await compressImage(file);
    setPhotoPreview(currentPhoto);
  } catch {
    Swal.fire({
      icon: "error",
      title: "Oops...",
      text: "Couldn't read this image.",
    });
  }
});

modalEl.addEventListener("hidden.bs.modal", resetForm);

/* ---------- Init ---------- */
renderAll();
