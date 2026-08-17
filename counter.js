(() => {
  "use strict";

  const isControlMode = location.hash === "#control";
  if (isControlMode) document.body.classList.add("control-mode");

  const STORAGE_KEY = "obs-share-counter-count";
  const GOAL = 30;
  const API_URL = location.protocol.startsWith("http") ? "/api/count" : null;
  const channel = "BroadcastChannel" in window ? new BroadcastChannel("obs-share-counter") : null;

  const clampCount = (value) => {
    const number = Number.parseInt(value, 10);
    return Number.isFinite(number) ? Math.min(999, Math.max(0, number)) : 0;
  };

  let currentCount = clampCount(localStorage.getItem(STORAGE_KEY) || 0);
  let lastRenderedCount = currentCount;
  const readCount = () => currentCount;

  const unlockSound = document.querySelector("[data-unlock-sound]");
  const playUnlockSound = () => {
    if (isControlMode || !unlockSound) return;
    unlockSound.currentTime = 0;
    unlockSound.play().catch(() => {
      // OBS normally permits audio playback; browsers may require a user gesture.
    });
  };

  const writeCount = async (value) => {
    const count = clampCount(value);
    currentCount = count;
    localStorage.setItem(STORAGE_KEY, String(count));
    channel?.postMessage({ count });
    render(count);
    flashSaved();
    if (API_URL) {
      try {
        await fetch(API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ count }),
          cache: "no-store"
        });
      } catch (_) {
        // The local server may still be starting; the next click can retry.
      }
    }
  };

  const render = (count = readCount()) => {
    const percent = Math.min(100, Math.round((count / GOAL) * 100));
    const unlocked = count >= GOAL;
    const crossedGoal = lastRenderedCount < GOAL && unlocked;

    document.querySelectorAll("[data-counter-root]").forEach((root) => {
      root.classList.toggle("is-unlocked", unlocked);
      root.querySelector("[data-count]").textContent = count;
      root.querySelector("[data-goal]").textContent = GOAL;
      root.querySelector("[data-status-label]").textContent = unlocked ? "ROOM UNLOCKED!" : "SHARES:";
      root.querySelector("[data-goal-copy]").innerHTML = unlocked ? "GOAL<br><b>REACHED!</b>" : `UNLOCKS AT<br><b>${GOAL} SHARES</b>`;
      root.querySelector("[data-progress-fill]").style.width = `${percent}%`;
      root.querySelector("[data-progress-percent]").textContent = `${percent}%`;
      const track = root.querySelector("[data-progress-track]");
      track.setAttribute("aria-valuenow", String(Math.min(count, GOAL)));
      track.setAttribute("aria-valuemax", String(GOAL));
      track.setAttribute("aria-label", unlocked ? "Room unlocked" : `${count} of ${GOAL} shares`);
    });

    document.querySelectorAll("[data-control-count]").forEach((element) => {
      element.textContent = count;
      element.classList.toggle("unlocked", unlocked);
    });

    if (crossedGoal) playUnlockSound();
    lastRenderedCount = count;
  };

  let savedTimer;
  const flashSaved = () => {
    const indicator = document.querySelector("[data-save-state]");
    if (!indicator) return;
    indicator.innerHTML = "<i></i> SAVED";
    indicator.style.opacity = "1";
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => { indicator.style.opacity = ".62"; }, 900);
  };

  const dialog = document.querySelector("[data-reset-dialog]");
  const openResetDialog = () => { if (dialog) dialog.hidden = false; };
  const closeResetDialog = () => { if (dialog) dialog.hidden = true; };

  document.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (!action) return;
    if (action === "increment") writeCount(readCount() + 1);
    if (action === "decrement") writeCount(readCount() - 1);
    if (action === "reset") dialog ? openResetDialog() : writeCount(0);
    if (action === "cancel-reset") closeResetDialog();
    if (action === "confirm-reset") { writeCount(0); closeResetDialog(); }
  });

  document.querySelector("[data-set-form]")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const input = document.querySelector("[data-manual-input]");
    if (!input || input.value.trim() === "") return;
    writeCount(input.value);
    input.value = "";
    input.blur();
  });

  window.addEventListener("keydown", (event) => {
    if (event.target.matches("input")) return;
    if (event.key === "+" || event.key === "=" || event.key === "ArrowUp") writeCount(readCount() + 1);
    if (event.key === "-" || event.key === "_" || event.key === "ArrowDown") writeCount(readCount() - 1);
    if (event.key === "0") dialog ? openResetDialog() : writeCount(0);
    if (event.key === "Escape") closeResetDialog();
  });

  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) {
      currentCount = clampCount(event.newValue);
      render(currentCount);
    }
  });

  channel?.addEventListener("message", (event) => {
    currentCount = clampCount(event.data?.count);
    render(currentCount);
  });

  const syncFromServer = async () => {
    if (!API_URL) return;
    try {
      const response = await fetch(`${API_URL}?t=${Date.now()}`, { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      const count = clampCount(data.count);
      if (count !== currentCount) {
        currentCount = count;
        localStorage.setItem(STORAGE_KEY, String(count));
        render(count);
      }
    } catch (_) {
      // Keep the last visible value while the local server is unavailable.
    }
  };

  if (API_URL) {
    syncFromServer();
    setInterval(syncFromServer, 500);
  }

  const preview = document.querySelector(".preview-frame");
  const previewFrame = preview?.querySelector("iframe");
  if (preview && previewFrame && "ResizeObserver" in window) {
    new ResizeObserver(() => {
      previewFrame.style.transform = `scale(${preview.clientWidth / 900})`;
    }).observe(preview);
  }

  const platformMark = document.querySelector("[data-platform-mark]");
  if (platformMark) {
    const logos = [...platformMark.querySelectorAll("[data-platform]")];
    let platformIndex = 0;
    setInterval(() => {
      platformIndex = (platformIndex + 1) % logos.length;
      const activePlatform = logos[platformIndex].dataset.platform;
      logos.forEach((logo, index) => logo.classList.toggle("is-active", index === platformIndex));
      platformMark.classList.toggle("platform-facebook", activePlatform === "facebook");
      platformMark.classList.toggle("platform-youtube", activePlatform === "youtube");
      platformMark.setAttribute("aria-label", activePlatform === "facebook" ? "Facebook" : "YouTube");
    }, 3000);
  }

  render();
})();
