// Firebase Web App Configuration
// (Extracted from the Android configuration)
const firebaseConfig = {
  apiKey: "AIzaSyD3Tw_-rv275SCGtp-vYDw51LuHCFSfCGA",
  authDomain: "karetc-laundry.firebaseapp.com",
  projectId: "karetc-laundry",
  storageBucket: "karetc-laundry.firebasestorage.app",
  messagingSenderId: "912923339436",
  appId: "1:912923339436:web:d2e9ca85d03423be87b5a8" // Placeholder web app ID
};

let app, auth, db;
let currentUser = null;
let userRole = null; // 'student', 'staff', 'warden'
let studentData = null; // If role is student, store student document
let activeTab = '';
let selectedStudentForCollection = null;
let selectedOrderForReturn = null;
let qrCodeInstance = null;

// Garment counts for staff collection
const garmentCounts = {
  shirts: 0,
  pants: 0,
  bedsheets: 0,
  others: 0
};

// Initialize Firebase once CDNs have loaded
document.addEventListener("DOMContentLoaded", () => {
  showLoader();
  try {
    firebase.initializeApp(firebaseConfig);
    auth = firebase.auth();
    db = firebase.firestore();
    console.log("Firebase Initialized!");
    setupAuthListener();
  } catch (error) {
    console.error("Firebase init failed:", error);
    alert("Firebase initialization failed. Please check your internet connection.");
    hideLoader();
  }

  // Setup DOM Event Listeners
  setupDOMListeners();
});

// Show/Hide Loading Overlay
function showLoader() {
  document.getElementById("loader").style.display = "flex";
  document.getElementById("loader").style.opacity = "1";
}

function hideLoader() {
  const loader = document.getElementById("loader");
  loader.style.opacity = "0";
  setTimeout(() => {
    loader.style.display = "none";
  }, 300);
}

// Setup Firebase Authentication listener
function setupAuthListener() {
  auth.onAuthStateChanged(async (user) => {
    currentUser = user;
    if (user) {
      console.log("User logged in:", user.email);
      await fetchUserProfile(user);
    } else {
      console.log("User logged out");
      showAuthView();
    }
  });
}

// Fetch user role and profile details on Login
async function fetchUserProfile(user) {
  showLoader();
  try {
    // 1. Check if user is a student in the Firestore 'students' collection
    const studentQuery = await db.collection("students")
      .where("authUid", "==", user.uid)
      .limit(1)
      .get();

    if (!studentQuery.empty) {
      studentData = studentQuery.docs[0].data();
      userRole = 'student';
      console.log("Resolved student role");
    } else {
      // 2. Check if email is warden@laundry.com or similar
      const email = user.email.toLowerCase();
      if (email === "warden@laundry.com" || email.includes("warden")) {
        userRole = 'warden';
        console.log("Resolved warden role");
      } else {
        userRole = 'staff';
        console.log("Resolved staff role");
      }
      studentData = null;
    }

    // Set Profile UI Information
    document.getElementById("profile-name").innerText = userRole === 'student' ? studentData.name : (userRole === 'warden' ? 'Hostel Warden' : 'Laundry Staff');
    document.getElementById("profile-role").innerText = userRole.toUpperCase();
    document.getElementById("profile-avatar").innerText = userRole === 'student' ? studentData.name[0].toUpperCase() : (userRole === 'warden' ? 'W' : 'S');

    showDashboardView();
  } catch (error) {
    console.error("Error fetching user profile:", error);
    auth.signOut();
  } finally {
    hideLoader();
  }
}

// Show Login / Registration View
function showAuthView() {
  document.getElementById("auth-view").style.display = "flex";
  document.getElementById("dashboard-view").style.display = "none";
  
  // Reset forms
  document.getElementById("login-form").reset();
  document.getElementById("register-form").reset();
  showLoginForm();
  hideLoader();
}

function showLoginForm() {
  document.getElementById("login-form").style.display = "block";
  document.getElementById("register-form").style.display = "none";
  document.getElementById("auth-subtitle-text").innerText = "Laundry Management System";
}

function showRegisterForm() {
  document.getElementById("login-form").style.display = "none";
  document.getElementById("register-form").style.display = "block";
  document.getElementById("auth-subtitle-text").innerText = "Student Self Registration";
}

// Show Dashboard View
function showDashboardView() {
  document.getElementById("auth-view").style.display = "none";
  document.getElementById("dashboard-view").style.display = "flex";

  // Hide all menus
  document.getElementById("menu-warden").style.display = "none";
  document.getElementById("menu-staff").style.display = "none";
  document.getElementById("menu-student").style.display = "none";

  // Disable/hide all tab contents
  document.querySelectorAll(".tab-content").forEach(el => el.style.display = "none");

  // Show correct menu and set default active tab based on role
  if (userRole === 'warden') {
    document.getElementById("menu-warden").style.display = "flex";
    switchTab('warden-approvals');
    setupWardenListeners();
  } else if (userRole === 'staff') {
    document.getElementById("menu-staff").style.display = "flex";
    switchTab('staff-dashboard');
    setupStaffListeners();
  } else if (userRole === 'student') {
    document.getElementById("menu-student").style.display = "flex";
    switchTab('student-card');
    setupStudentListeners();
  }
}

// Sidebar Navigation Tab Switcher
function switchTab(tabName) {
  activeTab = tabName;

  // Update active sidebar selection
  document.querySelectorAll(".menu-item").forEach(el => {
    if (el.getAttribute("data-tab") === tabName) {
      el.classList.add("active");
    } else {
      el.classList.remove("active");
    }
  });

  // Show the correct tab content container
  document.querySelectorAll(".tab-content").forEach(el => {
    if (el.id === `tab-${tabName}`) {
      el.style.display = "block";
    } else {
      el.style.display = "none";
    }
  });

  // Update Topbar Title
  let pageTitle = 'Dashboard';
  switch (tabName) {
    case 'warden-approvals': pageTitle = 'Pending Approvals ⏳'; break;
    case 'warden-students': pageTitle = 'Registered Students 🎓'; break;
    case 'warden-orders': pageTitle = 'Laundry Orders 🧺'; break;
    case 'staff-dashboard': pageTitle = 'Staff Dashboard 📊'; break;
    case 'staff-collection': pageTitle = 'New Collection 🧺'; break;
    case 'staff-return': pageTitle = 'Return Clothes 📦'; break;
    case 'staff-history': pageTitle = 'Operations Log 📜'; break;
    case 'student-card': pageTitle = 'Laundry Card 🪪'; break;
    case 'student-orders': pageTitle = 'My Orders 👕'; break;
  }
  document.getElementById("page-title-text").innerText = pageTitle;
}

// Format Firestore Timestamps nicely
function formatTimestamp(timestamp) {
  if (!timestamp) return '-';
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
  });
}

// Format items mapping into readable string
function formatItems(itemsList) {
  if (!itemsList || itemsList.length === 0) return 'No items';
  return itemsList.map(item => `${item.itemName} (x${item.quantity})`).join(', ');
}

// Set up UI Event Handlers
function setupDOMListeners() {
  // Navigation Links Toggle
  document.getElementById("go-to-register").onclick = (e) => {
    e.preventDefault();
    showRegisterForm();
  };
  document.getElementById("go-to-login").onclick = (e) => {
    e.preventDefault();
    showLoginForm();
  };

  // Login handler
  document.getElementById("login-form").onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    
    showLoader();
    try {
      await auth.signInWithEmailAndPassword(email, password);
    } catch (error) {
      console.error("Login failed:", error);
      alert(error.message || "Login failed");
      hideLoader();
    }
  };

  // Register Student handler
  document.getElementById("register-form").onsubmit = async (e) => {
    e.preventDefault();
    const name = document.getElementById("reg-name").value.trim();
    const hostelId = document.getElementById("reg-hostelid").value.trim().toUpperCase();
    const hostelName = document.getElementById("reg-hostelname").value.trim();
    const room = document.getElementById("reg-room").value.trim();
    const whatsapp = document.getElementById("reg-whatsapp").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const password = document.getElementById("reg-password").value;

    if (password.length < 6) {
      alert("Password must be at least 6 characters long.");
      return;
    }

    showLoader();
    try {
      // 1. Create auth user
      const credential = await auth.createUserWithEmailAndPassword(email, password);
      const uid = credential.user.uid;

      // 2. Create student record in Firestore
      await db.collection("students").doc(hostelId).set({
        hostelId: hostelId,
        name: name,
        hostelName: hostelName,
        roomNumber: room,
        whatsappNumber: whatsapp,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        authUid: uid,
        role: "student",
        isApproved: false // Default is false (requires warden approval)
      });

      alert("Registration Successful! Please ask your hostel warden to approve your account.");
    } catch (error) {
      console.error("Registration failed:", error);
      alert(error.message || "Registration failed");
      hideLoader();
    }
  };

  // Logout handler
  document.getElementById("btn-logout").onclick = () => {
    showLoader();
    auth.signOut().then(() => {
      currentUser = null;
      userRole = null;
      studentData = null;
      selectedStudentForCollection = null;
      selectedOrderForReturn = null;
      if (qrCodeInstance) {
        document.getElementById("qrcode").innerHTML = "";
        qrCodeInstance = null;
      }
    });
  };

  // Sidebar Tabs clicking event redirection
  document.querySelectorAll(".sidebar").forEach(sidebar => {
    sidebar.onclick = (e) => {
      const menuItem = e.target.closest(".menu-item");
      if (menuItem) {
        const tab = menuItem.getAttribute("data-tab");
        switchTab(tab);
      }
    };
  });
}


/* ================= WARDEN PORTAL CODE ================= */

let wardenApprovalsUnsubscribe = null;
let wardenStudentsUnsubscribe = null;
let wardenOrdersUnsubscribe = null;

let pendingApprovalsList = [];
let allStudentsList = [];

// Helper to update hostel options in the dropdowns dynamically
function updateWardenHostelDropdowns(students, selectId) {
  const select = document.getElementById(selectId);
  if (!select) return;

  const currentSelection = select.value;
  
  const hostels = new Set();
  students.forEach(student => {
    if (student.hostelName) {
      hostels.add(student.hostelName.trim());
    }
  });

  select.innerHTML = '<option value="">All Hostels</option>';
  const sortedHostels = Array.from(hostels).sort();
  sortedHostels.forEach(hostel => {
    const option = document.createElement("option");
    option.value = hostel;
    option.innerText = hostel;
    select.appendChild(option);
  });

  // Restore selection if still present
  if (hostels.has(currentSelection)) {
    select.value = currentSelection;
  }
}

function setupWardenListeners() {
  cleanupWardenSubscriptions();

  // Reset dropdown filters
  const approvalsDropdown = document.getElementById("filter-warden-approvals-hostel");
  const studentsDropdown = document.getElementById("filter-warden-students-hostel");
  if (approvalsDropdown) approvalsDropdown.value = "";
  if (studentsDropdown) studentsDropdown.value = "";

  // 1. Listen for Pending Approvals (isApproved == false)
  wardenApprovalsUnsubscribe = db.collection("students")
    .where("isApproved", "==", false)
    .onSnapshot((snapshot) => {
      pendingApprovalsList = [];
      snapshot.forEach(doc => {
        pendingApprovalsList.push(doc.data());
      });

      // Update dropdown options
      updateWardenHostelDropdowns(pendingApprovalsList, "filter-warden-approvals-hostel");
      renderWardenApprovals();
    }, error => console.error("Warden approvals listen failed:", error));

  // Dropdown change listener
  if (approvalsDropdown) {
    approvalsDropdown.onchange = () => {
      renderWardenApprovals();
    };
  }

  // 2. Listen for All Students
  wardenStudentsUnsubscribe = db.collection("students")
    .orderBy("hostelId", "asc")
    .onSnapshot((snapshot) => {
      allStudentsList = [];
      snapshot.forEach(doc => {
        allStudentsList.push(doc.data());
      });

      updateWardenHostelDropdowns(allStudentsList, "filter-warden-students-hostel");
      renderWardenStudents();
    }, error => console.error("Warden students listen failed:", error));

  // Dropdown and Search listeners
  if (studentsDropdown) {
    studentsDropdown.onchange = () => {
      renderWardenStudents();
    };
  }
  document.getElementById("search-warden-students").oninput = () => {
    renderWardenStudents();
  };

  // Clear All Students button action
  const clearAllBtn = document.getElementById("btn-warden-clear-all-students");
  if (clearAllBtn) {
    clearAllBtn.onclick = async () => {
      const confirmText = prompt("CRITICAL WARNING:\nYou are about to permanently delete ALL registered student records from the database.\n\nTo confirm this action, please type DELETE below:");
      if (confirmText !== "DELETE") {
        alert("Action canceled.");
        return;
      }

      showLoader();
      try {
        const snapshot = await db.collection("students").get();
        const batch = db.batch();
        snapshot.forEach(doc => {
          batch.delete(doc.ref);
        });
        await batch.commit();
        alert("All student registrations have been wiped successfully!");
      } catch (error) {
        console.error("Clear all students failed:", error);
        alert("Failed to delete all students: " + error.message);
      } finally {
        hideLoader();
      }
    };
  }
}

function renderWardenApprovals() {
  const approvalsList = document.getElementById("warden-approvals-list");
  approvalsList.innerHTML = "";

  const selectedHostel = document.getElementById("filter-warden-approvals-hostel").value;

  // Filter list by selected hostel
  const filtered = pendingApprovalsList.filter(student => {
    if (selectedHostel === "") return true;
    return student.hostelName && student.hostelName.trim() === selectedHostel;
  });

  if (filtered.length === 0) {
    approvalsList.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-light); padding: 24px;">No pending registration requests matching filter 🥳</td></tr>`;
    return;
  }

  filtered.forEach(student => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>
        <strong>${student.name}</strong><br>
        <span style="font-size: 12px; color: var(--text-light);">${student.authUid ? 'Auth User' : 'Manual entry'}</span>
      </td>
      <td>
        <strong>${student.hostelId}</strong><br>
        <span style="font-size: 12px; color: var(--text-light);">${student.hostelName} • Room ${student.roomNumber}</span>
      </td>
      <td>${formatTimestamp(student.createdAt)}</td>
      <td style="text-align: right;">
        <button class="btn btn-success" style="padding: 6px 12px; font-size: 12px; margin-right: 8px;" onclick="approveStudent('${student.hostelId}')">Approve</button>
        <button class="btn btn-danger" style="padding: 6px 12px; font-size: 12px;" onclick="rejectStudent('${student.hostelId}')">Reject</button>
      </td>
    `;
    approvalsList.appendChild(tr);
  });
}

function renderWardenStudents() {
  const studentsList = document.getElementById("warden-students-list");
  studentsList.innerHTML = "";

  const searchText = document.getElementById("search-warden-students").value.toLowerCase().trim();
  const selectedHostel = document.getElementById("filter-warden-students-hostel").value;

  // Filter list
  const filtered = allStudentsList.filter(student => {
    // 1. Text filter
    if (searchText !== "") {
      const matchName = student.name.toLowerCase().includes(searchText);
      const matchID = student.hostelId.toLowerCase().includes(searchText);
      if (!matchName && !matchID) return false;
    }
    // 2. Hostel filter
    if (selectedHostel !== "") {
      if (!student.hostelName || student.hostelName.trim() !== selectedHostel) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    studentsList.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-light); padding: 24px;">No students match filter</td></tr>`;
    return;
  }

  filtered.forEach(student => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>
        <strong>${student.name}</strong><br>
        <span style="font-size: 12px; color: var(--text-light);">${student.whatsappNumber}</span>
      </td>
      <td>
        <strong>${student.hostelId}</strong><br>
        <span style="font-size: 12px; color: var(--text-light);">${student.hostelName} • Room ${student.roomNumber}</span>
      </td>
      <td>${formatTimestamp(student.createdAt)}</td>
      <td>
        ${student.isApproved 
          ? `<span class="badge badge-approved">Approved Hosteller</span>` 
          : `<span class="badge badge-pending">Pending Approval</span>`}
      </td>
      <td style="text-align: right;">
        <button class="btn btn-danger" style="padding: 6px 12px; font-size: 12px;" onclick="deleteStudent('${student.hostelId}')">Delete</button>
      </td>
    `;
    studentsList.appendChild(tr);
  });
}

// Action: Delete student permanently
async function deleteStudent(hostelId) {
  const confirmAction = confirm(`WARNING:\nAre you sure you want to permanently delete student registration for "${hostelId}"?\n\nThis will remove their profile and they will no longer be able to log in.`);
  if (!confirmAction) return;

  showLoader();
  try {
    await db.collection("students").doc(hostelId).delete();
    alert(`Student "${hostelId}" deleted successfully.`);
  } catch (error) {
    console.error("Delete student failed:", error);
    alert("Deletion failed: " + error.message);
  } finally {
    hideLoader();
  }
}

// Action: Approve Student
async function approveStudent(hostelId) {
  showLoader();
  try {
    await db.collection("students").doc(hostelId).update({
      isApproved: true
    });
    alert(`Hostel ID ${hostelId} approved successfully!`);
  } catch (error) {
    console.error("Approve failed:", error);
    alert("Approval failed: " + error.message);
  } finally {
    hideLoader();
  }
}

// Action: Reject (Delete registration request so they can try again)
async function rejectStudent(hostelId) {
  if (!confirm(`Are you sure you want to REJECT and DELETE student registration request for ${hostelId}?`)) return;
  showLoader();
  try {
    await db.collection("students").doc(hostelId).delete();
    alert(`Registration request for ${hostelId} rejected and removed.`);
  } catch (error) {
    console.error("Reject failed:", error);
    alert("Rejection failed: " + error.message);
  } finally {
    hideLoader();
  }
}

function cleanupWardenSubscriptions() {
  if (wardenApprovalsUnsubscribe) { wardenApprovalsUnsubscribe(); wardenApprovalsUnsubscribe = null; }
  if (wardenStudentsUnsubscribe) { wardenStudentsUnsubscribe(); wardenStudentsUnsubscribe = null; }
  if (wardenOrdersUnsubscribe) { wardenOrdersUnsubscribe(); wardenOrdersUnsubscribe = null; }
}


/* ================= STUDENT PORTAL CODE ================= */

let studentOrdersUnsubscribe = null;
let studentSelfUnsubscribe = null;

function setupStudentListeners() {
  if (studentOrdersUnsubscribe) { studentOrdersUnsubscribe(); studentOrdersUnsubscribe = null; }
  if (studentSelfUnsubscribe) { studentSelfUnsubscribe(); studentSelfUnsubscribe = null; }

  const hostelId = studentData.hostelId;

  // Listen to self student document to react to Warden Approval in real-time!
  studentSelfUnsubscribe = db.collection("students").doc(hostelId)
    .onSnapshot((doc) => {
      if (doc.exists) {
        studentData = doc.data();
        renderStudentQRCard();
      }
    });

  // Listen to My Orders
  studentOrdersUnsubscribe = db.collection("orders")
    .where("studentHostelId", "==", hostelId)
    .onSnapshot((snapshot) => {
      const ordersList = document.getElementById("student-orders-list");
      ordersList.innerHTML = "";

      // Sort in-memory descending
      const orders = [];
      snapshot.forEach(doc => orders.push(doc.data()));
      orders.sort((a, b) => {
        const timeA = a.collectedAt?.toDate ? a.collectedAt.toDate() : new Date(a.collectedAt);
        const timeB = b.collectedAt?.toDate ? b.collectedAt.toDate() : new Date(b.collectedAt);
        return timeB - timeA;
      });

      if (orders.length === 0) {
        ordersList.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-light); padding: 24px;">No laundry orders found</td></tr>`;
        return;
      }

      orders.forEach(order => {
        const tr = document.createElement("tr");

        let statusBadge = '';
        if (order.status === 'collected') {
          statusBadge = `<span class="badge badge-collected">Laundry In Progress</span>`;
        } else if (order.status === 'taken') {
          statusBadge = `<span class="badge badge-approved">Completed</span>`;
        }

        tr.innerHTML = `
          <td><strong>${order.tokenNumber}</strong></td>
          <td>${order.totalItems} items (${formatItems(order.items)})</td>
          <td>${statusBadge}</td>
          <td>
            <strong>Collected:</strong> ${formatTimestamp(order.collectedAt)}<br>
            ${order.takenAt ? `<strong>Returned:</strong> ${formatTimestamp(order.takenAt)}` : ''}
          </td>
        `;
        ordersList.appendChild(tr);
      });
    });
}

function renderStudentQRCard() {
  document.getElementById("student-card-name").innerText = studentData.name;
  document.getElementById("student-card-id").innerText = `Hostel ID: ${studentData.hostelId}`;
  document.getElementById("student-card-hostel").innerText = `${studentData.hostelName} • Room ${studentData.roomNumber}`;

  const statusBanner = document.getElementById("student-status-banner-el");
  const qrPlaceholder = document.getElementById("qr-pending-placeholder");
  const qrcodeContainer = document.getElementById("qrcode");

  // Reset QR container
  qrcodeContainer.innerHTML = "";
  if (qrCodeInstance) {
    qrCodeInstance = null;
  }

  // Calculate registration expiry (June 30th)
  const now = new Date();
  const createdDate = studentData.createdAt?.toDate ? studentData.createdAt.toDate() : new Date(studentData.createdAt || now);
  const june30ThisYear = new Date(createdDate.getFullYear(), 5, 30, 23, 59, 59);
  let expiryYear = createdDate.getFullYear();
  if (createdDate > june30ThisYear) {
    expiryYear = createdDate.getFullYear() + 1;
  }
  const expiryDate = new Date(expiryYear, 5, 30, 23, 59, 59);
  const isExpired = now > expiryDate;

  if (isExpired) {
    statusBanner.style.display = "block";
    statusBanner.className = "student-status-banner badge-rejected";
    statusBanner.innerText = "Registration Expired! (Valid only until 30 June)";
    qrPlaceholder.style.display = "flex";
    qrPlaceholder.className = "qr-placeholder qr-pending-approval";
    qrPlaceholder.innerHTML = `<i class="fa-solid fa-lock" style="font-size: 48px; color: var(--error-red); margin-bottom: 16px;"></i><strong>Registration Expired</strong><span style="font-size: 11px; margin-top: 8px;">Valid only until 30 June every year</span>`;
    qrcodeContainer.style.display = "none";
    return;
  }

  if (!studentData.isApproved) {
    // Hidden QR
    statusBanner.style.display = "block";
    statusBanner.className = "student-status-banner badge-pending";
    statusBanner.innerText = "Warden Approval Pending";
    qrPlaceholder.style.display = "flex";
    qrcodeContainer.style.display = "none";
  } else {
    // Show active QR
    statusBanner.style.display = "block";
    statusBanner.className = "student-status-banner badge-approved";
    statusBanner.innerText = "Approved Hosteller";
    qrPlaceholder.style.display = "none";
    qrcodeContainer.style.display = "block";

    // Render new QR Code (Hostel ID in Black)
    try {
      qrCodeInstance = new QRCode(qrcodeContainer, {
        text: studentData.hostelId,
        width: 200,
        height: 200,
        colorDark: "#000000",
        colorLight: "#ffffff",
        correctLevel: QRCode.CorrectLevel.H
      });
    } catch (e) {
      console.error("QR render error:", e);
    }
  }
}


/* ================= STAFF PORTAL CODE ================= */

let staffStatsUnsubscribes = [];
let staffHistoryUnsubscribe = null;

function setupStaffListeners() {
  // Clear counts
  resetCollectionForm();

  // Clear previous subscriptions
  cleanupStaffSubscriptions();

  // 1. Real-time count streams
  const today = new Date();
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

  // Stats Stream 1: Collected Today
  const unsubCollected = db.collection("orders")
    .where("collectedAt", ">=", firebase.firestore.Timestamp.fromDate(startOfDay))
    .where("collectedAt", "<", firebase.firestore.Timestamp.fromDate(endOfDay))
    .onSnapshot(snapshot => {
      document.getElementById("staff-stat-collected").innerText = snapshot.size;
    });
  staffStatsUnsubscribes.push(unsubCollected);

  // Stats Stream 2: Returned Today
  const unsubReturned = db.collection("orders")
    .where("takenAt", ">=", firebase.firestore.Timestamp.fromDate(startOfDay))
    .where("takenAt", "<", firebase.firestore.Timestamp.fromDate(endOfDay))
    .onSnapshot(snapshot => {
      document.getElementById("staff-stat-returned").innerText = snapshot.size;
    });
  staffStatsUnsubscribes.push(unsubReturned);

  // Stats Stream 3: Pending Return
  const unsubPending = db.collection("orders")
    .where("status", "==", "collected")
    .onSnapshot(snapshot => {
      document.getElementById("staff-stat-pending").innerText = snapshot.size;
    });
  staffStatsUnsubscribes.push(unsubPending);

  // 2. Real-time Operations Log
  staffHistoryUnsubscribe = db.collection("orders")
    .orderBy("collectedAt", "desc")
    .onSnapshot(snapshot => {
      const historyList = document.getElementById("staff-history-list");
      historyList.innerHTML = "";

      if (snapshot.empty) {
        historyList.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-light); padding: 24px;">No log activity</td></tr>`;
        return;
      }

      snapshot.forEach(doc => {
        const order = doc.data();
        const tr = document.createElement("tr");

        let statusBadge = '';
        if (order.status === 'collected') {
          statusBadge = `<span class="badge badge-collected">Laundry In Progress</span>`;
        } else if (order.status === 'taken') {
          statusBadge = `<span class="badge badge-approved">Completed</span>`;
        }

        tr.innerHTML = `
          <td><strong>${order.tokenNumber}</strong></td>
          <td>
            <strong>${order.studentName}</strong> (${order.studentHostelId})
          </td>
          <td>${order.totalItems}</td>
          <td>${statusBadge}</td>
          <td>
            <strong>Col:</strong> ${formatTimestamp(order.collectedAt)}<br>
            ${order.takenAt ? `<strong>Ret:</strong> ${formatTimestamp(order.takenAt)}` : ''}
          </td>
        `;
        historyList.appendChild(tr);
      });
    });

  // DOM actions for Staff
  
  // Search Student for Collection
  document.getElementById("btn-staff-search-student").onclick = async () => {
    const hostelId = document.getElementById("staff-search-student-id").value.trim().toUpperCase();
    if (hostelId === "") return;

    showLoader();
    try {
      const doc = await db.collection("students").doc(hostelId).get();
      if (!doc.exists) {
        alert(`Student with ID "${hostelId}" not found ❌`);
        resetCollectionForm();
        return;
      }

      const student = doc.data();
      
      // Enforce Warden Approval Check!
      if (!student.isApproved) {
        alert("Student registration is pending warden approval ❌");
        resetCollectionForm();
        return;
      }

      // Check Registration Active (June 30th)
      const now = new Date();
      const createdDate = student.createdAt?.toDate ? student.createdAt.toDate() : new Date(student.createdAt || now);
      const june30ThisYear = new Date(createdDate.getFullYear(), 5, 30, 23, 59, 59);
      let expiryYear = createdDate.getFullYear();
      if (createdDate > june30ThisYear) {
        expiryYear = createdDate.getFullYear() + 1;
      }
      const expiryDate = new Date(expiryYear, 5, 30, 23, 59, 59);
      if (now > expiryDate) {
        alert("Student registration is expired! (Valid only until 30 June every year) ❌");
        resetCollectionForm();
        return;
      }

      // Selected approved student
      selectedStudentForCollection = student;
      
      // Update UI
      document.getElementById("staff-search-student-name").innerText = student.name;
      document.getElementById("staff-search-student-info").innerText = `${student.hostelName} • Room ${student.roomNumber}`;
      document.getElementById("staff-student-details-card").style.display = "block";
      document.getElementById("staff-collection-items-area").style.display = "block";

    } catch (e) {
      console.error(e);
      alert("Error searching student: " + e.message);
    } finally {
      hideLoader();
    }
  };

  // Submit Collection
  document.getElementById("btn-staff-submit-collection").onclick = async () => {
    if (!selectedStudentForCollection) return;
    
    const token = document.getElementById("staff-collection-token").value.trim();
    const notes = document.getElementById("staff-collection-notes").value.trim();

    if (token === "") {
      alert("Please enter a Token Number.");
      return;
    }

    const totalItems = garmentCounts.shirts + garmentCounts.pants + garmentCounts.bedsheets + garmentCounts.others;
    if (totalItems === 0) {
      alert("Please select at least 1 garment to submit.");
      return;
    }

    const items = [];
    if (garmentCounts.shirts > 0) items.push({ itemId: "shirts", itemName: "Shirts 👕", quantity: garmentCounts.shirts });
    if (garmentCounts.pants > 0) items.push({ itemId: "pants", itemName: "Pants 👖", quantity: garmentCounts.pants });
    if (garmentCounts.bedsheets > 0) items.push({ itemId: "bedsheets", itemName: "Bedsheets 🛏️", quantity: garmentCounts.bedsheets });
    if (garmentCounts.others > 0) items.push({ itemId: "others", itemName: "Others 🧺", quantity: garmentCounts.others });

    showLoader();
    try {
      // Create new order record
      const orderRef = db.collection("orders").doc();
      await orderRef.set({
        tokenNumber: token,
        studentHostelId: selectedStudentForCollection.hostelId,
        studentName: selectedStudentForCollection.name,
        hostelName: selectedStudentForCollection.hostelName,
        roomNumber: selectedStudentForCollection.roomNumber,
        whatsappNumber: selectedStudentForCollection.whatsappNumber,
        items: items,
        totalItems: totalItems,
        status: "collected",
        collectedAt: firebase.firestore.FieldValue.serverTimestamp(),
        takenAt: null,
        notes: notes,
        staffId: currentUser.uid
      });

      alert("Collection Registered Successfully! 🧺");
      resetCollectionForm();
      switchTab('staff-dashboard');
    } catch (e) {
      console.error(e);
      alert("Failed to submit collection: " + e.message);
    } finally {
      hideLoader();
    }
  };

  // Search Student for Return
  document.getElementById("btn-staff-search-return").onclick = async () => {
    const hostelId = document.getElementById("staff-return-student-id").value.trim().toUpperCase();
    if (hostelId === "") return;

    showLoader();
    try {
      // Get the active (collected) order for the student
      const snapshot = await db.collection("orders")
        .where("studentHostelId", "==", hostelId)
        .where("status", "==", "collected")
        .limit(1)
        .get();

      document.getElementById("staff-return-order-card").style.display = "none";
      document.getElementById("staff-return-notfound").style.display = "none";

      if (snapshot.empty) {
        document.getElementById("staff-return-notfound-text").innerText = `No active laundry collections found for student "${hostelId}"`;
        document.getElementById("staff-return-notfound").style.display = "block";
        selectedOrderForReturn = null;
        return;
      }

      const orderDoc = snapshot.docs[0];
      selectedOrderForReturn = { id: orderDoc.id, ...orderDoc.data() };

      // Update Return UI
      document.getElementById("staff-return-name").innerText = selectedOrderForReturn.studentName;
      document.getElementById("staff-return-hostel").innerText = `${selectedOrderForReturn.hostelName} • Room ${selectedOrderForReturn.roomNumber}`;
      document.getElementById("staff-return-token-val").innerText = selectedOrderForReturn.tokenNumber;
      document.getElementById("staff-return-notes").innerText = `Notes: ${selectedOrderForReturn.notes || 'None'}`;

      const itemsListUl = document.getElementById("staff-return-items-list");
      itemsListUl.innerHTML = "";
      selectedOrderForReturn.items.forEach(item => {
        const li = document.createElement("li");
        li.innerHTML = `${item.itemName}: <strong>x${item.quantity}</strong>`;
        itemsListUl.appendChild(li);
      });

      document.getElementById("staff-return-order-card").style.display = "block";

    } catch (e) {
      console.error(e);
      alert("Return lookup failed: " + e.message);
    } finally {
      hideLoader();
    }
  };

  // Submit Return Action
  document.getElementById("btn-staff-submit-return").onclick = async () => {
    if (!selectedOrderForReturn) return;

    showLoader();
    try {
      await db.collection("orders").doc(selectedOrderForReturn.id).update({
        status: "taken",
        takenAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      alert("Garments marked as returned successfully! 📦");
      document.getElementById("staff-return-order-card").style.display = "none";
      document.getElementById("staff-return-student-id").value = "";
      selectedOrderForReturn = null;
      switchTab('staff-dashboard');
    } catch (e) {
      console.error(e);
      alert("Failed to return: " + e.message);
    } finally {
      hideLoader();
    }
  };

  // Clear log history (Wipe database collection)
  document.getElementById("btn-staff-clear-history").onclick = async () => {
    if (!confirm("Are you sure you want to delete all order history? This action is permanent and cannot be undone.")) return;

    showLoader();
    try {
      const snapshot = await db.collection("orders").get();
      const batch = db.batch();
      snapshot.forEach(doc => {
        batch.delete(doc.ref);
      });
      await batch.commit();
      alert("History log purged successfully! 🧹");
    } catch (e) {
      console.error(e);
      alert("Purge failed: " + e.message);
    } finally {
      hideLoader();
    }
  };
}

// Increment counter for garment items
function incrementCount(item) {
  garmentCounts[item]++;
  document.getElementById(`count-${item}`).innerText = garmentCounts[item];
}

function decrementCount(item) {
  if (garmentCounts[item] > 0) {
    garmentCounts[item]--;
    document.getElementById(`count-${item}`).innerText = garmentCounts[item];
  }
}

// Reset New Collection form variables and UI
function resetCollectionForm() {
  selectedStudentForCollection = null;
  document.getElementById("staff-search-student-id").value = "";
  document.getElementById("staff-collection-token").value = "";
  document.getElementById("staff-collection-notes").value = "";
  
  garmentCounts.shirts = 0;
  garmentCounts.pants = 0;
  garmentCounts.bedsheets = 0;
  garmentCounts.others = 0;
  
  document.getElementById("count-shirts").innerText = "0";
  document.getElementById("count-pants").innerText = "0";
  document.getElementById("count-bedsheets").innerText = "0";
  document.getElementById("count-others").innerText = "0";

  document.getElementById("staff-student-details-card").style.display = "none";
  document.getElementById("staff-collection-items-area").style.display = "none";
}

function cleanupStaffSubscriptions() {
  staffStatsUnsubscribes.forEach(unsub => unsub());
  staffStatsUnsubscribes = [];
  if (staffHistoryUnsubscribe) { staffHistoryUnsubscribe(); staffHistoryUnsubscribe = null; }
}

// Bind functions to window object for global HTML access
window.approveStudent = approveStudent;
window.rejectStudent = rejectStudent;
window.deleteStudent = deleteStudent;
window.switchTab = switchTab;
window.incrementCount = incrementCount;
window.decrementCount = decrementCount;
