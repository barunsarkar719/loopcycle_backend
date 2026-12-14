// Dynamic API URL: Works both locally and on Render!
const API_BASE_URL = window.location.origin + "/api";

// Put your Cloudinary Cloud Name here (or leave as test default)
const CLOUDINARY_CLOUD_NAME = "demo"; 
const CLOUDINARY_PRESET = "docs_upload_example_preset";

const CATEGORY_ICONS = {
    Books: "📚",
    Electronics: "💻",
    Furniture: "🪑",
    Vehicles: "🚲"
};

let selectedCategory = "All";
let cachedListings = [];

function getUser() {
    try {
        return JSON.parse(localStorage.getItem("loopcycleUser") || "null");
    } catch (error) {
        return null;
    }
}

// =========================================================================
// GOOGLE OAUTH ONE-TAP / BUTTON INTEGRATION
// =========================================================================

window.addEventListener("load", function () {
    // Check if Google Client Library is loaded
    if (window.google && window.google.accounts) {
        try {
            google.accounts.id.initialize({
                // Public test client id; replace with your own Google Client ID when ready
                client_id: "511828570984-25dlm4dgm22ke6a83epivsv21n4q8mdg.apps.googleusercontent.com",
                callback: handleGoogleCredentialResponse,
                auto_select: false
            });

            const loginBtnDiv = document.getElementById("googleSignInBtn");
            const signupBtnDiv = document.getElementById("googleSignUpBtn");

            if (loginBtnDiv) {
                google.accounts.id.renderButton(loginBtnDiv, {
                    theme: "outline",
                    size: "large",
                    width: 280,
                    text: "continue_with"
                });
            }
            if (signupBtnDiv) {
                google.accounts.id.renderButton(signupBtnDiv, {
                    theme: "outline",
                    size: "large",
                    width: 280,
                    text: "signup_with"
                });
            }
        } catch (e) {
            console.log("Google Auth initialized in offline/fallback mode.");
        }
    }
});

async function handleGoogleCredentialResponse(response) {
    try {
        // Decode Google JWT Token payload safely
        const base64Url = response.credential.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(atob(base64).split('').map(c => {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));

        const googleUser = JSON.parse(jsonPayload);

        // Send verified Google user to our Django backend!
        const res = await fetch(`${API_BASE_URL}/auth/verify/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                firebase_uid: "google_" + googleUser.sub,
                email: googleUser.email,
                name: googleUser.name,
                device_fingerprint_id: "google_verified_device"
            })
        });

        const data = await res.json();
        if (res.ok) {
            localStorage.setItem("loopcycleUser", JSON.stringify(data.user));
            if (data.token) localStorage.setItem("loopcycleToken", data.token);
            localStorage.setItem("loopcycleLoggedIn", "true");
            updateNav();
            closeAuth();
            alert(`Verified with Google! Welcome, ${data.user.name}.`);
        } else {
            alert(data.error || "Google verification failed.");
        }
    } catch (err) {
        console.error("Google Auth error:", err);
        alert("Could not process Google login. Try email login.");
    }
}

// =========================================================================
// STANDARD AUTHENTICATION FALLBACK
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

async function signupUser(event) {
    event.preventDefault();

    const name = document.getElementById("signupName").value.trim();
    const email = document.getElementById("signupEmail").value.trim();
    const password = document.getElementById("signupPassword").value;

    if (!name || !email || !password) {
        alert("Please fill in all fields.");
        return;
    }

    try {
        const pseudoUid = "usr_" + btoa(email).replace(/=/g, "").slice(0, 16);

        const response = await fetch(`${API_BASE_URL}/auth/verify/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                firebase_uid: pseudoUid,
                email: email,
                name: name,
                device_fingerprint_id: "browser_session_" + Date.now()
            })
        });

        const data = await response.json();

        if (response.ok) {
            localStorage.setItem("loopcycleUser", JSON.stringify(data.user));
            localStorage.setItem("loopcycleLoggedIn", "true");
            updateNav();
            closeAuth();
            alert(`Account created! Welcome, ${data.user.name}.`);
        } else {
            alert(data.error || "Signup failed.");
        }
    } catch (err) {
        console.error("Auth error:", err);
        alert("Could not connect to Django server.");
    }
}

async function loginUser(event) {
    event.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    if (!email || !password) {
        alert("Please enter email and password.");
        return;
    }

    try {
        const pseudoUid = "usr_" + btoa(email).replace(/=/g, "").slice(0, 16);

        const response = await fetch(`${API_BASE_URL}/auth/verify/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                firebase_uid: pseudoUid,
                email: email
            })
        });

        const data = await response.json();

        if (response.ok) {
            localStorage.setItem("loopcycleUser", JSON.stringify(data.user));
            localStorage.setItem("loopcycleLoggedIn", "true");
            updateNav();
            closeAuth();
            alert(`Welcome back, ${data.user.name}!`);
        } else {
            alert(data.error || "Login failed.");
        }
    } catch (err) {
        console.error("Login error:", err);
        alert("Could not connect to server.");
    }
}

function logoutUser() {
    localStorage.removeItem("loopcycleLoggedIn");
    localStorage.removeItem("loopcycleUser");
    closeProfile();
    updateNav();
    alert("Logged out successfully.");
}

function updateNav() {
    const loggedIn = localStorage.getItem("loopcycleLoggedIn") === "true";
    const loginBtn = document.querySelector(".login");
    const signupBtn = document.querySelector(".signup");
    const accountNav = document.getElementById("accountNav");

    if (loginBtn) loginBtn.style.display = loggedIn ? "none" : "";
    if (signupBtn) signupBtn.style.display = loggedIn ? "none" : "";
    if (accountNav) accountNav.style.display = loggedIn ? "inline-block" : "none";
}

// =========================================================================
// MARKETPLACE LISTINGS
// =========================================================================

async function fetchListingsFromBackend(categoryName = "All") {
    try {
        let url = `${API_BASE_URL}/listings/`;
        if (categoryName !== "All") {
            url += `?category=${categoryName.toLowerCase()}`;
        }

        const response = await fetch(url);
        if (!response.ok) throw new Error("Failed to fetch");

        cachedListings = await response.json();
        renderListingsUI(categoryName);
    } catch (err) {
        console.error("Error loading listings:", err);
    }
}

function renderListings(categoryName) {
    selectedCategory = categoryName;
    fetchListingsFromBackend(categoryName);
}

function renderListingsUI(categoryName) {
    const grid = document.getElementById("listingGrid");
    const title = document.getElementById("listingTitle");
    const count = document.getElementById("listingCount");
    if (!grid || !title || !count) return;

    title.textContent = categoryName === "All" ? "All marketplace items" : `${categoryName} items`;
    count.textContent = `${cachedListings.length} ${cachedListings.length === 1 ? "item" : "items"}`;

    if (!cachedListings.length) {
        grid.innerHTML = `
            <div class="empty-listings" style="grid-column:1/-1">
                <strong>No items listed here yet.</strong><br>
                <span>Be the first person to give something a second loop.</span>
            </div>`;
        return;
    }

    grid.innerHTML = cachedListings.map(makeListingCard).join("");
}

function makeListingCard(item) {
    const catFormatted = item.category.charAt(0).toUpperCase() + item.category.slice(1);
    const icon = CATEGORY_ICONS[catFormatted] || "♻️";
    const photo = (item.photo_urls && item.photo_urls.length > 0)
        ? `<img src="${item.photo_urls[0]}" alt="${escapeHtml(item.title)}" style="width:100%; height:100%; object-fit:cover;">`
        : icon;

    const priceText = item.price
        ? `₹${item.price}`
        : item.transaction_type === "rent"
            ? "Rental"
            : "Barter / Free";

    const sellerName = item.seller_details ? item.seller_details.name : "Loop Member";
    const trustScore = item.seller_details ? item.seller_details.trust_score : 0;

    return `
        <article class="listing-card">
            <div class="listing-photo">${photo}</div>
            <div class="listing-body">
                <span class="listing-badge">${item.transaction_type.toUpperCase()}</span>
                <h4>${escapeHtml(item.title)}</h4>
                <p>${escapeHtml(item.description)}</p>
                <div class="listing-price">${priceText}</div>
                <div class="listing-meta">
                    <span>${escapeHtml(item.condition)}</span>
                    <span>by ${escapeHtml(sellerName)} (⭐ ${trustScore})</span>
                </div>
                <div class="listing-actions">
                    <button class="listing-action-btn" type="button" onclick="contactListing('${item.id}')">
                        ${item.transaction_type === "sell" ? "Buy via Escrow" : item.transaction_type === "rent" ? "Rent" : "Barter"}
                    </button>
                    <button class="listing-action-btn secondary" type="button" onclick="viewListing('${item.id}')">View details</button>
                </div>
            </div>
        </article>
    `;
}

// =========================================================================
// REAL CLOUDINARY PHOTO UPLOAD + CREATE LISTING
// =========================================================================

function openListing() {
    if (localStorage.getItem("loopcycleLoggedIn") !== "true") {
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
    reader.onload = function(e) {
        preview.innerHTML = `<img src="${e.target.result}" alt="Preview" style="max-height:120px; border-radius:8px;">`;
    };
    reader.readAsDataURL(file);
}

// Cloudinary Direct Upload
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
        console.warn("Cloudinary direct upload fallback to local preview.");
        return "";
    }
}

async function saveListing(event) {
    event.preventDefault();

    const user = getUser();
    if (!user) {
        closeListing();
        openAuth("login");
        return;
    }

    const title = document.getElementById("itemTitle").value.trim();
    const categoryName = document.getElementById("itemCategory").value.toLowerCase();
    const typeEl = document.querySelector('input[name="itemType"]:checked');
    const rawType = typeEl ? typeEl.value.toLowerCase() : "buy";
    const transactionType = (rawType === "buy") ? "sell" : (rawType === "exchange") ? "barter" : rawType;
    const condition = document.getElementById("itemCondition").value === "Used" ? "broken" : "working";
    const priceVal = document.getElementById("itemPrice").value.trim();
    const description = document.getElementById("itemDescription").value.trim();

    // Check for photo file
    const photoInput = document.getElementById("itemPhoto");
    let photoUrls = [];

    if (photoInput && photoInput.files && photoInput.files[0]) {
        const uploadedUrl = await uploadPhotoToCloudinary(photoInput.files[0]);
        if (uploadedUrl) {
            photoUrls.push(uploadedUrl);
        }
    }

    const payload = {
        seller: user.id,
        title: title,
        description: description,
        category: categoryName,
        transaction_type: transactionType,
        condition: condition,
        price: transactionType === "barter" ? null : (parseFloat(priceVal) || null),
        photo_urls: photoUrls
    };

    try {
        const response = await fetch(`${API_BASE_URL}/listings/`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            alert("Item published successfully to the live marketplace!");
            closeListing();
            document.getElementById("listingForm").reset();
            const preview = document.getElementById("photoPreview");
            if (preview) preview.innerHTML = "Choose a photo of your item";
            fetchListingsFromBackend(selectedCategory);
        } else {
            const err = await response.json();
            alert("Could not post: " + JSON.stringify(err));
        }
    } catch (err) {
        console.error("Save listing error:", err);
        alert("Could not connect to Django server.");
    }
}

// =========================================================================
// ESCROW / TRANSACTIONS
// =========================================================================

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

    const price = item.price ? `₹${item.price}` : "Barter / Free";
    const seller = item.seller_details ? item.seller_details.name : "Member";
    const trust = item.seller_details ? item.seller_details.trust_score : 0;

    let brokenWarning = "";
    if (item.condition === "broken") {
        brokenWarning = `
            <div style="background:#fff3cd; color:#856404; padding:12px; border-radius:8px; margin:12px 0;">
                ⚠️ <strong>SDG 12 Alert:</strong> Item is marked as broken. 
                <br><a href="${API_BASE_URL}/e-waste-centers/?city=Bengaluru" target="_blank" style="color:#004085; text-decoration:underline; font-weight:600;">
                    Click here to view authorized CPCB E-Waste Centers
                </a>
            </div>`;
    }

    document.getElementById("actionModalBody").innerHTML = `
        <div class="action-item-head">
            <div>
                <h3>${escapeHtml(item.title)}</h3>
                <p>${escapeHtml(item.category)} · ${escapeHtml(item.transaction_type)}</p>
            </div>
        </div>
        ${brokenWarning}
        <div class="action-details">
            <p><strong>Description:</strong> ${escapeHtml(item.description)}</p>
            <p><strong>Condition:</strong> ${escapeHtml(item.condition)}</p>
            <p><strong>Price:</strong> ${escapeHtml(price)}</p>
            <p><strong>Seller:</strong> ${escapeHtml(seller)} (⭐ ${trust} Trust Score)</p>
        </div>
        <button class="primary-btn action-confirm" type="button" onclick="contactListing('${item.id}')">
            ${item.transaction_type === "sell" ? "Buy via Escrow" : "Proceed with Loop"}
        </button>
    `;
    openActionModal();
}

function contactListing(id) {
    const item = getListingById(id);
    if (!item) return;

    const user = getUser();
    if (!user) {
        closeActionModal();
        openAuth("login");
        return;
    }

    if (item.seller === user.id) {
        alert("You cannot buy your own item!");
        return;
    }

    const price = item.price ? `₹${item.price}` : "Barter exchange";

    document.getElementById("actionModalBody").innerHTML = `
        <div class="success-box">
            <div class="success-icon">🛡️</div>
            <h3>LoopCycle Escrow Protection</h3>
            <p>Your payment is <strong>held safely in escrow</strong>. The seller only receives payout after you confirm delivery.</p>
        </div>
        <div class="action-details">
            <p><strong>Item:</strong> ${escapeHtml(item.title)}</p>
            <p><strong>Amount:</strong> ${escapeHtml(price)}</p>
            <p><strong>Seller:</strong> ${escapeHtml(item.seller_details ? item.seller_details.name : "Seller")}</p>
        </div>
        <button class="primary-btn action-confirm" type="button" onclick="confirmEscrowPurchase('${item.id}')">
            Confirm & Place Payment in Escrow →
        </button>
    `;
    openActionModal();
}

async function confirmEscrowPurchase(listingId) {
    alert("LoopCycle 2.0 is a zero-money barter platform. Use Barter Offers to trade!");
}

// =========================================================================
// PROFILE MODAL
// =========================================================================

function openProfile() {
    const user = getUser();
    if (!user) {
        openAuth("login");
        return;
    }

    const nameEl = document.getElementById("profileName");
    if (nameEl) nameEl.textContent = user.name || "Loop Member";

    const emailEl = document.getElementById("profileEmail");
    if (emailEl) emailEl.textContent = user.email || "";

    const avatarEl = document.getElementById("profileAvatar");
    if (avatarEl) avatarEl.textContent = (user.name || "U").charAt(0).toUpperCase();

    const trustEl = document.getElementById("profileTrustScore");
    if (trustEl) trustEl.textContent = user.trust_score || 0;

    const myItems = cachedListings.filter(item => item.seller === user.id);
    const countEl = document.getElementById("profileItemCount");
    if (countEl) countEl.textContent = myItems.length;

    const listingsBox = document.getElementById("profileListings");
    if (listingsBox) {
        if (!myItems.length) {
            listingsBox.innerHTML = '<div class="profile-empty">No items listed yet. Click "+ List an item" to add one.</div>';
        } else {
            listingsBox.innerHTML = myItems.map(item => `
                <div class="profile-list-item" style="padding: 10px; border-bottom: 1px solid #eee; display: flex; justify-content: space-between;">
                    <strong>${escapeHtml(item.title)}</strong> 
                    <span>${escapeHtml(item.transaction_type)} (${item.price ? '₹' + item.price : 'Barter'})</span>
                </div>
            `).join("");
        }
    }

    // Safely open the profile modal
    const modal = document.getElementById("profileModal");
    if (modal) {
        modal.classList.add("active");
    }
}
function closeProfile() {
    const modal = document.getElementById("profileModal");
    if (modal) modal.classList.remove("active");
}

// =========================================================================
// NAVIGATION & SEARCH
// =========================================================================

function category(name) {
    selectedCategory = name;
    fetchListingsFromBackend(name);

    document.querySelectorAll(".category").forEach(function(card) {
        card.classList.remove("active");
        const heading = card.querySelector("h3");
        if (heading && heading.textContent.trim() === name) {
            card.classList.add("active");
        }
    });

    const res = document.getElementById("listingResults");
    if (res) res.scrollIntoView({ behavior: "smooth", block: "start" });
}

function explore() {
    selectedCategory = "All";
    const section = document.getElementById("explore");
    if (section) section.scrollIntoView({ behavior: "smooth" });
    fetchListingsFromBackend("All");
}

function sellItem() {
    openListing();
}

function searchItem() {
    const input = document.getElementById("searchInput");
    const value = input ? input.value.trim().toLowerCase() : "";

    if (!value) {
        alert("Please enter a keyword to search.");
        return;
    }

    const matches = cachedListings.filter(item =>
        item.title.toLowerCase().includes(value) ||
        item.category.toLowerCase().includes(value) ||
        item.description.toLowerCase().includes(value)
    );

    const grid = document.getElementById("listingGrid");
    const title = document.getElementById("listingTitle");
    const count = document.getElementById("listingCount");

    if (!grid || !title || !count) return;

    title.textContent = `Search results for "${escapeHtml(value)}"`;
    count.textContent = `${matches.length} ${matches.length === 1 ? "item" : "items"}`;

    grid.innerHTML = matches.length
        ? matches.map(makeListingCard).join("")
        : '<div class="empty-listings" style="grid-column:1/-1">No matching items found.</div>';

    const res = document.getElementById("listingResults");
    if (res) res.scrollIntoView({ behavior: "smooth", block: "start" });
}

function escapeHtml(value) {
    return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// Close modals on background click or ESC
document.addEventListener("click", function(event) {
    if (event.target && event.target.id === "authModal") closeAuth();
    if (event.target && event.target.id === "profileModal") closeProfile();
    if (event.target && event.target.id === "actionModal") closeActionModal();
    if (event.target && event.target.id === "listingModal") closeListing();
});

document.addEventListener("keydown", function(event) {
    if (event.key === "Escape") {
        closeAuth();
        closeProfile();
        closeListing();
        closeActionModal();
    }
});

// Initialize on page load
updateNav();
fetchListingsFromBackend("All");


// =========================================================================
// ECOLENS AI SCANNER (PHASE 2)
// =========================================================================

let ecoLensSelectedFile = null;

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

async function analyzeWithEcoLens(hintOverride) {
    const resultBox = document.getElementById("ecolensResultBox");
    const btn = document.getElementById("ecolensAnalyzeBtn");
    const hintInput = document.getElementById("ecolensHintInput");
    const objectHint = (typeof hintOverride === "string" && hintOverride.trim())
        ? hintOverride.trim()
        : (hintInput ? hintInput.value.trim() : "");

    if (!ecoLensSelectedFile && !objectHint) {
        alert("Please snap/upload an image or type an object name (or click a Quick Demo Scan).");
        return;
    }

    if (hintInput && typeof hintOverride === "string") {
        hintInput.value = hintOverride;
    }

    if (btn) {
        btn.disabled = true;
        btn.textContent = "Analyzing...";
    }
    if (resultBox) {
        resultBox.style.display = "block";
        resultBox.innerHTML = `<p style="color: var(--text-muted); font-size: 14px;">Scanning object with EcoLens...</p>`;
    }

    try {
        const formData = new FormData();
        if (ecoLensSelectedFile) {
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

        if (!res.ok) {
            throw new Error(data.error || "Analysis failed");
        }

        if (user && data.user_objects_scanned !== null && data.user_objects_scanned !== undefined) {
            user.objects_scanned = data.user_objects_scanned;
            localStorage.setItem("loopcycleUser", JSON.stringify(user));
        }

        recordLc2Impact("scan", `Scanned ${data.scan.object_name} (+1 kg potential)`);
        renderEcoLensResult(data.scan);
    } catch (err) {
        if (resultBox) {
            resultBox.innerHTML = `<p style="color: #b91c1c; font-size: 14px;">Could not analyze object: ${escapeHtml(err.message)}</p>`;
        }
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = "Analyze with EcoLens →";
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

function completeEcoLensDiy(afterLabel) {
    recordLc2Impact("diy", `Completed DIY: ${afterLabel || "Upcycled Project"} (+2 kg diverted)`);
    const btn = document.getElementById("lc2CompleteDiyBtn");
    if (btn) {
        btn.textContent = "✓ DIY Logged to Impact Dashboard!";
        btn.disabled = true;
        btn.style.opacity = "0.8";
    }
    updateEcoLensCompareSlider(100);
    const slider = document.getElementById("lc2CompareSlider");
    if (slider) slider.value = 100;
}

const LC2_IMPACT_KEY = "lc2_backend_impact_v1";
const lc2ImpactState = (() => {
    try {
        const raw = localStorage.getItem(LC2_IMPACT_KEY);
        if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
        scanned: 1284,
        diy: 412,
        exchanged: 896,
        wasteKg: 1940,
        feed: [
            { text: "Scanned Reusable Plastic Bottle (+1 kg potential)", time: "Ready" },
            { text: "Completed DIY: Self-Watering Desk Planter (+2 kg diverted)", time: "Ready" }
        ]
    };
})();

function renderLc2ImpactDashboard() {
    const s = document.getElementById("kpiScanned");
    const d = document.getElementById("kpiDiy");
    const e = document.getElementById("kpiExchanged");
    const w = document.getElementById("kpiWaste");
    const c = document.getElementById("kpiCo2");
    const b = document.getElementById("impactLevelBadge");
    const f = document.getElementById("impactFeedList");
    if (s) s.textContent = lc2ImpactState.scanned.toLocaleString();
    if (d) d.textContent = lc2ImpactState.diy.toLocaleString();
    if (e) e.textContent = lc2ImpactState.exchanged.toLocaleString();
    if (w) w.textContent = lc2ImpactState.wasteKg.toLocaleString() + " kg";
    if (c) c.textContent = Math.round(lc2ImpactState.wasteKg * 2.5).toLocaleString() + " kg CO₂";
    if (b) {
        const total = lc2ImpactState.scanned + lc2ImpactState.diy + lc2ImpactState.exchanged;
        b.textContent = total >= 2610 ? "🏆 Circular Champion" : total >= 2595 ? "🌿 Eco Maker" : "🌱 Seedling";
    }
    if (f) {
        f.innerHTML = (lc2ImpactState.feed || []).map(item =>
            `<li style="display:flex;justify-content:space-between;gap:10px;background:rgba(255,255,255,0.08);padding:7px 10px;border-radius:8px;"><span>${escapeHtml(item.text)}</span><span style="opacity:0.7;">${escapeHtml(item.time)}</span></li>`
        ).join("");
    }
}

function resetLc2Impact() {
    lc2ImpactState.scanned = 1284;
    lc2ImpactState.diy = 412;
    lc2ImpactState.exchanged = 896;
    lc2ImpactState.wasteKg = 1940;
    lc2ImpactState.feed = [
        { text: "Scanned Reusable Plastic Bottle (+1 kg potential)", time: "Reset" },
        { text: "Completed DIY: Self-Watering Desk Planter (+2 kg diverted)", time: "Reset" }
    ];
    try { localStorage.setItem(LC2_IMPACT_KEY, JSON.stringify(lc2ImpactState)); } catch (e) {}
    renderLc2ImpactDashboard();
}

function recordLc2Impact(type, text) {
    if (type === "scan") { lc2ImpactState.scanned += 1; lc2ImpactState.wasteKg += 1; }
    if (type === "diy") { lc2ImpactState.diy += 1; lc2ImpactState.wasteKg += 2; }
    if (type === "exchange") { lc2ImpactState.exchanged += 1; lc2ImpactState.wasteKg += 3; }
    const now = new Date();
    const t = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    lc2ImpactState.feed = [{ text, time: t }, ...(lc2ImpactState.feed || [])].slice(0, 8);
    try { localStorage.setItem(LC2_IMPACT_KEY, JSON.stringify(lc2ImpactState)); } catch (e) {}
    renderLc2ImpactDashboard();
}

document.addEventListener("DOMContentLoaded", renderLc2ImpactDashboard);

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
                    <h3 style="margin: 0; color: var(--primary); font-size: 18px;">${escapeHtml(scan.object_name)}</h3>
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
                <div style="font-size: 13px; font-weight: 700; color: var(--primary); margin-bottom: 6px;">🛠️ Student-Friendly DIY Ideas</div>
                <ul style="margin: 0; padding-left: 18px; font-size: 13.5px; color: var(--text);">
                    ${ideas.map(idea => `<li style="margin-bottom: 4px;">${escapeHtml(idea)}</li>`).join("")}
                </ul>
            </div>

            <div style="border: 1px solid var(--accent); background: #18201c; color: #f7f7ef; padding: 14px; border-radius: 14px; margin-bottom: 14px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                    <span style="font-size: 12px; font-weight: 700; color: #7ef2c4;">✨ Interactive Before / After DIY Visualization</span>
                    <span style="font-size: 11px; color: #cbd5d0;">Drag slider to compare</span>
                </div>
                <div style="position: relative; height: 115px; border-radius: 12px; overflow: hidden; background: #262220;">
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
// PHASE 3: AUTH HEADERS, BARTER OFFERS, 1-TO-1 CHAT & DISPOSAL CENTERS
// =========================================================================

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

function openBarterModal(listingId) {
    const user = getUser();
    if (!user || !getAuthToken()) {
        alert("Please log in first to propose a barter.");
        openAuth("login");
        return;
    }
    const item = getListingById(listingId);
    if (!item) return;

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
        <h3 style="margin-bottom:8px;color:var(--primary);">Propose Barter for "${escapeHtml(item.title)}"</h3>
        ${item.looking_for ? `<p style="font-size:13px;color:var(--text-muted);margin-bottom:12px;">Looking for: <strong>${escapeHtml(item.looking_for)}</strong></p>` : ""}
        <form onsubmit="submitBarterOffer(event, '${item.id}')">
            ${myOptions}
            <label style="display:block;font-size:13px;font-weight:600;margin-bottom:6px;">Describe what you're offering to trade:</label>
            <textarea id="barterOfferDesc" required rows="3" placeholder="e.g. Scientific calculator (like new) + notebook" style="width:100%;padding:10px;border:1px solid var(--border);border-radius:10px;margin-bottom:12px;"></textarea>
            <button type="submit" class="primary-btn" style="width:100%;">Send Barter Offer →</button>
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
        document.getElementById("actionModalBody").innerHTML = `
            <div class="success-box">
                <div class="success-icon">🤝</div>
                <h3>Barter Offer Sent!</h3>
                <p>You can track and manage this offer in your Profile.</p>
                <button class="primary-btn" type="button" onclick="closeActionModal()">Done</button>
            </div>
        `;
    } catch (err) {
        alert(err.message);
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
            }
            recordLc2Impact("exchange", "Completed zero-money Circular Exchange (+3 kg diverted)");
            fetchListingsFromBackend();
        }
        loadProfileOffers();
    } catch (err) {
        alert(err.message);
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
        alert("Please log in to send a message.");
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
        alert(err.message);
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
    if (sec) sec.scrollIntoView({ behavior: "smooth" });
    loadDisposalCenters(materialHint);
}

window.addEventListener("load", () => {
    loadDisposalCenters();
});


// =========================================================================
// PHASE 4: PWA SERVICE WORKER, SDG 12 MICRO-TIPS & 3-STEP ONBOARDING
// =========================================================================

if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
    });
}

const SDG12_MICRO_TIPS = [
    "SDG 12 Tip: Extending a laptop's life by just 1 year cuts its carbon footprint by ~25%.",
    "SDG 12 Tip: Sharing or bartering 1 textbook saves ~1.2 kg of paper & printing emissions.",
    "SDG 12 Tip: Clean, dry plastics and e-waste are 3x more likely to be recycled properly."
];

function getRandomSDG12Tip() {
    return SDG12_MICRO_TIPS[Math.floor(Math.random() * SDG12_MICRO_TIPS.length)];
}

const ONBOARDING_SLIDES = [
    {
        icon: "🌍",
        title: "Welcome to LoopCycle 2.0",
        body: "A zero-money Circular Economy platform for students. Trade items peer-to-peer, reduce campus waste, and support UN SDG 12."
    },
    {
        icon: "📷",
        title: "EcoLens AI Scanner",
        body: "Snap or upload any item to see its material, Recycling & DIY Potential (%), disposal steps, and a Before/After reuse concept."
    },
    {
        icon: "🤝",
        title: "Zero-Money Circular Exchange",
        body: "Propose barters, chat 1-to-1 to pick a meetup spot, and complete exchanges to earn +10 Trust Score."
    }
];

let currentOnboardingStep = 0;

function openOnboarding(step = 0) {
    currentOnboardingStep = step;
    const modal = document.getElementById("onboardingModal");
    if (!modal) return;
    modal.style.display = "flex";
    renderOnboardingSlide();
}

function renderOnboardingSlide() {
    const slide = ONBOARDING_SLIDES[currentOnboardingStep];
    const badge = document.getElementById("onboardingStepBadge");
    const body = document.getElementById("onboardingSlideBody");
    const prevBtn = document.getElementById("onboardingPrevBtn");
    const nextBtn = document.getElementById("onboardingNextBtn");

    if (badge) badge.textContent = `Step ${currentOnboardingStep + 1} of ${ONBOARDING_SLIDES.length}`;
    if (body) {
        body.innerHTML = `
            <div style="text-align:center;padding:8px 0;">
                <div style="font-size:42px;margin-bottom:10px;">${slide.icon}</div>
                <h3 style="color:var(--primary);margin-bottom:8px;">${slide.title}</h3>
                <p style="color:var(--text-muted);font-size:14px;line-height:1.5;">${slide.body}</p>
            </div>
        `;
    }
    if (prevBtn) prevBtn.style.visibility = currentOnboardingStep === 0 ? "hidden" : "visible";
    if (nextBtn) nextBtn.textContent = currentOnboardingStep === ONBOARDING_SLIDES.length - 1 ? "Get Started ✓" : "Next →";
}

function prevOnboardingSlide() {
    if (currentOnboardingStep > 0) {
        currentOnboardingStep--;
        renderOnboardingSlide();
    }
}

function nextOnboardingSlide() {
    if (currentOnboardingStep < ONBOARDING_SLIDES.length - 1) {
        currentOnboardingStep++;
        renderOnboardingSlide();
    } else {
        completeOnboarding();
    }
}

async function completeOnboarding() {
    const modal = document.getElementById("onboardingModal");
    if (modal) modal.style.display = "none";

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

window.addEventListener("load", () => {
    const user = getUser();
    if (user && user.has_completed_onboarding === false) {
        openOnboarding(0);
    }
});
