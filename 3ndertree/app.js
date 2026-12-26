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
const DEFAULT_BG_MUSIC = "./assets/music/we-wish-you-a-merry-christmas-calm-piano-128k.mp3";

function extractYouTubeInfo(text) {
  if (!text) return null;
  const m = text.match(
    /(?:youtu\.be\/|(?:www\.|music\.)?youtube\.com\/(?:watch\?[^\s]*v=|embed\/|shorts\/))([A-Za-z0-9_-]{11})/i
  );
  if (!m) return null;
  const videoId = m[1];
  let start = 0;
  const tMatch = text.match(/[?&](?:t|start)=(\d+)s?/i);
  if (tMatch) start = Number(tMatch[1]) || 0;
  return { videoId, start };
}

function extractFirstUrl(text) {
  if (!text) return "";
  const m = text.match(/https?:\/\/[^\s)]+/i);
  return m ? m[0].replace(/[.,;]+$/, "") : "";
}

function buildMusicFallbackLink(rawMusic) {
  const directUrl = extractFirstUrl(rawMusic);
  if (directUrl) return directUrl;
  const cleaned = rawMusic
    .replace(/^song name\s*:\s*/i, "")
    .replace(/\([^)]*\)/g, "")
    .trim();
  if (!cleaned) return "";
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(cleaned)}`;
}

let activeYtFrame = null;

function clearYouTubeEmbed() {
  if (activeYtFrame) {
    activeYtFrame.remove();
    activeYtFrame = null;
  }
}

function mountYouTubeEmbed({ videoId, start = 0 }) {
  clearYouTubeEmbed();
  if (!videoId || !els.letterMusic) return;
  const params = new URLSearchParams({
    autoplay: "1",
    rel: "0",
    playsinline: "1",
  });
  if (start > 0) params.set("start", String(start));
  const iframe = document.createElement("iframe");
  iframe.className = "letter-music-embed";
  iframe.referrerPolicy = "strict-origin-when-cross-origin";
  iframe.src = `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
  iframe.title = "Letter music player";
  iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  iframe.allowFullscreen = true;
  els.letterMusic.insertAdjacentElement("afterend", iframe);
  activeYtFrame = iframe;
}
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
let lastVisibleIds = new Set();
let nextVisibleIds = new Set();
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
// Ngày ghi trên mọi thư: sửa tại đây nếu cần
const LETTER_DATE = "Christmas 2026";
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

  const dynamicDate = LETTER_DATE;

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
      const match = line.match(/^(title|ornament|music[\s_-]?name|music[\s_-]?file|music[\s_-]?url|music|audio)\s*:\s*(.*)$/i);
      if (!match) {
        bodyStart = 0;
        break;
      }
      const key = match[1].toLowerCase().replace(/[\s-]+/g, "_");
      headers[key] = match[2].trim();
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
      title: (headers.title || "").replace(/^Secret Santa note for\s*/i, "") || `Note ${index + 1}`,
      from: FIXED_FROM,
      tag: FIXED_TAG,
      date: dynamicDate,
      ornament: `./assets/ornaments/${ornamentFile}`,
      music: headers.music || "",
      musicName: headers.music_name || "",
      musicFile: headers.music_file || headers.audio || "",
      musicUrl: headers.music_url || "",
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
      (letter.musicName || "").toLowerCase().includes(q) ||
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
  els.treeMeta.textContent =
    total === 0
      ? "No letters loaded"
      : `${total} ${total === 1 ? "letter" : "letters"} · ${readCount} read`;
}

const FINE_POINTER = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
let sharedTooltipEl = null;

function ensureSharedTooltip() {
  if (!FINE_POINTER) return null;
  if (!sharedTooltipEl) {
    sharedTooltipEl = document.createElement("span");
    sharedTooltipEl.className = "ornament-tooltip";
    sharedTooltipEl.setAttribute("aria-hidden", "true");
  }
  return sharedTooltipEl;
}

function showSharedTooltip(btn) {
  const tip = ensureSharedTooltip();
  if (!tip || !btn) return;
  const title = btn.dataset.title || "";
  if (!title) return;
  tip.textContent = title;
  const rect = btn.getBoundingClientRect();
  tip.style.transform = `translate3d(${(rect.left + rect.width / 2).toFixed(1)}px, ${(rect.top - 6).toFixed(1)}px, 0) translate(-50%, -100%)`;
  tip.classList.add("is-visible");
}

function hideSharedTooltip() {
  if (sharedTooltipEl) {
    sharedTooltipEl.classList.remove("is-visible");
  }
}

function renderOrnaments() {
  els.ornamentLayer.innerHTML = "";
  ornamentElMap.clear();
  lastVisibleIds.clear();
  nextVisibleIds.clear();
  const total = state.letters.length;
  const isDense = total > 24;
  els.ornamentLayer.classList.toggle("is-dense", isDense);
  const size = total <= 3 ? "66px" : total <= 8 ? "58px" : "50px";

  const frag = document.createDocumentFragment();
  state.letters.forEach((letter, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ornament-btn";
    if (state.readIds.has(letter.id)) btn.classList.add("is-read");
    btn.dataset.letterId = letter.id;
    btn.dataset.letterIndex = String(letter.index);
    btn.dataset.title = letter.title;
    btn.style.width = size;
    btn.style.height = size;
    if (!isDense) {
      btn.style.setProperty("--sway-dur", `${3.8 + (index % 5) * 0.45}s`);
      btn.style.setProperty("--sway-delay", `${-(index * 0.65)}s`);
    }
    btn.setAttribute("aria-label", `Read ${letter.title} from ${letter.from}`);

    if (state.has3D) {
      btn.style.left = "0px";
      btn.style.top = "0px";
      btn._mode = "3d";
      btn.classList.add("is-culled");
    } else {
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
    img.decoding = "async";

    const dot = document.createElement("span");
    dot.className = "ornament-dot";
    dot.setAttribute("aria-hidden", "true");

    inner.append(img, dot);
    btn.appendChild(inner);
    frag.appendChild(btn);
    ornamentElMap.set(letter.id, btn);
  });

  const tip = ensureSharedTooltip();
  if (tip) {
    tip.classList.remove("is-visible");
    frag.appendChild(tip);
  }
  els.ornamentLayer.appendChild(frag);

  if (tree3d) {
    tree3d.setOrnaments(state.letters);
  }
}

function apply3DProjection({ topper, ornaments }) {
  // Project the star topper using true perspective world units
  if (topper) {
    const tx = topper.x.toFixed(1);
    const ty = topper.y.toFixed(1);
    if (els.treeTopper._lastX !== tx || els.treeTopper._lastY !== ty) {
      if (els.treeTopper._mode !== "3d") {
        els.treeTopper.style.left = "0px";
        els.treeTopper.style.top = "0px";
        els.treeTopper._mode = "3d";
      }
      els.treeTopper.style.transform = `translate3d(${tx}px, ${ty}px, 0) translate(-50%, -56%)`;
      els.treeTopper._lastX = tx;
      els.treeTopper._lastY = ty;
    }
    const starSize = Math.max(38, Math.min(128, topper.pxPerUnit * 0.66)).toFixed(1);
    if (els.treeTopper._lastSize !== starSize) {
      els.treeTopper.style.width = `${starSize}px`;
      els.treeTopper.style.height = `${starSize}px`;
      els.treeTopper._lastSize = starSize;
    }
  }

  // Only update DOM nodes for front-facing visible ornaments; cull everything behind
  nextVisibleIds.clear();

  for (let i = 0; i < ornaments.length; i += 1) {
    const o = ornaments[i];
    const el = ornamentElMap.get(o.id);
    if (!el) continue;

    nextVisibleIds.add(o.id);
    // Guarantee left/top are 0px even if ornaments were initially created before 3D finished loading
    if (el._mode !== "3d") {
      el.style.left = "0px";
      el.style.top = "0px";
      el._mode = "3d";
    }
    if (el._culled !== false) {
      el.classList.remove("is-culled");
      el._culled = false;
    }

    // GPU-composited transform — skip write when position hasn't moved
    const rx = (Math.round(o.x * 2) * 0.5).toFixed(1);
    const ry = (Math.round(o.y * 2) * 0.5).toFixed(1);
    if (el._lastX !== rx || el._lastY !== ry) {
      el.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%)`;
      el._lastX = rx;
      el._lastY = ry;
    }

    // Direct width/height writes avoid custom-property cascade recalcs per frame
    const px = Math.round(Math.max(24, Math.min(72, o.pxPerUnit * 0.46)));
    if (el._lastSize !== px) {
      el.style.width = `${px}px`;
      el.style.height = `${px}px`;
      el._lastSize = px;
    }

    // Soft fade near the silhouette edge before full backface culling
    const isBack = o.facing < -0.05;
    const opacity = o.facing >= 0.06
      ? "1"
      : o.facing <= -0.18
        ? "0"
        : ((o.facing + 0.18) / 0.24).toFixed(2);

    if (el._lastOpacity !== opacity) {
      el.style.opacity = opacity;
      el._lastOpacity = opacity;
    }

    const z = Math.round(100 + o.facing * 80);
    if (el._lastZ !== z) {
      el.style.zIndex = String(z);
      el._lastZ = z;
    }

    if (el._lastBack !== isBack) {
      el.classList.toggle("is-back", isBack);
      el._lastBack = isBack;
    }
  }

  // Hide ornaments that rotated behind the tree or left the screen
  for (const prevId of lastVisibleIds) {
    if (!nextVisibleIds.has(prevId)) {
      const el = ornamentElMap.get(prevId);
      if (el && el._culled !== true) {
        el.classList.add("is-culled");
        el._culled = true;
      }
    }
  }

  const tmp = lastVisibleIds;
  lastVisibleIds = nextVisibleIds;
  nextVisibleIds = tmp;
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
          <img src="${letter.ornament}" alt="" draggable="false" decoding="async" />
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
    const cardMusic = letter.musicName || letter.music;
    card.querySelector(".letter-card__music").textContent = cardMusic ? `♪ ${cardMusic}` : "";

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

const MAX_MORPH_CLONES = 9;

function morphTreeToDashboard() {
  state.isMorphing = true;
  const fromMap = rectsMap(".ornament-btn:not(.is-culled)");

  renderDashboardCards();
  state.view = "dashboard";
  els.app.dataset.view = "dashboard";
  updateViewButtons("dashboard");

  const cardEls = [...document.querySelectorAll(".letter-card")];
  void els.cardsGrid.offsetHeight;
  const toMap = rectsMap(".letter-card");

  const animations = [];
  const duration = 520;
  const ease = "cubic-bezier(0.22, 1, 0.36, 1)";

  els.morphLayer.innerHTML = "";
  let i = 0;
  toMap.forEach(({ el: toEl, rect: toRect }, id) => {
    if (i >= MAX_MORPH_CLONES) return;
    const fromEntry = fromMap.get(id);
    const letter = state.letters.find((l) => l.id === id);
    if (!fromEntry || !letter) return;

    // Only hide the <=9 participating ornaments/cards; the rest simply fade with the view
    toEl.classList.add("is-morph-hidden");
    fromEntry.el.classList.add("is-morph-hidden");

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
  void els.ornamentLayer.offsetHeight;
  const toMap = rectsMap(".ornament-btn:not(.is-culled)");

  const animations = [];
  const duration = 480;
  const ease = "cubic-bezier(0.22, 1, 0.36, 1)";

  els.morphLayer.innerHTML = "";
  let i = 0;
  fromMap.forEach(({ el: fromEl, rect: fromRect }, id) => {
    if (i >= MAX_MORPH_CLONES) return;
    const toEntry = toMap.get(id);
    const letter = state.letters.find((l) => l.id === id);
    if (!toEntry || !letter) return;

    // Only hide the <=9 participating cards/ornaments; the rest simply fade with the view
    toEntry.el.classList.add("is-morph-hidden");
    fromEl.classList.add("is-morph-hidden");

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
  const displayMusic = letter.musicName || letter.music;
  if (displayMusic) {
    els.letterMusic.hidden = false;
    const link = buildMusicFallbackLink(letter.musicName || letter.music);
    if (link) {
      const a = document.createElement("a");
      a.href = link;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.className = "letter-music-link";
      a.textContent = displayMusic;
      els.letterMusicName.replaceChildren(a);
    } else {
      els.letterMusicName.textContent = displayMusic;
    }
  } else {
    els.letterMusic.hidden = true;
    els.letterMusicName.textContent = "";
  }
  els.letterCounter.textContent = `${index + 1} / ${state.letters.length}`;

  renderReaderBody(letter);
  syncLangButtons();

  els.btnPrevLetter.disabled = index <= 0;
  els.btnNextLetter.disabled = index >= state.letters.length - 1;

  const wasOpen = els.dialog.open;
  if (!wasOpen) {
    wasBgPlayingBeforeLetter = !els.audio.paused && activeTrackUrl === DEFAULT_BG_MUSIC;
    els.dialog.showModal();
  }

  // Auto-play AFTER dialog is open so browsers allow iframe & audio playback
  playLetterMusic(letter);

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

let activeTrackUrl = DEFAULT_BG_MUSIC;
let wasBgPlayingBeforeLetter = false;

function setMusicButtonState(playing) {
  els.btnMusic.classList.toggle("is-playing", playing);
  els.btnMusic.setAttribute("aria-pressed", String(playing));
}

function sanitizeAudioSource(raw) {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return /\.(mp3|m4a|ogg|wav|aac|webm)(\?.*)?$/i.test(trimmed) ? trimmed : "";
  }
  // Allow relative paths inside the site (e.g. ./assets/music/song.mp3 or music/song.mp3)
  // while blocking path traversal ("..") and non-audio extensions.
  const normalized = trimmed.replace(/\\/g, "/");
  if (normalized.includes("..") || !/\.(mp3|m4a|ogg|wav|aac|webm)$/i.test(normalized)) {
    return "";
  }
  const relPath = (normalized.startsWith("./") || normalized.includes("/"))
    ? (normalized.startsWith("./") ? normalized : `./${normalized.replace(/^\/+/, "")}`)
    : `./assets/music/${normalized}`;
  return encodeURI(relPath);
}

function resolveLetterAudio(letter) {
  if (!letter) return "";
  // Prefer explicit Audio / Music_file / Music_url headers from letter.txt
  const explicit = sanitizeAudioSource(letter.musicUrl || letter.musicFile);
  if (explicit) return explicit;

  const rawMusic = (letter.music || "").trim();
  if (!rawMusic) return "";

  // Check if the Music: line itself contains a direct audio URL or local audio file path
  const urlMatch = rawMusic.match(/https?:\/\/[^\s)]+\.(?:mp3|m4a|ogg|wav|aac|webm)(?:\?[^\s)]*)?/i);
  if (urlMatch) return urlMatch[0];

  const pathMatch = rawMusic.match(/(?:\.\/)?[\w./-]+\.(?:mp3|m4a|ogg|wav|aac|webm)\b/i);
  if (pathMatch) return sanitizeAudioSource(pathMatch[0]);

  return "";
}

function switchAndPlayAudio(url) {
  if (!url) return;
  const isSame = activeTrackUrl === url;
  if (!isSame) {
    activeTrackUrl = url;
    els.audio.src = url;
    els.audio.load();
  } else {
    try {
      els.audio.currentTime = 0;
    } catch {
      // Ignore if metadata isn't ready yet
    }
  }
  const playPromise = els.audio.play();
  if (playPromise && typeof playPromise.then === "function") {
    playPromise
      .then(() => setMusicButtonState(true))
      .catch((err) => {
        console.warn("Audio autoplay blocked or failed:", url, err);
        setMusicButtonState(false);
      });
  }
}

function playLetterMusic(letter) {
  clearYouTubeEmbed();
  const ytSource = [letter?.musicUrl, letter?.musicFile, letter?.music].filter(Boolean).join(" ");
  const ytInfo = extractYouTubeInfo(ytSource);
  if (ytInfo) {
    els.letterMusic.hidden = false;
    els.audio.pause();
    setMusicButtonState(false);
    mountYouTubeEmbed(ytInfo);
    return;
  }
  const track = resolveLetterAudio(letter);
  if (!track) return;
  switchAndPlayAudio(track);
}

function restoreDefaultMusic() {
  clearYouTubeEmbed();
  if (activeTrackUrl === DEFAULT_BG_MUSIC) return;
  activeTrackUrl = DEFAULT_BG_MUSIC;
  els.audio.src = DEFAULT_BG_MUSIC;
  els.audio.load();
  if (wasBgPlayingBeforeLetter) {
    els.audio
      .play()
      .then(() => setMusicButtonState(true))
      .catch(() => setMusicButtonState(false));
  } else {
    els.audio.pause();
    setMusicButtonState(false);
  }
  wasBgPlayingBeforeLetter = false;
}

function toggleMusic() {
  if (els.audio.paused) {
    els.audio
      .play()
      .then(() => setMusicButtonState(true))
      .catch(() => setMusicButtonState(false));
  } else {
    els.audio.pause();
    setMusicButtonState(false);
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
    for (const el of ornamentElMap.values()) {
      el.style.left = "0px";
      el.style.top = "0px";
      el._mode = "3d";
      el._culled = true;
      el.classList.add("is-culled");
    }
    lastVisibleIds.clear();
    nextVisibleIds.clear();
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
  els.ornamentLayer.addEventListener("click", (e) => {
    const btn = e.target.closest(".ornament-btn");
    if (!btn) return;
    const idx = Number(btn.dataset.letterIndex);
    if (!Number.isNaN(idx)) openLetter(idx);
  });
  if (FINE_POINTER) {
    els.ornamentLayer.addEventListener("pointerover", (e) => {
      const btn = e.target.closest(".ornament-btn");
      if (btn) showSharedTooltip(btn);
    });
    els.ornamentLayer.addEventListener("pointerout", (e) => {
      const btn = e.target.closest(".ornament-btn");
      if (btn && !btn.contains(e.relatedTarget)) hideSharedTooltip();
    });
    els.ornamentLayer.addEventListener("focusin", (e) => {
      const btn = e.target.closest(".ornament-btn");
      if (btn) showSharedTooltip(btn);
    });
    els.ornamentLayer.addEventListener("focusout", (e) => {
      const btn = e.target.closest(".ornament-btn");
      if (btn) hideSharedTooltip();
    });
  }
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

  els.audio.addEventListener("error", () => {
    console.warn("Audio failed to load:", activeTrackUrl);
    if (activeTrackUrl !== DEFAULT_BG_MUSIC) {
      restoreDefaultMusic();
    } else {
      setMusicButtonState(false);
    }
  });
  els.dialog.addEventListener("close", restoreDefaultMusic);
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
