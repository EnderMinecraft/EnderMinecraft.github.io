const ORNAMENT_POOL = [
  "ornament-envelope.webp",
  "ornament-red-bauble.webp",
  "ornament-cocoa.webp",
  "ornament-shine-star.webp",
  "ornament-snowflake.webp",
  "ornament-bell.webp",
  "ornament-gift.webp",
  "ornament-gingerbread.webp",
  "ornament-blue-bauble.webp",
  "ornament-candy-cane.webp",
  "ornament-reindeer.webp",
  "ornament-snowman.webp",
  "ornament-stocking.webp",
  "ornament-bow.webp",
  "ornament-holly.webp",
  "ornament-mittens.webp",
];

const FALLBACK_SLOTS = [
  { x: 50, y: 27 },
  { x: 42, y: 39 },
  { x: 59, y: 41 },
  { x: 35, y: 52 },
  { x: 51, y: 54 },
  { x: 66, y: 54 },
  { x: 28, y: 66 },
  { x: 43, y: 67 },
  { x: 58, y: 68 },
  { x: 72, y: 66 },
];

const TREE_STYLES = [
  { id: "rainbow", src: "./assets/trees/rainbow-thumb.webp", label: "Rainbow" },
  { id: "forest", src: "./assets/trees/forest-thumb.webp", label: "Forest" },
  { id: "mint", src: "./assets/trees/mint-thumb.webp", label: "Mint" },
  { id: "ice", src: "./assets/trees/ice-thumb.webp", label: "Ice" },
  { id: "aurora", src: "./assets/trees/aurora-thumb.webp", label: "Aurora" },
  { id: "sakura", src: "./assets/trees/sakura-thumb.webp", label: "Sakura" },
  { id: "lavender", src: "./assets/trees/lavender-thumb.webp", label: "Lavender" },
  { id: "shortcake", src: "./assets/trees/shortcake-thumb.webp", label: "Shortcake" },
  { id: "candy", src: "./assets/trees/candy-thumb.webp", label: "Candy" },
  { id: "gold", src: "./assets/trees/gold-thumb.webp", label: "Gold" },
  { id: "midnight", src: "./assets/trees/midnight-thumb.webp", label: "Midnight" },
  { id: "nordic", src: "./assets/trees/nordic-thumb.webp", label: "Nordic" },
  { id: "retro", src: "./assets/trees/retro-thumb.webp", label: "Retro" },
  { id: "rose", src: "./assets/trees/rose-thumb.webp", label: "Rose" },
  { id: "snow", src: "./assets/trees/snow-thumb.webp", label: "Snow" },
  { id: "velvet", src: "./assets/trees/velvet-thumb.webp", label: "Velvet" },

];

const READ_STORAGE_KEY = "tree_letters_read_v1";
const STYLE_STORAGE_KEY = "tree_style_v1";
const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const state = {
  view: "tree",
  treeStyleIndex: 0,
  letters: [],
  readIds: new Set(loadReadIds()),
  filter: "all",
  query: "",
  activeIndex: -1,
  isMorphing: false,
  lang: "en",
  sourceLabel: "letter.txt",
  has3D: false,
};

const ornamentElMap = new Map();
let tree3d = null;

const els = {
  app: document.getElementById("app"),
  treeMeta: document.getElementById("tree-meta"),
  treeCanvas: document.getElementById("tree-canvas"),
  treeFallbackImg: document.getElementById("tree-fallback-img"),
  treeTopper: document.getElementById("tree-topper"),
  ornamentLayer: document.getElementById("ornament-layer"),
  snowCanvas: document.getElementById("snow-canvas"),
  cardsGrid: document.getElementById("cards-grid"),
  emptyState: document.getElementById("empty-state"),
  emptyText: document.getElementById("empty-text"),
  statTotal: document.getElementById("stat-total"),
  statRead: document.getElementById("stat-read"),
  statSource: document.getElementById("stat-source"),
  searchInput: document.getElementById("search-input"),
  btnViewTree: document.getElementById("btn-view-tree"),
  btnViewDashboard: document.getElementById("btn-view-dashboard"),
  btnOpenDashboard: document.getElementById("btn-open-dashboard"),
  btnAutoSpin: document.getElementById("btn-auto-spin"),
  stylePicker: document.getElementById("style-picker"),
  btnStylePicker: document.getElementById("btn-style-picker"),
  stylePickerThumb: document.getElementById("style-picker-thumb"),
  stylePickerLabel: document.getElementById("style-picker-label"),
  stylePickerMenu: document.getElementById("style-picker-menu"),
  btnMusic: document.getElementById("btn-music"),
  audio: document.getElementById("bg-audio"),
  morphLayer: document.getElementById("morph-layer"),
  fallbackBanner: document.getElementById("fallback-banner"),
  filePicker: document.getElementById("file-picker"),
  dialog: document.getElementById("letter-dialog"),
  letterOrnament: document.getElementById("letter-ornament"),
  letterTag: document.getElementById("letter-tag"),
  letterTitle: document.getElementById("letter-title"),
  letterFrom: document.getElementById("letter-from"),
  letterDate: document.getElementById("letter-date"),
  letterMusic: document.getElementById("letter-music"),
  letterMusicName: document.getElementById("letter-music-name"),
  letterBody: document.getElementById("letter-body"),
  letterCounter: document.getElementById("letter-counter"),
  btnCloseLetter: document.getElementById("btn-close-letter"),
  btnPrevLetter: document.getElementById("btn-prev-letter"),
  btnNextLetter: document.getElementById("btn-next-letter"),
};

function loadReadIds() {
  try {
    const raw = localStorage.getItem(READ_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveReadIds() {
  try {
    localStorage.setItem(READ_STORAGE_KEY, JSON.stringify([...state.readIds]));
  } catch {
    // Ignore storage errors
  }
}

const FIXED_FROM = "Secret Santa";
const FIXED_TAG = "Secret Santa";

function formatDynamicDate(date = new Date()) {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function parseLetterText(rawText) {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const blocks = normalized
    .split(/\n\s*(?:---+|===+)\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);

  const dynamicDate = formatDynamicDate();

  return blocks.map((block, index) => {
    const lines = block.split("\n");
    const headers = {};
    let bodyStart = 0;

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i].trim();
      if (!line) {
        bodyStart = i + 1;
        break;
      }
      const match = line.match(/^(title|ornament|music)\s*:\s*(.*)$/i);
      if (!match) {
        bodyStart = 0;
        break;
      }
      headers[match[1].toLowerCase()] = match[2].trim();
      bodyStart = i + 1;
    }

    const bodyText = (Object.keys(headers).length ? lines.slice(bodyStart) : lines)
      .join("\n")
      .trim();

    let en = "";
    let vi = "";
    const enMatch = bodyText.match(/(?:\[EN\]|^English\s*:)/im);
    const viMatch = bodyText.match(/(?:\[VI\]|^Vietnamese\s*:)/im);

    if (enMatch || viMatch) {
      const sections = [];
      if (enMatch) sections.push({ key: "en", idx: enMatch.index, len: enMatch[0].length });
      if (viMatch) sections.push({ key: "vi", idx: viMatch.index, len: viMatch[0].length });
      sections.sort((a, b) => a.idx - b.idx);

      sections.forEach((sec, si) => {
        const start = sec.idx + sec.len;
        const end = si + 1 < sections.length ? sections[si + 1].idx : bodyText.length;
        const val = bodyText.slice(start, end).trim();
        if (sec.key === "en") en = val;
        if (sec.key === "vi") vi = val;
      });
    } else {
      en = bodyText;
    }

    const fallbackOrnament = ORNAMENT_POOL[index % ORNAMENT_POOL.length];
    const ornamentFile = sanitizeOrnament(headers.ornament) || fallbackOrnament;

    return {
      id: `letter-${index + 1}`,
      index,
      title: headers.title || `Note ${index + 1}`,
      from: FIXED_FROM,
      tag: FIXED_TAG,
      date: dynamicDate,
      ornament: `./assets/ornaments/${ornamentFile}`,
      music: headers.music || "",
      en,
      vi,
    };
  });
}

function getLetterText(letter, lang = state.lang) {
  if (lang === "vi") return letter.vi || letter.en || "(Empty)";
  return letter.en || letter.vi || "(Empty)";
}

function sanitizeOrnament(value) {
  if (!value) return "";
  const cleaned = value.trim().replace(/^.*[\\/]/, "");
  return /^[a-z0-9._-]+\.webp$/i.test(cleaned) ? cleaned : "";
}

function makeExcerpt(body) {
  const flat = body.replace(/\s+/g, " ").trim();
  return flat.length > 150 ? `${flat.slice(0, 148).trimEnd()}…` : flat;
}

function getFilteredLetters() {
  const q = state.query.trim().toLowerCase();
  return state.letters.filter((letter) => {
    const isRead = state.readIds.has(letter.id);
    if (state.filter === "read" && !isRead) return false;
    if (state.filter === "unread" && isRead) return false;
    if (!q) return true;
    return (
      letter.title.toLowerCase().includes(q) ||
      letter.from.toLowerCase().includes(q) ||
      letter.tag.toLowerCase().includes(q) ||
      letter.music.toLowerCase().includes(q) ||
      letter.en.toLowerCase().includes(q) ||
      letter.vi.toLowerCase().includes(q)
    );
  });
}

function renderStats() {
  const total = state.letters.length;
  const readCount = state.letters.filter((l) => state.readIds.has(l.id)).length;
  els.statTotal.textContent = String(total);
  els.statRead.textContent = `${readCount} / ${total}`;
  els.statSource.textContent = state.sourceLabel;
  els.treeMeta.textContent =
    total === 0
      ? "No letters loaded"
      : `${total} ${total === 1 ? "letter" : "letters"} · ${readCount} read`;
}

function renderOrnaments() {
  els.ornamentLayer.innerHTML = "";
  ornamentElMap.clear();
  const total = state.letters.length;
  const size = total <= 3 ? "66px" : total <= 8 ? "58px" : "50px";

  state.letters.forEach((letter, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ornament-btn";
    if (state.readIds.has(letter.id)) btn.classList.add("is-read");
    btn.dataset.letterId = letter.id;
    btn.style.setProperty("--size", size);
    btn.style.setProperty("--sway-dur", `${3.8 + (index % 5) * 0.45}s`);
    btn.style.setProperty("--sway-delay", `${-(index * 0.65)}s`);
    btn.setAttribute("aria-label", `Read ${letter.title} from ${letter.from}`);

    if (!state.has3D) {
      const slot = FALLBACK_SLOTS[index % FALLBACK_SLOTS.length];
      btn.style.left = `${slot.x}%`;
      btn.style.top = `${slot.y}%`;
    }

    const inner = document.createElement("span");
    inner.className = "ornament-inner";

    const img = document.createElement("img");
    img.src = letter.ornament;
    img.alt = "";
    img.draggable = false;

    const dot = document.createElement("span");
    dot.className = "ornament-dot";
    dot.setAttribute("aria-hidden", "true");

    const tooltip = document.createElement("span");
    tooltip.className = "ornament-tooltip";
    tooltip.textContent = letter.title;

    inner.append(img, dot);
    btn.append(inner, tooltip);

    btn.addEventListener("click", () => openLetter(letter.index));
    els.ornamentLayer.appendChild(btn);
    ornamentElMap.set(letter.id, btn);
  });

  if (tree3d) {
    tree3d.setOrnaments(state.letters);
  }
}

function apply3DProjection({ topper, ornaments }) {
  // Project the star topper using true perspective world units
  if (topper) {
    const starSize = Math.max(38, Math.min(120, topper.pxPerUnit * 0.66));
    els.treeTopper.style.left = `${topper.x.toFixed(1)}px`;
    els.treeTopper.style.top = `${topper.y.toFixed(1)}px`;
    els.treeTopper.style.width = `${starSize.toFixed(1)}px`;
    els.treeTopper.style.height = `${starSize.toFixed(1)}px`;
  }

  for (const o of ornaments) {
    const el = ornamentElMap.get(o.id);
    if (!el) continue;

    el.style.left = `${o.x.toFixed(1)}px`;
    el.style.top = `${o.y.toFixed(1)}px`;

    // True perspective size matching the 3D tree scale (consistent across zoom & rotation)
    const worldSize = 0.46;
    const px = Math.max(24, Math.min(72, o.pxPerUnit * worldSize));
    el.style.setProperty("--size", `${px.toFixed(1)}px`);
    el.style.setProperty("--depth-scale", "1");

    // Cleanly occlude ornaments that rotate behind the tree silhouette
    const isBack = o.facing < -0.08;
    const opacity = o.facing >= 0.05
      ? 1
      : o.facing <= -0.25
        ? 0
        : (o.facing + 0.25) / 0.3;

    el.style.setProperty("--depth-opacity", opacity.toFixed(3));
    el.style.zIndex = String(Math.round(100 + o.facing * 80));
    el.classList.toggle("is-back", isBack);
  }
}

function renderDashboardCards() {
  els.cardsGrid.innerHTML = "";
  const visible = getFilteredLetters();

  if (visible.length === 0) {
    els.emptyState.hidden = false;
    els.emptyText.textContent =
      state.letters.length === 0
        ? "No letters found in letter.txt."
        : "No letters match your current filter.";
    return;
  }

  els.emptyState.hidden = true;

  visible.forEach((letter) => {
    const isRead = state.readIds.has(letter.id);
    const card = document.createElement("button");
    card.type = "button";
    card.className = "letter-card";
    card.dataset.letterId = letter.id;

    const excerpt = makeExcerpt(getLetterText(letter));
    card.innerHTML = `
      <div class="letter-card__top">
        <div class="letter-card__icon">
          <img src="${letter.ornament}" alt="" draggable="false" />
        </div>
        <div class="letter-card__heading">
          <h3 class="letter-card__title"></h3>
          <p class="letter-card__from"></p>
        </div>
      </div>
      <p class="letter-card__excerpt"></p>
      <div class="letter-card__foot">
        <span class="letter-card__music"></span>
        <span class="badge-status ${isRead ? "badge-status--read" : "badge-status--unread"}">
          ${isRead ? "Read" : "Unread"}
        </span>
      </div>
    `;

    card.querySelector(".letter-card__title").textContent = letter.title;
    card.querySelector(".letter-card__from").textContent = `${letter.from} · ${letter.date}`;
    card.querySelector(".letter-card__excerpt").textContent = excerpt;
    card.querySelector(".letter-card__music").textContent = letter.music ? `♪ ${letter.music}` : "";

    card.addEventListener("click", () => openLetter(letter.index));
    els.cardsGrid.appendChild(card);
  });
}

function updateViewButtons(view) {
  const isDashboard = view === "dashboard";
  els.btnViewTree.classList.toggle("is-active", !isDashboard);
  els.btnViewTree.setAttribute("aria-selected", String(!isDashboard));
  els.btnViewDashboard.classList.toggle("is-active", isDashboard);
  els.btnViewDashboard.setAttribute("aria-selected", String(isDashboard));
  document.getElementById("dashboard-view").setAttribute("aria-hidden", String(!isDashboard));
  if (tree3d) {
    tree3d.setPaused(isDashboard);
  }
}

function rectsMap(selector) {
  const map = new Map();
  document.querySelectorAll(selector).forEach((el) => {
    const id = el.dataset.letterId;
    if (id) map.set(id, { el, rect: el.getBoundingClientRect() });
  });
  return map;
}

function createMorphClone(letter, rect, isStartingAsCard) {
  const clone = document.createElement("div");
  clone.className = "morph-clone";
  clone.style.left = `${rect.left}px`;
  clone.style.top = `${rect.top}px`;
  clone.style.width = `${rect.width}px`;
  clone.style.height = `${rect.height}px`;
  clone.style.borderRadius = isStartingAsCard ? "18px" : "999px";
  clone.style.background = isStartingAsCard
    ? "linear-gradient(160deg, rgba(16, 44, 39, 0.88) 0%, rgba(10, 27, 24, 0.92) 100%)"
    : "rgba(16, 44, 39, 0.16)";

  const img = document.createElement("img");
  img.className = "morph-clone__ornament";
  img.src = letter.ornament;
  img.alt = "";
  if (isStartingAsCard) {
    img.style.left = "23px";
    img.style.top = "23px";
    img.style.width = "38px";
    img.style.height = "38px";
  } else {
    img.style.left = "0px";
    img.style.top = "0px";
    img.style.width = `${rect.width}px`;
    img.style.height = `${rect.height}px`;
  }

  const content = document.createElement("div");
  content.className = "morph-clone__content";
  content.style.opacity = isStartingAsCard ? "1" : "0";
  content.style.transform = isStartingAsCard ? "translateY(0)" : "translateY(8px)";
  content.innerHTML = `
    <div class="morph-clone__head">
      <div class="morph-clone__title"></div>
      <div class="morph-clone__from"></div>
    </div>
    <div class="morph-clone__excerpt"></div>
  `;
  content.querySelector(".morph-clone__title").textContent = letter.title;
  content.querySelector(".morph-clone__from").textContent = `${letter.from} · ${letter.date}`;
  content.querySelector(".morph-clone__excerpt").textContent = makeExcerpt(getLetterText(letter));

  clone.append(content, img);
  return { clone, img, content };
}

function transitionToView(nextView) {
  if (state.isMorphing || state.view === nextView) return;

  if (REDUCED_MOTION || state.letters.length === 0) {
    state.view = nextView;
    els.app.dataset.view = nextView;
    updateViewButtons(nextView);
    return;
  }

  if (nextView === "dashboard") {
    morphTreeToDashboard();
  } else {
    morphDashboardToTree();
  }
}

function morphTreeToDashboard() {
  state.isMorphing = true;
  const fromMap = rectsMap(".ornament-btn");

  renderDashboardCards();
  state.view = "dashboard";
  els.app.dataset.view = "dashboard";
  updateViewButtons("dashboard");

  const cardEls = [...document.querySelectorAll(".letter-card")];
  cardEls.forEach((el) => el.classList.add("is-morph-hidden"));
  fromMap.forEach(({ el }) => el.classList.add("is-morph-hidden"));

  void els.cardsGrid.offsetHeight;
  const toMap = rectsMap(".letter-card");

  const animations = [];
  const duration = 560;
  const ease = "cubic-bezier(0.22, 1, 0.36, 1)";

  els.morphLayer.innerHTML = "";
  let i = 0;
  toMap.forEach(({ rect: toRect }, id) => {
    const fromEntry = fromMap.get(id);
    const letter = state.letters.find((l) => l.id === id);
    if (!fromEntry || !letter) return;

    const fromRect = fromEntry.rect;
    const { clone, img, content } = createMorphClone(letter, fromRect, false);
    els.morphLayer.appendChild(clone);

    const delay = Math.min(i * 32, 220);
    i += 1;

    const containerAnim = clone.animate(
      [
        {
          left: `${fromRect.left}px`,
          top: `${fromRect.top}px`,
          width: `${fromRect.width}px`,
          height: `${fromRect.height}px`,
          borderRadius: "999px",
          backgroundColor: "rgba(16, 44, 39, 0.14)",
          borderColor: "rgba(243, 219, 164, 0.72)",
        },
        {
          left: `${toRect.left}px`,
          top: `${toRect.top}px`,
          width: `${toRect.width}px`,
          height: `${toRect.height}px`,
          borderRadius: "18px",
          backgroundColor: "rgba(12, 33, 29, 0.9)",
          borderColor: "rgba(223, 196, 138, 0.28)",
        },
      ],
      { duration, delay, easing: ease, fill: "forwards" }
    );

    img.animate(
      [
        {
          left: "0px",
          top: "0px",
          width: `${fromRect.width}px`,
          height: `${fromRect.height}px`,
          transform: "rotate(-6deg)",
        },
        {
          left: "23px",
          top: "23px",
          width: "38px",
          height: "38px",
          transform: "rotate(0deg)",
        },
      ],
      { duration, delay, easing: ease, fill: "forwards" }
    );

    content.animate(
      [
        { opacity: 0, transform: "translateY(10px)" },
        { opacity: 0, transform: "translateY(8px)", offset: 0.45 },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration, delay, easing: ease, fill: "forwards" }
    );

    animations.push(containerAnim.finished.catch(() => {}));
  });

  Promise.all(animations).finally(() => {
    cardEls.forEach((el) => el.classList.remove("is-morph-hidden"));
    fromMap.forEach(({ el }) => el.classList.remove("is-morph-hidden"));
    els.morphLayer.innerHTML = "";
    state.isMorphing = false;
  });
}

function morphDashboardToTree() {
  state.isMorphing = true;
  const fromMap = rectsMap(".letter-card");

  state.view = "tree";
  els.app.dataset.view = "tree";
  updateViewButtons("tree");

  const ornamentEls = [...document.querySelectorAll(".ornament-btn")];
  ornamentEls.forEach((el) => el.classList.add("is-morph-hidden"));
  fromMap.forEach(({ el }) => el.classList.add("is-morph-hidden"));

  void els.ornamentLayer.offsetHeight;
  const toMap = rectsMap(".ornament-btn");

  const animations = [];
  const duration = 500;
  const ease = "cubic-bezier(0.22, 1, 0.36, 1)";

  els.morphLayer.innerHTML = "";
  let i = 0;
  fromMap.forEach(({ rect: fromRect }, id) => {
    const toEntry = toMap.get(id);
    const letter = state.letters.find((l) => l.id === id);
    if (!toEntry || !letter) return;

    const toRect = toEntry.rect;
    const { clone, img, content } = createMorphClone(letter, fromRect, true);
    els.morphLayer.appendChild(clone);

    const delay = Math.min(i * 22, 160);
    i += 1;

    const containerAnim = clone.animate(
      [
        {
          left: `${fromRect.left}px`,
          top: `${fromRect.top}px`,
          width: `${fromRect.width}px`,
          height: `${fromRect.height}px`,
          borderRadius: "18px",
          backgroundColor: "rgba(12, 33, 29, 0.9)",
          borderColor: "rgba(223, 196, 138, 0.28)",
          opacity: 1,
        },
        {
          left: `${toRect.left}px`,
          top: `${toRect.top}px`,
          width: `${toRect.width}px`,
          height: `${toRect.height}px`,
          borderRadius: "999px",
          backgroundColor: "rgba(16, 44, 39, 0.0)",
          borderColor: "rgba(243, 219, 164, 0.0)",
          opacity: 1,
        },
      ],
      { duration, delay, easing: ease, fill: "forwards" }
    );

    img.animate(
      [
        {
          left: "23px",
          top: "23px",
          width: "38px",
          height: "38px",
          transform: "rotate(0deg)",
        },
        {
          left: "0px",
          top: "0px",
          width: `${toRect.width}px`,
          height: `${toRect.height}px`,
          transform: "rotate(0deg)",
        },
      ],
      { duration, delay, easing: ease, fill: "forwards" }
    );

    content.animate(
      [
        { opacity: 1, transform: "translateY(0)" },
        { opacity: 0, transform: "translateY(6px)", offset: 0.35 },
        { opacity: 0, transform: "translateY(6px)" },
      ],
      { duration, delay, easing: ease, fill: "forwards" }
    );

    animations.push(containerAnim.finished.catch(() => {}));
  });

  Promise.all(animations).finally(() => {
    ornamentEls.forEach((el) => el.classList.remove("is-morph-hidden"));
    fromMap.forEach(({ el }) => el.classList.remove("is-morph-hidden"));
    els.morphLayer.innerHTML = "";
    state.isMorphing = false;
  });
}

function openLetter(index) {
  const letter = state.letters[index];
  if (!letter) return;

  state.activeIndex = index;
  state.readIds.add(letter.id);
  saveReadIds();

  els.letterOrnament.src = letter.ornament;
  els.letterTag.textContent = letter.tag;
  els.letterTitle.textContent = letter.title;
  els.letterFrom.textContent = letter.from;
  els.letterDate.textContent = letter.date;
  if (letter.music) {
    els.letterMusic.hidden = false;
    els.letterMusicName.textContent = letter.music;
  } else {
    els.letterMusic.hidden = true;
    els.letterMusicName.textContent = "";
  }
  els.letterCounter.textContent = `${index + 1} / ${state.letters.length}`;

  renderReaderBody(letter);
  syncLangButtons();

  els.btnPrevLetter.disabled = index <= 0;
  els.btnNextLetter.disabled = index >= state.letters.length - 1;

  if (!els.dialog.open) {
    els.dialog.showModal();
  }

  renderStats();
  syncReadMarkers();
}

function renderReaderBody(letter) {
  const text = state.lang === "vi"
    ? (letter.vi || "(No Vietnamese version)")
    : (letter.en || "(No English version)");
  els.letterBody.innerHTML = "";
  text.split(/\n{2,}/).forEach((para) => {
    const p = document.createElement("p");
    p.textContent = para.trim();
    els.letterBody.appendChild(p);
  });
}

function syncLangButtons() {
  document.querySelectorAll("[data-lang]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.lang === state.lang);
  });
  document.querySelectorAll("[data-reader-lang]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.readerLang === state.lang);
  });
}

function setLang(nextLang) {
  if (nextLang !== "en" && nextLang !== "vi") return;
  state.lang = nextLang;
  syncLangButtons();
  renderDashboardCards();
  if (els.dialog.open && state.activeIndex >= 0 && state.letters[state.activeIndex]) {
    renderReaderBody(state.letters[state.activeIndex]);
  }
}

function syncReadMarkers() {
  document.querySelectorAll(".ornament-btn").forEach((el) => {
    el.classList.toggle("is-read", state.readIds.has(el.dataset.letterId));
  });
  document.querySelectorAll(".letter-card").forEach((card) => {
    const isRead = state.readIds.has(card.dataset.letterId);
    const badge = card.querySelector(".badge-status");
    if (badge) {
      badge.textContent = isRead ? "Read" : "Unread";
      badge.className = `badge-status ${isRead ? "badge-status--read" : "badge-status--unread"}`;
    }
  });
}

function toggleMusic() {
  if (els.audio.paused) {
    els.audio
      .play()
      .then(() => {
        els.btnMusic.classList.add("is-playing");
        els.btnMusic.setAttribute("aria-pressed", "true");
      })
      .catch(() => {
        els.btnMusic.classList.remove("is-playing");
        els.btnMusic.setAttribute("aria-pressed", "false");
      });
  } else {
    els.audio.pause();
    els.btnMusic.classList.remove("is-playing");
    els.btnMusic.setAttribute("aria-pressed", "false");
  }
}

let treeStyles = [...TREE_STYLES];

function formatStyleLabel(filename) {
  const base = filename
    .replace(/^.*[\\/]/, "")
    .replace(/\.webp$/i, "")
    .replace(/^tree[-_]/i, "")
    .replace(/[-_](?:thumb|v\d+)$/i, "")
    .replace(/[-_]+/g, " ")
    .trim();
  return base
    .split(" ")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ") || "Tree";
}

function makeStyleEntry(filename) {
  const clean = filename.replace(/^.*[\\/]/, "");
  const id = clean
    .replace(/\.webp$/i, "")
    .replace(/^tree[-_]/i, "")
    .replace(/[-_]thumb$/i, "")
    .toLowerCase();
  return {
    id,
    file: clean,
    src: `./assets/trees/${encodeURIComponent(clean)}`,
    label: formatStyleLabel(clean),
  };
}

function setStyleMenuOpen(open) {
  els.stylePickerMenu.hidden = !open;
  els.btnStylePicker.setAttribute("aria-expanded", String(open));
}

function selectTreeStyle(index, persist = true) {
  const next = treeStyles[index];
  if (!next) return;
  state.treeStyleIndex = index;

  els.stylePickerThumb.src = next.src;
  els.stylePickerLabel.textContent = next.label;
  els.treeFallbackImg.src = next.src;
  els.treeFallbackImg.alt = `${next.label} Christmas tree`;

  if (tree3d) {
    tree3d.setStyle(next.id, next.src);
  }

  els.stylePickerMenu.querySelectorAll(".style-option").forEach((el, i) => {
    const selected = i === index;
    el.classList.toggle("is-selected", selected);
    el.setAttribute("aria-selected", String(selected));
  });

  if (persist) {
    try {
      localStorage.setItem(STYLE_STORAGE_KEY, next.id);
    } catch {
      // Ignore storage errors
    }
  }
}

function renderStyleMenu() {
  els.stylePickerMenu.innerHTML = "";
  treeStyles.forEach((style, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "style-option";
    btn.setAttribute("role", "option");
    const selected = index === state.treeStyleIndex;
    btn.classList.toggle("is-selected", selected);
    btn.setAttribute("aria-selected", String(selected));

    const img = document.createElement("img");
    img.className = "style-option__preview";
    img.src = style.src;
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";

    const name = document.createElement("span");
    name.className = "style-option__name";
    name.textContent = style.label;

    btn.append(img, name);
    btn.addEventListener("click", () => {
      selectTreeStyle(index, true);
      setStyleMenuOpen(false);
    });
    els.stylePickerMenu.appendChild(btn);
  });
}

async function discoverTreeStyles() {
  let files = [];

  // 1. Optional manifest list: ./assets/trees/trees.json (e.g. ["rainbow-thumb.webp", "gold.webp"])
  try {
    const res = await fetch("./assets/trees/trees.json", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json)) {
        files = json.filter((f) => typeof f === "string" && /\.webp$/i.test(f));
      }
    }
  } catch {
    // Fallback to directory listing scan
  }

  // 2. Auto-scan directory index (works automatically on python3 -m http.server)
  if (files.length === 0) {
    try {
      const res = await fetch("./assets/trees/", { cache: "no-store" });
      if (res.ok) {
        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, "text/html");
        const found = new Set();
        doc.querySelectorAll("a[href]").forEach((a) => {
          const href = decodeURIComponent(a.getAttribute("href") || "");
          if (/\.webp$/i.test(href)) {
            found.add(href.replace(/^.*[\\/]/, ""));
          }
        });
        files = [...found].sort((a, b) => a.localeCompare(b));
      }
    } catch {
      // Fallback to built-in styles
    }
  }

  if (files.length > 0) {
    treeStyles = files.map(makeStyleEntry);
  }

  // Restore saved selection if available, otherwise prefer rainbow
  let savedId = "";
  try {
    savedId = localStorage.getItem(STYLE_STORAGE_KEY) || "";
  } catch {}
  let idx = savedId ? treeStyles.findIndex((s) => s.id === savedId) : -1;
  if (idx < 0) idx = treeStyles.findIndex((s) => s.id === "rainbow");
  if (idx < 0) idx = 0;

  renderStyleMenu();
  selectTreeStyle(idx, false);
}

function toggleAutoSpin() {
  if (!tree3d) return;
  const next = !tree3d.getAutoSpin();
  tree3d.setAutoSpin(next);
  els.btnAutoSpin.classList.toggle("is-active", next);
  els.btnAutoSpin.setAttribute("aria-pressed", String(next));
}

function startSnowCanvas() {
  const canvas = els.snowCanvas;
  const ctx = canvas.getContext("2d");
  let w = 0;
  let h = 0;
  const flakes = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.width = Math.floor(window.innerWidth * dpr);
    h = canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  resize();
  window.addEventListener("resize", resize, { passive: true });

  const count = REDUCED_MOTION ? 20 : 52;
  for (let i = 0; i < count; i += 1) {
    flakes.push({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.2 + Math.random() * 2.8,
      vy: 0.28 + Math.random() * 0.65,
      vx: (Math.random() - 0.5) * 0.35,
      a: 0.25 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
    });
  }

  function tick(t) {
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      if (!REDUCED_MOTION) {
        f.y += f.vy;
        f.x += f.vx + Math.sin(t * 0.0008 + f.phase) * 0.18;
      }
      if (f.y > h + 8) {
        f.y = -8;
        f.x = Math.random() * w;
      }
      if (f.x > w + 8) f.x = -8;
      if (f.x < -8) f.x = w + 8;

      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 250, 236, ${f.a})`;
      ctx.fill();
    }
    if (!REDUCED_MOTION) requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

async function init3DTree() {
  try {
    const mod = await import("./tree3d.js");
    tree3d = mod.createTree3D({
      canvas: els.treeCanvas,
      onProject: apply3DProjection,
      reducedMotion: REDUCED_MOTION,
    });
    state.has3D = true;
    els.treeFallbackImg.hidden = true;
    els.btnAutoSpin.classList.toggle("is-active", tree3d.getAutoSpin());
    els.btnAutoSpin.setAttribute("aria-pressed", String(tree3d.getAutoSpin()));
    if (state.letters.length > 0) {
      tree3d.setOrnaments(state.letters);
    }
  } catch (err) {
    console.warn("3D tree unavailable, using static fallback:", err);
    state.has3D = false;
    els.treeFallbackImg.hidden = false;
    els.btnAutoSpin.hidden = true;
  }
}

function applyLetters(text, label = "letter.txt") {
  state.sourceLabel = label;
  state.letters = parseLetterText(text);
  renderOrnaments();
  renderDashboardCards();
  renderStats();
}

async function fetchStaticLetters() {
  try {
    const res = await fetch("./letter.txt", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    applyLetters(text, "letter.txt");
    els.fallbackBanner.hidden = true;
  } catch {
    els.treeMeta.textContent = "Load letter.txt to view notes";
    els.fallbackBanner.hidden = false;
  }
}

function bindEvents() {
  els.btnViewTree.addEventListener("click", () => transitionToView("tree"));
  els.btnViewDashboard.addEventListener("click", () => transitionToView("dashboard"));
  els.btnOpenDashboard.addEventListener("click", () => transitionToView("dashboard"));
  els.btnAutoSpin.addEventListener("click", toggleAutoSpin);
  els.btnStylePicker.addEventListener("click", (e) => {
    e.stopPropagation();
    setStyleMenuOpen(els.stylePickerMenu.hidden);
  });
  document.addEventListener("click", (e) => {
    if (!els.stylePicker.contains(e.target)) setStyleMenuOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setStyleMenuOpen(false);
  });
  els.btnMusic.addEventListener("click", toggleMusic);

  els.btnCloseLetter.addEventListener("click", () => els.dialog.close());
  els.dialog.addEventListener("click", (e) => {
    if (e.target === els.dialog) els.dialog.close();
  });

  els.btnPrevLetter.addEventListener("click", () => {
    if (state.activeIndex > 0) openLetter(state.activeIndex - 1);
  });

  els.btnNextLetter.addEventListener("click", () => {
    if (state.activeIndex < state.letters.length - 1) openLetter(state.activeIndex + 1);
  });

  document.addEventListener("keydown", (e) => {
    if (!els.dialog.open) return;
    if (e.key === "ArrowLeft" && state.activeIndex > 0) {
      openLetter(state.activeIndex - 1);
    } else if (e.key === "ArrowRight" && state.activeIndex < state.letters.length - 1) {
      openLetter(state.activeIndex + 1);
    }
  });

  document.querySelectorAll(".filter-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      state.filter = chip.dataset.filter;
      document.querySelectorAll(".filter-chip").forEach((c) => {
        c.classList.toggle("is-active", c === chip);
      });
      renderDashboardCards();
    });
  });

  document.querySelectorAll("[data-lang]").forEach((btn) => {
    btn.addEventListener("click", () => setLang(btn.dataset.lang));
  });
  document.querySelectorAll("[data-reader-lang]").forEach((btn) => {
    btn.addEventListener("click", () => setLang(btn.dataset.readerLang));
  });

  els.searchInput.addEventListener("input", () => {
    state.query = els.searchInput.value;
    renderDashboardCards();
  });

  els.filePicker.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    applyLetters(text, file.name);
    els.fallbackBanner.hidden = true;
  });
}

bindEvents();
startSnowCanvas();
discoverTreeStyles();
init3DTree().then(() => {
  if (tree3d && treeStyles[state.treeStyleIndex]) {
    const cur = treeStyles[state.treeStyleIndex];
    tree3d.setStyle(cur.id, cur.src);
  }
});
fetchStaticLetters();
