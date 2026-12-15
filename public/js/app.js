const STORAGE_KEY = "uno_mobile_original_state_v1";

const defaultState = {
  loggedIn: false,
  name: "Player",
  phone: "",
  avatar: "",
  level: 1,
  xp: 0,
  coins: 5000,
  gems: 50,
  matches: 0,
  wins: 0,
  friendsStake: 500,
  friendsPayout: "winnerAll",
  rooms: {},
  payments: [],
  messages: []
};

let state = loadState();
let authMode = "login";
let selectedPayMethod = "bKash";
let selectedPackage = null;
let currentMode = "classic";
let currentPot = 2000;
let hand = [];
let topCard = { color: "red", value: "7" };
let pendingWildIndex = null;
let seats = [];

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? { ...defaultState, ...JSON.parse(saved) } : { ...defaultState };
  } catch {
    return { ...defaultState };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => t.classList.add("hidden"), 2600);
}

/* AUTHENTICATION */
function switchAuthTab(mode) {
  authMode = mode;
  document.getElementById("tab-login").classList.toggle("active", mode === "login");
  document.getElementById("tab-signup").classList.toggle("active", mode === "signup");
  document.getElementById("signup-name-group").classList.toggle("hidden", mode === "login");
  document.getElementById("auth-submit-btn").textContent = mode === "login" ? "LOG IN" : "CREATE ACCOUNT";
}

function handleAuthSubmit(e) {
  e.preventDefault();
  const phone = document.getElementById("auth-phone").value.trim();
  const nameInput = document.getElementById("auth-name").value.trim();
  if (phone.length < 10) {
    showToast("Enter a valid 10-digit mobile number");
    return;
  }
  state.loggedIn = true;
  state.phone = "+880" + phone;
  if (authMode === "signup" && nameInput) {
    state.name = nameInput;
  } else if (!state.name || state.name === "Player") {
    state.name = "Player_" + phone.slice(-4);
  }
  saveState();
  enterHome();
}

function handleGoogleLogin() {
  state.loggedIn = true;
  if (!state.name || state.name === "Player") {
    state.name = "Google_Player";
  }
  saveState();
  enterHome();
}

function logoutUser() {
  state.loggedIn = false;
  saveState();
  closeModal("modal-settings");
  showScreen("screen-auth");
}

function enterHome() {
  syncUI();
  showScreen("screen-home");
}

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  document.getElementById(id).classList.add("active");
}

/* SYNC USER UI */
function syncUI() {
  document.getElementById("top-player-name").textContent = state.name;
  document.getElementById("modal-player-name").textContent = state.name;
  document.getElementById("top-coins").textContent = state.coins.toLocaleString();
  document.getElementById("top-gems").textContent = state.gems.toLocaleString();
  document.getElementById("top-xp-fill").style.width = `${state.xp % 100}%`;

  document.getElementById("top-avatar-frame").innerHTML = renderLevelAvatarFrame(state.level, state.avatar, 44);
  document.getElementById("modal-avatar-frame").innerHTML = renderLevelAvatarFrame(state.level, state.avatar, 86);

  document.getElementById("stat-matches").textContent = state.matches;
  document.getElementById("stat-wins").textContent = state.wins;
  const rate = state.matches > 0 ? Math.round((state.wins / state.matches) * 100) : 0;
  document.getElementById("stat-winrate").textContent = rate + "%";

  renderPaymentHistory();
  renderChatMessages();
}

/* CUSTOM PROFILE PHOTO UPLOAD */
function handleAvatarUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    state.avatar = reader.result;
    saveState();
    syncUI();
    showToast("Profile photo updated!");
  };
  reader.readAsDataURL(file);
}

/* MODALS */
function openModal(id) {
  syncUI();
  document.getElementById(id).classList.remove("hidden");
}

function closeModal(id) {
  document.getElementById(id).classList.add("hidden");
}

function openShopModal() {
  document.getElementById("checkout-box").classList.add("hidden");
  openModal("modal-shop");
}

/* FRIENDS ROOM (CODE SEARCH + COIN BETTING, NO INVITES) */
function selectStake(amount, btn) {
  state.friendsStake = amount;
  document.querySelectorAll(".stake-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  document.getElementById("friends-pot-preview").textContent = (amount * 4).toLocaleString() + " 🪙";
}

function createFriendsRoom() {
  const stake = state.friendsStake;
  if (state.coins < stake) {
    showToast("Not enough coins for this wager!");
    return;
  }
  const payout = document.getElementById("payout-rule").value;
  state.friendsPayout = payout;
  const code = String(Math.floor(100000 + Math.random() * 900000));
  state.rooms[code] = { code, stake, payout, host: state.name };
  state.coins -= stake;
  saveState();
  syncUI();
  closeModal("modal-friends-room");
  showToast(`Room ${code} Created! Share code to join.`);
  startMatch("friendsRoom", { code, stake, payout });
}

function joinRoomByCode() {
  const code = document.getElementById("room-code-input").value.trim();
  if (code.length !== 6) {
    showToast("Enter a valid 6-digit room code");
    return;
  }
  const room = state.rooms[code] || { code, stake: 500, payout: "winnerAll" };
  if (state.coins < room.stake) {
    showToast(`Need ${room.stake} coins to join Room ${code}`);
    return;
  }
  state.coins -= room.stake;
  saveState();
  syncUI();
  closeModal("modal-friends-room");
  showToast(`Joined Room ${code}!`);
  startMatch("friendsRoom", room);
}

/* GAMEPLAY ENGINE (BOTS STRICTLY ISOLATED TO VS BOTS) */
function startMatch(mode, roomOpts = null) {
  currentMode = mode;
  const isBotMode = mode === "vsBots";

  if (mode === "classic") {
    if (state.coins < 500) return showToast("Need 500 coins");
    state.coins -= 500;
    currentPot = 2000;
    document.getElementById("game-mode-title").textContent = "CLASSIC 4P (REAL PLAYERS)";
  } else if (mode === "2v2") {
    if (state.coins < 1000) return showToast("Need 1,000 coins");
    state.coins -= 1000;
    currentPot = 4000;
    document.getElementById("game-mode-title").textContent = "2v2 TEAM MODE (REAL PLAYERS)";
  } else if (mode === "friendsRoom" && roomOpts) {
    currentPot = roomOpts.stake * 4;
    document.getElementById("game-mode-title").textContent = `FRIENDS ROOM #${roomOpts.code}`;
  } else {
    currentPot = 0;
    document.getElementById("game-mode-title").textContent = "VS BOTS (AI PRACTICE)";
  }

  saveState();
  syncUI();
  document.getElementById("game-pot-badge").textContent = `Pot: ${currentPot.toLocaleString()} 🪙`;

  seats = isBotMode
    ? [
        { name: state.name, level: state.level, avatar: state.avatar, isBot: false },
        { name: "Alpha Bot", level: 12, avatar: "", isBot: true },
        { name: "Nova Bot", level: 24, avatar: "", isBot: true },
        { name: "Apex Bot", level: 40, avatar: "", isBot: true }
      ]
    : [
        { name: state.name, level: state.level, avatar: state.avatar, isBot: false },
        { name: "Open Seat 2", level: 1, avatar: "", isBot: false },
        { name: "Open Seat 3", level: 1, avatar: "", isBot: false },
        { name: "Open Seat 4", level: 1, avatar: "", isBot: false }
      ];

  for (let i = 1; i <= 3; i++) {
    document.getElementById(`seat-${i}-frame`).innerHTML = renderLevelAvatarFrame(seats[i].level, seats[i].avatar, 42);
    document.getElementById(`seat-${i}-name`).textContent = seats[i].name;
    document.getElementById(`seat-${i}-cards`).textContent = isBotMode ? "7 cards" : "Real Slot";
  }

  dealHand();
  showScreen("screen-game");
}

function exitMatch() {
  showScreen("screen-home");
}

function inspectSeatPlayer(idx) {
  const p = seats[idx];
  if (!p) return;
  document.getElementById("pub-avatar-frame").innerHTML = renderLevelAvatarFrame(p.level, p.avatar, 76);
  document.getElementById("pub-player-name").textContent = p.name;
  document.getElementById("pub-player-role").textContent = p.isBot ? "AI Practice Bot" : "Real Player Slot";
  openModal("modal-public-profile");
}

function randomCard() {
  const colors = ["red", "blue", "green", "yellow"];
  const values = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "+2", "⊘", "⇄"];
  if (Math.random() < 0.14) {
    return { color: "wild", value: Math.random() < 0.5 ? "W" : "+4" };
  }
  return {
    color: colors[Math.floor(Math.random() * colors.length)],
    value: values[Math.floor(Math.random() * values.length)]
  };
}

function dealHand() {
  hand = Array.from({ length: 7 }, () => randomCard());
  topCard = { color: "red", value: "5" };
  renderTable();
}

function renderTable() {
  const discard = document.getElementById("discard-pile");
  discard.innerHTML = `<div class="uno-card-3d ${topCard.color}">${topCard.value}</div>`;

  const handEl = document.getElementById("player-hand");
  handEl.innerHTML = hand
    .map(
      (c, idx) =>
        `<div class="uno-card-3d hand-card ${c.color}" onclick="playCard(${idx}, this)">${c.value}</div>`
    )
    .join("");
}

function playCard(idx, el) {
  const card = hand[idx];
  const playable =
    card.color === "wild" || card.color === topCard.color || card.value === topCard.value;

  if (!playable) {
    showToast("Card must match color or symbol!");
    return;
  }

  el.classList.add("card-throw-anim");

  setTimeout(() => {
    hand.splice(idx, 1);
    if (card.color === "wild") {
      pendingWildIndex = card.value;
      openModal("modal-color-picker");
      renderTable();
      return;
    }
    topCard = card;
    afterPlayerMove();
  }, 280);
}

function chooseWildColor(color) {
  topCard = { color, value: pendingWildIndex || "W" };
  pendingWildIndex = null;
  closeModal("modal-color-picker");
  afterPlayerMove();
}

function drawCardFromDeck() {
  hand.push(randomCard());
  renderTable();
  showToast("Drew 1 card");
}

function callUno() {
  showToast("UNO CALLED!");
}

function throwReaction(emoji) {
  showToast(`Sent ${emoji} to table!`);
}

function afterPlayerMove() {
  renderTable();
  if (hand.length === 0) {
    handleVictory();
    return;
  }
  if (currentMode === "vsBots") {
    document.getElementById("turn-banner").textContent = "BOTS PLAYING...";
    setTimeout(() => {
      document.getElementById("turn-banner").textContent = "YOUR TURN";
    }, 650);
  }
}

function handleVictory() {
  state.matches += 1;
  state.wins += 1;
  state.xp += 50;
  if (state.xp >= 100) {
    state.level += 1;
    state.xp -= 100;
    showToast(`LEVEL UP! You are now Level ${state.level}!`);
  }

  let reward = currentPot;
  if (currentMode === "friendsRoom" && state.friendsPayout === "split7030") {
    reward = Math.round(currentPot * 0.7);
  }
  state.coins += reward;
  saveState();
  syncUI();
  showToast(`VICTORY! Won ${reward.toLocaleString()} Coins!`);
  dealHand();
}

/* SHOP & BKASH/NAGAD CHECKOUT */
function openCheckout(pkgName, price) {
  selectedPackage = { pkgName, price };
  document.getElementById("checkout-item-title").textContent = `${pkgName} — ${price}`;
  document.getElementById("checkout-box").classList.remove("hidden");
}

function selectPayMethod(method) {
  selectedPayMethod = method;
  document.getElementById("pay-bkash").classList.toggle("active", method === "bKash");
  document.getElementById("pay-nagad").classList.toggle("active", method === "Nagad");
  document.getElementById("pay-method-label").textContent = method;
}

function copyMerchantNumber() {
  navigator.clipboard?.writeText("01403520600");
  showToast("Copied 01403520600!");
}

function submitPaymentRequest() {
  const sender = document.getElementById("sender-phone").value.trim();
  const trx = document.getElementById("trx-id").value.trim();
  if (!sender || !trx) {
    showToast("Enter sender number and TrxID");
    return;
  }
  state.payments.unshift({
    id: Date.now(),
    pkg: selectedPackage.pkgName,
    method: selectedPayMethod,
    trx,
    status: "Pending Manual Approval"
  });
  saveState();
  syncUI();
  document.getElementById("sender-phone").value = "";
  document.getElementById("trx-id").value = "";
  document.getElementById("checkout-box").classList.add("hidden");
  showToast("Submitted! Coins/Diamonds will be added after verification.");
}

function renderPaymentHistory() {
  const el = document.getElementById("tx-history");
  if (!state.payments.length) {
    el.innerHTML = "";
    return;
  }
  el.innerHTML = state.payments
    .map(
      (p) =>
        `<div class="merchant-box" style="margin-top:8px;"><strong>${p.pkg}</strong> (${p.method} · ${p.trx})<br/><span style="color:#fcd34d;">Status: ${p.status}</span></div>`
    )
    .join("");
}

/* MESSENGER CHAT */
function sendChatMessage() {
  const input = document.getElementById("chat-input");
  const text = input.value.trim();
  if (!text) return;
  state.messages.push({ sender: state.name, text });
  input.value = "";
  saveState();
  renderChatMessages();
}

function renderChatMessages() {
  const box = document.getElementById("chat-messages");
  if (!state.messages.length) {
    box.innerHTML = `<div class="empty-state">No messages yet. Start a conversation!</div>`;
    return;
  }
  box.innerHTML = state.messages
    .map((m) => `<div class="msg-bubble">${m.text}</div>`)
    .join("");
  box.scrollTop = box.scrollHeight;
}

/* DAILY LUCKY SPIN */
function spinDailyWheel() {
  const wheel = document.getElementById("spin-wheel");
  wheel.style.transform = `rotate(${720 + Math.floor(Math.random() * 360)}deg)`;
  setTimeout(() => {
    const prizes = [500, 1000, 2500, 5000];
    const won = prizes[Math.floor(Math.random() * prizes.length)];
    state.coins += won;
    saveState();
    syncUI();
    showToast(`Lucky Spin! You won ${won.toLocaleString()} Coins!`);
  }, 2050);
}

/* INIT */
if (state.loggedIn) {
  enterHome();
}
