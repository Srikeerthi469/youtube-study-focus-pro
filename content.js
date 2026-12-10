function applyFocusSettings() {
  chrome.storage.local.get(["hideFeed", "hideShorts"], (settings) => {
    let feedStyle = document.getElementById("focus-block-feed");

    if (settings.hideFeed !== false) {
      if (!feedStyle) {
        feedStyle = document.createElement("style");
        feedStyle.id = "focus-block-feed";
        feedStyle.textContent = `
          ytd-browse[page-subtype="home"] #contents,
          ytd-browse[page-subtype="home"] #primary {
            display: none !important;
          }
        `;
        document.documentElement.appendChild(feedStyle);
      }
    } else if (feedStyle) {
      feedStyle.remove();
    }

    let shortsStyle = document.getElementById("focus-block-shorts");

    if (settings.hideShorts !== false) {
      if (!shortsStyle) {
        shortsStyle = document.createElement("style");
        shortsStyle.id = "focus-block-shorts";
        shortsStyle.textContent = `
          ytd-guide-entry-renderer a[href*="/shorts"],
          ytd-mini-guide-entry-renderer[aria-label*="Shorts"],
          ytd-guide-entry-renderer[is-shorts],
          tp-yt-paper-item a[href*="/shorts"],
          [title*="Shorts"],
          [aria-label*="Shorts"],
          ytd-reel-shelf-renderer,
          ytd-rich-shelf-renderer[is-shorts] {
            display: none !important;
          }
        `;
        document.documentElement.appendChild(shortsStyle);
      }
    } else if (shortsStyle) {
      shortsStyle.remove();
    }
  });
}

function injectFloatingTimer() {
  if (document.getElementById("yt-draggable-timer")) return;

  const timerDiv = document.createElement("div");
  timerDiv.id = "yt-draggable-timer";

  Object.assign(timerDiv.style, {
    position: "fixed",
    top: "80px",
    right: "20px",
    width: "180px",
    backgroundColor: "#1f1f1f",
    color: "#ffffff",
    border: "2px solid #ff0000",
    borderRadius: "8px",
    zIndex: "999998",
    fontFamily: "Arial, sans-serif",
    boxShadow: "0px 4px 12px rgba(0,0,0,0.6)",
    textAlign: "center",
    paddingBottom: "12px",
    userSelect: "none"
  });

  timerDiv.innerHTML = `
    <div id="yt-timer-drag-handle" style="padding: 6px; cursor: move; background-color: #2d2d2d; font-size: 11px; color: #bbb; border-top-left-radius: 6px; border-top-right-radius: 6px;">
      Drag Timer
    </div>

    <div id="yt-timer-counter" style="font-size: 28px; font-weight: bold; margin: 12px 0 8px; font-variant-numeric: tabular-nums;">
      25:00
    </div>

    <input
      id="yt-custom-minutes"
      type="number"
      min="1"
      max="240"
      value="25"
      title="Set custom minutes"
      style="width: 70px; padding: 5px; text-align: center; border-radius: 4px; border: 1px solid #555; background: #111; color: white; margin-bottom: 8px;"
    />

    <div style="font-size: 11px; color: #aaa; margin-bottom: 8px;">minutes</div>

    <button id="yt-timer-toggle-btn" style="background: #ff0000; color: white; border: none; padding: 6px 14px; border-radius: 4px; cursor: pointer; font-weight: bold;">
      Start
    </button>

    <button id="yt-timer-reset-btn" style="background: #333; color: white; border: none; padding: 6px 10px; border-radius: 4px; cursor: pointer; margin-left: 4px;">
      Reset
    </button>
  `;

  document.body.appendChild(timerDiv);

  const dragHandle = document.getElementById("yt-timer-drag-handle");
  const counterDisplay = document.getElementById("yt-timer-counter");
  const actionBtn = document.getElementById("yt-timer-toggle-btn");
  const resetBtn = document.getElementById("yt-timer-reset-btn");
  const minutesInput = document.getElementById("yt-custom-minutes");

  let isDragging = false;
  let currentX = 0;
  let currentY = 0;
  let initialX = 0;
  let initialY = 0;

  function formatDisplay(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
    const secs = (totalSeconds % 60).toString().padStart(2, "0");
    counterDisplay.innerText = `${mins}:${secs}`;
  }

  chrome.storage.local.get(["dragX", "dragY", "customMinutes"], (data) => {
    if (data.dragX !== undefined && data.dragY !== undefined) {
      currentX = data.dragX;
      currentY = data.dragY;
      timerDiv.style.transform = `translate(${currentX}px, ${currentY}px)`;
    }

    if (data.customMinutes) {
      minutesInput.value = data.customMinutes;
      formatDisplay(data.customMinutes * 60);
    }
  });

  dragHandle.addEventListener("mousedown", (e) => {
    initialX = e.clientX - currentX;
    initialY = e.clientY - currentY;
    isDragging = true;
  });

  document.addEventListener("mousemove", (e) => {
    if (!isDragging) return;

    currentX = e.clientX - initialX;
    currentY = e.clientY - initialY;
    timerDiv.style.transform = `translate(${currentX}px, ${currentY}px)`;
  });

  document.addEventListener("mouseup", () => {
    if (isDragging) {
      isDragging = false;
      chrome.storage.local.set({ dragX: currentX, dragY: currentY });
    }
  });

  minutesInput.addEventListener("change", () => {
    let customMinutes = parseInt(minutesInput.value, 10);

    if (isNaN(customMinutes) || customMinutes < 1) customMinutes = 1;
    if (customMinutes > 240) customMinutes = 240;

    minutesInput.value = customMinutes;
    chrome.storage.local.set({ customMinutes });

    chrome.storage.local.get(["timerActive"], (res) => {
      if (!res.timerActive) {
        formatDisplay(customMinutes * 60);
      }
    });
  });

  actionBtn.addEventListener("click", () => {
    chrome.storage.local.get(["timerActive"], (res) => {
      if (res.timerActive) {
        chrome.runtime.sendMessage({ action: "stopTimer" });
      } else {
        const customMinutes = parseInt(minutesInput.value, 10) || 25;
        chrome.storage.local.set({ customMinutes });
        chrome.runtime.sendMessage({
          action: "startTimer",
          duration: customMinutes
        });
      }
    });
  });

  resetBtn.addEventListener("click", () => {
    const customMinutes = parseInt(minutesInput.value, 10) || 25;

    chrome.runtime.sendMessage({ action: "stopTimer" });
    chrome.storage.local.set({
      timerActive: false,
      timeLeft: customMinutes * 60,
      timerEndTime: null,
      customMinutes
    });

    formatDisplay(customMinutes * 60);
  });

  function syncUI() {
    chrome.storage.local.get(
      ["timerActive", "timeLeft", "customMinutes", "timerEndTime"],
      (res) => {
        if (res.customMinutes) {
          minutesInput.value = res.customMinutes;
        }

        if (res.timerActive && res.timerEndTime) {
          const secondsLeft = Math.max(
            0,
            Math.ceil((res.timerEndTime - Date.now()) / 1000)
          );
          formatDisplay(secondsLeft);
          chrome.storage.local.set({ timeLeft: secondsLeft });
        } else if (res.timeLeft !== undefined) {
          formatDisplay(res.timeLeft);
        } else if (res.customMinutes) {
          formatDisplay(res.customMinutes * 60);
        }

        if (res.timerActive) {
          actionBtn.innerText = "Stop";
          actionBtn.style.backgroundColor = "#555";
          minutesInput.disabled = true;
          minutesInput.style.opacity = "0.6";
        } else {
          actionBtn.innerText = "Start";
          actionBtn.style.backgroundColor = "#ff0000";
          minutesInput.disabled = false;
          minutesInput.style.opacity = "1";
        }
      }
    );
  }

  syncUI();
  setInterval(syncUI, 1000);
  chrome.storage.onChanged.addListener(syncUI);
}

applyFocusSettings();

if (document.body) {
  injectFloatingTimer();
} else {
  document.addEventListener("DOMContentLoaded", injectFloatingTimer);
}

chrome.storage.onChanged.addListener(() => {
  applyFocusSettings();
});

// ============================================================
// LECTURE NOTES — Floating, video-specific timestamped notes
// ============================================================
function injectLectureNotes() {
  if (document.getElementById("yt-focus-notes-root")) return;

  const root = document.createElement("div");
  root.id = "yt-focus-notes-root";
  root.style.cssText = "position:fixed;right:20px;top:280px;z-index:1000000;font-family:Arial,sans-serif;color:#f5f5f5;";
  root.innerHTML = `
    <button id="yt-notes-toggle" type="button" style="background:#2563eb;color:#fff;border:0;border-radius:22px;padding:11px 16px;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 4px 14px #0008;">📝 Lecture Notes</button>
    <section id="yt-notes-panel" style="display:none;width:320px;max-height:70vh;overflow:hidden;background:#181818;border:1px solid #444;border-radius:12px;box-shadow:0 8px 28px #000a;margin-top:8px;">
      <header id="yt-notes-header" style="display:flex;align-items:center;justify-content:space-between;padding:12px;background:#242424;border-bottom:1px solid #383838;cursor:move;">
        <strong style="font-size:14px;">📝 Lecture Notes</strong>
        <div style="display:flex;gap:6px;">
          <button id="yt-notes-minimize" title="Minimize" style="background:#444;color:#fff;border:0;border-radius:5px;padding:4px 8px;cursor:pointer;">—</button>
          <button id="yt-notes-close" title="Close" style="background:#444;color:#fff;border:0;border-radius:5px;padding:4px 8px;cursor:pointer;">✕</button>
        </div>
      </header>
      <div style="padding:12px;">
        <div id="yt-notes-video-title" style="font-size:11px;color:#aaa;margin-bottom:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Current lecture</div>
        <button id="yt-notes-add" type="button" style="width:100%;background:#2563eb;color:#fff;border:0;border-radius:7px;padding:9px;font-weight:700;cursor:pointer;">＋ Add Timestamp</button>
        <div id="yt-notes-editor" style="display:none;margin-top:10px;background:#242424;border:1px solid #444;border-radius:8px;padding:9px;">
          <div style="font-size:12px;color:#93c5fd;margin-bottom:7px;">Timestamp: <strong id="yt-notes-draft-time">00:00</strong></div>
          <textarea id="yt-notes-input" rows="3" placeholder="Write the important point from this moment..." style="box-sizing:border-box;width:100%;resize:vertical;background:#111;color:#fff;border:1px solid #555;border-radius:6px;padding:8px;font:13px Arial;outline:none;"></textarea>
          <div style="display:flex;gap:7px;margin-top:8px;">
            <button id="yt-notes-save" type="button" style="flex:1;background:#16a34a;color:#fff;border:0;border-radius:6px;padding:8px;cursor:pointer;font-weight:700;">Save Note</button>
            <button id="yt-notes-cancel" type="button" style="background:#444;color:#fff;border:0;border-radius:6px;padding:8px;cursor:pointer;">Cancel</button>
          </div>
        </div>
        <div id="yt-notes-list" style="overflow-y:auto;max-height:38vh;margin-top:10px;"></div>
        <div id="yt-notes-empty" style="font-size:12px;color:#888;text-align:center;padding:16px 5px;">No notes yet. Add a timestamp while watching!</div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;padding-top:8px;border-top:1px solid #333;">
          <span style="font-size:10px;color:#888;">Saved on this device</span>
          <button id="yt-notes-export" type="button" style="background:#333;color:#ddd;border:0;border-radius:5px;padding:6px 8px;font-size:11px;cursor:pointer;">Export .txt</button>
        </div>
      </div>
    </section>
  `;
  document.body.appendChild(root);

  const panel = root.querySelector("#yt-notes-panel");
  const toggle = root.querySelector("#yt-notes-toggle");
  const editor = root.querySelector("#yt-notes-editor");
  const input = root.querySelector("#yt-notes-input");
  const list = root.querySelector("#yt-notes-list");
  const empty = root.querySelector("#yt-notes-empty");
  let draftTimestamp = 0;
  let activeVideoId = "";
  let dragState = null;

  const getVideoId = () => new URLSearchParams(location.search).get("v") || "";
  const getVideoElement = () => document.querySelector("video.html5-main-video") || document.querySelector("video");
  const formatTime = (seconds) => {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
  };
  const storageKey = (videoId) => `lectureNotes_${videoId}`;

  function loadNotes() {
    activeVideoId = getVideoId();
    const title = document.querySelector("h1.ytd-watch-metadata")?.innerText || document.title.replace(/ - YouTube$/, "");
    root.querySelector("#yt-notes-video-title").textContent = title || "Current lecture";
    if (!activeVideoId) {
      list.replaceChildren();
      empty.textContent = "Open a YouTube video to start taking notes.";
      empty.style.display = "block";
      root.querySelector("#yt-notes-add").disabled = true;
      root.querySelector("#yt-notes-add").style.opacity = "0.5";
      return;
    }
    root.querySelector("#yt-notes-add").disabled = false;
    root.querySelector("#yt-notes-add").style.opacity = "1";
    chrome.storage.local.get([storageKey(activeVideoId)], (result) => {
      if (activeVideoId !== getVideoId()) return;
      renderNotes(result[storageKey(activeVideoId)] || []);
    });
  }

  function renderNotes(notes) {
    list.replaceChildren();
    empty.style.display = notes.length ? "none" : "block";
    empty.textContent = "No notes yet. Add a timestamp while watching!";
    notes.forEach((note) => {
      const card = document.createElement("div");
      card.style.cssText = "background:#242424;border:1px solid #383838;border-radius:8px;padding:9px;margin-bottom:8px;";
      const top = document.createElement("div");
      top.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;";
      const jump = document.createElement("button");
      jump.type = "button";
      jump.textContent = formatTime(note.time);
      jump.title = "Jump to this point in the video";
      jump.style.cssText = "background:#1d4ed8;color:#fff;border:0;border-radius:5px;padding:5px 8px;font-size:11px;font-weight:700;cursor:pointer;";
      jump.addEventListener("click", () => {
        const video = getVideoElement();
        if (video) {
          video.currentTime = note.time;
          video.play().catch(() => {});
        }
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Delete";
      remove.style.cssText = "background:transparent;color:#f87171;border:0;font-size:11px;cursor:pointer;";
      remove.addEventListener("click", () => {
        chrome.storage.local.get([storageKey(activeVideoId)], (result) => {
          const updated = (result[storageKey(activeVideoId)] || []).filter((item) => item.id !== note.id);
          chrome.storage.local.set({ [storageKey(activeVideoId)]: updated }, renderAfterSave);
        });
      });
      top.append(jump, remove);
      const content = document.createElement("div");
      content.textContent = note.text;
      content.style.cssText = "font-size:12px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere;color:#eee;";
      card.append(top, content);
      list.appendChild(card);
    });
  }

  function renderAfterSave() {
    loadNotes();
  }

  toggle.addEventListener("click", () => {
    panel.style.display = panel.style.display === "none" ? "block" : "none";
    if (panel.style.display === "block") loadNotes();
  });
  root.querySelector("#yt-notes-close").addEventListener("click", () => { panel.style.display = "none"; });
  root.querySelector("#yt-notes-minimize").addEventListener("click", () => { panel.style.display = "none"; });

  root.querySelector("#yt-notes-add").addEventListener("click", () => {
    const video = getVideoElement();
    if (!video) return;
    draftTimestamp = video.currentTime;
    root.querySelector("#yt-notes-draft-time").textContent = formatTime(draftTimestamp);
    input.value = "";
    editor.style.display = "block";
    input.focus();
  });
  root.querySelector("#yt-notes-cancel").addEventListener("click", () => { editor.style.display = "none"; });
  root.querySelector("#yt-notes-save").addEventListener("click", () => {
    const text = input.value.trim();
    if (!text || !activeVideoId) { input.focus(); return; }
    const key = storageKey(activeVideoId);
    const note = { id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, time: draftTimestamp, text, createdAt: Date.now() };
    chrome.storage.local.get([key], (result) => {
      const notes = result[key] || [];
      notes.push(note);
      chrome.storage.local.set({ [key]: notes }, () => {
        editor.style.display = "none";
        input.value = "";
        renderNotes(notes);
      });
    });
  });

  root.querySelector("#yt-notes-export").addEventListener("click", () => {
    if (!activeVideoId) return;
    chrome.storage.local.get([storageKey(activeVideoId)], (result) => {
      const notes = result[storageKey(activeVideoId)] || [];
      const title = document.querySelector("h1.ytd-watch-metadata")?.innerText || document.title;
      const body = `${title}\n${"=".repeat(Math.min(title.length, 60))}\n\n` + notes.map((note) => `[${formatTime(note.time)}] ${note.text}`).join("\n\n");
      const blob = new Blob([body], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `lecture-notes-${activeVideoId}.txt`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  });

  // Drag the notes panel using its header without interfering with its buttons.
  const header = root.querySelector("#yt-notes-header");
  header.addEventListener("mousedown", (event) => {
    if (event.target.closest("button")) return;
    const rect = root.getBoundingClientRect();
    dragState = { x: event.clientX, y: event.clientY, left: rect.left, top: rect.top };
    event.preventDefault();
  });
  document.addEventListener("mousemove", (event) => {
    if (!dragState) return;
    root.style.left = `${Math.max(0, dragState.left + event.clientX - dragState.x)}px`;
    root.style.top = `${Math.max(0, dragState.top + event.clientY - dragState.y)}px`;
    root.style.right = "auto";
  });
  document.addEventListener("mouseup", () => { dragState = null; });

  // YouTube is a single-page app; refresh the note list when the video changes.
  let lastVideoId = getVideoId();
  setInterval(() => {
    const currentId = getVideoId();
    if (currentId !== lastVideoId) {
      lastVideoId = currentId;
      editor.style.display = "none";
      loadNotes();
    }
  }, 800);

  loadNotes();
}

if (document.body) {
  injectLectureNotes();
} else {
  document.addEventListener("DOMContentLoaded", injectLectureNotes, { once: true });
}

