// 街に設定した画像を中央と周囲に分けて表示する
(async function () {
  const phone = document.querySelector(".phone");
  const stage = document.getElementById("stage");
  const message = document.getElementById("message");

  try {
    const results = await Promise.all([
      window.PhotoStore.getAll(),
      window.PhotoStore.getTownPhotos(),
    ]);
    const savedCutoutCount = results[0].filter(function (record) {
      return Boolean(record.cutoutImage);
    }).length;
    const records = results[1].slice(0, window.PhotoStore.maxTownPhotos);
    message.textContent = "作った人型は" + savedCutoutCount + "枚！";

    const centerRecords = records.slice(0, 10);
    const perimeterRecords = records.slice(10, window.PhotoStore.maxTownPhotos);
    const far = Math.hypot(phone.clientWidth, phone.clientHeight) / 2 + 300;
    const finalRadius = centerRecords.length > 1
      ? Math.min(62, 16 + centerRecords.length * 4.6)
      : 0;

    centerRecords.forEach(function (record, index) {
      const img = document.createElement("img");
      img.className = "town-center-image";
      img.src = record.cutoutImage;
      img.alt = record.name ? record.name + "の人型" : "街に設定した人型";
      img.dataset.id = record.id;

      const angle = (Math.PI * 2 * index) / centerRecords.length;
      const at = (radius) =>
        `translate(-50%, -50%) translate(${Math.cos(angle) * radius}px, ${Math.sin(angle) * radius}px)`;

      stage.appendChild(img);
      img.animate(
        [{ transform: at(far) }, { transform: at(finalRadius) }],
        { duration: 1200, delay: index * 100, easing: "ease-out", fill: "both" }
      );
    });

    const perimeterPositions = [
      { x: 0.12, y: 0.16 },
      { x: 0.36, y: 0.12 },
      { x: 0.70, y: 0.14 },
      { x: 0.88, y: 0.25 },
      { x: 0.90, y: 0.52 },
      { x: 0.82, y: 0.80 },
      { x: 0.59, y: 0.88 },
      { x: 0.31, y: 0.86 },
      { x: 0.10, y: 0.70 },
      { x: 0.10, y: 0.40 },
    ];

    perimeterRecords.forEach(function (record, index) {
      const img = document.createElement("img");
      img.className = "town-perimeter-image";
      img.src = record.cutoutImage;
      img.alt = record.name ? record.name + "の人型" : "街に設定した人型";
      img.dataset.id = record.id;

      const position = perimeterPositions[index];
      const fromLeft = index % 2 === 0;
      const entryDistance = stage.clientWidth + 164;
      img.style.left = (position.x * 100) + "%";
      img.style.top = (position.y * 100) + "%";
      stage.appendChild(img);
      img.animate(
        [
          {
            transform: "translate(-50%, -50%) translateX(" + (fromLeft ? -entryDistance : entryDistance) + "px)",
          },
          { transform: "translate(-50%, -50%)" },
        ],
        { duration: 1200, delay: index * 100, easing: "ease-out", fill: "both" }
      );
    });
  } catch (error) {
    console.error(error);
    message.textContent = "画像を読み込めませんでした。";
  }
})();

// 人型(透明でない部分)だけをクリック判定にする
const hitContext = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
hitContext.canvas.width = hitContext.canvas.height = 1;

let frontImage = null; // 一番前に出している人型

// 指定した人型を一番前に出す(nullなら元の順番に戻すだけ)
function bringToFront(img) {
  if (frontImage) frontImage.style.zIndex = ""; // 前の人型を元に戻す
  frontImage = img;
  if (img) img.style.zIndex = "1";
}

function findImage(x, y) {
  const images = Array.from(document.querySelectorAll("#stage img")).reverse(); // 手前から調べる
  if (frontImage) images.unshift(frontImage); // 一番前に出ている人型を最初に調べる
  return images.find(function (img) {
    const rect = img.getBoundingClientRect();
    if (!img.complete || x < rect.left || x >= rect.right || y < rect.top || y >= rect.bottom) return false;
    const sx = Math.floor((x - rect.left) / rect.width * img.naturalWidth);
    const sy = Math.floor((y - rect.top) / rect.height * img.naturalHeight);
    hitContext.clearRect(0, 0, 1, 1);
    hitContext.drawImage(img, sx, sy, 1, 1, 0, 0, 1, 1);
    return hitContext.getImageData(0, 0, 1, 1).data[3] > 0; // 透明なら対象外
  });
}

// クリックされた人型を跳ねさせる
function jump(img) {
  if (img.dataset.jumping) return; // 動いている間は重ねない
  img.dataset.jumping = "1";
  const animation = img.animate(
    [
      { offset: 0,    transform: "translateY(0)",     easing: "ease-out" },    // 上がる
      { offset: 0.35, transform: "translateY(-30px)", easing: "ease-in-out" }, // ゆっくり下りる
      { offset: 1,    transform: "translateY(0)" }
    ],
    { duration: 700, composite: "add" } // 今の位置に動きを足す
  );
  animation.onfinish = function () { delete img.dataset.jumping; };
}

const screenArea = document.querySelector(".phone");
const infoBox = document.getElementById("infoBox");

let boxRequest = 0; // 最後のクリックを見分ける番号

function hideBox() {
  boxRequest++;
  infoBox.hidden = true;
}

// 人型のすぐ横に吹き出しを出す
async function showBox(img, x) {
  hideBox();
  const request = boxRequest;
  const area = screenArea.getBoundingClientRect();
  const rect = img.getBoundingClientRect(); // 跳ねる前の位置を覚える

  let record;
  try {
    record = await window.PhotoStore.getById(img.dataset.id);
  } catch (error) {
    console.error(error);
  }
  if (request !== boxRequest) return; // 別の場所がクリックされていたら中止

  const nameText = document.createElement("p");
  nameText.textContent = "名前：" + ((record && record.name) || "未入力");
  const birthdayText = document.createElement("p");
  birthdayText.textContent = "誕生日：" + ((record && record.birthday) || "不明");
  infoBox.replaceChildren(nameText, birthdayText);
  infoBox.hidden = false;

  const isRight = x - area.left > area.width / 2;
  infoBox.className = isRight ? "tail-right" : "tail-left"; // しっぽを人型の側に向ける

  const center = rect.left + rect.width / 2 - area.left;
  const half = rect.width * 0.175; // 人型の幅の半分
  const gap = 14;                  // しっぽの分のすき間
  const left = isRight ? center - half - gap - infoBox.offsetWidth : center + half + gap;
  const top = rect.top + rect.height / 2 - area.top - infoBox.offsetHeight / 2;

  // 画面からはみ出さないようにする
  infoBox.style.left = Math.max(0, Math.min(left, area.width - infoBox.offsetWidth)) + "px";
  infoBox.style.top = Math.max(0, Math.min(top, area.height - infoBox.offsetHeight)) + "px";
}

screenArea.addEventListener("click", function (e) {
  if (e.target.closest(".btn, .logo, .title-return, #infoBox")) return; // ボタンなどを優先
  const img = findImage(e.clientX, e.clientY);
  if (!img) {
    hideBox();          // 何もない所をクリックしたら消す
    bringToFront(null); // 重なり順を元に戻す
    return;
  }
  bringToFront(img);    // クリックした人型を一番前へ
  jump(img);
  showBox(img, e.clientX);
});

// 人型の上だけカーソルを指の形にする
screenArea.addEventListener("pointermove", function (e) {
  screenArea.style.cursor = !e.target.closest(".btn, .logo, .title-return, #infoBox") && findImage(e.clientX, e.clientY) ? "pointer" : "";
});
