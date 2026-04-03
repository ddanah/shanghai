(function () {
  "use strict";

  /**
   * 정규화 좌표(0–100) 상하이 시 윤곽 근사 다각형.
   * x: 서→동, y: 북→남(화면 아래로 증가)
   */
  const SHANGHAI_POLYGON = [
    [52, 4],
    [68, 8],
    [80, 20],
    [90, 38],
    [95, 56],
    [88, 74],
    [72, 88],
    [48, 96],
    [28, 92],
    [14, 78],
    [6, 58],
    [5, 40],
    [14, 22],
    [32, 10],
    [52, 4],
  ];

  const collageRoot = document.getElementById("collageRoot");
  const emptyMsg = document.getElementById("emptyMsg");
  const shuffleBtn = document.getElementById("shuffleBtn");
  const statusCount = document.getElementById("statusCount");

  // Finder 라벨(캡션)은 이미지 인식 없이 랜덤으로만 보여줍니다.
  const LABEL_CHOICES = ["chinaaaa", "love it!", "soo cute<3", "my luv"];

  /** 단순 LCG 난수 (재현 가능한 셔플용 시드) */
  function makeRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function pointInPolygon(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0];
      const yi = poly[i][1];
      const xj = poly[j][0];
      const yj = poly[j][1];
      const intersect =
        yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function polygonBounds(poly) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < poly.length; i++) {
      const px = poly[i][0];
      const py = poly[i][1];
      minX = Math.min(minX, px);
      maxX = Math.max(maxX, px);
      minY = Math.min(minY, py);
      maxY = Math.max(maxY, py);
    }
    return { minX, maxX, minY, maxY };
  }

  function randomPointInPolygon(poly, rng) {
    const { minX, maxX, minY, maxY } = polygonBounds(poly);
    for (let n = 0; n < 600; n++) {
      const x = minX + rng() * (maxX - minX);
      const y = minY + rng() * (maxY - minY);
      if (pointInPolygon(x, y, poly)) return { x, y };
    }
    return { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
  }

  function shuffleInPlace(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function layoutCollage(paths, seed) {
    collageRoot.innerHTML = "";
    const rng = makeRng(seed);

    paths.forEach((path) => {
      const { x, y } = randomPointInPolygon(SHANGHAI_POLYGON, rng);
      const rot = (rng() - 0.5) * 16;
      const z = Math.floor(rng() * 800) + 1;
      const showDot = rng() < 0.22;

      const wrap = document.createElement("div");
      wrap.className = "finder-item";
      wrap.style.left = `${x}%`;
      wrap.style.top = `${y}%`;
      wrap.style.setProperty("--rot", `${rot}deg`);
      wrap.style.zIndex = String(z);

      const img = document.createElement("img");
      img.className = "finder-item-thumb";
      img.src = path;
      img.alt = "사진";
      img.loading = "lazy";
      img.draggable = false;

      const cap = document.createElement("div");
      cap.className = "finder-item-label";
      if (showDot) {
        const dot = document.createElement("span");
        dot.className = "label-dot label-dot--accent";
        cap.appendChild(dot);
      }

      const labelText = document.createElement("span");
      labelText.className = "label-text";
      labelText.textContent = LABEL_CHOICES[Math.floor(rng() * LABEL_CHOICES.length)];
      cap.appendChild(labelText);

      wrap.appendChild(img);
      wrap.appendChild(cap);

      collageRoot.appendChild(wrap);
    });
  }

  async function init() {
    let paths = [];
    try {
      const res = await fetch("manifest.json", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      paths = await res.json();
      if (!Array.isArray(paths) || !paths.length) throw new Error("empty");
      // 이미지 파일을 assets 폴더에서 루트로 옮긴 경우를 대비해 경로 prefix를 제거합니다.
      paths = paths.map((p) => String(p).replace(/^assets\//, ""));
    } catch {
      // fetch 실패 시 중앙 오버레이 텍스트는 숨깁니다.
      // (file:// 환경에서는 fetch가 막히는 경우가 많아, 로딩 실패를 표시만 하고 콜라주를 시도하지 않습니다.)
      emptyMsg.hidden = true;
      // 요청대로 어떤 에러 텍스트도 화면에 남기지 않습니다.
      if (statusCount) statusCount.textContent = "";
      if (shuffleBtn) shuffleBtn.disabled = true;
      return;
    }

    emptyMsg.hidden = true;
    const seedSel = (Date.now() ^ (paths.length * 2654435761)) >>> 0;
    const rngSel = makeRng(seedSel);
    const shuffled = shuffleInPlace(paths.slice(), rngSel);
    // 기존(0.5)에서 2/3 비율로 더 줄임 => 전체 기준 약 1/3만 표시
    const visibleCount = Math.max(1, Math.ceil(shuffled.length * (0.5 * (2 / 3))));
    const visiblePaths = shuffled.slice(0, visibleCount);

    if (statusCount) {
      statusCount.textContent =
        visibleCount === 1 ? "1개 항목 표시" : `${visibleCount}개 항목 표시`;
    }

    const seed = (Date.now() ^ (visiblePaths.length * 2654435761)) >>> 0;
    layoutCollage(visiblePaths, seed);

    shuffleBtn.addEventListener("click", () => {
      const newSeed = (Math.random() * 0xffffffff) >>> 0;
      layoutCollage(visiblePaths, newSeed);
    });
  }

  init();
})();
