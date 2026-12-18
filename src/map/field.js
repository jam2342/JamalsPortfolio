// A separate layer keeps the graph at rest while the character field moves.
export function createField(canvas) {
  const ctx = canvas.getContext("2d");
  const pointer = { x: -500, y: -500, tx: -500, ty: -500 };
  let time = 0, last = 0, timer = 0, frozen = false;
  let ripple = null;
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || frozen) return;
    pointer.tx = event.clientX;
    pointer.ty = event.clientY;
    if (pointer.x < 0) { pointer.x = pointer.tx; pointer.y = pointer.ty; }
  }, { passive: true });

  function paint() {
    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    ctx.font = "10px monospace";
    ctx.fillStyle = "#74dbe8";
    const spacing = Math.max(10, Math.ceil(Math.sqrt(width * height / 12000)));
    const radius = ripple ? (time - ripple.start) * 310 : 0;
    for (let x = 0; x < width; x += spacing) {
      const sway = Math.sin(x / 178 + time * .21) * .09 + Math.sin(x / 84 - time * .1) * .028;
      for (let y = 0; y < height; y += spacing + 2) {
        const dx = x - pointer.x, dy = y - pointer.y;
        const near = Math.max(0, 1 - (dx * dx + dy * dy) / 36000) ** 2;
        let wave = y / height + .46 * x / width + sway + near * dx / 580;
        wave += Math.sin(wave * 13 - time * .27) * .029;
        const light = (.5 + .5 * Math.cos(wave * 14 + time * .21)) ** 5;
        const noise = Math.sin(x * 43 + y * 17);
        const ring = ripple ? Math.max(0, 1 - Math.abs(Math.hypot(x - ripple.x, y - ripple.y) - radius) / 24) * (1 - radius / 420) : 0;
        const strength = light * (.14 + noise * .09) + near * .11 + ring * .48;
        ctx.globalAlpha = .035 + strength;
        if (strength < .045) ctx.fillRect(x, y, 1.5, 1.5);
        else ctx.fillText(strength > .28 ? "+" : strength > .18 ? "/" : strength > .11 ? ":" : ".", x, y);
      }
    }
    ctx.globalAlpha = 1;
    if (radius > 420) ripple = null;
  }

  function run() {
    clearTimeout(timer);
    if (frozen || document.hidden) return;
    const now = performance.now(), dt = Math.min(.1, (now - last) / 1000);
    last = now;
    time += dt;
    const dx = pointer.tx - pointer.x, dy = pointer.ty - pointer.y;
    pointer.x += dx * (1 - Math.exp(-dt * 9));
    pointer.y += dy * (1 - Math.exp(-dt * 9));
    paint();
    timer = setTimeout(run, ripple || Math.abs(dx) + Math.abs(dy) > 2 ? 33 : 80);
  }
  document.addEventListener("visibilitychange", run);
  return {
    resize(w, h) {
      canvas.width = w;
      canvas.height = h;
      paint();
    },
    pause(value) {
      frozen = value;
      if (value) ripple = null;
      run();
    },
    ripple(x, y) {
      if (!frozen) ripple = { x, y, start: time };
    }
  };
}
