const $ = id => document.getElementById(id);
const rewards = [
  {id:"nitro",category:"DISCORD",name:"Discord Nitro",subtitle:"Discord membership reward",icon:"◆",image:"assets/discord-banner.jpg",accent:"#8d79ff",benefits:["Discord Nitro reward","Claim details checked by our team","Prepared for delivery after review"]},
  {id:"netflix",category:"NETFLIX",name:"Netflix Subscription",subtitle:"Netflix membership reward",icon:"N",image:"assets/netflix-logo.png",accent:"#e50914",benefits:["Netflix subscription reward","Submit your contact email","Never share your Netflix password"]},
  {id:"minecraft",category:"MINECRAFT",name:"Minecraft Redeem Code",subtitle:"Minecraft game code",icon:"⬡",image:"assets/minecraft-banner.jpg",accent:"#00d6a0",benefits:["Official redemption code","Ready for Java & Bedrock players","Prepared for delivery after review"]},
  {id:"roblox",category:"ROBLOX",name:"Roblox Gift Card",subtitle:"Roblox gift card reward",icon:"▣",image:"assets/roblox-logo.png",accent:"#ff5268",benefits:["Redeem your reward code","Enter your Roblox username","Never share your Roblox password"]},
  {id:"youtube",category:"YOUTUBE",name:"YouTube Subscribers",subtitle:"Channel growth reward",icon:"▶",accent:"#ff4568",benefits:["Channel growth reward request","Provide your channel URL","Claims are reviewed before fulfilment"]}
];
let activeClaimId = "";
let prefilledCode = "";
let adminUnlocked = false;
let deliveryInterval = null;
let toastTimer;

function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 3000);
}
function openModal(id) { $(id).classList.add("open"); $(id).setAttribute("aria-hidden","false"); }
function closeModal(id) { $(id).classList.remove("open"); $(id).setAttribute("aria-hidden","true"); }
document.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => closeModal(b.dataset.close)));
document.querySelectorAll(".modal-backdrop").forEach(m => m.addEventListener("click", e => { if (e.target === m) closeModal(m.id); }));

function renderRewards() {
  $("rewardsGrid").innerHTML = rewards.map(r => `<article class="reward-card" style="--accent:${r.accent}">
    <div class="card-top"><span class="category">${r.category}</span><span class="stock">Stock: <b>Check availability</b></span></div>
    <div class="reward-title"><div class="reward-icon ${r.image ? "has-image" : ""}">${r.image ? `<img src="${r.image}" alt="${r.category} reward">` : r.icon}</div>
    <div><h3>${r.name}</h3><p>${r.subtitle}</p></div></div>
    <ul class="benefits">${r.benefits.map(x => `<li>${x}</li>`).join("")}</ul>
    <button class="claim-btn" data-reward="${r.id}">Claim ${r.name} <span>→</span></button>
  </article>`).join("");
  document.querySelectorAll("[data-reward]").forEach(b => b.addEventListener("click", () => openClaim(b.dataset.reward)));
}
function openClaim(id) {
  const reward = rewards.find(r => r.id === id);
  $("claimForm").reset();
  $("rewardId").value = id;
  $("selectedReward").value = reward.name;
  $("claimTitle").textContent = `Claim ${reward.name}`;
  $("claimDescription").textContent = "Enter the reward code you received and the details needed to process your claim.";
  $("codeField").hidden = false;
  $("rewardCode").required = true;
  $("rewardCode").value = prefilledCode;
  prefilledCode = "";
  const accountLabels = {
    roblox: ["Your Roblox username", "Roblox username", "text"],
    netflix: ["Your Netflix contact email", "you@example.com", "email"],
    nitro: ["Your Discord username", "Discord username", "text"],
    minecraft: ["Your Minecraft username", "Minecraft username", "text"],
    youtube: ["Your YouTube channel URL", "https://youtube.com/@yourchannel", "url"]
  };
  const [label, placeholder, type] = accountLabels[id];
  $("accountLabel").textContent = label;
  $("discordName").placeholder = placeholder;
  $("discordName").type = type;
  $("discordName").value = "";
  openModal("claimModal");
}
function makeClaimMessage(data) {
  $("newClaimId").textContent = data.claim.claim_code;
  activeClaimId = data.claim.claim_code;
  startDeliveryCountdown(data.claim.delivery_due_at);
  closeModal("claimModal");
  openModal("successModal");
}


function startDeliveryCountdown(deadline) {
  if (deliveryInterval) clearInterval(deliveryInterval);
  const due = new Date(deadline).getTime();
  const output = $("deliveryTimer");
  const render = () => {
    const remaining = Math.max(0, due - Date.now());
    const days = Math.floor(remaining / 86400000);
    const hours = Math.floor((remaining % 86400000) / 3600000);
    const minutes = Math.floor((remaining % 3600000) / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    output.textContent = [days,hours,minutes,seconds].map(n => String(n).padStart(2,"0")).join(":");
    if (remaining <= 0) {
      clearInterval(deliveryInterval);
      output.textContent = "Delivery window reached";
    }
  };
  render();
  deliveryInterval = setInterval(render, 1000);
}

$("claimForm").addEventListener("submit", async e => {
  e.preventDefault();
  const button = $("claimForm").querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = "Checking code…";
  try {
    const response = await fetch("/api/claims", {
      method: "POST",
      headers: {"Content-Type":"application/json"},
      body: JSON.stringify({
        code: $("rewardCode").value.trim(),
        reward_id: $("rewardId").value,
        account_name: $("discordName").value.trim(),
        contact_email: $("email").value.trim(),
        details: $("details").value.trim()
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Claim could not be submitted.");
    makeClaimMessage(data);
  } catch (err) { toast(err.message); }
  finally { button.disabled = false; button.textContent = "Submit claim →"; }
});

$("copyClaim").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(activeClaimId); toast("Claim ID copied."); }
  catch { toast("Save this claim ID: " + activeClaimId); }
});
$("trackForm").addEventListener("submit", async e => {
  e.preventDefault();
  const code = $("trackId").value.trim().toUpperCase();
  try {
    const response = await fetch(`/api/track?code=${encodeURIComponent(code)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Claim not found.");
    const remaining = Math.max(0, new Date(data.claim.delivery_due_at).getTime() - Date.now());
    const days = Math.floor(remaining / 86400000), hours = Math.floor((remaining % 86400000) / 3600000);
    const minutes = Math.floor((remaining % 3600000) / 60000), seconds = Math.floor((remaining % 60000) / 1000);
    const timer = [days,hours,minutes,seconds].map(n => String(n).padStart(2,"0")).join(":");
    $("trackResult").innerHTML = `<b>${escapeHtml(data.claim.rewards?.name || "Reward")}</b> · ${escapeHtml(data.claim.claim_code)} <span class="result-pill">${escapeHtml(data.claim.status)}</span><br><small>Estimated delivery countdown: ${timer}</small>`;
  } catch (err) {
    $("trackResult").textContent = err.message;
  }
});
$("redeemForm").addEventListener("submit", e => {
  e.preventDefault();
  const code = $("redeemCode").value.trim();
  if (!code) return toast("Enter a reward code first.");
  prefilledCode = code;
  toast("Now choose the matching reward. Your code will be filled in automatically.");
  $("rewardsGrid").scrollIntoView({behavior:"smooth",block:"start"});
});

async function adminRequest(path, options = {}) {
  if (!adminUnlocked) throw new Error("Please unlock the admin dashboard again.");
  const response = await fetch(path, {
    credentials: "same-origin",
    ...options,
    headers: {
      "Content-Type":"application/json",
      ...(options.headers || {})
    }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Admin request failed.");
  return data;
}
function showAdminDashboard(email) {
  $("adminLoginForm").hidden = true;
  $("adminDashboard").hidden = false;
  $("adminSubtitle").textContent = "Authenticated administrator session.";
  $("adminSignedIn").textContent = `Signed in: ${email}`;
}
function showAdminLogin() {
  $("adminLoginForm").hidden = false;
  $("adminDashboard").hidden = true;
  $("adminSubtitle").textContent = "Enter the administrator password to continue.";
}
async function loadAdmin() {
  const data = await adminRequest("/api/admin/overview");
  $("totalClaims").textContent = data.stats.totalClaims;
  $("pendingClaims").textContent = data.stats.pending;
  $("approvedClaims").textContent = data.stats.approved;
  $("availableCodes").textContent = data.stats.availableCodes;
  $("adminClaims").innerHTML = data.claims.length ? data.claims.map(c => `<div class="admin-claim">
    <span><b>${escapeHtml(c.rewards?.name || c.reward_id)}</b><br><small>${escapeHtml(c.claim_code)} · ${escapeHtml(c.account_name)}</small><br><small>${new Date(c.created_at).toLocaleString()}</small></span>
    <span class="claim-actions"><b>${escapeHtml(c.status)}</b><br>
    <select data-status="${c.id}" aria-label="Update claim status">
      ${["pending","approved","rejected","delivered"].map(s => `<option value="${s}" ${c.status===s?"selected":""}>${s}</option>`).join("")}
    </select></span></div>`).join("") : '<p class="modal-sub">No claims have been submitted.</p>';
  document.querySelectorAll("[data-status]").forEach(select => select.addEventListener("change", async () => {
    try {
      await adminRequest("/api/admin/claims", {method:"PATCH",body:JSON.stringify({claim_id:select.dataset.status,status:select.value})});
      toast("Claim status updated.");
      await loadAdmin();
    } catch (err) { toast(err.message); }
  }));
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
$("adminOpen").addEventListener("click", () => openModal("adminModal"));
$("adminLoginForm").addEventListener("submit", async e => {
  e.preventDefault();
  const button = $("adminLoginButton");
  button.disabled = true;
  button.textContent = "Checking password…";
  try {
    const response = await fetch("/api/admin/login", {
      method:"POST",
      credentials:"same-origin",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({password:$("adminPassword").value})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not sign in.");
    adminUnlocked = true;
    showAdminDashboard("Administrator");
    await loadAdmin();
  } catch (err) {
    adminUnlocked = false;
    showAdminLogin();
    toast(err.message);
  } finally {
    button.disabled = false;
    button.textContent = "Unlock dashboard →";
  }
});
$("refreshAdmin").addEventListener("click", () => loadAdmin().catch(e => toast(e.message)));
$("adminLogout").addEventListener("click", async () => {
  await fetch("/api/admin/logout", {method:"POST", credentials:"same-origin"});
  adminUnlocked = false;
  showAdminLogin();
  $("adminPassword").value = "";
  toast("Signed out.");
});
$("importCodes").addEventListener("click", async () => {
  const codes = $("adminCodes").value.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  if (!codes.length) return toast("Paste at least one code.");
  const button = $("importCodes");
  button.disabled = true;
  try {
    const result = await adminRequest("/api/admin/codes", {
      method:"POST",
      body:JSON.stringify({reward_id:$("adminReward").value,codes})
    });
    $("adminCodes").value = "";
    toast(`${result.inserted} code(s) imported.`);
    await loadAdmin();
  } catch (err) { toast(err.message); }
  finally { button.disabled = false; }
});

$("jumpRedeem").addEventListener("click", () => $("redeemSection").scrollIntoView({behavior:"smooth",block:"center"}));
$("howItWorks").addEventListener("click", () => toast("Choose a reward, enter its one-time code and submit the claim."));
$("year").textContent = new Date().getFullYear();
renderRewards();
if (!configured) console.warn("Invite Rewards: set Supabase URL and anon key in config.js before launch.");
