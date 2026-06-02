const form = document.querySelector("#qrForm");
const qrType = document.querySelector("#qrType");
const qrImage = document.querySelector("#qrImage");
const qrSize = document.querySelector("#qrSize");
const sizeOutput = document.querySelector("#sizeOutput");
const foreground = document.querySelector("#foreground");
const background = document.querySelector("#background");
const payloadPreview = document.querySelector("#payloadPreview");
const downloadButton = document.querySelector("#downloadButton");
const saveButton = document.querySelector("#saveButton");
const copyPayload = document.querySelector("#copyPayload");
const resetButton = document.querySelector("#resetButton");
const statusBadge = document.querySelector("#statusBadge");
const previewTitle = document.querySelector("#previewTitle");
const historyList = document.querySelector("#historyList");
const clearHistory = document.querySelector("#clearHistory");
const typeRail = document.querySelector("#typeRail");
const formatMetric = document.querySelector("#formatMetric");
const dataMetric = document.querySelector("#dataMetric");
const savedMetric = document.querySelector("#savedMetric");
const dateStamp = document.querySelector("#dateStamp");
const toast = document.querySelector("#toast");
const installButton = document.querySelector("#installButton");
const authScreen = document.querySelector("#authScreen");
const appShell = document.querySelector(".app-shell");
const loginForm = document.querySelector("#loginForm");
const otpForm = document.querySelector("#otpForm");
const loginIdentity = document.querySelector("#loginIdentity");
const otpInput = document.querySelector("#otpInput");
const demoOtp = document.querySelector("#demoOtp");
const changeIdentity = document.querySelector("#changeIdentity");
const accountChip = document.querySelector("#accountChip");
const accountName = document.querySelector("#accountName");
const logoutButton = document.querySelector("#logoutButton");

const SESSION_KEY = "qr-forge-session";
const OTP_KEY = "qr-forge-pending-otp";
const ACCOUNT_PREFIX = "qr-forge-history:";
const LEGACY_HISTORY_KEY = "qr-forge-history";

const typeLabels = {
  url: "Website link",
  text: "Plain text",
  phone: "Phone number",
  wifi: "Wi-Fi network",
  email: "Email",
  whatsapp: "WhatsApp message",
};

const typeShortLabels = {
  url: "Link",
  text: "Text",
  phone: "Phone",
  wifi: "Wi-Fi",
  email: "Email",
  whatsapp: "WhatsApp",
};

const fields = {
  url: [
    { name: "url", label: "Website URL", type: "url", placeholder: "https://example.com", wide: true },
  ],
  text: [
    {
      name: "text",
      label: "Text",
      type: "textarea",
      placeholder: "Write anything you want to store in the QR code",
      wide: true,
    },
  ],
  phone: [
    { name: "phone", label: "Phone number", type: "tel", placeholder: "+1 555 123 4567", wide: true },
  ],
  wifi: [
    { name: "ssid", label: "Network name", type: "text", placeholder: "My WiFi" },
    { name: "password", label: "Password", type: "text", placeholder: "WiFi password" },
    {
      name: "security",
      label: "Security",
      type: "select",
      options: [
        ["WPA", "WPA/WPA2"],
        ["WEP", "WEP"],
        ["nopass", "No password"],
      ],
    },
    { name: "hidden", label: "Hidden network", type: "checkbox" },
  ],
  email: [
    { name: "email", label: "Email address", type: "email", placeholder: "name@example.com" },
    { name: "subject", label: "Subject", type: "text", placeholder: "Quick hello" },
    { name: "body", label: "Message", type: "textarea", placeholder: "Write a message", wide: true },
  ],
  whatsapp: [
    { name: "phone", label: "WhatsApp number", type: "tel", placeholder: "15551234567" },
    { name: "message", label: "Message", type: "textarea", placeholder: "Hello, I found your QR code.", wide: true },
  ],
};

const defaults = {
  url: { url: "https://example.com" },
  text: { text: "Hello from QR Forge" },
  phone: { phone: "+15551234567" },
  wifi: { ssid: "My WiFi", password: "password123", security: "WPA", hidden: false },
  email: { email: "hello@example.com", subject: "Hello", body: "I scanned your QR code." },
  whatsapp: { phone: "15551234567", message: "Hello, I scanned your QR code." },
};

let formState = structuredClone(defaults);
let installPrompt = null;
let currentUser = readSession();
const launchType = new URLSearchParams(location.search).get("type");
if (launchType && typeLabels[launchType]) {
  qrType.value = launchType;
}

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  installButton.hidden = false;
});

installButton.addEventListener("click", async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  installButton.hidden = true;
});

window.addEventListener("appinstalled", () => {
  showToast("QR Forge installed");
  installButton.hidden = true;
});

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 1600);
}

function normalizeIdentity(value) {
  return value.trim().toLowerCase().replace(/\s+/g, "");
}

function isValidIdentity(value) {
  const normalized = normalizeIdentity(value);
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const phonePattern = /^\+?\d{8,15}$/;
  return emailPattern.test(normalized) || phonePattern.test(normalized);
}

function accountKey(identity = currentUser) {
  return `${ACCOUNT_PREFIX}${identity}`;
}

function readSession() {
  return localStorage.getItem(SESSION_KEY) || "";
}

function setSession(identity) {
  currentUser = identity;
  localStorage.setItem(SESSION_KEY, identity);
}

function clearSession() {
  currentUser = "";
  localStorage.removeItem(SESSION_KEY);
}

function generateOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function setLockedState(isLocked) {
  authScreen.hidden = !isLocked;
  appShell.classList.toggle("locked", isLocked);
  document.body.classList.toggle("locked", isLocked);
}

function renderAccount() {
  const isLoggedIn = Boolean(currentUser);
  accountChip.hidden = !isLoggedIn;
  accountName.textContent = currentUser;
  setLockedState(!isLoggedIn);
  if (isLoggedIn) {
    migrateLegacyHistory();
  }
  renderHistory();
  updatePreview();
}

function migrateLegacyHistory() {
  const legacy = localStorage.getItem(LEGACY_HISTORY_KEY);
  if (!legacy || localStorage.getItem(accountKey())) return;
  localStorage.setItem(accountKey(), legacy);
  localStorage.removeItem(LEGACY_HISTORY_KEY);
}

function beginOtpFlow(identity) {
  const otp = generateOtp();
  localStorage.setItem(OTP_KEY, JSON.stringify({ identity, otp, createdAt: Date.now() }));
  demoOtp.textContent = otp;
  loginForm.hidden = true;
  otpForm.hidden = false;
  otpInput.value = "";
  otpInput.focus();
  showToast("OTP sent");
}

function resetOtpFlow() {
  localStorage.removeItem(OTP_KEY);
  loginForm.hidden = false;
  otpForm.hidden = true;
  otpInput.value = "";
  loginIdentity.focus();
}

function renderTypeRail() {
  typeRail.innerHTML = "";
  Object.entries(typeShortLabels).forEach(([type, label]) => {
    const button = document.createElement("button");
    button.className = `type-pill${qrType.value === type ? " active" : ""}`;
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", () => {
      qrType.value = type;
      renderFields();
      updatePreview();
    });
    typeRail.append(button);
  });
}

function escapeWifi(value) {
  return String(value).replaceAll("\\", "\\\\").replaceAll(";", "\\;").replaceAll(",", "\\,").replaceAll(":", "\\:");
}

function getPayload() {
  const type = qrType.value;
  const values = formState[type] || {};

  if (type === "url") {
    const raw = (values.url || "").trim();
    if (!raw) return "";
    return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  }

  if (type === "text") return values.text || "";

  if (type === "phone") {
    const phone = (values.phone || "").replace(/[^\d+]/g, "");
    return phone ? `tel:${phone}` : "";
  }

  if (type === "wifi") {
    const ssid = escapeWifi(values.ssid || "");
    const password = escapeWifi(values.password || "");
    const security = values.security || "WPA";
    const hidden = values.hidden ? "true" : "false";
    return `WIFI:T:${security};S:${ssid};P:${security === "nopass" ? "" : password};H:${hidden};;`;
  }

  if (type === "email") {
    const email = (values.email || "").trim();
    const params = new URLSearchParams();
    if (values.subject) params.set("subject", values.subject);
    if (values.body) params.set("body", values.body);
    return email ? `mailto:${email}${params.toString() ? `?${params}` : ""}` : "";
  }

  if (type === "whatsapp") {
    const phone = (values.phone || "").replace(/[^\d]/g, "");
    const message = encodeURIComponent(values.message || "");
    return phone ? `https://wa.me/${phone}${message ? `?text=${message}` : ""}` : "";
  }

  return "";
}

function qrUrl(payload, size = qrSize.value) {
  const color = foreground.value.replace("#", "");
  const bg = background.value.replace("#", "");
  const data = encodeURIComponent(payload || " ");
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=18&color=${color}&bgcolor=${bg}&data=${data}`;
}

function renderFields() {
  const type = qrType.value;
  const activeFields = fields[type];
  previewTitle.textContent = typeLabels[type];
  renderTypeRail();
  form.innerHTML = "";

  activeFields.forEach((field) => {
    const wrapper = document.createElement("label");
    wrapper.className = `field-group${field.wide ? " wide" : ""}`;
    wrapper.textContent = field.label;

    let input;
    if (field.type === "textarea") {
      input = document.createElement("textarea");
    } else if (field.type === "select") {
      input = document.createElement("select");
      field.options.forEach(([value, label]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        input.append(option);
      });
    } else {
      input = document.createElement("input");
      input.type = field.type;
      if (field.placeholder) input.placeholder = field.placeholder;
    }

    input.name = field.name;
    input.id = `field-${field.name}`;

    if (field.type === "checkbox") {
      input.checked = Boolean(formState[type][field.name]);
    } else {
      input.value = formState[type][field.name] || "";
    }

    input.addEventListener("input", () => {
      formState[type][field.name] = field.type === "checkbox" ? input.checked : input.value;
      updatePreview();
    });

    wrapper.append(input);
    form.append(wrapper);
  });
}

function updatePreview() {
  const payload = getPayload();
  const hasPayload = payload.trim().length > 0;
  sizeOutput.value = `${qrSize.value} px`;
  payloadPreview.textContent = hasPayload ? payload : "Add details to generate a QR code";
  statusBadge.textContent = hasPayload ? "Ready" : "Needs data";
  statusBadge.classList.toggle("empty", !hasPayload);
  formatMetric.textContent = typeShortLabels[qrType.value].toUpperCase();
  dataMetric.textContent = `${payload.length} chars`;
  savedMetric.textContent = currentUser ? readHistory().length : 0;
  dateStamp.textContent = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date());
  qrImage.src = qrUrl(payload);
  downloadButton.href = qrUrl(payload, qrSize.value);
  downloadButton.setAttribute("download", `${qrType.value}-qr-code.png`);
  saveButton.disabled = !hasPayload;
}

function readHistory() {
  if (!currentUser) return [];
  try {
    return JSON.parse(localStorage.getItem(accountKey()) || "[]");
  } catch {
    return [];
  }
}

function writeHistory(items) {
  if (!currentUser) return;
  localStorage.setItem(accountKey(), JSON.stringify(items.slice(0, 48)));
}

function renderHistory() {
  const items = readHistory();
  historyList.innerHTML = "";
  savedMetric.textContent = items.length;

  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "empty-history";
    empty.textContent = "No saved QR codes yet.";
    historyList.append(empty);
    return;
  }

  items.forEach((item) => {
    const card = document.createElement("button");
    card.className = "history-card";
    card.type = "button";
    card.innerHTML = `
      <img alt="" src="${qrUrl(item.payload, 140)}" />
      <span>
        <strong>${item.label}</strong>
        <span>${item.payload}</span>
      </span>
    `;
    card.addEventListener("click", () => {
      qrType.value = item.type;
      formState[item.type] = { ...formState[item.type], ...item.values };
      renderFields();
      updatePreview();
      showToast("Loaded saved QR code");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    historyList.append(card);
  });
}

async function copyText(text) {
  await navigator.clipboard.writeText(text);
  showToast("QR data copied");
}

loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const identity = normalizeIdentity(loginIdentity.value);
  if (!isValidIdentity(identity)) {
    showToast("Enter a valid email or phone number");
    return;
  }
  beginOtpFlow(identity);
});

otpForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const pending = JSON.parse(localStorage.getItem(OTP_KEY) || "null");
  if (!pending || otpInput.value.trim() !== pending.otp) {
    showToast("Incorrect OTP");
    return;
  }
  setSession(pending.identity);
  localStorage.removeItem(OTP_KEY);
  resetOtpFlow();
  renderAccount();
  showToast("Logged in");
});

changeIdentity.addEventListener("click", resetOtpFlow);

logoutButton.addEventListener("click", () => {
  clearSession();
  renderAccount();
  showToast("Logged out");
});

qrType.addEventListener("change", () => {
  renderFields();
  updatePreview();
});

[qrSize, foreground, background].forEach((control) => {
  control.addEventListener("input", updatePreview);
});

saveButton.addEventListener("click", () => {
  if (!currentUser) {
    renderAccount();
    showToast("Login to save QR codes");
    return;
  }
  const type = qrType.value;
  const payload = getPayload();
  if (!payload.trim()) return;

  const current = readHistory();
  const withoutDuplicate = current.filter((item) => item.payload !== payload);
  writeHistory([
    {
      id: crypto.randomUUID(),
      type,
      label: typeLabels[type],
      payload,
      values: { ...formState[type] },
      savedAt: new Date().toISOString(),
    },
    ...withoutDuplicate,
  ]);
  renderHistory();
  updatePreview();
  showToast("Saved to history");
});

copyPayload.addEventListener("click", () => {
  const payload = getPayload();
  if (payload.trim()) copyText(payload);
});

resetButton.addEventListener("click", () => {
  formState[qrType.value] = structuredClone(defaults[qrType.value]);
  foreground.value = "#132238";
  background.value = "#ffffff";
  qrSize.value = "360";
  renderFields();
  updatePreview();
});

clearHistory.addEventListener("click", () => {
  writeHistory([]);
  renderHistory();
  updatePreview();
  showToast("History cleared");
});

renderFields();
renderAccount();
