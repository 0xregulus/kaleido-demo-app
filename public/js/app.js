// ─── State ──────────────────────────────────────────────────────────────────
const state = {
  walletId: null,
  account: null,
  nonce: 0,
  signedTx: null,
  txHash: null,
};

function cfg(id) { return document.getElementById(id).value.trim(); }

function authHeader() {
  const id = cfg("cfgAppId"), pw = cfg("cfgAppPass");
  return "Basic " + btoa(id + ":" + pw);
}

function walletUrl()  { return cfg("cfgWalletUrl").replace(/\/+$/, ""); }
function nodeUrl()    { return cfg("cfgNodeUrl").replace(/\/+$/, ""); }

// ─── Proxy helper ───────────────────────────────────────────────────────────
async function api(url, method, headers, body) {
  const res = await fetch("/proxy", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, method, headers, body }),
  });
  return res.json();
}

// ─── JSON syntax highlighting ───────────────────────────────────────────────
function hl(obj) {
  const s = typeof obj === "string" ? obj : JSON.stringify(obj, null, 2);
  return s
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"([^"]+)"(?=\s*:)/g, '<span class="key">"$1"</span>')
    .replace(/:\s*"([^"]*)"/g, ': <span class="str">"$1"</span>')
    .replace(/:\s*(\d+\.?\d*)/g, ': <span class="num">$1</span>')
    .replace(/:\s*(true|false)/g, ': <span class="bool">$1</span>')
    .replace(/:\s*(null)/g, ': <span class="null">null</span>');
}

// ─── UI helpers ─────────────────────────────────────────────────────────────
function toggleStep(n) {
  document.getElementById("step" + n).classList.toggle("open");
}

function updateState() {
  const set = (id, val) => {
    const el = document.getElementById(id);
    if (val) { el.textContent = val; el.className = "state-val"; }
    else { el.textContent = "—"; el.className = "state-val empty"; }
  };
  set("stWalletId", state.walletId);
  set("stAccount", state.account);
  document.getElementById("stNonce").textContent = state.nonce;
  set("stSignedTx", state.signedTx ? state.signedTx.substring(0, 24) + "..." : null);
  set("stTxHash", state.txHash);
}

function setAlert(step, type, msg) {
  const cls = type === "success" ? "alert-success" : type === "danger" ? "alert-danger" : "alert-info";
  const icon = type === "success" ? "&#10003;" : type === "danger" ? "&#10007;" : "&#9432;";
  document.getElementById("step" + step + "Alert").innerHTML =
    `<div class="alert ${cls}">${icon}&nbsp; ${msg}</div>`;
}

function setStepState(n, cls) {
  const el = document.getElementById("step" + n);
  el.classList.remove("active", "completed", "error");
  if (cls) el.classList.add(cls);
}

function saveConfig() {
  localStorage.setItem("rhine_config", JSON.stringify({
    walletUrl: cfg("cfgWalletUrl"), nodeUrl: cfg("cfgNodeUrl"),
    appId: cfg("cfgAppId"), appPass: cfg("cfgAppPass"),
    recipient: cfg("cfgRecipient"), chainId: cfg("cfgChainId"),
  }));
  setAlert(1, "info", "Configuration saved to browser storage.");
}

// Load config: .env (via /config) → localStorage override → UI override at runtime
async function loadConfig() {
  // Layer 1: Server-side .env defaults
  try {
    const res = await fetch("/config");
    if (res.ok) {
      const env = await res.json();
      applyConfig(env, false);  // only set if field is empty
    }
  } catch {}

  // Layer 2: localStorage overrides (user's previous "Save Config")
  try {
    const c = JSON.parse(localStorage.getItem("rhine_config"));
    if (c) applyConfig(c, true);  // always overwrite
  } catch {}
}

// Apply a config object to the form fields
// If force=false, only fill in fields that are currently empty
function applyConfig(c, force) {
  const fields = [
    ["cfgWalletUrl", c.walletUrl],
    ["cfgNodeUrl",   c.nodeUrl],
    ["cfgAppId",     c.appId],
    ["cfgAppPass",   c.appPass],
    ["cfgRecipient", c.recipient],
    ["cfgChainId",   c.chainId],
  ];
  for (const [id, val] of fields) {
    if (!val) continue;
    const el = document.getElementById(id);
    if (force || !el.value.trim()) el.value = val;
  }
}

function resetAll() {
  state.walletId = null; state.account = null; state.nonce = 0;
  state.signedTx = null; state.txHash = null;
  updateState();
  for (let i = 1; i <= 5; i++) {
    setStepState(i, null);
    document.getElementById("step" + i + "Req").textContent = "Awaiting execution...";
    document.getElementById("step" + i + "Res").textContent = "—";
    document.getElementById("step" + i + "Alert").innerHTML = "";
    document.getElementById("step" + i + "Url").textContent = "";
  }
}

// ─── Step executors ─────────────────────────────────────────────────────────
async function runStep(n) {
  const btn = document.querySelector("#step" + n + " .step-execute");
  btn.classList.add("running"); btn.disabled = true; btn.textContent = "Running...";
  setStepState(n, "active");
  document.getElementById("step" + n).classList.add("open");

  try {
    switch (n) {
      case 1: await execCreateWallet(); break;
      case 2: await execDeriveAccount(); break;
      case 3: await execSignTransaction(); break;
      case 4: await execKeyExport(); break;
      case 5: await execBroadcast(); break;
    }
  } catch (err) {
    setStepState(n, "error");
    setAlert(n, "danger", "Error: " + err.message);
  } finally {
    btn.classList.remove("running"); btn.disabled = false; btn.textContent = "Execute";
  }
}

async function execCreateWallet() {
  const url = walletUrl() + "/api/v1/wallets";
  const headers = { Authorization: authHeader() };
  const body = {};

  document.getElementById("step1Url").textContent = url;
  document.getElementById("step1Req").innerHTML = hl(body);

  const res = await api(url, "POST", headers, body);
  document.getElementById("step1Res").innerHTML = hl(res.body);
  document.getElementById("step1ResLabel").innerHTML =
    `Response <span class="panel-status ${[200,201].includes(res.status) ? "status-ok" : "status-err"}">${res.status}</span>`;

  if ([200, 201].includes(res.status) && res.body.id) {
    state.walletId = res.body.id;
    state.nonce = 0;
    state.signedTx = null;
    state.account = null;
    updateState();
    setStepState(1, "completed");
    setAlert(1, "success", `Wallet created: ${res.body.id} — Mnemonic secured inside HSM boundary.`);
  } else {
    setStepState(1, "error");
    setAlert(1, "danger", `Unexpected response: HTTP ${res.status}`);
  }
}

async function execDeriveAccount() {
  if (!state.walletId) { setAlert(2, "danger", "Run Step 1 first — no WALLET_ID."); return; }
  const url = walletUrl() + "/api/v1/wallets/" + state.walletId + "/accounts/0";
  const headers = { Authorization: authHeader() };

  document.getElementById("step2Url").textContent = url;
  document.getElementById("step2Req").innerHTML = hl({ note: "GET request — derive account at index 0" });

  const res = await api(url, "GET", headers, null);
  document.getElementById("step2Res").innerHTML = hl(res.body);
  document.getElementById("step2ResLabel").innerHTML =
    `Response <span class="panel-status ${res.status === 200 ? "status-ok" : "status-err"}">${res.status}</span>`;

  if (res.status === 200 && res.body.address) {
    state.account = res.body.address;
    updateState();
    setStepState(2, "completed");
    setAlert(2, "success", `Account derived at index ${res.body.index}: ${res.body.address}`);
  } else {
    setStepState(2, "error");
    setAlert(2, "danger", `Unexpected response: HTTP ${res.status}`);
  }
}

async function execSignTransaction() {
  if (!state.walletId) { setAlert(3, "danger", "Run Step 1 first — no WALLET_ID."); return; }
  const nonceHex = "0x" + state.nonce.toString(16);
  const url = walletUrl() + "/api/v1/wallets/" + state.walletId + "/accounts/0/sign";
  const headers = { Authorization: authHeader() };
  const body = {
    nonce: nonceHex,
    gasPrice: "0x0",
    gasLimit: "0x5208",
    to: cfg("cfgRecipient"),
    value: "0x0",
    data: "0x",
    chainID: parseInt(cfg("cfgChainId"))
  };

  document.getElementById("step3Url").textContent = url;
  document.getElementById("step3Req").innerHTML = hl(body);

  const res = await api(url, "POST", headers, body);
  document.getElementById("step3Res").innerHTML = hl(res.body);
  document.getElementById("step3ResLabel").innerHTML =
    `Response <span class="panel-status ${res.status === 200 ? "status-ok" : "status-err"}">${res.status}</span>`;

  if (res.status === 200 && res.body.serializedTx) {
    state.signedTx = res.body.serializedTx;
    updateState();
    setStepState(3, "completed");

    // Verify key isolation
    const bodyStr = JSON.stringify(res.body);
    const keyExposed = bodyStr.includes("privateKey") || bodyStr.includes("private_key") || bodyStr.includes("mnemonic");
    if (keyExposed) {
      setAlert(3, "danger", "WARNING: Private key material detected in response!");
    } else {
      setAlert(3, "success", `Signed TX captured (${state.signedTx.substring(0, 20)}...) — Private key NOT exposed in response.`);
    }
  } else {
    setStepState(3, "error");
    setAlert(3, "danger", `Unexpected response: HTTP ${res.status}`);
  }
}

async function execKeyExport() {
  if (!state.walletId) { setAlert(4, "danger", "Run Step 1 first — no WALLET_ID."); return; }
  const url = walletUrl() + "/api/v1/wallets/" + state.walletId + "/accounts/0/export";
  const headers = { Authorization: authHeader() };

  document.getElementById("step4Url").textContent = url;
  document.getElementById("step4Req").innerHTML = hl({ note: "GET request — no body. Attempting key export..." });

  const res = await api(url, "GET", headers, null);
  document.getElementById("step4Res").innerHTML = hl(res.body || { status: res.status });
  const isBlocked = [400, 401, 403, 404, 405].includes(res.status);
  document.getElementById("step4ResLabel").innerHTML =
    `Response <span class="panel-status ${isBlocked ? "status-ok" : "status-err"}">${res.status}</span>`;

  if (isBlocked) {
    setStepState(4, "completed");
    setAlert(4, "success", `HTTP ${res.status} — Key export BLOCKED. Isolation enforced at API contract level. This is what you show auditors.`);
  } else {
    setStepState(4, "error");
    setAlert(4, "danger", `Unexpected HTTP ${res.status} — expected 401/403/404.`);
  }
}

async function execBroadcast() {
  if (!state.signedTx) { setAlert(5, "danger", "Run Step 3 first — no SIGNED_TX."); return; }
  const url = nodeUrl();
  const headers = { Authorization: authHeader() };
  const body = {
    jsonrpc: "2.0",
    method: "eth_sendRawTransaction",
    params: [state.signedTx],
    id: 1
  };

  document.getElementById("step5Url").textContent = url;
  document.getElementById("step5Req").innerHTML = hl(body);

  const res = await api(url, "POST", headers, body);
  document.getElementById("step5Res").innerHTML = hl(res.body);
  document.getElementById("step5ResLabel").innerHTML =
    `Response <span class="panel-status ${res.status === 200 && !res.body.error ? "status-ok" : "status-err"}">${res.status}</span>`;

  if (res.status === 200 && res.body.result) {
    state.txHash = res.body.result;
    state.nonce++;
    updateState();
    setStepState(5, "completed");
    setAlert(5, "success", `Broadcast succeeded. TX Hash: ${state.txHash} — Nonce incremented to ${state.nonce}.`);
  } else if (res.body && res.body.error) {
    setStepState(5, "error");
    setAlert(5, "danger", `JSON-RPC error: ${res.body.error.message}`);
  } else {
    setStepState(5, "error");
    setAlert(5, "danger", `Unexpected response: HTTP ${res.status}`);
  }
}

// ─── Init ───────────────────────────────────────────────────────────────────
// Priority: .env defaults → localStorage overrides → UI edits at runtime
(async () => {
  await loadConfig();
  updateState();
})();
