const sharedStage = document.getElementById("sharedStage");
const galleryMessage = document.getElementById("galleryMessage");
const refreshButton = document.getElementById("refreshButton");
const sharedInfoBox = document.getElementById("sharedInfoBox");
const imageModal = document.getElementById("imageModal");
const largeImage = document.getElementById("largeImage");
const modalImageHint = document.getElementById("modalImageHint");
const closeModalButton = document.getElementById("closeModal");

const MAX_DISPLAYED_IMAGES = 20;
const CENTER_IMAGE_COUNT = 10;
const perimeterPositions = [
  { x: 0.12, y: 0.16 }, { x: 0.36, y: 0.12 }, { x: 0.70, y: 0.14 },
  { x: 0.88, y: 0.25 }, { x: 0.90, y: 0.52 }, { x: 0.82, y: 0.80 },
  { x: 0.59, y: 0.88 }, { x: 0.31, y: 0.86 }, { x: 0.10, y: 0.70 },
  { x: 0.10, y: 0.40 },
];
const displayedItems = new Map();
let currentModalId = null;
let currentModalItem = null;
let currentModalShowingOriginal = false;
let lastFocusedItem = null;
let plannedCenterCount = 0;
let sharedRecordCount = 0;
let activeInfoId = null;

function shuffle(items) {
  const shuffled = items.slice();
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function preloadImage(record) {
  return new Promise(function (resolve) {
    const image = new Image();
    let settled = false;
    const timeout = window.setTimeout(function () {
      finish(false);
    }, 12000);

    function finish(loaded) {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      image.onload = null;
      image.onerror = null;
      resolve(loaded && image.naturalWidth > 0 ? { record: record, image: image } : null);
    }

    image.onload = function () { finish(true); };
    image.onerror = function () { finish(false); };
    image.alt = "";
    image.decoding = "async";
    image.src = record.imageUrl;
    if (image.complete && image.naturalWidth > 0) finish(true);
  });
}

function updateDisplayedCount() {
  galleryMessage.textContent = "集まった人数は" + sharedRecordCount + "人！";
}

function removeDisplayedItem(id) {
  const item = displayedItems.get(String(id));
  if (!item) return;
  item.button.remove();
  displayedItems.delete(String(id));
  if (activeInfoId === String(id)) hideSharedInfo();
  if (currentModalId === String(id)) closeImage();
  updateDisplayedCount();
}

function hideSharedInfo() {
  sharedInfoBox.hidden = true;
  activeInfoId = null;
}

function openImage(item, button) {
  const record = item.record;
  const displayName = String(record.name || "").trim() || "ナナシ";
  currentModalId = String(record.id);
  currentModalItem = item;
  currentModalShowingOriginal = false;
  lastFocusedItem = button;
  largeImage.alt = displayName + "の切り抜き画像";
  largeImage.onerror = function () {
    if (currentModalShowingOriginal && currentModalItem === item) {
      currentModalShowingOriginal = false;
      largeImage.src = record.imageUrl;
      largeImage.alt = displayName + "の切り抜き画像";
      modalImageHint.textContent = "元画像を読み込めませんでした。タップで再試行できます。";
      return;
    }
    removeDisplayedItem(currentModalId);
  };
  largeImage.onload = null;
  largeImage.src = record.imageUrl;
  modalImageHint.textContent = record.originalImageUrl
    ? "画像をタップすると元画像に切り替わります"
    : "元画像は登録されていません";
  imageModal.hidden = false;
  closeModalButton.focus();
}

function closeImage() {
  imageModal.hidden = true;
  largeImage.removeAttribute("src");
  largeImage.onerror = null;
  currentModalId = null;
  currentModalItem = null;
  currentModalShowingOriginal = false;
  if (lastFocusedItem && lastFocusedItem.isConnected) lastFocusedItem.focus();
  lastFocusedItem = null;
}

function jumpImage(image) {
  if (image.dataset.jumping) return;
  image.dataset.jumping = "1";
  const animation = image.animate([
    { offset: 0, transform: "translateY(0)", easing: "ease-out" },
    { offset: 0.35, transform: "translateY(-26px)", easing: "ease-in-out" },
    { offset: 1, transform: "translateY(0)" },
  ], { duration: 700, composite: "add" });
  animation.onfinish = function () { delete image.dataset.jumping; };
}

async function toggleExpandedImage() {
  const item = currentModalItem;
  if (!item || !item.record.originalImageUrl || largeImage.dataset.loading === "true") return;

  const record = item.record;
  const displayName = String(record.name || "").trim() || "ナナシ";
  const showOriginal = !currentModalShowingOriginal;
  if (showOriginal && !item.originalImage) {
    largeImage.dataset.loading = "true";
    modalImageHint.textContent = "元画像を読み込んでいます…";
    const loaded = await preloadImage({ id: record.id, imageUrl: record.originalImageUrl });
    delete largeImage.dataset.loading;
    if (currentModalItem !== item) return;
    if (!loaded) {
      modalImageHint.textContent = "元画像を読み込めませんでした。もう一度タップしてください。";
      return;
    }
    item.originalImage = loaded.image;
  }

  currentModalShowingOriginal = showOriginal;
  largeImage.src = showOriginal ? record.originalImageUrl : record.imageUrl;
  largeImage.alt = displayName + (showOriginal ? "の元画像" : "の切り抜き画像");
  modalImageHint.textContent = showOriginal
    ? "元画像を表示中です。タップすると切り抜き画像に戻ります"
    : "画像をタップすると元画像に切り替わります";
}

function showSharedInfo(item, button) {
  const record = item.record;
  const area = document.querySelector(".shared-phone").getBoundingClientRect();
  const rect = button.getBoundingClientRect();
  const displayName = String(record.name || "").trim() || "ナナシ";
  const displayBirthday = String(record.birthday || "").trim() || "不明";
  const nameText = document.createElement("p");
  nameText.textContent = "名前：" + displayName;
  const birthdayText = document.createElement("p");
  birthdayText.textContent = "誕生日：" + displayBirthday;
  const expandButton = document.createElement("button");
  expandButton.type = "button";
  expandButton.className = "shared-info-expand";
  expandButton.textContent = "拡大表示";
  expandButton.addEventListener("click", function (event) {
    event.stopPropagation();
    openImage(item, button);
  });
  sharedInfoBox.replaceChildren(nameText, birthdayText, expandButton);
  const isRight = rect.left + rect.width / 2 - area.left > area.width / 2;
  sharedInfoBox.className = "shared-info-box " + (isRight ? "tail-right" : "tail-left");
  sharedInfoBox.hidden = false;
  activeInfoId = String(record.id);

  const centerX = rect.left + rect.width / 2 - area.left;
  const halfWidth = rect.width / 2;
  const gap = 14;
  const left = isRight
    ? centerX - halfWidth - gap - sharedInfoBox.offsetWidth
    : centerX + halfWidth + gap;
  const top = rect.top + rect.height / 2 - area.top - sharedInfoBox.offsetHeight / 2;
  sharedInfoBox.style.left = Math.max(0, Math.min(left, area.width - sharedInfoBox.offsetWidth)) + "px";
  sharedInfoBox.style.top = Math.max(0, Math.min(top, area.height - sharedInfoBox.offsetHeight)) + "px";
}

function addDisplayedImage(item, index, stage) {
  const record = item.record;
  const image = item.image;
  const id = String(record.id);
  const center = index < CENTER_IMAGE_COUNT;
  const button = document.createElement("button");
  const displayName = String(record.name || "").trim() || "ナナシ";
  const label = displayName + "の人型";
  button.type = "button";
  button.className = "shared-image-item" + (center ? " center" : " perimeter");
  button.setAttribute("aria-label", label + "の名前と誕生日を表示");
  button.dataset.id = id;
  image.alt = label;
  item.originalImage = null;
  button.appendChild(image);

  if (center) {
    const centerIndex = index;
    const centerCount = plannedCenterCount;
    const angle = (Math.PI * 2 * centerIndex) / centerCount;
    const radius = centerCount > 1 ? Math.min(62, 16 + centerCount * 4.6) : 0;
    const far = Math.hypot(stage.clientWidth, stage.clientHeight) / 2 + 300;
    const start = "translate(-50%, -50%) translate(" + Math.cos(angle) * far + "px, " + Math.sin(angle) * far + "px)";
    const end = "translate(-50%, -50%) translate(" + Math.cos(angle) * radius + "px, " + Math.sin(angle) * radius + "px)";
    button.style.left = "50%";
    button.style.top = "50%";
    button.animate([{ transform: start }, { transform: end }], {
      duration: 1200, delay: centerIndex * 100, easing: "ease-out", fill: "both",
    });
  } else {
    const perimeterIndex = index - CENTER_IMAGE_COUNT;
    const position = perimeterPositions[perimeterIndex];
    const fromLeft = perimeterIndex % 2 === 0;
    const entryDistance = stage.clientWidth + 164;
    button.style.left = (position.x * 100) + "%";
    button.style.top = (position.y * 100) + "%";
    button.animate([
      { transform: "translate(-50%, -50%) translateX(" + (fromLeft ? -entryDistance : entryDistance) + "px)" },
      { transform: "translate(-50%, -50%)" },
    ], { duration: 1200, delay: perimeterIndex * 100, easing: "ease-out", fill: "both" });
  }

  button.addEventListener("click", function () {
    jumpImage(image);
    showSharedInfo(item, button);
  });
  image.addEventListener("error", function () {
    removeDisplayedItem(id);
  });
  stage.appendChild(button);
  displayedItems.set(id, { button: button, record: record });
}

async function loadSharedImages() {
  displayedItems.forEach(function (item) { item.button.remove(); });
  displayedItems.clear();
  sharedRecordCount = 0;
  hideSharedInfo();
  closeImage();
  galleryMessage.textContent = "共有画像を読み込んでいます…";
  refreshButton.disabled = true;

  try {
    if (!window.SupabaseShare || !window.SupabaseShare.isConfigured()) {
      throw new Error("共有機能の設定がまだ完了していません。SUPABASE_SETUP.md を確認してください。");
    }
    const records = await window.SupabaseShare.getSharedImages();
    sharedRecordCount = records.length;
    if (records.length === 0) {
      updateDisplayedCount();
      return;
    }

    const candidates = records.length > MAX_DISPLAYED_IMAGES ? shuffle(records) : records;
    const loadedItems = [];
    let cursor = 0;
    while (cursor < candidates.length && loadedItems.length < MAX_DISPLAYED_IMAGES) {
      const batch = candidates.slice(cursor, cursor + 8);
      cursor += batch.length;
      const loadedBatch = await Promise.all(batch.map(preloadImage));
      loadedBatch.forEach(function (item) {
        if (item && loadedItems.length < MAX_DISPLAYED_IMAGES) loadedItems.push(item);
      });
    }

    plannedCenterCount = Math.min(loadedItems.length, CENTER_IMAGE_COUNT);
    loadedItems.forEach(function (item, index) {
      addDisplayedImage(item, index, sharedStage);
    });

    updateDisplayedCount();
  } catch (error) {
    console.error("共有画像を読み込めませんでした。", error);
    galleryMessage.textContent = error.message || "共有画像を読み込めませんでした。更新をお試しください。";
  } finally {
    refreshButton.disabled = false;
  }
}

document.querySelector(".shared-phone").addEventListener("click", function (event) {
  if (!event.target.closest(".shared-image-item, .shared-info-box")) hideSharedInfo();
});
refreshButton.addEventListener("click", loadSharedImages);
closeModalButton.addEventListener("click", closeImage);
largeImage.addEventListener("click", toggleExpandedImage);
largeImage.addEventListener("keydown", function (event) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    toggleExpandedImage();
  }
});
imageModal.addEventListener("click", function (event) {
  if (event.target === imageModal) closeImage();
});
document.addEventListener("keydown", function (event) {
  if (event.key === "Escape" && !imageModal.hidden) closeImage();
});

loadSharedImages();
