// Oversample each cell so narrow strokes survive the conversion to characters.
function sample(source, cols, rows) {
  const grid = document.createElement("canvas");
  grid.width = cols * 2;
  grid.height = rows * 2;
  const ctx = grid.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, grid.width, grid.height);
  const pixels = ctx.getImageData(0, 0, grid.width, grid.height).data;
  const values = new Float32Array(cols * rows);
  for (let i = 0; i < pixels.length; i += 4) {
    const x = (i / 4) % grid.width, y = Math.floor(i / 4 / grid.width);
    const luminance = .213 * pixels[i] + .715 * pixels[i + 1] + .072 * pixels[i + 2];
    values[Math.floor(y / 2) * cols + Math.floor(x / 2)] += luminance * pixels[i + 3] / (4 * 255 ** 2);
  }
  return values;
}

function glyphs(source, cols, rows, visit) {
  const light = sample(source, cols, rows);
  const at = (x, y) => light[Math.max(0, Math.min(rows - 1, y)) * cols + Math.max(0, Math.min(cols - 1, x))];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let dx = 0, dy = 0;
      for (let j = -1; j <= 1; j++) {
        const weight = j === 0 ? 2 : 1;
        dx += weight * (at(x + 1, y + j) - at(x - 1, y + j));
        dy += weight * (at(x + j, y + 1) - at(x + j, y - 1));
      }
      const value = at(x, y);
      const edge = Math.hypot(dx, dy);
      const direction = Math.round(Math.atan2(dy, dx) * 4 / Math.PI) & 3;
      const symbol = edge > 1.05 && value < .82
        ? "|/-\\"[direction] : " .:+=*%#@&$"[Math.round(value * 10)];
      visit(x, y, symbol, Math.max(value, edge * .115));
    }
  }
}

export function drawName(canvas) {
  const ctx = canvas.getContext("2d");
  const mask = document.createElement("canvas");
  mask.width = canvas.width;
  mask.height = canvas.height;
  const ink = mask.getContext("2d");
  ink.font = '260px "Instrument Serif", "Times New Roman", serif';
  const m = ink.measureText("JAMAL");
  ink.fillStyle = "white";
  ink.scale(1010 / m.width, 238 / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent));
  ink.strokeStyle = "white";
  ink.lineWidth = 2.1;
  ink.strokeText("JAMAL", m.width * .03, m.actualBoundingBoxAscent * 1.12);
  ink.fillText("JAMAL", m.width * .03, m.actualBoundingBoxAscent * 1.12);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = "bold 18px Menlo, monospace";
  ctx.shadowColor = "#60eaff";
  glyphs(mask, 90, 17, (x, y, char, value) => {
    ctx.fillStyle = value > .7 ? "#ecfdff" : "#7bdae8";
    ctx.shadowBlur = value > .7 ? 18 : 8;
    if (value > .84) char = "#&$@%*"[Math.abs(x * 13 + y * 7 + x * y) % 6];
    ctx.fillText(char, x * 12, y * 17.5 + 16);
  });
}

// Keep the actual image beneath the grid, including its native alt text.
export function preparePhotos(root, signal) {
  for (const img of root.querySelectorAll(".content > figure > img")) {
    const prepare = () => {
      if (!img.naturalWidth || signal.aborted) return;
      const cols = 86, rows = Math.max(1, Math.round(cols * .62 * img.naturalHeight / img.naturalWidth));
      const layer = document.createElement("canvas");
      layer.width = cols * 10;
      layer.height = rows * 16;
      layer.setAttribute("aria-hidden", "true");
      const ctx = layer.getContext("2d");
      ctx.font = "15px monospace";
      const cells = [];
      glyphs(img, cols, rows, (x, y, char, light) => {
        cells.push({ x: x * 10, y: y * 16, char, light, threshold: Math.random() });
      });
      const frame = document.createElement("span");
      frame.className = "photo";
      frame.tabIndex = 0;
      img.before(frame);
      frame.append(img, layer);
      let amount = 0, target = 0, last = 0, request = 0;
      function paint(now) {
        const step = (now - last) / 340;
        last = now;
        amount += Math.max(-step, Math.min(step, target - amount));
        for (const cell of cells) {
          const hidden = cell.threshold < amount;
          if (cell.hidden === hidden) continue;
          cell.hidden = hidden;
          if (hidden) {
            ctx.clearRect(cell.x, cell.y, 10, 16);
            continue;
          }
          ctx.fillStyle = "#080f18";
          ctx.fillRect(cell.x, cell.y, 10, 16);
          ctx.fillStyle = `rgba(146,238,247,${cell.light})`;
          ctx.fillText(cell.char, cell.x, cell.y + 13);
        }
        request = amount === target ? 0 : requestAnimationFrame(paint);
      }
      const update = () => {
        target = frame.matches(":hover, :focus") ? 1 : 0;
        last = performance.now();
        if (!request) request = requestAnimationFrame(paint);
      };
      for (const type of ["pointerenter", "pointerleave", "focus", "blur"]) {
        frame.addEventListener(type, update, { signal });
      }
      signal.addEventListener("abort", () => {
        cancelAnimationFrame(request);
        frame.replaceWith(img);
      }, { once: true });
      paint(0);
      update();
    };
    if (img.complete) prepare();
    else img.addEventListener("load", prepare, { once: true, signal });
  }
}
