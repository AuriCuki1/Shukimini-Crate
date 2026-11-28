let currentUser = null;
let currentTemplate = "T-Shirt";
let baseColor = "#ffffff";

const canvas = new fabric.Canvas("merchCanvas", {
  isDrawingMode: false,
  preserveObjectStacking: true
});

const TEMPLATE_PATHS = {
  "T-Shirt": "M 130 60 L 180 45 Q 230 75 280 45 L 330 60 L 410 130 L 365 185 L 325 150 L 325 410 L 135 410 L 135 150 L 95 185 L 50 130 Z",
  "Hoodie": "M 155 55 Q 230 15 305 55 L 345 75 L 420 165 L 375 215 L 330 165 L 330 415 L 130 415 L 130 165 L 85 215 L 40 165 L 115 75 Z",
  "Sticker Pack": "M 60 60 L 400 60 Q 415 60 415 75 L 415 385 Q 415 400 400 400 L 60 400 Q 45 400 45 385 L 45 75 Q 45 60 60 60 Z",
  "PNGTuber Avatar": "M 230 50 C 340 50 400 130 400 230 C 400 330 340 410 230 410 C 120 410 60 330 60 230 C 60 130 120 50 230 50 Z",
  "Desktop Clicker": "M 230 45 L 285 160 L 410 175 L 315 260 L 340 385 L 230 320 L 120 385 L 145 260 L 50 175 L 175 160 Z"
};

let baseSilhouette = null;

function applyTemplate(tplName) {
  currentTemplate = tplName;
  const pathData = TEMPLATE_PATHS[tplName];

  const clipShape = new fabric.Path(pathData, { absolutePositioned: true });
  canvas.clipPath = clipShape;

  if (baseSilhouette) canvas.remove(baseSilhouette);
  baseSilhouette = new fabric.Path(pathData, {
    fill: baseColor,
    stroke: "#94a3b8",
    strokeWidth: 3,
    selectable: false,
    evented: false
  });
  canvas.add(baseSilhouette);
  canvas.sendToBack(baseSilhouette);
  canvas.renderAll();
}

applyTemplate("T-Shirt");

document.querySelectorAll(".tpl-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tpl-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    applyTemplate(btn.dataset.tpl);
  });
});

document.getElementById("baseColorPicker").addEventListener("input", (e) => {
  baseColor = e.target.value;
  if (baseSilhouette) {
    baseSilhouette.set("fill", baseColor);
    canvas.renderAll();
  }
});

const modeSelect = document.getElementById("modeSelect");
const modeDraw = document.getElementById("modeDraw");
const brushColor = document.getElementById("brushColor");
const brushSize = document.getElementById("brushSize");

function updateBrush() {
  canvas.freeDrawingBrush.color = brushColor.value;
  canvas.freeDrawingBrush.width = parseInt(brushSize.value, 10);
}

modeSelect.addEventListener("click", () => {
  canvas.isDrawingMode = false;
  modeSelect.classList.add("active");
  modeDraw.classList.remove("active");
});

modeDraw.addEventListener("click", () => {
  canvas.isDrawingMode = true;
  updateBrush();
  modeDraw.classList.add("active");
  modeSelect.classList.remove("active");
});

brushColor.addEventListener("input", updateBrush);
brushSize.addEventListener("input", updateBrush);

document.getElementById("addTextBtn").addEventListener("click", () => {
  canvas.isDrawingMode = false;
  modeSelect.classList.add("active");
  modeDraw.classList.remove("active");

  const text = new fabric.IText("SHUKIMINI", {
    left: 165,
    top: 200,
    fontFamily: "Impact, sans-serif",
    fill: brushColor.value,
    fontSize: 34
  });
  canvas.add(text);
  canvas.setActiveObject(text);
});

document.querySelectorAll(".sticker-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    canvas.isDrawingMode = false;
    modeSelect.classList.add("active");
    modeDraw.classList.remove("active");

    const sticker = new fabric.Text(btn.dataset.emoji, {
      left: 200,
      top: 190,
      fontSize: 64
    });
    canvas.add(sticker);
    canvas.setActiveObject(sticker);
  });
});

document.getElementById("bringForwardBtn").addEventListener("click", () => {
  const obj = canvas.getActiveObject();
  if (obj) canvas.bringForward(obj);
});

document.getElementById("sendBackwardBtn").addEventListener("click", () => {
  const obj = canvas.getActiveObject();
  if (obj && canvas.getObjects().indexOf(obj) > 1) {
    canvas.sendBackwards(obj);
  }
});

document.getElementById("deleteObjBtn").addEventListener("click", () => {
  const obj = canvas.getActiveObject();
  if (obj && obj !== baseSilhouette) canvas.remove(obj);
});

document.getElementById("clearCanvasBtn").addEventListener("click", () => {
  canvas.getObjects().forEach(obj => {
    if (obj !== baseSilhouette) canvas.remove(obj);
  });
});

document.getElementById("downloadPngBtn").addEventListener("click", () => {
  canvas.discardActiveObject();
  canvas.renderAll();

  const dataURL = canvas.toDataURL({ format: "png", multiplier: 2 });
  const link = document.createElement("a");
  const safeName = (document.getElementById("merchTitle").value.trim() || "shukimini-crate-merch")
    .replace(/[^a-z0-9_-]/gi, "_");
  link.download = `${safeName}.png`;
  link.href = dataURL;
  link.click();
});

const avatarCanvas = document.getElementById("avatarCanvas");
const avCtx = avatarCanvas.getContext("2d");
let drawingAvatar = false;

function resetAvatarCanvas() {
  avCtx.fillStyle = "#eef2ff";
  avCtx.fillRect(0, 0, 120, 120);
}
resetAvatarCanvas();

avatarCanvas.addEventListener("pointerdown", (e) => {
  drawingAvatar = true;
  avCtx.beginPath();
  avCtx.moveTo(e.offsetX, e.offsetY);
});
avatarCanvas.addEventListener("pointermove", (e) => {
  if (!drawingAvatar) return;
  avCtx.strokeStyle = document.getElementById("avatarColor").value;
  avCtx.lineWidth = 6;
  avCtx.lineCap = "round";
  avCtx.lineTo(e.offsetX, e.offsetY);
  avCtx.stroke();
});
window.addEventListener("pointerup", () => { drawingAvatar = false; });

document.getElementById("clearAvatarBtn").addEventListener("click", resetAvatarCanvas);
document.getElementById("stampAvatarBtn").addEventListener("click", () => {
  avCtx.font = "54px sans-serif";
  avCtx.textAlign = "center";
  avCtx.fillText("😎", 60, 78);
});

document.getElementById("randomUserBtn").addEventListener("click", () => {
  const prefixes = ["Neon", "Pixel", "Retro", "Glitch", "Cyber", "Turbo", "Astro", "Hyper"];
  const roles = ["Sketcher", "Coder", "Sprite", "Maker", "Crafter", "Gamer", "Artist"];
  const num = Math.floor(Math.random() * 900) + 100;
  document.getElementById("signupUsername").value =
    prefixes[Math.floor(Math.random() * prefixes.length)] +
    roles[Math.floor(Math.random() * roles.length)] + num;
});

const authModal = document.getElementById("authModal");
const authError = document.getElementById("authError");

document.getElementById("openAuthBtn").addEventListener("click", () => {
  authError.textContent = "";
  authModal.classList.remove("hidden");
});
document.getElementById("closeAuthBtn").addEventListener("click", () => authModal.classList.add("hidden"));

document.querySelectorAll(".auth-tab").forEach(tab => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".auth-tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    authError.textContent = "";
    document.getElementById("secretCodeBox").classList.add("hidden");

    if (tab.dataset.auth === "signup") {
      document.getElementById("signupForm").classList.remove("hidden");
      document.getElementById("loginForm").classList.add("hidden");
    } else {
      document.getElementById("signupForm").classList.add("hidden");
      document.getElementById("loginForm").classList.remove("hidden");
    }
  });
});

function updateUserBar() {
  const bar = document.getElementById("userBar");
  if (currentUser) {
    bar.innerHTML = `
      <div class="user-pill">
        <img src="${currentUser.avatar_data}" alt="avatar" />
        <strong>@${currentUser.username}</strong>
      </div>
    `;
  }
}

document.getElementById("signupForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.textContent = "";

  const payload = {
    username: document.getElementById("signupUsername").value.trim(),
    bio: document.getElementById("signupBio").value.trim(),
    avatar_data: avatarCanvas.toDataURL("image/png")
  };

  const res = await fetch("/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json();

  if (!res.ok) {
    authError.textContent = data.detail || "Signup error.";
    return;
  }

  currentUser = {
    username: data.username,
    recovery_code: data.recovery_code,
    avatar_data: data.avatar_data
  };

  document.getElementById("signupForm").classList.add("hidden");
  document.getElementById("generatedCodeText").textContent = data.recovery_code;
  document.getElementById("secretCodeBox").classList.remove("hidden");
  updateUserBar();
});

document.getElementById("doneSignupBtn").addEventListener("click", () => {
  authModal.classList.add("hidden");
});

document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.textContent = "";

  const username = document.getElementById("loginUsername").value.trim();
  const recovery_code = document.getElementById("loginCode").value.trim();

  const res = await fetch("/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, recovery_code })
  });
  const data = await res.json();

  if (!res.ok) {
    authError.textContent = data.detail || "Login failed.";
    return;
  }

  currentUser = { username: data.username, recovery_code, avatar_data: data.avatar_data };
  updateUserBar();
  authModal.classList.add("hidden");
});

document.getElementById("publishBtn").addEventListener("click", async () => {
  if (!currentUser) {
    authModal.classList.remove("hidden");
    return;
  }

  const title = document.getElementById("merchTitle").value.trim();
  if (!title) {
    alert("Give your merch a title first!");
    return;
  }

  canvas.discardActiveObject();
  canvas.renderAll();

  const payload = {
    username: currentUser.username,
    recovery_code: currentUser.recovery_code,
    title,
    category: currentTemplate,
    canvas_json: JSON.stringify(canvas.toJSON()),
    png_data: canvas.toDataURL({ format: "png", multiplier: 1 })
  };

  const res = await fetch("/save-merch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json();

  if (!res.ok) {
    alert(data.detail || "Could not publish.");
    return;
  }
  alert(data.message);
});

async function loadGallery(category = "All") {
  const res = await fetch(`/gallery?category=${encodeURIComponent(category)}`);
  const data = await res.json();
  const grid = document.getElementById("galleryGrid");
  grid.innerHTML = "";

  if (!data.items.length) {
    grid.innerHTML = "<p>No digital merch in this category yet. Be the first!</p>";
    return;
  }

  data.items.forEach(item => {
    const card = document.createElement("div");
    card.className = "merch-card";
    card.innerHTML = `
      <img class="preview" src="${item.png_data}" alt="${item.title}" />
      <div class="merch-info">
        <strong>${item.title}</strong>
        <div><small>${item.category}</small></div>
        <div class="creator-tag">
          <img src="${item.avatar_data}" alt="creator" />
          <span>@${item.username}</span>
        </div>
        <button class="report-btn" data-id="${item.id}">🚩 Report</button>
      </div>
    `;
    grid.appendChild(card);
  });

  document.querySelectorAll(".report-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      await fetch(`/report/${btn.dataset.id}`, { method: "POST" });
      btn.closest(".merch-card").remove();
    });
  });
}

document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");

    if (btn.dataset.view === "gallery") {
      document.getElementById("studioView").classList.add("hidden");
      document.getElementById("galleryView").classList.remove("hidden");
      loadGallery();
    } else {
      document.getElementById("galleryView").classList.add("hidden");
      document.getElementById("studioView").classList.remove("hidden");
    }
  });
});

document.querySelectorAll(".pill").forEach(pill => {
  pill.addEventListener("click", () => {
    document.querySelectorAll(".pill").forEach(p => p.classList.remove("active"));
    pill.classList.add("active");
    loadGallery(pill.dataset.cat);
  });
});
