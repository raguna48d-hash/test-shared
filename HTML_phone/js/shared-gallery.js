const sharedStage = document.getElementById("sharedStage");
const galleryMessage = document.getElementById("galleryMessage");
const refreshButton = document.getElementById("refreshButton");
const imageModal = document.getElementById("imageModal");
const largeImage = document.getElementById("largeImage");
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
let lastFocusedItem = null;
let plannedCenterCount = 0;
let sharedRecordCount = 0;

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
  if (currentModalId === String(id)) closeImage();
  updateDisplayedCount();
}

function openImage(id, imageUrl, label, button) {
  currentModalId = String(id);
  lastFocusedItem = button;
  largeImage.alt = label;
  largeImage.onerror = function () { removeDisplayedItem(currentModalId); };
  largeImage.onload = null;
  largeImage.src = imageUrl;
  imageModal.hidden = false;
  closeModalButton.focus();
}

function closeImage() {
  imageModal.hidden = true;
  largeImage.removeAttribute("src");
  largeImage.onerror = null;
  currentModalId = null;
  if (lastFocusedItem && lastFocusedItem.isConnected) lastFocusedItem.focus();
  lastFocusedItem = null;
}

function addDisplayedImage(item, index, stage) {
  const record = item.record;
  const image = item.image;
  const id = String(record.id);
  const center = index < CENTER_IMAGE_COUNT;
  const button = document.createElement("button");
  const label = "共有された人型 " + (index + 1);
  button.type = "button";
  button.className = "shared-image-item" + (center ? " center" : " perimeter");
  button.setAttribute("aria-label", label + "を拡大表示");
  button.dataset.id = id;
  image.alt = label;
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

  button.addEventListener("click", function () { openImage(id, record.imageUrl, label, button); });
  image.addEventListener("error", function () { removeDisplayedItem(id); });
  stage.appendChild(button);
  displayedItems.set(id, { button: button, record: record });
}

async function loadSharedImages() {
  displayedItems.forEach(function (item) { item.button.remove(); });
  displayedItems.clear();
  sharedRecordCount = 0;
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

refreshButton.addEventListener("click", loadSharedImages);
closeModalButton.addEventListener("click", closeImage);
imageModal.addEventListener("click", function (event) {
  if (event.target === imageModal) closeImage();
});
document.addEventListener("keydown", function (event) {
  if (event.key === "Escape" && !imageModal.hidden) closeImage();
});

loadSharedImages();
