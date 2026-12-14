// Dynamic API URL: Works both locally and on Render!
const API_BASE_URL = window.location.origin + "/api";

const CLOUDINARY_CLOUD_NAME = "demo";
const CLOUDINARY_PRESET = "docs_upload_example_preset";

const CATEGORY_META = {
    books: { label: "Books", icon: "📚" },
    electronics_accessories: { label: "Earbuds & Tech", icon: "🎧" },
    stationery: { label: "Study Materials", icon: "📝" },
    household: { label: "Reusable Items", icon: "♻️" },
    other: { label: "Other", icon: "✨" }
};

let selectedCategory = "All";
let cachedListings = [];
let ecoLensSelectedFile = null;
let ecoLensStream = null;
let lastEcoScanId = null;

function getUser() {
    try {
        return JSON.parse(localStorage.getItem("loopcycleUser") || "null");
    } catch (error) {
        return null;
    }
}

function getAuthToken() {
    return localStorage.getItem("loopcycleToken") || "";
}

function getAuthHeaders(includeJson = true) {
    const headers = {};
    if (includeJson) headers["Content-Type"] = "application/json";
    const token = getAuthToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
    return headers;
}

function escapeHtml(value) {
    return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

let toastTimer = null;
function showLc2Toast(msg) {
    const el = document.getElementById("lc2Toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
}

// =========================================================================
// 1. WHY WE EXIST INTERACTIVE ACCORDION & LIGHTBOX
// =========================================================================

const impactOptions = [
    {
        tag: "SDG 1",
        title: "No Poverty",
        description: "Zero-money textbook barter & reuse keeps education essentials within reach for every student.",
        icon: "🤝",
        local: "/static/img1.jpg",
        web: "https://images.unsplash.com/photo-1532375810709-75b1da00537c?auto=format&fit=crop&w=1200&q=85"
    },
    {
        tag: "SDG 11",
        title: "Sustainable Cities",
        description: "Keeping goods circulating inside college campuses and cities instead of dumping them in landfills.",
        icon: "🏙️",
        local: "/static/img2.jpg",
        web: "https://images.unsplash.com/photo-1596176530529-78163a4f7af2?auto=format&fit=crop&w=1200&q=85"
    },
    {
        tag: "SDG 12",
        title: "Responsible Consumption",
        description: "Buying less new, reusing more — the core circular loop LoopCycle 2.0 runs on.",
        icon: "♻️",
        local: "/static/img3.jpg",
        web: "https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=1200&q=85"
    },
    {
        tag: "TARGET 12.5",
        title: "Reduce Waste Substantially",
        description: "The specific UN target LoopCycle moves the needle on through AI reuse and peer-to-peer bartering.",
        icon: "📉",
        local: "/static/img4.jpg",
        web: "https://images.unsplash.com/photo-1605600659908-0ef719419d41?auto=format&fit=crop&w=1200&q=85"
    },
    {
        tag: "SDG 13",
        title: "Climate Action",
        description: "Every repurposed device, book, or accessory avoids manufacturing emissions.",
        icon: "🌱",
        local: "/static/img5.jpg",
        web: "https://images.unsplash.com/photo-1517854825319-ff41d3482b80?auto=format&fit=crop&w=1200&q=85"
    },
    {
        tag: "THE REALITY",
        title: "India's Waste Crisis",
        description: "1.75M tonnes of e-waste generated yearly — EcoLens routes items to DIY or authorized centers.",
        icon: "⚠️",
        local: "/static/img6.jpg",
        web: "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1200&q=85"
    }
];

let currentImpactIndex = 2;

function renderImpactAccordion() {
    const container = document.getElementById("optionsContainer");
    if (!container) return;
    container.innerHTML = "";

    impactOptions.forEach((opt, index) => {
        const el = document.createElement("div");
        el.className = "option" + (index === currentImpactIndex ? " active" : "");
        el.style.backgroundImage = `url('${opt.web}')`;

        const testImg = new Image();
        testImg.src = opt.local;
        testImg.onload = () => { el.style.backgroundImage = `url('${opt.local}')`; };

        el.innerHTML = `
            <div class="wash"></div>
            <div class="darken"></div>
            <span class="center-icon">${opt.icon}</span>
            <button class="zoom-badge" type="button" onclick="openLightbox(${index}, event)">🔍 View HD</button>
            <div class="label">
                <span class="tag">${opt.tag}</span>
                <div class="main">${opt.title}</div>
                <div class="sub">${opt.description}</div>
            </div>
        `;

        el.addEventListener("click", (e) => {
            if (e.target.closest(".zoom-badge")) return;
            if (currentImpactIndex !== index) {
                currentImpactIndex = index;
                renderImpactAccordion();
            }
        });

        container.appendChild(el);
    });
}

function openLightbox(index, event) {
    if (event) event.stopPropagation();
    const opt = impactOptions[index];
    const lightbox = document.getElementById("imageLightbox");
    const img = document.getElementById("lightboxImg");
    const caption = document.getElementById("lightboxCaption");
    if (lightbox && img && caption) {
        img.src = opt.local;
        img.onerror = () => { img.src = opt.web; };
        caption.innerHTML = `<strong>${opt.tag} — ${opt.title}</strong><br>${opt.description}`;
        lightbox.classList.add("active");
    }
}

function closeLightbox(event) {
    if (event && event.target && event.target.id === "lightboxImg") return;
    const lightbox = document.getElementById("imageLightbox");
    if (lightbox) lightbox.classList.remove("active");
}

// =========================================================================
// 2. AUTHENTICATION (EMAIL, SIGNUP, GOOGLE, 1-CLICK DEMO LOGIN)
// =========================================================================

function openAuth(type) {
    const modal = document.getElementById("authModal");
    if (!modal) return;
    modal.classList.add("active");
    switchAuth(type);
}

function switchAuth(type) {
    const loginBox = document.getElementById("loginFormBox");
    const signupBox = document.getElementById("signupFormBox");
    if (loginBox) loginBox.style.display = type === "login" ? "block" : "none";
    if (signupBox) signupBox.style.display = type === "signup" ? "block" : "none";
}

function closeAuth() {
    const modal = document.getElementById("authModal");
    if (modal) modal.classList.remove("active");
}

function saveAuthSession(data) {
    if (!data || !data.user) return;
    localStorage.setItem("loopcycleUser", JSON.stringify(data.user));
    if (data.token) localStorage.setItem("loopcycleToken", data.token);
    localStorage.setItem("loopcycleLoggedIn", "true");
    updateNav();
}

async function signupUser(event) {
    event.preventDefault();
    const name = document.getElementById("signupName").value.trim();
    const email = document.getElementById("signupEmail").value.trim();
    const password = document.getElementById("signupPassword").value;

    if (!name || !email || !password) {
        showLc2Toast("Please fill in all fields.");
        return;
    }

    try {
        const res = await fetch(`${API_BASE_URL}/auth/verify/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: email,
                name: name,
                device_fingerprint_id: "web_signup_" + Date.now()
            })
        });
        const data = await res.json();
        if (res.ok) {
            saveAuthSession(data);
            closeAuth();
            loadLiveImpactStats();
            showLc2Toast(`🎉 Welcome to LoopCycle 2.0, ${data.user.name}!`);
        } else {
            showLc2Toast(data.error || "Signup failed.");
        }
    } catch (err) {
        showLc2Toast("Could not connect to server.");
    }
}

async function loginUser(event) {
    event.preventDefault();
    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    if (!email || !password) {
        showLc2Toast("Please enter email and password.");
        return;
    }

    try {
        const res = await fetch(`${API_BASE_URL}/auth/verify/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: email })
        });
        const data = await res.json();
        if (res.ok) {
            saveAuthSession(data);
            closeAuth();
            loadLiveImpactStats();
            showLc2Toast(`👋 Welcome back, ${data.user.name}!`);
        } else {
            showLc2Toast(data.error || "Login failed.");
        }
    } catch (err) {
        showLc2Toast("Could not connect to server.");
    }
}

async function demoLogin() {
    try {
        const res = await fetch(`${API_BASE_URL}/auth/verify/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: "demo@loopcycle.in",
                name: "Demo Eco Member",
                device_fingerprint_id: "demo_quick_login"
            })
        });
        const data = await res.json();
        if (res.ok) {
            saveAuthSession(data);
            closeAuth();
            loadLiveImpactStats();
            showLc2Toast("⚡ Logged in as Demo Eco Member — all features unlocked!");
        } else {
            showLc2Toast(data.error || "Demo login failed.");
        }
    } catch (err) {
        showLc2Toast("Could not connect to server.");
    }
}

function logoutUser() {
    localStorage.removeItem("loopcycleLoggedIn");
    localStorage.removeItem("loopcycleUser");
    localStorage.removeItem("loopcycleToken");
    closeProfile();
    updateNav();
    showLc2Toast("Logged out successfully.");
}

function updateNav() {
    const loggedIn = localStorage.getItem("loopcycleLoggedIn") === "true" && !!getAuthToken();
    const loginBtn = document.querySelector(".login");
    const signupBtn = document.querySelector(".signup");
    const accountNav = document.getElementById("accountNav");

    if (loginBtn) loginBtn.style.display = loggedIn ? "none" : "";
    if (signupBtn) signupBtn.style.display = loggedIn ? "none" : "";
    if (accountNav) {
        accountNav.style.display = loggedIn ? "inline-block" : "none";
        const u = getUser();
        if (u && u.name) accountNav.textContent = `${u.name.split(" ")[0]} (⭐ ${u.trust_score || 0})`;
    }
}

// =========================================================================
// 3. ZERO-MONEY CIRCULAR EXCHANGE (LISTINGS, BARTER OFFERS & 1-TO-1 CHAT)
// =========================================================================

async function fetchListingsFromBackend(categoryName = "All") {
    try {
        let url = `${API_BASE_URL}/listings/`;
        if (categoryName && categoryName !== "All") {
            url += `?category=${encodeURIComponent(categoryName)}`;
        }
        const response = await fetch(url);
        if (!response.ok) throw new Error("Failed to fetch");
        cachedListings = await response.json();
        renderListingsUI(categoryName);
    } catch (err) {
        console.error("Error loading listings:", err);
    }
}

function renderListingsUI(categoryName) {
    const grid = document.getElementById("listingGrid");
    const title = document.getElementById("listingTitle");
    const count = document.getElementById("listingCount");
    if (!grid || !title || !count) return;

    const meta = CATEGORY_META[categoryName];
    title.textContent = categoryName === "All"
        ? "All Circular Exchange Items"
        : `${meta ? meta.label : categoryName} Items`;
    count.textContent = `${cachedListings.length} ${cachedListings.length === 1 ? "item" : "items"} • Zero Money`;

    if (!cachedListings.length) {
        grid.innerHTML = `
            <div class="empty-listings" style="grid-column:1/-1">
                <strong>No items listed in this category yet.</strong><br>
                <span>Be the first to list an item for zero-money barter!</span>
            </div>`;
        return;
    }

    grid.innerHTML = cachedListings.map(makeListingCard).join("");
}

function makeListingCard(item) {
    const meta = CATEGORY_META[item.category] || { label: item.category, icon: "♻️" };
    const photo = (item.photo_urls && item.photo_urls.length > 0)
        ? `<img src="${escapeHtml(item.photo_urls[0])}" alt="${escapeHtml(item.title)}" style="width:100%;height:100%;object-fit:cover;">`
        : meta.icon;

    const sellerName = item.seller_details ? item.seller_details.name : "Loop Member";
    const trustScore = item.seller_details ? item.seller_details.trust_score : 0;
    const lookingForText = item.looking_for
        ? `Looking for: ${escapeHtml(item.looking_for)}`
        : "Open to useful zero-money swaps";

    return `
        <article class="listing-card">
            <div class="listing-photo">${photo}</div>
            <div class="listing-body">
                <span class="listing-badge">₹0 BARTER • ${escapeHtml(meta.label)}</span>
                <h4>${escapeHtml(item.title)}</h4>
                <p>${escapeHtml(item.description)}</p>
                <div class="listing-price" style="font-size:13.5px;color:#0F6E56;">🔄 ${lookingForText}</div>
                <div class="listing-meta">
                    <span>${escapeHtml(String(item.condition || "good").replace(/_/g, " "))}</span>
                    <span>by ${escapeHtml(sellerName)} (⭐ ${trustScore})</span>
                </div>
                <div class="listing-actions">
                    <button class="listing-action-btn" type="button" onclick="openBarterModal('${item.id}')">
                        🤝 Propose Barter
                    </button>
                    <button class="listing-action-btn secondary" type="button" onclick="viewListing('${item.id}')">
                        💬 Details &amp; Chat
                    </button>
                </div>
            </div>
        </article>
    `;
}

function category(name) {
    selectedCategory = name;
    fetchListingsFromBackend(name);

    document.querySelectorAll(".category").forEach(function (card) {
        card.classList.remove("active");
        const onclickAttr = card.getAttribute("onclick") || "";
        if (onclickAttr.includes(`'${name}'`)) {
            card.classList.add("active");
        }
    });

    const res = document.getElementById("listingResults");
    if (res) res.scrollIntoView({ behavior: "smooth", block: "start" });
}

function explore() {
    const section = document.getElementById("explore");
    if (!section) {
        window.location.href = "/exchange/";
        return;
    }
    selectedCategory = "All";
    section.scrollIntoView({ behavior: "smooth" });
    fetchListingsFromBackend("All");
}

function searchItem() {
    const input = document.getElementById("searchInput");
    const value = input ? input.value.trim().toLowerCase() : "";
    if (!value) {
        fetchListingsFromBackend("All");
        return;
    }

    const matches = cachedListings.filter(item =>
        (item.title || "").toLowerCase().includes(value) ||
        (item.category || "").toLowerCase().includes(value) ||
        (item.description || "").toLowerCase().includes(value) ||
        (item.looking_for || "").toLowerCase().includes(value)
    );

    const grid = document.getElementById("listingGrid");
    const title = document.getElementById("listingTitle");
    const count = document.getElementById("listingCount");
    if (!grid || !title || !count) return;

    title.textContent = `Search results for "${escapeHtml(value)}"`;
    count.textContent = `${matches.length} ${matches.length === 1 ? "item" : "items"}`;
    grid.innerHTML = matches.length
        ? matches.map(makeListingCard).join("")
        : '<div class="empty-listings" style="grid-column:1/-1">No matching circular exchange items found.</div>';

    const res = document.getElementById("listingResults");
    if (res) res.scrollIntoView({ behavior: "smooth", block: "start" });
}

function openListing() {
    if (!getAuthToken() || !getUser()) {
        showLc2Toast("Log in (or use 1-Click Demo Login) to post an item!");
        openAuth("login");
        return;
    }
    const modal = document.getElementById("listingModal");
    if (modal) modal.classList.add("active");
}

function closeListing() {
    const modal = document.getElementById("listingModal");
    if (modal) modal.classList.remove("active");
}

function previewListingPhoto(event) {
    const file = event.target.files && event.target.files[0];
    const preview = document.getElementById("photoPreview");
    if (!preview) return;
    if (!file) {
        preview.innerHTML = "Choose a photo of your item";
        return;
    }
    const reader = new FileReader();
    reader.onload = e => {
        preview.innerHTML = `<img src="${e.target.result}" alt="Preview" style="max-height:120px;border-radius:8px;">`;
    };
    reader.readAsDataURL(file);
}

async function uploadPhotoToCloudinary(file) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", CLOUDINARY_PRESET);
    try {
        const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
            method: "POST",
            body: formData
        });
        const data = await res.json();
        return data.secure_url || "";
    } catch (e) {
        return "";
    }
}

async function saveListing(event) {
    event.preventDefault();
    const user = getUser();
    if (!user || !getAuthToken()) {
        closeListing();
        openAuth("login");
        return;
    }

    const title = document.getElementById("itemTitle").value.trim();
    const catVal = document.getElementById("itemCategory").value;
    const condVal = document.getElementById("itemCondition").value || "good";
    const lookingFor = (document.getElementById("itemLookingFor")?.value || "").trim();
    const description = document.getElementById("itemDescription").value.trim();

    const photoInput = document.getElementById("itemPhoto");
    let photoUrls = [];
    if (photoInput && photoInput.files && photoInput.files[0]) {
        const uploadedUrl = await uploadPhotoToCloudinary(photoInput.files[0]);
        if (uploadedUrl) photoUrls.push(uploadedUrl);
    }

    const payload = {
        title: title,
        description: description,
        category: catVal,
        condition: condVal,
        looking_for: lookingFor,
        photo_urls: photoUrls
    };

    try {
        const response = await fetch(`${API_BASE_URL}/listings/`, {
            method: "POST",
            headers: getAuthHeaders(true),
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            closeListing();
            document.getElementById("listingForm").reset();
            const preview = document.getElementById("photoPreview");
            if (preview) preview.innerHTML = "Choose a photo of your item";
            await fetchListingsFromBackend(selectedCategory);
            loadLiveImpactStats();
            showLc2Toast("💚 Listed on Circular Exchange (₹0)!");
        } else {
            const err = await response.json();
            showLc2Toast("Could not post: " + JSON.stringify(err));
        }
    } catch (err) {
        showLc2Toast("Could not connect to server.");
    }
}

function getListingById(id) {
    return cachedListings.find(item => String(item.id) === String(id));
}

function openActionModal() {
    const modal = document.getElementById("actionModal");
    if (modal) modal.classList.add("active");
}

function closeActionModal() {
    const modal = document.getElementById("actionModal");
    if (modal) modal.classList.remove("active");
}

async function viewListing(id) {
    const item = getListingById(id);
    if (!item) return;

    const meta = CATEGORY_META[item.category] || { label: item.category, icon: "♻️" };
    const seller = item.seller_details ? item.seller_details.name : "Loop Member";
    const trust = item.seller_details ? item.seller_details.trust_score : 0;

    let repairTip = "";
    if (item.condition === "needs_minor_repair") {
        repairTip = `
            <div style="background:#fff3cd;color:#856404;padding:10px 12px;border-radius:10px;margin:10px 0;font-size:13px;">
                🛠️ <strong>Repair / Disposal Note:</strong> Item needs minor repair. Check <a href="#disposalCenters" onclick="closeActionModal()" style="font-weight:700;text-decoration:underline;color:#0F6E56;">Drop-Off Centers</a> if unrepairable.
            </div>`;
    }

    document.getElementById("actionModalBody").innerHTML = `
        <div class="action-item-head">
            <div>
                <span style="font-size:11px;font-weight:700;color:#0F6E56;background:var(--accent-light);padding:3px 9px;border-radius:999px;">₹0 CIRCULAR BARTER • ${escapeHtml(meta.label)}</span>
                <h3 style="margin-top:8px;">${escapeHtml(item.title)}</h3>
            </div>
        </div>
        ${repairTip}
        <div class="action-details" style="margin:12px 0;font-size:13.5px;display:grid;gap:6px;">
            <p><strong>Description:</strong> ${escapeHtml(item.description)}</p>
            <p><strong>Condition:</strong> ${escapeHtml(String(item.condition || "").replace(/_/g, " "))}</p>
            <p><strong>Looking For:</strong> ${escapeHtml(item.looking_for || "Open to useful swaps")}</p>
            <p><strong>Member:</strong> ${escapeHtml(seller)} (⭐ ${trust} Trust Score)</p>
        </div>

        <button class="primary-btn action-confirm" style="width:100%;margin-bottom:14px;" type="button" onclick="openBarterModal('${item.id}')">
            🤝 Propose Zero-Money Barter →
        </button>

        <div style="border-top:1px solid var(--border);padding-top:12px;">
            <strong style="font-size:13.5px;color:var(--primary);">💬 1-to-1 Listing Chat</strong>
            <div id="listingChatMessages" style="max-height:140px;overflow-y:auto;background:var(--bg);border-radius:10px;padding:10px;margin:8px 0;"></div>
            <form onsubmit="sendListingMessage(event, '${item.id}', '${item.seller}')" style="display:flex;gap:8px;">
                <input id="listingChatInput" type="text" placeholder="Message ${escapeHtml(seller)} about a meetup..." style="flex:1;padding:9px 12px;border:1px solid var(--border);border-radius:10px;font-size:13px;" required>
                <button type="submit" style="padding:9px 14px;border-radius:10px;border:none;background:var(--primary);color:white;font-weight:600;font-size:13px;cursor:pointer;">Send</button>
            </form>
        </div>
    `;
    openActionModal();
    loadListingChat(item.id);
}

// =========================================================================
// 4. PROFILE MODAL (LISTINGS + BARTER OFFERS + TRUST SCORE)
// =========================================================================

async function openProfile() {
    const user = getUser();
    if (!user || !getAuthToken()) {
        openAuth("login");
        return;
    }

    try {
        const res = await fetch(`${API_BASE_URL}/users/me/`, {
            headers: getAuthHeaders(false)
        });
        if (res.ok) {
            const fresh = await res.json();
            localStorage.setItem("loopcycleUser", JSON.stringify(fresh));
        }
    } catch (e) {}

    if (cachedListings.length === 0) {
        try {
            const lr = await fetch(`${API_BASE_URL}/listings/`);
            if (lr.ok) cachedListings = await lr.json();
        } catch (e) {}
    }

    const latestUser = getUser() || user;
    const nameEl = document.getElementById("profileName");
    if (nameEl) nameEl.textContent = latestUser.name || "Loop Member";
    const emailEl = document.getElementById("profileEmail");
    if (emailEl) emailEl.textContent = latestUser.email || "";
    const avatarEl = document.getElementById("profileAvatar");
    if (avatarEl) avatarEl.textContent = (latestUser.name || "U").charAt(0).toUpperCase();
    const trustEl = document.getElementById("profileTrustScore");
    if (trustEl) trustEl.textContent = latestUser.trust_score || 0;
    const scannedEl = document.getElementById("profileScannedCount");
    if (scannedEl) scannedEl.textContent = latestUser.objects_scanned || 0;

    const myItems = cachedListings.filter(item => String(item.seller) === String(latestUser.id));
    const countEl = document.getElementById("profileItemCount");
    if (countEl) countEl.textContent = myItems.length;

    const listingsBox = document.getElementById("profileListings");
    if (listingsBox) {
        if (!myItems.length) {
            listingsBox.innerHTML = '<div style="font-size:13px;color:var(--text-muted);">No items listed yet. Click "+ List Item" to add one.</div>';
        } else {
            listingsBox.innerHTML = myItems.map(item => `
                <div style="padding:10px;border-bottom:1px solid #eee;display:flex;justify-content:space-between;font-size:13.5px;">
                    <strong>${escapeHtml(item.title)}</strong>
                    <span style="color:#0F6E56;font-weight:600;">₹0 Barter (${escapeHtml(item.status)})</span>
                </div>
            `).join("");
        }
    }

    const modal = document.getElementById("profileModal");
    if (modal) modal.classList.add("active");
    loadProfileOffers();
}

function closeProfile() {
    const modal = document.getElementById("profileModal");
    if (modal) modal.classList.remove("active");
}

// =========================================================================
// 5. ECOLENS AI SCANNER + LIVE CAMERA + BEFORE/AFTER SLIDER + REAL DIY DB
// =========================================================================

function previewEcoLensPhoto(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    ecoLensSelectedFile = file;

    const reader = new FileReader();
    reader.onload = function (e) {
        const previewBox = document.getElementById("ecolensPreviewBox");
        const previewImg = document.getElementById("ecolensPreviewImg");
        if (previewBox && previewImg) {
            previewImg.src = e.target.result;
            previewBox.style.display = "block";
        }
    };
    reader.readAsDataURL(file);
}

async function toggleEcoLensCamera() {
    const box = document.getElementById("ecolensCameraBox");
    const video = document.getElementById("ecolensVideo");
    if (ecoLensStream) {
        stopEcoLensCamera();
        return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showLc2Toast("Camera not available — upload a photo or use Quick Demo Scans!");
        return;
    }
    try {
        ecoLensStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        video.srcObject = ecoLensStream;
        box.style.display = "block";
    } catch (err) {
        showLc2Toast("Camera permission denied — upload a photo or type an item name.");
    }
}

function stopEcoLensCamera() {
    const box = document.getElementById("ecolensCameraBox");
    const video = document.getElementById("ecolensVideo");
    if (ecoLensStream) {
        ecoLensStream.getTracks().forEach(t => t.stop());
        ecoLensStream = null;
    }
    if (video) video.srcObject = null;
    if (box) box.style.display = "none";
}

function captureEcoLensCamera() {
    const video = document.getElementById("ecolensVideo");
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    canvas.toBlob(blob => {
        if (blob) {
            ecoLensSelectedFile = new File([blob], "camera_capture.jpg", { type: "image/jpeg" });
            const previewBox = document.getElementById("ecolensPreviewBox");
            const previewImg = document.getElementById("ecolensPreviewImg");
            if (previewBox && previewImg) {
                previewImg.src = canvas.toDataURL("image/jpeg");
                previewBox.style.display = "block";
            }
            stopEcoLensCamera();
            analyzeWithEcoLens();
        }
    }, "image/jpeg");
}

async function analyzeWithEcoLens(hintOverride) {
    const resultBox = document.getElementById("ecolensResultBox");
    const btn = document.getElementById("ecolensAnalyzeBtn");
    const shell = document.getElementById("ecolensCardShell");
    const hintInput = document.getElementById("ecolensHintInput");
    const objectHint = (typeof hintOverride === "string" && hintOverride.trim())
        ? hintOverride.trim()
        : (hintInput ? hintInput.value.trim() : "");

    if (!ecoLensSelectedFile && !objectHint) {
        showLc2Toast("Upload a photo, use Camera, or type an object name!");
        return;
    }

    if (hintInput && typeof hintOverride === "string") {
        hintInput.value = hintOverride;
    }

    if (shell) shell.classList.add("scanning");
    if (btn) {
        btn.disabled = true;
        btn.textContent = "Scanning...";
    }
    if (resultBox) {
        resultBox.style.display = "block";
        resultBox.innerHTML = `<p style="color: var(--text-muted); font-size: 14px;">⚡ EcoLens Vision analyzing material &amp; circular potential...</p>`;
    }

    try {
        const formData = new FormData();
        if (ecoLensSelectedFile && typeof hintOverride !== "string") {
            formData.append("image", ecoLensSelectedFile);
        }
        if (objectHint) {
            formData.append("object_hint", objectHint);
        }
        const user = getUser();
        if (user && user.id) {
            formData.append("user_id", user.id);
        }

        const res = await fetch(`${API_BASE_URL}/ecolens/analyze/`, {
            method: "POST",
            body: formData
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Analysis failed");

        lastEcoScanId = data.scan?.id || null;
        if (user && data.user_objects_scanned !== null && data.user_objects_scanned !== undefined) {
            user.objects_scanned = data.user_objects_scanned;
            localStorage.setItem("loopcycleUser", JSON.stringify(user));
        }

        renderEcoLensResult(data.scan);
        loadLiveImpactStats();
        showLc2Toast(`🔍 EcoLens identified: ${data.scan.object_name}`);
    } catch (err) {
        if (resultBox) {
            resultBox.innerHTML = `<p style="color:#b91c1c;font-size:14px;">Could not analyze: ${escapeHtml(err.message)}</p>`;
        }
    } finally {
        if (shell) shell.classList.remove("scanning");
        if (btn) {
            btn.disabled = false;
            btn.textContent = "Analyze →";
        }
    }
}

function updateEcoLensCompareSlider(val) {
    const pct = Math.max(0, Math.min(100, Number(val)));
    const afterLayer = document.getElementById("lc2AfterLayer");
    const divider = document.getElementById("lc2CompareDivider");
    if (afterLayer) afterLayer.style.clipPath = `inset(0 0 0 ${100 - pct}%)`;
    if (divider) divider.style.left = `${100 - pct}%`;
}

async function completeEcoLensDiy(afterLabel) {
    const btn = document.getElementById("lc2CompleteDiyBtn");
    if (btn) {
        btn.disabled = true;
        btn.textContent = "Saving...";
    }

    try {
        const user = getUser();
        const res = await fetch(`${API_BASE_URL}/ecolens/complete-diy/`, {
            method: "POST",
            headers: getAuthHeaders(true),
            body: JSON.stringify({
                scan_id: lastEcoScanId,
                user_id: user ? user.id : null
            })
        });
        const data = await res.json();
        if (res.ok) {
            if (user && data.user_trust_score !== null && data.user_trust_score !== undefined) {
                user.trust_score = data.user_trust_score;
                localStorage.setItem("loopcycleUser", JSON.stringify(user));
                updateNav();
            }
            if (data.impact) renderLiveImpactPayload(data.impact);
            if (btn) btn.textContent = "✓ DIY Saved to DB (+5 Trust)!";
            updateEcoLensCompareSlider(100);
            const slider = document.getElementById("lc2CompareSlider");
            if (slider) slider.value = 100;
            showLc2Toast(`🛠️ DIY Completed: ${afterLabel}! Live Impact updated.`);
        }
    } catch (e) {
        if (btn) {
            btn.disabled = false;
            btn.textContent = "✓ Complete DIY Project";
        }
        showLc2Toast("Could not save DIY completion.");
    }
}

function renderEcoLensResult(scan) {
    const resultBox = document.getElementById("ecolensResultBox");
    if (!resultBox || !scan) return;

    const ideas = Array.isArray(scan.diy_ideas) ? scan.diy_ideas : [];
    const ba = scan.before_after_concept || {};

    resultBox.style.display = "block";
    resultBox.innerHTML = `
        <div style="border-top: 1px solid var(--border); padding-top: 16px; margin-top: 8px;">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 8px; margin-bottom: 12px;">
                <div>
                    <h3 style="margin: 0; color: var(--primary); font-size: 19px;">${escapeHtml(scan.object_name)}</h3>
                    <p style="margin: 2px 0 0; color: var(--text-muted); font-size: 13px;">Material: <strong>${escapeHtml(scan.material_type)}</strong></p>
                </div>
            </div>

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-bottom: 14px;">
                <div style="background: var(--bg); padding: 12px; border-radius: 12px;">
                    <div style="font-size: 12px; color: var(--text-muted);">Recycling Potential</div>
                    <div style="font-size: 22px; font-weight: 700; color: var(--accent);">${Number(scan.recycling_potential)}%</div>
                </div>
                <div style="background: var(--bg); padding: 12px; border-radius: 12px;">
                    <div style="font-size: 12px; color: var(--text-muted);">DIY / Reuse Potential</div>
                    <div style="font-size: 22px; font-weight: 700; color: var(--primary);">${Number(scan.diy_potential)}%</div>
                </div>
            </div>

            <div style="background: var(--bg); padding: 12px; border-radius: 12px; margin-bottom: 12px;">
                <div style="font-size: 13px; font-weight: 700; color: var(--primary); margin-bottom: 4px;">♻️ Proper Disposal Guidance</div>
                <p style="margin: 0; font-size: 13.5px; color: var(--text);">${escapeHtml(scan.disposal_guidance)}</p>
            </div>

            <div style="background: var(--bg); padding: 12px; border-radius: 12px; margin-bottom: 12px;">
                <div style="font-size: 13px; font-weight: 700; color: var(--primary); margin-bottom: 6px;">🛠️ Reuse &amp; DIY Suggestions</div>
                <ul style="margin: 0; padding-left: 18px; font-size: 13.5px; color: var(--text);">
                    ${ideas.map(idea => `<li style="margin-bottom: 4px;">${escapeHtml(idea)}</li>`).join("")}
                </ul>
            </div>

            <div style="border: 1px solid var(--accent); background: #18201c; color: #f7f7ef; padding: 14px; border-radius: 14px; margin-bottom: 14px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                    <span style="font-size: 12px; font-weight: 700; color: #7ef2c4;">✨ Interactive Before / After DIY Visualization</span>
                    <span style="font-size: 11px; color: #cbd5d0;">Slide to compare</span>
                </div>
                <div style="position: relative; height: 118px; border-radius: 12px; overflow: hidden; background: #262220;">
                    <div style="position: absolute; inset: 0; padding: 14px; display: flex; flex-direction: column; justify-content: center; background: linear-gradient(135deg, #2b2623, #1b1817); z-index: 1;">
                        <div style="font-size: 11px; font-weight: 700; color: #f3b49f;">BEFORE (WASTE)</div>
                        <div style="font-weight: 700; font-size: 14px; margin-top: 2px;">${escapeHtml(ba.before_label || scan.object_name)}</div>
                        <p style="margin: 4px 0 0; font-size: 12px; color: #cbd5d0;">${escapeHtml(ba.before_summary || "")}</p>
                    </div>
                    <div id="lc2AfterLayer" style="position: absolute; inset: 0; padding: 14px; display: flex; flex-direction: column; justify-content: center; background: linear-gradient(135deg, #0f3d2c, #186b4c); z-index: 2; clip-path: inset(0 0 0 50%);">
                        <div style="font-size: 11px; font-weight: 700; color: #7ef2c4;">AFTER (${escapeHtml(ba.reuse_tag || "Upcycled")})</div>
                        <div style="font-weight: 700; font-size: 14px; margin-top: 2px;">${escapeHtml(ba.after_label || "Upcycled Item")}</div>
                        <p style="margin: 4px 0 0; font-size: 12px; color: #e2f5ec;">${escapeHtml(ba.after_summary || "")}</p>
                    </div>
                    <div id="lc2CompareDivider" style="position: absolute; top: 0; bottom: 0; left: 50%; width: 3px; background: #fff; z-index: 3; pointer-events: none;"></div>
                </div>
                <input id="lc2CompareSlider" type="range" min="0" max="100" value="50" oninput="updateEcoLensCompareSlider(this.value)" style="width: 100%; margin-top: 10px; accent-color: #18a878; cursor: ew-resize;">
            </div>

            <div style="display: flex; flex-wrap: wrap; gap: 10px;">
                <button type="button" id="lc2CompleteDiyBtn" onclick="completeEcoLensDiy('${escapeHtml(ba.after_label || "DIY Project")}')" style="padding: 10px 16px; border-radius: 12px; border: none; background: var(--primary); color: white; font-weight: 600; font-size: 13.5px; cursor: pointer;">
                    ✓ Complete DIY Project
                </button>
                <button type="button" onclick="openListing()" style="padding: 10px 16px; border-radius: 12px; border: none; background: var(--accent); color: white; font-weight: 600; font-size: 13.5px; cursor: pointer;">
                    List on Circular Exchange
                </button>
                <button type="button" onclick="goToDisposalCenters('${escapeHtml(scan.material_type || "")}')" style="padding: 10px 16px; border-radius: 12px; border: 1px solid var(--primary); background: white; color: var(--primary); font-weight: 600; font-size: 13.5px; cursor: pointer;">
                    Find Drop-Off Center
                </button>
            </div>
        </div>
    `;
}

// =========================================================================
// 6. REAL LIVE IMPACT DASHBOARD (POWERED BY /api/impact/stats/)
// =========================================================================

function renderLiveImpactPayload(stats) {
    if (!stats) return;
    const s = document.getElementById("kpiScanned");
    const d = document.getElementById("kpiDiy");
    const e = document.getElementById("kpiExchanged");
    const w = document.getElementById("kpiWaste");
    const c = document.getElementById("kpiCo2");
    const b = document.getElementById("impactLevelBadge");
    const f = document.getElementById("impactFeedList");

    if (s) s.textContent = Number(stats.objects_scanned || 0).toLocaleString();
    if (d) d.textContent = Number(stats.diy_projects_completed || 0).toLocaleString();
    if (e) e.textContent = Number(stats.items_exchanged || 0).toLocaleString();
    if (w) w.textContent = `${Number(stats.waste_diverted_kg || 0).toLocaleString()} kg`;
    if (c) c.textContent = `${Number(stats.co2_saved_kg || 0).toLocaleString()} kg CO₂`;

    if (b) {
        const total = (stats.objects_scanned || 0) + (stats.diy_projects_completed || 0) + (stats.items_exchanged || 0);
        b.textContent = total >= 20 ? "🏆 Circular Champion" : total >= 6 ? "🌿 Eco Maker" : "🌱 Rising Loop";
    }

    if (f) {
        const list = Array.isArray(stats.recent_activity) ? stats.recent_activity : [];
        f.innerHTML = list.length
            ? list.map(item => {
                const timeStr = item.timestamp ? new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Live";
                return `<li style="display:flex;justify-content:space-between;gap:10px;background:rgba(255,255,255,0.08);padding:7px 10px;border-radius:8px;"><span>${escapeHtml(item.text)}</span><span style="opacity:0.7;white-space:nowrap;">${escapeHtml(timeStr)}</span></li>`;
            }).join("")
            : `<li style="opacity:0.8;">Scan an object or propose a barter to see live DB activity!</li>`;
    }
}

async function loadLiveImpactStats() {
    try {
        const res = await fetch(`${API_BASE_URL}/impact/stats/`);
        if (!res.ok) return;
        const data = await res.json();
        renderLiveImpactPayload(data);
    } catch (e) {}
}

function resetLc2Impact() {
    loadLiveImpactStats();
    showLc2Toast("🔄 Synced with live database metrics!");
}

// =========================================================================
// 7. BARTER OFFERS, 1-TO-1 CHAT & DISPOSAL CENTERS
// =========================================================================

function openBarterModal(listingId) {
    const user = getUser();
    if (!user || !getAuthToken()) {
        showLc2Toast("Log in (or use 1-Click Demo Login) to propose a barter!");
        openAuth("login");
        return;
    }
    const item = getListingById(listingId);
    if (!item) return;

    if (String(item.seller) === String(user.id)) {
        showLc2Toast("You cannot propose a barter on your own listing.");
        return;
    }

    const myListings = (cachedListings || []).filter(
        l => l.seller && String(l.seller) === String(user.id) && String(l.id) !== String(listingId)
    );
    const myOptions = myListings.length
        ? `<label style="display:block;font-size:13px;font-weight:600;margin-bottom:6px;">Or pick one of your listed items:</label>
           <select id="barterMyItemSelect" onchange="if(this.value){document.getElementById('barterOfferDesc').value=this.value;}" style="width:100%;padding:10px;border:1px solid var(--border);border-radius:10px;margin-bottom:12px;">
               <option value="">-- Select your item (optional) --</option>
               ${myListings.map(l => `<option value="My listed item: ${escapeHtml(l.title)}">${escapeHtml(l.title)}</option>`).join("")}
           </select>`
        : "";

    document.getElementById("actionModalBody").innerHTML = `
        <h3 style="margin-bottom:8px;color:var(--primary);">Propose Zero-Money Barter</h3>
        <p style="font-size:13.5px;margin-bottom:10px;">Trading for: <strong>${escapeHtml(item.title)}</strong></p>
        ${item.looking_for ? `<p style="font-size:13px;color:#0F6E56;margin-bottom:12px;">Owner wants: <strong>${escapeHtml(item.looking_for)}</strong></p>` : ""}
        <form onsubmit="submitBarterOffer(event, '${item.id}')">
            ${myOptions}
            <label style="display:block;font-size:13px;font-weight:600;margin-bottom:6px;">Describe what you're offering in return:</label>
            <textarea id="barterOfferDesc" required rows="3" placeholder="e.g. Scientific calculator (like new) + notebook" style="width:100%;padding:10px;border:1px solid var(--border);border-radius:10px;margin-bottom:12px;"></textarea>
            <button type="submit" class="primary-btn" style="width:100%;">Send Zero-Money Offer →</button>
        </form>
    `;
    openActionModal();
}

async function submitBarterOffer(event, listingId) {
    event.preventDefault();
    const desc = document.getElementById("barterOfferDesc").value.trim();
    if (!desc) return;

    try {
        const res = await fetch(`${API_BASE_URL}/barter-offers/`, {
            method: "POST",
            headers: getAuthHeaders(true),
            body: JSON.stringify({
                listing: listingId,
                offered_item_description: desc
            })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || data.error || "Could not send barter offer.");
        loadLiveImpactStats();
        document.getElementById("actionModalBody").innerHTML = `
            <div class="success-box">
                <div class="success-icon">🤝</div>
                <h3>Barter Offer Sent!</h3>
                <p>Track and manage incoming/outgoing offers anytime inside your Profile.</p>
                <button class="primary-btn" type="button" onclick="closeActionModal()">Done</button>
            </div>
        `;
        showLc2Toast("🤝 Barter offer saved to database!");
    } catch (err) {
        showLc2Toast(err.message);
    }
}

async function loadProfileOffers() {
    const container = document.getElementById("profileOffersContainer");
    if (!container || !getAuthToken()) return;
    container.innerHTML = `<p style="font-size:13px;color:var(--text-muted);">Loading barter offers...</p>`;

    try {
        const res = await fetch(`${API_BASE_URL}/barter-offers/`, {
            headers: getAuthHeaders(false)
        });
        const offers = await res.json();
        if (!res.ok) throw new Error("Failed to load offers");

        const user = getUser();
        if (!Array.isArray(offers) || offers.length === 0) {
            container.innerHTML = `<p style="font-size:13px;color:var(--text-muted);">No barter offers yet.</p>`;
            return;
        }

        container.innerHTML = offers.map(o => {
            const isIncoming = o.offering_user && user && String(o.offering_user) !== String(user.id);
            const roleLabel = isIncoming ? "Incoming Offer" : "Outgoing Offer";
            let actions = "";
            if (o.status === "pending" && isIncoming) {
                actions = `
                    <button type="button" onclick="updateBarterOfferStatus('${o.id}','accepted')" style="padding:6px 10px;border-radius:8px;border:none;background:var(--accent);color:white;font-size:12px;cursor:pointer;">Accept</button>
                    <button type="button" onclick="updateBarterOfferStatus('${o.id}','rejected')" style="padding:6px 10px;border-radius:8px;border:1px solid var(--border);background:white;color:var(--text);font-size:12px;cursor:pointer;">Reject</button>
                `;
            } else if (o.status === "accepted") {
                actions = `
                    <button type="button" onclick="updateBarterOfferStatus('${o.id}','completed')" style="padding:6px 10px;border-radius:8px;border:none;background:var(--primary);color:white;font-size:12px;cursor:pointer;">Mark Exchange Completed (+10 Trust)</button>
                `;
            }
            return `
                <div style="border:1px solid var(--border);border-radius:12px;padding:10px;margin-bottom:8px;background:var(--bg);">
                    <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);margin-bottom:4px;">
                        <span>${roleLabel}</span>
                        <strong style="text-transform:uppercase;color:var(--primary);">${escapeHtml(o.status)}</strong>
                    </div>
                    <div style="font-size:13.5px;margin-bottom:6px;">${escapeHtml(o.offered_item_description)}</div>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">${actions}</div>
                </div>
            `;
        }).join("");
    } catch (err) {
        container.innerHTML = `<p style="font-size:13px;color:#b91c1c;">Could not load offers.</p>`;
    }
}

async function updateBarterOfferStatus(offerId, newStatus) {
    try {
        const res = await fetch(`${API_BASE_URL}/barter-offers/${offerId}/`, {
            method: "PATCH",
            headers: getAuthHeaders(true),
            body: JSON.stringify({ status: newStatus })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Update failed");
        if (newStatus === "completed") {
            const user = getUser();
            if (user) {
                user.trust_score = (user.trust_score || 0) + 10;
                user.items_exchanged = (user.items_exchanged || 0) + 1;
                localStorage.setItem("loopcycleUser", JSON.stringify(user));
                updateNav();
            }
            await fetchListingsFromBackend(selectedCategory);
            loadLiveImpactStats();
            showLc2Toast("🎉 Exchange completed! +10 Trust Score awarded.");
        }
        loadProfileOffers();
    } catch (err) {
        showLc2Toast(err.message);
    }
}

async function loadListingChat(listingId) {
    const box = document.getElementById("listingChatMessages");
    if (!box) return;
    try {
        const res = await fetch(`${API_BASE_URL}/messages/${listingId}/`);
        const messages = await res.json();
        if (!Array.isArray(messages) || messages.length === 0) {
            box.innerHTML = `<p style="font-size:12.5px;color:var(--text-muted);margin:0;">No messages yet. Say hi to coordinate a meetup!</p>`;
            return;
        }
        box.innerHTML = messages.map(m => `
            <div style="margin-bottom:6px;font-size:13px;">
                <strong>${escapeHtml(m.sender_details ? m.sender_details.name : "Member")}:</strong>
                <span>${escapeHtml(m.content)}</span>
            </div>
        `).join("");
        box.scrollTop = box.scrollHeight;
    } catch (err) {
        box.innerHTML = `<p style="font-size:12.5px;color:#b91c1c;">Could not load chat.</p>`;
    }
}

async function sendListingMessage(event, listingId, receiverId) {
    event.preventDefault();
    if (!getAuthToken()) {
        showLc2Toast("Log in first to send a message!");
        openAuth("login");
        return;
    }
    const input = document.getElementById("listingChatInput");
    const content = input ? input.value.trim() : "";
    if (!content) return;

    try {
        const res = await fetch(`${API_BASE_URL}/messages/`, {
            method: "POST",
            headers: getAuthHeaders(true),
            body: JSON.stringify({
                listing: listingId,
                receiver: receiverId,
                content: content
            })
        });
        if (!res.ok) throw new Error("Failed to send message");
        input.value = "";
        loadListingChat(listingId);
    } catch (err) {
        showLc2Toast(err.message);
    }
}

async function loadDisposalCenters(materialHint = "") {
    const listEl = document.getElementById("disposalCentersList");
    if (!listEl) return;
    const cityInput = document.getElementById("disposalCityFilter");
    const matInput = document.getElementById("disposalMaterialFilter");
    if (materialHint && matInput) matInput.value = materialHint;

    const city = cityInput ? cityInput.value.trim() : "";
    const material = matInput ? matInput.value.trim() : "";
    const params = new URLSearchParams();
    if (city) params.append("city", city);
    if (material) params.append("material", material);

    listEl.innerHTML = `<p style="font-size:13px;color:var(--text-muted);">Loading disposal centers...</p>`;
    try {
        const res = await fetch(`${API_BASE_URL}/disposal-centers/?${params.toString()}`);
        const data = await res.json();
        const centers = data.centers || [];
        if (centers.length === 0) {
            listEl.innerHTML = `<p style="font-size:13px;color:var(--text-muted);">No matching centers found. Try clearing filters.</p>`;
            return;
        }
        listEl.innerHTML = centers.map(c => `
            <div style="border:1px solid var(--border);border-radius:12px;padding:12px;background:var(--bg);">
                <div style="font-weight:700;color:var(--primary);font-size:14.5px;">${escapeHtml(c.name)} · ${escapeHtml(c.city)}</div>
                <div style="font-size:12.5px;color:var(--text-muted);margin:2px 0 6px;">${escapeHtml(c.center_type)}</div>
                <div style="font-size:13px;">📍 ${escapeHtml(c.address)} ${c.contact ? `· 📞 ${escapeHtml(c.contact)}` : ""}</div>
                <div style="font-size:12px;color:var(--accent);margin-top:4px;">Accepts: ${(c.accepted_items || []).map(escapeHtml).join(", ")}</div>
            </div>
        `).join("");
    } catch (err) {
        listEl.innerHTML = `<p style="font-size:13px;color:#b91c1c;">Could not load disposal centers.</p>`;
    }
}

function goToDisposalCenters(materialHint = "") {
    const sec = document.getElementById("disposalCenters");
    if (!sec) {
        window.location.href = `/ecolens/${materialHint ? `?material=${encodeURIComponent(materialHint)}` : ""}#disposalCenters`;
        return;
    }
    sec.scrollIntoView({ behavior: "smooth" });
    loadDisposalCenters(materialHint);
}

// =========================================================================
// 8. MOBILE APP NAVIGATION & INTERACTIVE LIVE GUIDED DEMO (WITH SKIP)
// =========================================================================

function mobileNavTo(sectionId, btn) {
    document.querySelectorAll("#mobileBottomNav button").forEach(b => b.classList.remove("active"));
    if (btn) btn.classList.add("active");
    const target = document.getElementById(sectionId);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
}

if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("/sw.js").then((reg) => {
            reg.update();
        }).catch(() => {});
    });
}

const ONBOARDING_SLIDES = [
    {
        icon: "🌍",
        title: "Welcome to LoopCycle 2.0",
        body: "Transform waste into opportunity with AI-powered sustainability tools and a 100% zero-money Circular Exchange. Desktop web + mobile app experience!",
        section: "whyWeExist",
        actionLabel: "⚡ Start Live Feature Tour"
    },
    {
        icon: "📷",
        title: "Live Demo: EcoLens AI Scanner",
        body: "Watch EcoLens analyze an object in real time — showing Material Type, Recycling & DIY Potential (%), and an interactive Before/After DIY slider.",
        section: "ecolens",
        actionLabel: "🔍 Run Live Plastic Bottle Scan",
        autoAction: () => analyzeWithEcoLens("Plastic Bottle")
    },
    {
        icon: "🤝",
        title: "Live Demo: Zero-Money Circular Exchange",
        body: "Trade Books, Earbuds, Study Materials & Reusable Items peer-to-peer with ₹0 pricing, 1-to-1 chat, and +10 Trust Score on completed swaps.",
        section: "explore",
        actionLabel: "🔄 Highlight Live Marketplace"
    },
    {
        icon: "📊",
        title: "Live Demo: Real-Time Impact Dashboard",
        body: "Every scan, completed DIY project, and barter swap updates live database metrics — Objects Scanned, DIY Projects, Items Exchanged, and Waste Diverted.",
        section: "impact",
        actionLabel: "📊 Sync Live DB Metrics"
    }
];

let currentOnboardingStep = 0;

function clearTourHighlights() {
    document.querySelectorAll(".lc2-tour-highlight").forEach(el => el.classList.remove("lc2-tour-highlight"));
}

function openOnboarding(step = 0, runDemo = false) {
    currentOnboardingStep = step;
    const modal = document.getElementById("onboardingModal");
    if (!modal) return;
    modal.style.display = "flex";
    renderOnboardingSlide(runDemo);
}

function renderOnboardingSlide(runDemo = false) {
    const slide = ONBOARDING_SLIDES[currentOnboardingStep];
    const badge = document.getElementById("onboardingStepBadge");
    const body = document.getElementById("onboardingSlideBody");
    const actionWrap = document.getElementById("onboardingLiveActionWrap");
    const prevBtn = document.getElementById("onboardingPrevBtn");
    const nextBtn = document.getElementById("onboardingNextBtn");

    clearTourHighlights();
    const targetSec = document.getElementById(slide.section);
    if (targetSec && currentOnboardingStep > 0) {
        targetSec.classList.add("lc2-tour-highlight");
        targetSec.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (runDemo && typeof slide.autoAction === "function") {
        slide.autoAction();
    }

    if (badge) badge.textContent = `Step ${currentOnboardingStep + 1} of ${ONBOARDING_SLIDES.length} • Live Tour`;
    if (body) {
        body.innerHTML = `
            <div style="text-align:center;padding:6px 0;">
                <div style="font-size:44px;margin-bottom:8px;">${slide.icon}</div>
                <h3 style="color:var(--primary);margin-bottom:8px;font-size:20px;">${slide.title}</h3>
                <p style="color:var(--text-muted);font-size:14px;line-height:1.55;">${slide.body}</p>
            </div>
        `;
    }
    if (actionWrap) {
        const actions = {
            1: document.getElementById("ecolens")
                ? `<button type="button" onclick="analyzeWithEcoLens('Plastic Bottle')" style="width:100%;padding:9px 14px;border-radius:12px;border:1px solid var(--accent);background:var(--accent-light);color:var(--primary);font-weight:700;font-size:13px;cursor:pointer;">🔍 Run Live Plastic Bottle Scan</button>`
                : `<a href="/ecolens/?demo=bottle" onclick="completeOnboarding()" style="display:block;text-align:center;text-decoration:none;padding:9px 14px;border-radius:12px;border:1px solid var(--accent);background:var(--accent-light);color:var(--primary);font-weight:700;font-size:13px;">📷 Open EcoLens Page &amp; Run Live Demo →</a>`,
            2: document.getElementById("explore")
                ? ""
                : `<a href="/exchange/" onclick="completeOnboarding()" style="display:block;text-align:center;text-decoration:none;padding:9px 14px;border-radius:12px;border:1px solid var(--accent);background:var(--accent-light);color:var(--primary);font-weight:700;font-size:13px;">🔄 Open Circular Exchange Page →</a>`,
            3: document.getElementById("impact")
                ? ""
                : `<a href="/impact/" onclick="completeOnboarding()" style="display:block;text-align:center;text-decoration:none;padding:9px 14px;border-radius:12px;border:1px solid var(--accent);background:var(--accent-light);color:var(--primary);font-weight:700;font-size:13px;">📊 Open Live Impact Dashboard →</a>`
        };
        actionWrap.innerHTML = actions[currentOnboardingStep] || "";
    }
    if (prevBtn) prevBtn.style.visibility = currentOnboardingStep === 0 ? "hidden" : "visible";
    if (nextBtn) nextBtn.textContent = currentOnboardingStep === ONBOARDING_SLIDES.length - 1 ? "Finish & Explore ✓" : "Next Live Step →";
}

function prevOnboardingSlide() {
    if (currentOnboardingStep > 0) {
        currentOnboardingStep--;
        renderOnboardingSlide(true);
    }
}

function nextOnboardingSlide() {
    if (currentOnboardingStep < ONBOARDING_SLIDES.length - 1) {
        currentOnboardingStep++;
        renderOnboardingSlide(true);
    } else {
        completeOnboarding();
    }
}

async function completeOnboarding() {
    clearTourHighlights();
    const modal = document.getElementById("onboardingModal");
    if (modal) modal.style.display = "none";
    try { localStorage.setItem("lc2_tour_done", "true"); } catch (e) {}

    const user = getUser();
    if (user) {
        user.has_completed_onboarding = true;
        localStorage.setItem("loopcycleUser", JSON.stringify(user));
    }
    if (getAuthToken()) {
        try {
            await fetch(`${API_BASE_URL}/users/me/`, {
                method: "PATCH",
                headers: getAuthHeaders(true),
                body: JSON.stringify({ has_completed_onboarding: true })
            });
        } catch (e) {}
    }
}

// Close modals on background click or ESC
document.addEventListener("click", function (event) {
    if (event.target && event.target.id === "authModal") closeAuth();
    if (event.target && event.target.id === "profileModal") closeProfile();
    if (event.target && event.target.id === "actionModal") closeActionModal();
    if (event.target && event.target.id === "listingModal") closeListing();
});

document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
        closeAuth();
        closeProfile();
        closeListing();
        closeActionModal();
        closeLightbox();
    }
});

// =========================================================================
// INITIALIZE APP ON LOAD
// =========================================================================

window.addEventListener("DOMContentLoaded", () => {
    updateNav();
    if (document.getElementById("optionsContainer")) renderImpactAccordion();
    if (document.getElementById("listingGrid")) fetchListingsFromBackend("All");
    if (document.getElementById("kpiScanned")) loadLiveImpactStats();

    const params = new URLSearchParams(window.location.search);
    if (document.getElementById("disposalCentersList")) {
        loadDisposalCenters(params.get("material") || "");
    }
    if (document.getElementById("ecolens") && params.get("demo") === "bottle") {
        setTimeout(() => analyzeWithEcoLens("Plastic Bottle"), 250);
    }

    try {
        if (!localStorage.getItem("lc2_tour_done")) {
            setTimeout(() => openOnboarding(0, false), 450);
        }
    } catch (e) {}
});
