// The index changes the whole view. Project reveals stay inside their panel.
const veil = document.createElement("canvas");
veil.className = "reveal";
veil.setAttribute("aria-hidden", "true");
const ctx = veil.getContext("2d");
let frame = 0, pendingSwap = null;

export function finishReveal() {
  cancelAnimationFrame(frame);
  veil.remove();
  const swap = pendingSwap;
  pendingSwap = null;
  swap?.();
}

export function reveal(rect, x, y, swap) {
  finishReveal();
  pendingSwap = swap;
  const w = veil.width = Math.ceil(rect.width);
  const h = veil.height = Math.ceil(rect.height);
  veil.style.left = rect.left + "px";
  veil.style.top = rect.top + "px";
  document.body.append(veil);
  const extent = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) * 1.13 + 28;
  const start = performance.now();
  const cover = swap ? 260 : 0;
  const spokes = Array.from({ length: 320 }, (_, i) => {
    const a = i * Math.PI / 160;
    return { x: Math.cos(a), y: Math.sin(a), offset: .056 * Math.sin(5*a) + .027 * Math.cos(13*a) + .014 * Math.sin(31*a) };
  });
  ctx.font = "bold 11px monospace";
  function draw(now) {
    const elapsed = now - start, closing = elapsed < cover;
    if (!closing && pendingSwap) {
      const change = pendingSwap;
      pendingSwap = null;
      change();
    }
    const progress = closing ? elapsed / cover : Math.min(1, (elapsed - cover) / (swap ? 365 : 430));
    const radius = extent * (closing ? progress ** 2.6 : 1 - (1 - progress) ** 2.4);
    const color = closing ? "#ff7149" : "#7de2e6";
    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();
    for (const ray of spokes) {
      const r = radius * (1 + ray.offset);
      ctx.lineTo(x + r * ray.x, y + r * ray.y);
    }
    ctx.closePath();
    if (!closing) ctx.rect(0, 0, w, h);
    ctx.fillStyle = "#06070a";
    ctx.fill("evenodd");
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = color + "66";
    ctx.stroke();
    ctx.shadowBlur = 0;
    const stride = Math.max(1, Math.floor(350 / Math.max(1, radius)));
    for (let i = 0; i < spokes.length; i += stride) {
      const ray = spokes[i];
      for (let j = -1; j <= 2; j++) {
        const seed = Math.floor(Math.abs(Math.sin(i * 17 + j * 7 + Math.floor(elapsed / 48))) * 97);
        const r = radius * (1 + ray.offset) + j * 10 + seed % 8;
        const px = x + r * ray.x, py = y + r * ray.y;
        if (px < -8 || py < -8 || px > w || py > h) continue;
        ctx.fillStyle = j === 0 ? "#fff" : color;
        ctx.globalAlpha = j === 0 ? 1 : .12 + (seed % 6) * .1;
        ctx.fillText(j === 0 ? "@#%*"[seed % 4] : ".:+/"[seed % 4], px - 3, py + 4);
      }
    }
    ctx.globalAlpha = 1;
    if (!closing && progress === 1) finishReveal();
    else frame = requestAnimationFrame(draw);
  }
  draw(start);
}
