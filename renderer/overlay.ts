const wrap = document.querySelector<HTMLElement>("#captionWrap")!;
const captionLines = document.querySelector<HTMLElement>("#captionLines")!;
const stopButton = document.querySelector<HTMLButtonElement>("#stopButton")!;

let active = false;
let resizeFrame: number | null = null;
let lastRequestedOverlayHeight = 0;

const OVERLAY_VERTICAL_GUTTER = 24;
const CAPTION_MIN_HEIGHT = 58;

function setCaption(finals: string[], partial: string, rows?: CaptionRow[]): void {
  const sourceRows = rows?.length
    ? rows
    : [...finals, partial].filter(Boolean).map((text) => ({ text, translation: "" }));
  const elements = [];
  for (const row of sourceRows) {
    if (!row.text) continue;
    const line = document.createElement("div");
    line.className = "caption-line";
    const transcript = document.createElement("p");
    transcript.className = "transcript-text";
    transcript.textContent = row.text;
    line.append(transcript);
    if (row.translation) {
      const translation = document.createElement("p");
      translation.className = "translation-text";
      translation.textContent = row.translation;
      line.append(translation);
    }
    elements.push(line);
  }
  captionLines.replaceChildren(...elements);
  updateVisibility();
  captionLines.scrollTop = captionLines.scrollHeight;
  captionLines.classList.toggle(
    "is-overflowing",
    captionLines.scrollHeight > captionLines.clientHeight + 1
  );
}

function scheduleOverlayResize() {
  if (resizeFrame !== null) return;
  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = null;
    if (wrap.classList.contains("hidden")) return;

    const style = getComputedStyle(wrap);
    const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const contentHeight = Math.max(CAPTION_MIN_HEIGHT, captionLines.scrollHeight + padding);
    const height = Math.ceil(contentHeight + OVERLAY_VERTICAL_GUTTER);
    if (height === lastRequestedOverlayHeight) return;
    lastRequestedOverlayHeight = height;
    window.captions.resizeOverlay(height);
  });
}

function updateVisibility() {
  wrap.classList.toggle("hidden", !active && !captionLines.textContent);
  scheduleOverlayResize();
}

new ResizeObserver(scheduleOverlayResize).observe(captionLines);
document.fonts.ready.then(scheduleOverlayResize);

window.captions.onCaption(({ finals, partial, rows }) => {
  setCaption(finals, partial, rows);
});

window.captions.onStatus(({ state }) => {
  active = state === "capturing";
  stopButton.disabled = !active;
  updateVisibility();
});

stopButton.addEventListener("click", async () => {
  stopButton.disabled = true;
  try {
    await window.captions.stop();
  } finally {
    if (active) stopButton.disabled = false;
  }
});
