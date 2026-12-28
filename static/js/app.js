/* ============================================================
   AniLog v4.8 — Complete JavaScript
   ============================================================ */
"use strict";

const $  = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const PLACEHOLDER = "/static/images/placeholder.svg";

window.MYLIST = window.MYLIST || new Set();

/* ---------- Utilities ---------- */
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function debounce(fn, ms) {
  let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}
async function api(url, opts = {}) {
  try {
    const res = await fetch(url, Object.assign({ headers: { "Content-Type": "application/json" } }, opts));
    let data = {};
    try { data = await res.json(); } catch (_) {}
    if (!res.ok && !data.error) data.error = `Request failed (${res.status})`;
    return data;
  } catch (_) {
    return { error: "Network error — are you offline?" };
  }
}
function scoreFmt(v, d = 1) {
  if (v == null || v === "") return "";
  const n = Number(v);
  if (isNaN(n)) return "";
  const s = n > 10 ? n / 10 : n;
  return s.toFixed(d);
}
function formatTime(ts) {
  if (!ts) return "";
  const d = new Date(String(ts).replace(" ", "T"));
  if (isNaN(d)) return "";
  const diff = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return Math.floor(diff / 60) + "m ago";
  if (diff < 86400) return Math.floor(diff / 3600) + "h ago";
  if (diff < 604800) return Math.floor(diff / 86400) + "d ago";
  return d.toLocaleDateString();
}

/* ---------- Live countdown ticker ---------- */
function fmtCountdown(d) {
  if (d <= 0) return "airing now";
  const dd = Math.floor(d / 86400), h = Math.floor((d % 86400) / 3600), m = Math.floor((d % 3600) / 60), s = d % 60;
  if (dd > 0) return `in ${dd}d ${h}h`;
  if (h > 0) return `in ${h}h ${m}m`;
  if (m > 0) return `in ${m}m ${s}s`;
  return `in ${s}s`;
}
function tickCountdowns() {
  const now = Math.floor(Date.now() / 1000);
  $$("[data-countdown]").forEach(el => {
    el.textContent = fmtCountdown(Number(el.dataset.countdown) - now);
  });
}
setInterval(tickCountdowns, 1000);

/* ---------- Global state sync ---------- */
function syncAnimeUI(malId, inList, entryData = null) {
  if (inList) MYLIST.add(Number(malId)); else MYLIST.delete(Number(malId));

  $$(".quickadd").forEach(btn => {
    try {
      const d = JSON.parse(btn.dataset.json);
      if (d.mal_id == malId) {
        btn.textContent = inList ? "✓" : "+";
        btn.setAttribute("aria-label", inList ? "Edit entry" : "Add to list");
      }
    } catch (_) {}
  });

  $$("[data-fav]").forEach(btn => {
    try {
      const d = JSON.parse(btn.dataset.fav);
      if (d.mal_id == malId && entryData && "favorite" in entryData) {
        btn.classList.toggle("on", !!entryData.favorite);
        const p = btn.querySelector("svg path");
        if (p) p.setAttribute("fill", entryData.favorite ? "currentColor" : "none");
      }
    } catch (_) {}
  });

  $$("[data-reladd]").forEach(btn => {
    try {
      const d = JSON.parse(btn.dataset.reladd);
      if (d.mal_id == malId) {
        if (inList) {
          btn.outerHTML = `<span class="franchise__check" title="In your list">✓</span>`;
        }
      }
    } catch (_) {}
  });

  $$(".card").forEach(card => {
    const link = card.querySelector(".card-link");
    if (link && link.getAttribute("href") === `/anime/${malId}`) {
      const qa = card.querySelector(".quickadd");
      if (qa) qa.textContent = inList ? "✓" : "+";
    }
  });

  if (document.body.dataset.page === "anime") {
    const holder = document.getElementById("sheet-data-holder");
    if (holder && entryData) {
      try {
        const h = JSON.parse(holder.dataset.json);
        h.in_list = inList;
        if (entryData.status !== undefined) h.status = entryData.status;
        if (entryData.current_episode !== undefined) h.current_episode = entryData.current_episode;
        if (entryData.total_episodes !== undefined) h.total_episodes = entryData.total_episodes;
        if (entryData.notes !== undefined) h.notes = entryData.notes;
        if (entryData.favorite !== undefined) h.favorite = entryData.favorite;
        holder.dataset.json = JSON.stringify(h);
      } catch (_) {}
    }
  }
}

/* ---------- Toast ---------- */
function toast(msg, kind = "", undoFn = null) {
  const box = $("#toasts");
  if (!box) return;
  const el = document.createElement("div");
  el.className = `toast ${kind}`;
  el.innerHTML = `<span>${esc(msg)}</span>`;
  if (undoFn) {
    const b = document.createElement("button");
    b.className = "toast-undo"; b.textContent = "Undo";
    b.onclick = () => { undoFn(); el.remove(); };
    el.appendChild(b);
  }
  box.appendChild(el);
  setTimeout(() => { el.style.opacity = "0"; el.style.transition = "opacity .3s"; }, 4000);
  setTimeout(() => el.remove(), 4500);
}

/* ---------- Image fallback ---------- */
document.addEventListener("error", e => {
  if (e.target && e.target.tagName === "IMG" && !e.target.dataset.fell) {
    e.target.dataset.fell = "1";
    e.target.src = PLACEHOLDER;
  }
}, true);

/* ---------- Confirm dialog ---------- */
function confirmBox(title, message, danger = false) {
  return new Promise(resolve => {
    document.body.style.overflow = "hidden";
    const root = $("#overlay-root");
    root.innerHTML = `
      <div class="overlay center" id="ov">
        <div class="dialog-card" role="alertdialog" aria-modal="true">
          <h3>${esc(title)}</h3><p>${esc(message)}</p>
          <div class="row">
            <button class="btn" id="c-no">Cancel</button>
            <button class="btn ${danger ? "btn-danger" : "btn-primary"}" id="c-yes">${danger ? "Yes, delete" : "Confirm"}</button>
          </div>
        </div>
      </div>`;
    const ov = $("#ov");
    requestAnimationFrame(() => ov.classList.add("show"));
    const done = v => {
      ov.classList.remove("show");
      document.body.style.overflow = "";
      setTimeout(() => root.innerHTML = "", 250);
      resolve(v);
    };
    $("#c-yes").onclick = () => done(true);
    $("#c-no").onclick = () => done(false);
    ov.onclick = e => { if (e.target === ov) done(false); };
    $("#c-no").focus();
  });
}

/* ---------- Stats strip ---------- */
function updateStatsStrip() {
  const strip = $(".stat-strip");
  if (!strip) return;
  api("/api/list/stats").then(data => {
    if (data.error || !data.totals) return;
    const tiles = $$(".stat-tile b", strip);
    if (tiles.length === 5) {
      tiles[0].textContent = data.totals.completed;
      tiles[1].textContent = data.totals.episodes;
      tiles[2].textContent = data.totals.watching;
      tiles[3].textContent = data.totals.planned;
      tiles[4].textContent = data.totals.favorites;
    }
  });
}

/* ---------- Confetti ---------- */
function showConfetti() {
  const c = document.createElement("div");
  c.className = "confetti-container";
  const colors = ["#8b5cf6", "#a78bfa", "#42d392", "#ffd978", "#f16d7a", "#61a8ff"];
  for (let i = 0; i < 50; i++) {
    const p = document.createElement("div");
    p.className = "confetti";
    p.style.left = Math.random() * 100 + "%";
    p.style.background = colors[Math.floor(Math.random() * colors.length)];
    p.style.animationDelay = Math.random() * 0.5 + "s";
    p.style.borderRadius = Math.random() > 0.5 ? "50%" : "2px";
    p.style.width = (Math.random() * 8 + 6) + "px";
    p.style.height = (Math.random() * 8 + 6) + "px";
    c.appendChild(p);
  }
  document.body.appendChild(c);
  setTimeout(() => c.remove(), 3500);
}

/* ---------- Theme prefs ---------- */
function applyThemePref(key, value) {
  const el = document.documentElement;
  if (key === "theme") {
    el.dataset.themepref = value;
    el.dataset.theme = value === "system"
      ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")
      : value;
  } else if (key === "animations") el.dataset.anim = value;
  else if (key === "accent_color") el.dataset.accent = value;
  else if (key === "card_layout") el.dataset.cardLayout = value;
}

/* ---------- Entry Sheet ---------- */
let sheetState = null;

function openEntrySheet(item) {
  sheetState = { ...item };
  const root = $("#overlay-root");
  const inList = !!item.in_list;
  const status = item.status || "plan_to_watch";
  const total = item.episodes || item.total_episodes;

  document.body.style.overflow = "hidden";
  root.innerHTML = `
  <div class="overlay" id="ov">
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Anime entry">
      <div class="sheet-handle"></div>
      <button class="sheet-close" id="sh-close" aria-label="Close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>
      <div class="sheet-head">
        <img src="${esc(item.image_url || PLACEHOLDER)}" alt="">
        <div><h3>${esc(item.title)}</h3>
        <small>${esc(item.type || "")}${item.year ? " • " + esc(item.year) : ""}${item.score ? " • ★ " + scoreFmt(item.score, 2) : ""}</small></div>
      </div>
      <div class="sheet-label">Status</div>
      <div class="status-chips" id="sh-status">
        ${[["watching","Watching"],["completed","Completed"],["plan_to_watch","Plan to Watch"],["on_hold","On Hold"],["dropped","Dropped"]]
          .map(([v, l]) => `<button type="button" data-v="${v}" class="${v === status ? "on" : ""}">${l}</button>`).join("")}
      </div>
      <div class="sheet-label">Episode Progress</div>
      <div class="sheet-episode-section">
        <div class="stepper">
          <button type="button" id="sh-ep-minus">−</button>
          <div class="sheet-ep-display">
            <input type="number" id="sh-ep-input" class="sheet-ep-input" min="0"
                   ${total ? `max="${total}"` : ""} value="${item.current_episode || 0}" inputmode="numeric">
            <span class="sheet-ep-total">/ ${total || "?"}</span>
          </div>
          <button type="button" id="sh-ep-plus">+</button>
        </div>
        ${total ? `<div class="sheet-ep-bar"><span style="width:${Math.min(100, ((item.current_episode || 0) / total * 100))}%"></span></div>` : ""}
      </div>
      <div class="sheet-label">Notes</div>
      <textarea id="sh-notes" maxlength="4000" placeholder="Why did you start it? Thoughts so far…">${esc(item.notes || "")}</textarea>
      <div class="sheet-actions">
        ${inList ? '<button class="btn btn-danger" id="sh-delete">Remove</button>' : ""}
        <button class="btn btn-primary" id="sh-save">${inList ? "Save Changes" : "Add to List"}</button>
      </div>
    </div>
  </div>`;

  const ov = $("#ov");
  requestAnimationFrame(() => ov.classList.add("show"));
  const close = () => {
    ov.classList.remove("show");
    document.body.style.overflow = "";
    setTimeout(() => root.innerHTML = "", 250);
  };
  ov.onclick = e => { if (e.target === ov) close(); };
  $("#sh-close").onclick = close;

  $$("#sh-status button").forEach(b => b.onclick = () => {
    sheetState.status = b.dataset.v;
    $$("#sh-status button").forEach(x => x.classList.toggle("on", x === b));
  });

  const epInput = $("#sh-ep-input");
  const maxEp = total ? Number(total) : Infinity;
  const updateEp = v => {
    v = parseInt(v, 10);
    if (isNaN(v) || v < 0) v = 0;
    if (v > maxEp) v = maxEp;
    epInput.value = v;
    sheetState.current_episode = v;
    const bar = $(".sheet-ep-bar span");
    if (bar && total) bar.style.width = Math.min(100, (v / total * 100)) + "%";
  };
  $("#sh-ep-minus").onclick = () => updateEp(Number(epInput.value) - 1);
  $("#sh-ep-plus").onclick = () => updateEp(Number(epInput.value) + 1);
  epInput.addEventListener("input", () => updateEp(epInput.value));

  $("#sh-save").onclick = async () => {
    const payload = {
      mal_id: sheetState.mal_id, title: sheetState.title, image_url: sheetState.image_url,
      type: sheetState.type, year: sheetState.year, score: sheetState.score,
      episodes: sheetState.episodes || sheetState.total_episodes || null,
      status: sheetState.status || "plan_to_watch",
      current_episode: Number(epInput.value) || 0,
      notes: $("#sh-notes").value,
    };
    const data = await api("/api/list/save", { method: "POST", body: JSON.stringify(payload) });
    if (data.error) return toast(data.error, "error");
    syncAnimeUI(payload.mal_id, true, data.entry);
    updateStatsStrip();
    close();
    toast(sheetState.in_list ? "Entry updated ✓" : "Added to your list ✓", "success");
    if (document.body.dataset.page === "anime" && data.entry) {
      updateAnimePageEntry(data.entry);
      if (data.suggest_complete) suggestComplete(data.entry.mal_id);
    }
  };

  const del = $("#sh-delete");
  if (del) del.onclick = async () => {
    const ok = await confirmBox("Remove from list?", `"${sheetState.title}" will be removed.`, true);
    if (!ok) return;
    const data = await api("/api/list/delete", { method: "POST", body: JSON.stringify({ mal_id: sheetState.mal_id }) });
    if (data.error) return toast(data.error, "error");
    syncAnimeUI(sheetState.mal_id, false);
    updateStatsStrip();
    close();
    toast("Removed from list", "", () => {
      api("/api/list/save", { method: "POST", body: JSON.stringify({
        mal_id: sheetState.mal_id, title: sheetState.title, image_url: sheetState.image_url,
        type: sheetState.type, year: sheetState.year, score: sheetState.score,
        episodes: sheetState.episodes, status: sheetState.status || "plan_to_watch",
        current_episode: sheetState.current_episode || 0, notes: sheetState.notes || ""
      })}).then(d => { if (d.ok) syncAnimeUI(sheetState.mal_id, true, d.entry); });
    });
  };
}

/* ---------- Suggest complete ---------- */
function suggestComplete(malId) {
  const root = $("#overlay-root");
  if (root.innerHTML.trim()) return;
  showConfetti();
  root.innerHTML = `
    <div class="overlay center" id="ov">
      <div class="dialog-card">
        <h3>🎉 You've finished this anime.</h3>
        <p>Move it to Completed?</p>
        <div class="row">
          <button class="btn" id="sc-keep">Keep Watching</button>
          <button class="btn btn-primary" id="sc-yes">Yes, Completed</button>
        </div>
      </div>
    </div>`;
  const ov = $("#ov");
  requestAnimationFrame(() => ov.classList.add("show"));
  const close = () => { ov.classList.remove("show"); document.body.style.overflow = ""; setTimeout(() => root.innerHTML = "", 200); };
  $("#sc-keep").onclick = close;
  ov.onclick = e => { if (e.target === ov) close(); };
  $("#sc-yes").onclick = async () => {
    const data = await api("/api/list/save", { method: "POST", body: JSON.stringify({ mal_id: malId, status: "completed" }) });
    close();
    if (data.error) return toast(data.error, "error");
    syncAnimeUI(malId, true, data.entry);
    toast("Marked as completed 🎉", "success");
    if (document.body.dataset.page === "anime" && data.entry) updateAnimePageEntry(data.entry);
    updateStatsStrip();
  };
}

/* ---------- Anime page entry sync ---------- */
function updateAnimePageEntry(entry) {
  const labels = {
    watching:"Watching", completed:"Completed",
    plan_to_watch:"Plan to Watch", on_hold:"On Hold", dropped:"Dropped"
  };
  const statusLabel = labels[entry.status] || entry.status;

  const panel = document.getElementById("entry-panel");
  if (panel && panel.style.display === "none") {
    panel.style.display = "";
    panel.classList.add("panel-appear");
  }

  const statusPill = document.getElementById("status-pill");
  if (statusPill) statusPill.textContent = statusLabel;

  const epVal = document.getElementById("ep-val");
  if (epVal && entry.current_episode !== undefined) epVal.textContent = entry.current_episode;

  const bar = document.querySelector(".ani-progress-fill");
  const pctEl = document.querySelector(".ani-progress-pct");
  if (bar && entry.total_episodes) {
    const p = Math.min(100, Math.round((entry.current_episode / entry.total_episodes) * 100));
    bar.style.width = p + "%";
    if (pctEl) pctEl.textContent = p;
  }

  let mainBtn = document.getElementById("edit-full") || document.getElementById("add-main");
  if (mainBtn) {
    if (mainBtn.id === "add-main") {
      mainBtn.id = "edit-full";
      mainBtn.removeAttribute("data-json");
    }
    mainBtn.innerHTML = `✓ ${statusLabel}`;
    mainBtn.onclick = () => {
      const h = document.getElementById("sheet-data-holder");
      if (h) openEntrySheet(JSON.parse(h.dataset.json));
    };
  }

  const rwBtn = document.getElementById("rewatch-btn");
  if (rwBtn) rwBtn.style.display = entry.status === "completed" ? "" : "none";

  const holder = document.getElementById("sheet-data-holder");
  if (holder) {
    try {
      const h = JSON.parse(holder.dataset.json);
      h.in_list = true;
      h.status = entry.status;
      if (entry.current_episode !== undefined) h.current_episode = entry.current_episode;
      if (entry.total_episodes) h.total_episodes = entry.total_episodes;
      if (entry.notes !== undefined) h.notes = entry.notes;
      if (entry.favorite !== undefined) h.favorite = entry.favorite;
      holder.dataset.json = JSON.stringify(h);
    } catch (_) {}
  }
}

/* ---------- Anime page init ---------- */
function initAnimePage() {
  const addMain = $("#add-main");
  if (addMain) addMain.onclick = () => openEntrySheet(JSON.parse(addMain.dataset.json));
  const editFull = $("#edit-full");
  if (editFull) editFull.onclick = () => {
    const h = document.getElementById("sheet-data-holder");
    if (h) openEntrySheet(JSON.parse(h.dataset.json));
  };
  $$("[data-ep-delta]").forEach(btn => btn.onclick = async () => {
    const h = $("#sheet-data-holder");
    if (!h) return;
    const sd = JSON.parse(h.dataset.json);
    const cur = parseInt($("#ep-val")?.textContent || "0", 10);
    const delta = Number(btn.dataset.epDelta);
    if (delta < 0 && cur <= 0) return;
    if (delta > 0 && sd.episodes && cur >= sd.episodes) return;
    const data = await api("/api/list/progress", { method: "POST", body: JSON.stringify({ mal_id: sd.mal_id, delta }) });
    if (data.error) return toast(data.error, "error");
    syncAnimeUI(sd.mal_id, true, data.entry);
    updateAnimePageEntry(data.entry);
    if (data.suggest_complete) suggestComplete(data.entry.mal_id);
  });
  const epVal = $("#ep-val");
  if (epVal) epVal.onclick = () => {
    const h = $("#sheet-data-holder");
    if (!h) return;
    const sd = JSON.parse(h.dataset.json);
    openEpisodeInput(sd.mal_id, parseInt(epVal.textContent, 10) || 0, sd.episodes || 0);
  };
  loadFranchise();
  loadCast();
  loadStaff();
  loadRecommendations();
}

/* ---------- Manual episode input ---------- */
function openEpisodeInput(malId, currentEp, totalEp) {
  const root = $("#overlay-root");
  const hasMax = totalEp && totalEp > 0;
  document.body.style.overflow = "hidden";
  root.innerHTML = `
    <div class="overlay center" id="ov">
      <div class="dialog-card">
        <h3>Set Episode Progress</h3>
        <p>${hasMax ? `Currently ${currentEp} / ${totalEp} episodes` : `${currentEp} episodes watched`}</p>
        <div style="margin:18px 0;">
          <input type="number" id="ep-input" class="ep-input" min="0" ${hasMax ? `max="${totalEp}"` : ""} value="${currentEp}" inputmode="numeric">
        </div>
        <div class="row">
          <button class="btn" id="ep-cancel">Cancel</button>
          <button class="btn btn-primary" id="ep-save">Save</button>
        </div>
      </div>
    </div>`;
  const ov = $("#ov");
  requestAnimationFrame(() => ov.classList.add("show"));
  const close = () => { ov.classList.remove("show"); document.body.style.overflow = ""; setTimeout(() => root.innerHTML = "", 200); };
  $("#ep-cancel").onclick = close;
  ov.onclick = e => { if (e.target === ov) close(); };
  $("#ep-save").onclick = async () => {
    let v = parseInt($("#ep-input").value, 10);
    if (isNaN(v) || v < 0) v = 0;
    if (hasMax && v > totalEp) v = totalEp;
    close();
    const data = await api("/api/list/progress", { method: "POST", body: JSON.stringify({ mal_id: malId, set: v }) });
    if (data.error) return toast(data.error, "error");
    syncAnimeUI(malId, true, data.entry);
    updateAnimePageEntry(data.entry);
    if (data.suggest_complete) suggestComplete(data.entry.mal_id);
    toast(`Episode set to ${v} ✓`, "success");
  };
  setTimeout(() => { const i = $("#ep-input"); if (i) { i.focus(); i.select(); } }, 250);
}

/* ---------- Franchise ---------- */
async function loadFranchise() {
  const wrap = $("#franchise");
  if (!wrap) return;
  const mal = wrap.dataset.mal;
  const data = await api(`/api/anime/${mal}/franchise`);
  if (data.error) {
    wrap.innerHTML = `<p class="muted" style="font-size:12px">Couldn't load franchise data.</p>`;
    return;
  }
  const tl = data.timeline || [];
  if (!tl.length) {
    wrap.innerHTML = `<p class="muted" style="font-size:12px">No related anime found.</p>`;
    return;
  }
  wrap.innerHTML = tl.map((n, i) => {
    const num = String(i + 1).padStart(2, "0");
    const rel = n.current ? "Main series" : (n.relation || "Related");
    const meta = [n.type, n.year].filter(Boolean).join(" · ");
    return `
      <a class="franchise__item${n.current ? " current" : ""}" href="/anime/${n.mal_id}">
        <span class="franchise__marker">${num}</span>
        <span class="franchise__content">
          <span class="franchise__relation">${esc(rel)}</span>
          <span class="franchise__title">${esc(n.title)}</span>
          <span class="franchise__meta">${esc(meta || "—")}</span>
        </span>
        <img class="franchise__thumb" loading="lazy" src="${esc(n.image_url || PLACEHOLDER)}" alt="">
        ${n.in_list
          ? `<span class="franchise__check" title="In your list">✓</span>`
          : `<button class="franchise__add" data-reladd='${esc(JSON.stringify(n))}' title="Add to list">+</button>`}
      </a>`;
  }).join("");
  $$("[data-reladd]", wrap).forEach(b => {
    b.onclick = e => {
      e.preventDefault(); e.stopPropagation();
      const n = JSON.parse(b.dataset.reladd);
      openEntrySheet({ mal_id: n.mal_id, title: n.title, image_url: n.image_url, type: n.type, year: n.year, episodes: n.episodes, in_list: false });
    };
  });
}

/* ---------- Cast ---------- */
let currentVaLang = "jp";
let allCastData = [];

async function loadCast() {
  const wrap = $("#cast-list");
  if (!wrap) return;
  const h = $("#sheet-data-holder");
  if (!h) return;
  const mal = JSON.parse(h.dataset.json).mal_id;
  const data = await api(`/api/anime/${mal}/characters`);
  if (data.error || !data.characters || !data.characters.length) {
    wrap.innerHTML = `<p class="muted people-empty">Cast details are unavailable right now.</p>`;
    return;
  }
  allCastData = data.characters;
  const count = $("#cast-count");
  if (count) count.textContent = `${allCastData.length} characters`;
  let hasJP = false;
  let hasEN = false;
  for (const ch of allCastData) for (const va of (ch.voice_actors || [])) {
    if (va.lang === "jp") hasJP = true;
    if (va.lang === "en") hasEN = true;
  }
  if (!hasJP) currentVaLang = "en";
  const jpButton = $("#va-jp"), enButton = $("#va-en");
  if (jpButton) jpButton.disabled = !hasJP;
  if (enButton) enButton.disabled = !hasEN;
  $$("#cast-language .tabs-btn").forEach(button => button.classList.toggle("active", button.dataset.lang === currentVaLang));
  renderCast(allCastData);
}

function renderCast(chars) {
  const wrap = $("#cast-list");
  if (!wrap) return;
  if (!chars.length) { wrap.innerHTML = `<p class="muted people-empty">No cast data is available for this title.</p>`; return; }
  wrap.innerHTML = chars.map(ch => {
    const va = (ch.voice_actors || []).find(v => v.lang === currentVaLang) || (ch.voice_actors || [])[0];
    return `
      <article class="person-card person-card--interactive">
        <button class="person-card__main" type="button" data-person-profile
                data-person-kind="character" data-person-id="${Number(ch.id) || ""}"
                data-person-context="${esc(ch.role || "Character")}">
          <img class="person-card__image" loading="lazy" src="${esc(ch.image || PLACEHOLDER)}" alt="${esc(ch.name)}" onerror="this.src='${PLACEHOLDER}'">
          <span class="person-card__body">
            <span class="person-card__eyebrow">${esc(ch.role || "Character")}</span>
            <span class="person-card__name">${esc(ch.name)}</span>
            <span class="person-card__hint">View character profile ↗</span>
          </span>
        </button>
        ${va ? `<button class="person-card__credit" type="button" data-person-profile
                    data-person-kind="staff" data-person-id="${Number(va.id) || ""}"
                    data-person-context="${esc(`${currentVaLang.toUpperCase()} voice actor for ${ch.name}`)}">
          <img src="${esc(va.image || PLACEHOLDER)}" alt="" loading="lazy" onerror="this.src='${PLACEHOLDER}'">
          <span><small>${currentVaLang.toUpperCase()} voice</small><b>${esc(va.name)}</b></span><span class="person-card__arrow">↗</span>
        </button>` : ""}
      </article>`;
  }).join("");
}

/* ---------- Staff ---------- */
async function loadStaff() {
  const wrap = $("#staff-list");
  if (!wrap) return;
  const h = $("#sheet-data-holder");
  if (!h) return;
  const mal = JSON.parse(h.dataset.json).mal_id;
  const data = await api(`/api/anime/${mal}/staff`);
  if (data.error || !data.staff || !data.staff.length) {
    wrap.innerHTML = `<p class="muted people-empty">Production credits are unavailable right now.</p>`;
    return;
  }
  const count = $("#staff-count");
  if (count) count.textContent = `${data.staff.length} credits`;
  wrap.innerHTML = data.staff.map(s => `
    <button class="person-card person-card--interactive person-card__main person-card--staff"
            type="button" data-person-profile data-person-kind="staff" data-person-id="${Number(s.id) || ""}"
            data-person-context="${esc(s.role || "Production staff")}">
      <img class="person-card__image" loading="lazy" src="${esc(s.image || PLACEHOLDER)}" alt="${esc(s.name)}" onerror="this.src='${PLACEHOLDER}'">
      <span class="person-card__body">
        <span class="person-card__eyebrow">${esc(s.role || "Production staff")}</span>
        <span class="person-card__name">${esc(s.name)}</span>
        <span class="person-card__hint">View profile ↗</span>
      </span>
    </button>`).join("");
}

/* ---------- Character / creator profile dialog ---------- */
async function openPersonProfile(button) {
  const kind = button.dataset.personKind;
  const id = Number(button.dataset.personId);
  if (!id || !["character", "staff"].includes(kind)) {
    const url = button.dataset.profileUrl;
    if (url) window.open(url, "_blank", "noopener");
    else toast("Profile details are not available.", "error");
    return;
  }
  const root = $("#overlay-root");
  const previousFocus = document.activeElement;
  document.body.style.overflow = "hidden";
  root.innerHTML = `
    <div class="overlay center profile-overlay" id="person-overlay">
      <section class="profile-dialog" role="dialog" aria-modal="true" aria-labelledby="person-dialog-title" aria-busy="true">
        <button type="button" class="profile-dialog__close" aria-label="Close profile">×</button>
        <div class="ani-loading"><div class="ani-spinner"></div>Loading profile…</div>
      </section>
    </div>`;
  const overlay = $("#person-overlay");
  const dialog = $(".profile-dialog", overlay);
  const close = () => {
    overlay.classList.remove("show");
    document.body.style.overflow = "";
    document.removeEventListener("keydown", onKey);
    setTimeout(() => { root.innerHTML = ""; previousFocus?.focus?.(); }, 180);
  };
  const onKey = event => { if (event.key === "Escape") close(); };
  $(".profile-dialog__close", dialog).onclick = close;
  overlay.onclick = event => { if (event.target === overlay) close(); };
  document.addEventListener("keydown", onKey);
  requestAnimationFrame(() => overlay.classList.add("show"));

  const data = await api(`/api/people/${kind}/${id}`);
  if (!overlay.isConnected) return;
  const person = data.person;
  if (data.error || !person) {
    dialog.setAttribute("aria-busy", "false");
    dialog.innerHTML = `
      <button type="button" class="profile-dialog__close" aria-label="Close profile">×</button>
      <div class="profile-dialog__error"><h3>Profile unavailable</h3><p>${esc(data.error || "Try again in a moment.")}</p></div>`;
    $(".profile-dialog__close", dialog).onclick = close;
    return;
  }

  const details = [];
  if (button.dataset.personContext) details.push(`<span class="profile-context">${esc(button.dataset.personContext)}</span>`);
  if (person.gender) details.push(`<span>${esc(person.gender)}</span>`);
  if (person.age) details.push(`<span>Age ${esc(person.age)}</span>`);
  if (person.birthday) details.push(`<span>Born ${esc(person.birthday)}</span>`);
  if (person.hometown) details.push(`<span>${esc(person.hometown)}</span>`);
  if (person.years_active?.length) details.push(`<span>Active ${person.years_active.map(esc).join("–")}</span>`);
  if (person.favourites) details.push(`<span>♥ ${Number(person.favourites).toLocaleString()} fans</span>`);
  const occupations = (person.occupations || []).map(esc);
  const related = (person.related || []).filter(item => item.mal_id).map(item =>
    `<a class="profile-related" href="/anime/${Number(item.mal_id)}">
       <img src="${esc(item.image || PLACEHOLDER)}" alt="" loading="lazy" onerror="this.src='${PLACEHOLDER}'">
       <span>${esc(item.title)}</span>
     </a>`).join("");
  const description = String(person.description || "").trim();
  const profileUrl = /^https:\/\/anilist\.co\/(character|staff)\/\d+\/?$/i.test(person.site_url || "")
    ? person.site_url : "";
  dialog.setAttribute("aria-busy", "false");
  dialog.innerHTML = `
    <button type="button" class="profile-dialog__close" aria-label="Close profile">×</button>
    <div class="profile-dialog__scroll">
      <header class="profile-dialog__head">
        <img class="profile-dialog__image" src="${esc(person.image || PLACEHOLDER)}" alt="" onerror="this.src='${PLACEHOLDER}'">
        <div class="profile-dialog__identity">
          <span class="profile-dialog__kind">${kind === "character" ? "Character profile" : "Creator profile"}</span>
          <h3 id="person-dialog-title">${esc(person.name)}</h3>
          ${person.native_name && person.native_name !== person.name ? `<p lang="ja">${esc(person.native_name)}</p>` : ""}
          ${occupations.length ? `<p>${occupations.join(" · ")}</p>` : ""}
        </div>
      </header>
      <div class="profile-dialog__facts">${details.join("")}</div>
      ${description ? `<section class="profile-dialog__section"><h4>About</h4><p class="profile-dialog__bio">${esc(description)}</p></section>` : ""}
      ${related ? `<section class="profile-dialog__section"><h4>Featured in</h4><div class="profile-related-list">${related}</div></section>` : ""}
      ${profileUrl ? `<a class="btn btn-secondary profile-dialog__source" href="${esc(profileUrl)}" target="_blank" rel="noopener noreferrer">Full AniList profile ↗</a>` : ""}
    </div>`;
  $(".profile-dialog__close", dialog).onclick = close;
  $(".profile-dialog__close", dialog).focus();
}

function bindPersonProfiles() {
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-person-profile]");
    if (button) openPersonProfile(button);
  });
}

/* ---------- Recommendations ---------- */
async function loadRecommendations() {
  const list = $("#recommendations-list");
  if (!list) return;
  const h = $("#sheet-data-holder");
  if (!h) return;
  const mal = JSON.parse(h.dataset.json).mal_id;
  const data = await api(`/api/anime/${mal}/recommendations`);
  if (data.error || !data.items || !data.items.length) {
    list.innerHTML = `<p class="muted" style="font-size:12px">No recommendations available.</p>`;
    return;
  }
  list.innerHTML = data.items.map(it => {
    const inList = MYLIST.has(it.mal_id);
    const score = it.score != null ? scoreFmt(it.score) : null;
    return `
      <a class="recommendation-card" href="/anime/${it.mal_id}">
        <img loading="lazy" src="${esc(it.image_url || PLACEHOLDER)}" alt="${esc(it.title)}">
        <div class="recommendation-card__body">
          <p class="recommendation-card__title">${esc(it.title)}</p>
          <div class="recommendation-card__meta">
            ${score ? `<span class="rating">★ ${score}</span>` : ""}
            ${it.type ? `<span>${esc(it.type)}</span>` : ""}
            ${it.year ? `<span>${esc(it.year)}</span>` : ""}
          </div>
        </div>
        <button class="rec-add" data-json='${esc(JSON.stringify(it))}'>${inList ? "✓" : "+"}</button>
      </a>`;
  }).join("");
  $$(".rec-add", list).forEach(b => {
    b.onclick = e => {
      e.preventDefault(); e.stopPropagation();
      openEntrySheet(JSON.parse(b.dataset.json));
    };
  });
}

/* ---------- Quick add / favorites / progress ---------- */
function bindQuickAdds(scope = document) {
  $$(".quickadd", scope).forEach(q => {
    if (q.dataset.bound) return;
    q.dataset.bound = "1";
    const handler = e => {
      e.preventDefault(); e.stopPropagation();
      openEntrySheet(JSON.parse(q.dataset.json));
    };
    q.addEventListener("click", handler);
    q.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") handler(e); });
  });
}

function bindFavorites(scope = document) {
  $$("[data-fav]", scope).forEach(btn => {
    if (btn.dataset.boundFav) return;
    btn.dataset.boundFav = "1";
    btn.onclick = async e => {
      e.preventDefault(); e.stopPropagation();
      const info = JSON.parse(btn.dataset.fav);
      btn.disabled = true;
      const data = await api("/api/list/favorite", { method: "POST", body: JSON.stringify({ mal_id: info.mal_id }) });
      btn.disabled = false;
      if (data.error) return toast(data.error, "error");
      $$("[data-fav]").forEach(b => {
        try {
          const d = JSON.parse(b.dataset.fav);
          if (d.mal_id === info.mal_id) {
            b.classList.toggle("on", data.favorite);
            const p = b.querySelector("svg path");
            if (p) p.setAttribute("fill", data.favorite ? "currentColor" : "none");
          }
        } catch (_) {}
      });
      toast(data.favorite ? "Added to favorites ♥" : "Removed from favorites", "success");
      updateStatsStrip();
    };
  });
}

function bindProgressButtons() {
  $$("[data-progress]").forEach(btn => btn.onclick = async () => {
    const info = JSON.parse(btn.dataset.progress);
    const data = await api("/api/list/progress", { method: "POST", body: JSON.stringify({ mal_id: info.mal_id, delta: 1 }) });
    if (data.error) return toast(data.error, "error");
    toast(`Episode ${data.entry.current_episode} ✓`, "success");
    syncAnimeUI(info.mal_id, true, data.entry);
    if (data.suggest_complete) suggestComplete(info.mal_id);
    else {
      const card = btn.closest(".cw-card");
      if (card) {
        const epEl = $(".cw-ep", card), pb = $(".pbar span", card);
        if (epEl) epEl.textContent = `Episode ${data.entry.current_episode} / ${data.entry.total_episodes || "?"}`;
        if (pb && data.entry.total_episodes) pb.style.width = Math.min(100, data.entry.current_episode / data.entry.total_episodes * 100) + "%";
      }
      updateStatsStrip();
    }
  });
}

/* ---------- Card renderer (search / discover) ---------- */
function renderCards(container, items) {
  const labels = {watching:"Watching",completed:"Completed",plan_to_watch:"Plan to Watch",on_hold:"On Hold",dropped:"Dropped"};
  container.innerHTML = items.map(it => {
    const inList = MYLIST.has(it.mal_id);
    return `
    <div class="card" data-title="${esc((it.title || "").toLowerCase())}">
      <a class="card-link" href="/anime/${it.mal_id}" aria-label="${esc(it.title)}"></a>
      <div class="poster">
        <img loading="lazy" decoding="async" src="${esc(it.image_url || PLACEHOLDER)}" alt="">
        ${inList ? `
        <span class="chip st st-${esc(it.status || "plan_to_watch")}">
          <span class="status-dot ${esc(it.status || "")}"></span>${esc(labels[it.status] || "Plan to Watch")}
        </span>
        <button class="fav-btn${it.favorite ? " on" : ""}" data-fav='${esc(JSON.stringify({ mal_id: it.mal_id }))}'>
          <svg viewBox="0 0 24 24" width="14" height="14">
            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"
                  fill="${it.favorite ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
          </svg>
        </button>` : ""}
        <span class="quickadd" role="button" tabindex="0"
              aria-label="${inList ? "Edit" : "Add"} ${esc(it.title)} ${inList ? "in" : "to"} your list"
              data-json='${esc(JSON.stringify(it))}'>${inList ? "✓" : "+"}</span>
      </div>
      <div class="card-body">
        <div class="card-title">${esc(it.title)}</div>
        ${(it.score || it.episodes || it.type || it.year) ? `
        <div class="card-meta">
          ${it.score ? `<span class="cm-score">★ ${scoreFmt(it.score)}</span>` : ""}
          ${it.episodes ? `<span class="cm-ep">${it.episodes} ep</span>` : ""}
          ${it.type ? `<span class="card-meta__sep" aria-hidden="true">·</span><span>${esc(it.type)}</span>` : ""}
          ${it.year ? `<span class="card-meta__sep" aria-hidden="true">·</span><span>${esc(it.year)}</span>` : ""}
        </div>` : ""}
        ${inList ? `<div class="card-statusline"><span class="status-dot ${esc(it.status || "plan_to_watch")}"></span><span>${esc(labels[it.status] || "In your list")}</span><span class="cs-ep">${Number(it.current_episode) || 0}/${it.total_episodes || it.episodes || "?"}</span></div>` : ""}
        ${inList && (it.total_episodes || it.episodes) ? `<div class="card-progress" role="progressbar" aria-label="Progress for ${esc(it.title)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, Math.round((Number(it.current_episode) || 0) / Number(it.total_episodes || it.episodes) * 100))}"><div class="card-progress__track"><span style="width:${Math.min(100, Math.round((Number(it.current_episode) || 0) / Number(it.total_episodes || it.episodes) * 100))}%"></span></div></div>` : ""}
      </div>
    </div>`;
  }).join("");
  bindQuickAdds(container);
  bindFavorites(container);
}

/* ---------- Discover ---------- */
function initDiscover() {
  const secs = $$(".discover-sec");
  if (!secs.length) return;
  const load = async sec => {
    if (sec.dataset.done) return;
    sec.dataset.done = "1";
    const box = $("[data-cards]", sec);
    const status = $("[data-role=status]", sec);
    const data = await api(sec.dataset.src);
    if (data.error || !data.items || !data.items.length) {
      box.innerHTML = `<p class="muted" style="padding:14px">Couldn't load. <button class="link-btn" onclick="this.closest('.discover-sec').dataset.done='';window.__loadSec(this)">Retry</button></p>`;
      return;
    }
    data.items.forEach(i => { if (i.in_list) MYLIST.add(i.mal_id); });
    renderCards(box, data.items);
    if (data.sub && status) status.textContent = data.sub;
  };
  window.__loadSec = el => load(el.closest(".discover-sec"));
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => es.forEach(en => {
      if (en.isIntersecting) { load(en.target); io.unobserve(en.target); }
    }), { rootMargin: "300px" });
    secs.forEach(s => io.observe(s));
  } else secs.forEach(load);
}

/* ---------- Search ---------- */
function initSearch() {
  const input = $("#q");
  if (!input) return;
  const results = $("#results"), status = $("#search-status"), recentBox = $("#recent-searches");
  const typeFilter = $("#search-type"), scoreFilter = $("#search-score"), sortFilter = $("#search-sort");
  const KEY = "anilog.recentSearches";
  let latestResults = [];
  const renderRecent = () => {
    let list = [];
    try { list = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (_) {}
    recentBox.innerHTML = list.map(q => `<button class="rchip" data-q="${esc(q)}">${esc(q)}</button>`).join("");
    $$(".rchip", recentBox).forEach(c => c.onclick = () => { input.value = c.dataset.q; run(c.dataset.q); });
  };
  const saveRecent = q => {
    let list = [];
    try { list = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (_) {}
    list = [q, ...list.filter(x => x !== q)].slice(0, 6);
    localStorage.setItem(KEY, JSON.stringify(list));
  };
  function applyFilters() {
    let items = [...latestResults];
    if (typeFilter?.value) items = items.filter(item => item.type === typeFilter.value);
    if (scoreFilter?.value) {
      const minimum = Number(scoreFilter.value);
      items = items.filter(item => {
        const score = Number(item.score || 0);
        return (score > 10 ? score / 10 : score) >= minimum;
      });
    }
    if (sortFilter?.value === "score") {
      items.sort((a, b) => Number(b.score || 0) - Number(a.score || 0));
    } else if (sortFilter?.value === "year") {
      items.sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
    }
    status.textContent = latestResults.length
      ? `${items.length} of ${latestResults.length} titles`
      : status.textContent;
    if (!items.length && latestResults.length) {
      results.innerHTML = `<div class="empty search-empty"><div class="empty-orb" aria-hidden="true">⌕</div><h3>No titles match those filters</h3><p>Try a different format, score, or sort order.</p></div>`;
      return;
    }
    renderCards(results, items);
  }
  let seq = 0;
  async function run(q) {
    q = q.trim();
    if (q.length < 2) {
      seq++;
      latestResults = [];
      results.innerHTML = "";
      status.textContent = "";
      return;
    }
    const my = ++seq;
    status.textContent = "Searching…";
    const data = await api("/api/search?q=" + encodeURIComponent(q));
    if (my !== seq) return;
    if (data.error) {
      latestResults = [];
      status.textContent = "";
      results.innerHTML = "";
      toast(data.error, "error");
      return;
    }
    saveRecent(q); renderRecent();
    if (!data.results || !data.results.length) {
      latestResults = [];
      status.textContent = `No results for "${q}".`;
      results.innerHTML = "";
      return;
    }
    latestResults = data.results;
    data.results.forEach(r => { if (r.in_list) MYLIST.add(r.mal_id); });
    applyFilters();
  }
  input.addEventListener("input", debounce(() => run(input.value), 380));
  input.addEventListener("keydown", e => { if (e.key === "Enter") run(input.value); });
  [typeFilter, scoreFilter, sortFilter].filter(Boolean).forEach(filter =>
    filter.addEventListener("change", applyFilters));
  renderRecent();
  if (input.value.trim().length >= 2) run(input.value);
}

/* ---------- List page ---------- */
function initListPage() {
  const grid = $("#list-cards");
  if (!grid) return;
  const g = $("#view-grid"), l = $("#view-list");
  const setView = v => {
    grid.dataset.view = v;
    g.classList.toggle("on", v === "grid");
    l.classList.toggle("on", v === "list");
    g.setAttribute("aria-pressed", String(v === "grid"));
    l.setAttribute("aria-pressed", String(v === "list"));
    localStorage.setItem("anilog.view", v);
  };
  g.onclick = () => setView("grid");
  l.onclick = () => setView("list");

  const url = new URL(location.href);
  const go = () => { location.href = url.pathname + "?" + url.searchParams.toString(); };
  const sortSel = $("#sort-select");
  if (sortSel) sortSel.onchange = () => { url.searchParams.set("sort", sortSel.value); go(); };
  for (const [id, param] of Object.entries({ "f-genre": "genre", "f-year": "year", "f-type": "type", "f-score": "score", "f-prog": "prog" })) {
    const el = document.getElementById(id);
    if (el) el.onchange = () => {
      if (el.value) url.searchParams.set(param, el.value); else url.searchParams.delete(param);
      go();
    };
  }
  const q = $("#list-search"), counter = $("#visible-count");
  if (q) q.addEventListener("input", debounce(() => {
    const needle = q.value.trim().toLowerCase();
    let visible = 0;
    $$(".card", grid).forEach(c => {
      const show = !needle || (c.dataset.title || "").includes(needle);
      c.style.display = show ? "" : "none";
      if (show) visible++;
    });
    if (counter) counter.textContent = visible;
  }, 150));
  bindQuickAdds(grid);
  bindFavorites(grid);
}

/* ---------- Settings ---------- */
function initSettings() {
  if (document.body.dataset.page !== "settings") return;
  $$("[data-setting]").forEach(el => {
    el.addEventListener("change", async () => {
      const value = el.type === "checkbox" ? (el.checked ? "on" : "off") : el.value;
      applyThemePref(el.dataset.setting, value);
      const data = await api("/api/profile/settings", { method: "POST", body: JSON.stringify({ [el.dataset.setting]: value }) });
      if (data.error) return toast(data.error, "error");
      toast("Setting saved ✓", "success");
    });
  });
  const btnCache = $("#btn-clear-cache");
  if (btnCache) btnCache.onclick = async () => {
    const ok = await confirmBox("Clear cached API data?", "Your list is untouched.");
    if (!ok) return;
    const data = await api("/api/cache/clear", { method: "POST" });
    if (data.error) return toast(data.error, "error");
    toast("Cache cleared ✓", "success");
  };
}

/* ---------- Comments (with likes + sort) ---------- */
function initComments() {
  const section = document.getElementById("comments-section");
  if (!section) return;
  const h = document.getElementById("sheet-data-holder");
  if (!h) return;
  const malId = JSON.parse(h.dataset.json).mal_id;
  const list = document.getElementById("comments-list");
  const count = document.getElementById("comment-count");
  const form = document.getElementById("comment-form");
  const input = document.getElementById("comment-input");
  const submit = document.getElementById("comment-submit");
  const charCount = document.getElementById("comment-charcount");
  let all = [];
  let sortMode = "new";

  function render() {
    const cs = sortMode === "top" ? [...all].sort((a, b) => (b.likes || 0) - (a.likes || 0)) : all;
    count.textContent = `${cs.length} ${cs.length === 1 ? "comment" : "comments"}`;
    if (!cs.length) {
      list.innerHTML = `<div class="comments-empty"><span aria-hidden="true">✦</span><b>Start the conversation</b><p>No comments yet. Share what you thought of this anime.</p></div>`;
      list.setAttribute("aria-busy", "false");
      return;
    }
    list.innerHTML = cs.map(c => {
      const initial = (c.display_name || c.username || "?")[0].toUpperCase();
      return `
        <article class="comment">
          <a href="/user/${encodeURIComponent(c.username)}" class="avatar" aria-label="View ${esc(c.display_name || c.username)}'s profile">${esc(initial)}</a>
          <div class="comment__content">
            <div class="comment__head">
              <a href="/user/${encodeURIComponent(c.username)}" class="comment__name">${esc(c.display_name || c.username)}</a>
              <time class="comment__time" datetime="${esc(c.created_at)}" title="${esc(c.created_at)}">${formatTime(c.created_at)}</time>
            </div>
            <p class="comment__body">${esc(c.text)}</p>
            <div class="comment__actions">
              <button class="comment__action like${c.liked ? " liked" : ""}" data-id="${Number(c.id)}" aria-pressed="${!!c.liked}" aria-label="${c.liked ? "Unlike" : "Like"} comment">${c.liked ? "♥" : "♡"} <span>${Number(c.likes) || 0}</span></button>
              ${c.can_delete ? `<button class="comment__action danger" data-del="${Number(c.id)}">Delete</button>` : ""}
            </div>
          </div>
        </article>`;
    }).join("");
    list.setAttribute("aria-busy", "false");
    list.querySelectorAll(".comment__action.like").forEach(btn => btn.onclick = async () => {
      btn.disabled = true;
      const res = await api(`/api/comments/${btn.dataset.id}/like`, { method: "POST" });
      if (res.ok) {
        const c = all.find(x => x.id == btn.dataset.id);
        if (c) { c.liked = res.liked; c.likes = res.likes; render(); }
      } else { btn.disabled = false; toast(res.error || "Could not update reaction.", "error"); }
    });
    list.querySelectorAll("[data-del]").forEach(btn => btn.onclick = async () => {
      const ok = await confirmBox("Delete comment?", "This cannot be undone.", true);
      if (!ok) return;
      const res = await api(`/api/comments/${btn.dataset.del}`, { method: "DELETE" });
      if (res.ok) { all = all.filter(comment => comment.id != btn.dataset.del); render(); toast("Comment deleted", "success"); }
      else toast(res.error || "Failed", "error");
    });
  }

  async function load() {
    list.setAttribute("aria-busy", "true");
    list.innerHTML = `<div class="ani-loading"><div class="ani-spinner"></div>Loading comments…</div>`;
    const data = await api(`/api/anime/${malId}/comments?sort=${sortMode}`);
    if (data.error) {
      count.textContent = "Comments could not be loaded";
      list.setAttribute("aria-busy", "false");
      list.innerHTML = `<div class="comments-empty"><b>Couldn’t load the discussion</b><p>Check your connection and try again.</p><button class="btn btn-secondary btn-sm" type="button" id="comments-retry">Try again</button></div>`;
      $("#comments-retry", list).onclick = load;
      return;
    }
    all = data.comments || [];
    render();
  }

  $$("[data-csort]").forEach(btn => btn.onclick = () => {
    if (sortMode === btn.dataset.csort) return;
    sortMode = btn.dataset.csort;
    $$("[data-csort]").forEach(b => {
      b.classList.toggle("active", b === btn);
      b.setAttribute("aria-pressed", String(b === btn));
    });
    load();
  });

  if (form) form.onsubmit = async e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return toast("Comment cannot be empty", "error");
    if (text.length > 1000) return toast("Comments must be 1,000 characters or fewer.", "error");
    submit.disabled = true;
    submit.textContent = "Posting…";
    const res = await api(`/api/anime/${malId}/comments`, { method: "POST", body: JSON.stringify({ text }) });
    submit.disabled = false;
    submit.textContent = "Post comment";
    if (res.ok) {
      all.unshift(res.comment);
      input.value = "";
      if (charCount) charCount.textContent = "0 / 1000";
      render();
      toast("Comment posted", "success");
    } else toast(res.error || "Could not post your comment.", "error");
  };

  if (input && charCount) input.addEventListener("input", () => {
    charCount.textContent = `${input.value.length} / 1000`;
    charCount.classList.toggle("near-limit", input.value.length >= 900);
  });
  load();
}

/* ---------- Keyboard shortcuts ---------- */
function initKeyboardShortcuts() {
  document.addEventListener("keydown", e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      const input = $("#q");
      if (input) input.focus();
      else location.href = "/search";
    }
  });
}

/* ---------- User dropdown menu ---------- */
function initUserMenu() {
  const closeAll = () => {
    $$(".user-menu").forEach(m => { m.hidden = true; });
    $$(".profile-btn").forEach(b => b.classList.remove("open"));
    $$(".profile-btn").forEach(b => b.setAttribute("aria-expanded", "false"));
  };

  $$(".user-menu-wrap").forEach(wrap => {
    const btn = wrap.querySelector(".profile-btn");
    const menu = wrap.querySelector(".user-menu");
    if (!btn || !menu) return;

    btn.addEventListener("click", e => {
      e.stopPropagation();
      const willOpen = menu.hidden;
      closeAll();
      menu.hidden = !willOpen;
      btn.classList.toggle("open", willOpen);
      btn.setAttribute("aria-expanded", String(willOpen));
    });

    menu.addEventListener("click", e => e.stopPropagation());
  });

  document.addEventListener("click", closeAll);
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeAll(); });
}

function initNavigation() {
  const sidebar = $("#app-sidebar");
  const toggle = $("#nav-toggle");
  const scrim = $("#sidebar-scrim");
  if (!sidebar || !toggle || !scrim) return;
  const setOpen = open => {
    const mobile = matchMedia("(max-width: 860px)").matches;
    open = mobile && open;
    document.body.classList.toggle("sidebar-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    scrim.hidden = !open;
    sidebar.inert = mobile && !open;
    if (mobile) sidebar.setAttribute("aria-hidden", String(!open));
    else sidebar.removeAttribute("aria-hidden");
    if (open) sidebar.querySelector(".nav-item")?.focus();
    else if (document.activeElement && sidebar.contains(document.activeElement)) {
      if (mobile) toggle.focus();
      else sidebar.querySelector(".nav-item")?.focus();
    }
  };
  setOpen(document.body.classList.contains("sidebar-open"));
  toggle.addEventListener("click", () => setOpen(!document.body.classList.contains("sidebar-open")));
  scrim.addEventListener("click", () => setOpen(false));
  sidebar.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
    if (matchMedia("(max-width: 860px)").matches) setOpen(false);
  }));
  window.addEventListener("resize", () => setOpen(false));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && document.body.classList.contains("sidebar-open")) setOpen(false);
  });
}

/* ---------- Live user identity sync (no refresh needed) ---------- */
function refreshUserUI() {
  const u = window.CURRENT_USER;
  if (!u) return;
  const name = u.display_name || u.username;
  const initial = (name[0] || "?").toUpperCase();
  $$(".avatar-sm").forEach(a => { a.textContent = initial; });
  $$(".user-menu__head b").forEach(b => b.textContent = name);
  $$(".user-menu__head small").forEach(s => s.textContent = "@" + u.username);
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set("current-username", "@" + u.username);

  /* Only update the profile card when it's YOUR OWN profile card */
  if (document.querySelector(".pcard[data-own='1']")) {
    set("pcard-name", name);
    set("pcard-handle", "@" + u.username);
    set("pcard-avatar", initial);
    const vb = document.getElementById("verified-badge");
    if (vb) vb.hidden = !u.email_verified;
    const ab = document.getElementById("admin-badge");
    if (ab) ab.hidden = !u.is_admin;
  }
  const pub = document.getElementById("public-page-link");
  if (pub) pub.href = "/user/" + encodeURIComponent(u.username);
}

/* ---------- Boot ---------- */
document.addEventListener("DOMContentLoaded", () => {
  bindQuickAdds();
  bindFavorites();
  bindProgressButtons();
  initDiscover();
  initSearch();
  initListPage();
  initSettings();
  initComments();
  initKeyboardShortcuts();
  initUserMenu();
  initNavigation();
  bindPersonProfiles();
  refreshUserUI();
  tickCountdowns();
  const content = document.querySelector(".content");
  if (content) content.classList.add("page-transition");
  if (document.body.dataset.page === "anime") initAnimePage();
});