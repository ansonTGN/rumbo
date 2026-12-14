const canvas = document.querySelector("canvas"),
  ctx = canvas.getContext("2d");
function draw() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    s = Math.min(w / 480, h / 180);
  canvas.width = w * 2;
  canvas.height = h * 2;
  ctx.setTransform(2 * s, 0, 0, 2 * s, 2 * (w - 480 * s), h - 180 * s);
  const circle = (x, y, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const [x, y, a, b] of [
    [355, 94, 1.35, 0.72],
    [85, 20, 1.3, 1],
    [190, 215, 1, 0.65],
    [505, -30, 1, 1],
  ]) {
    for (let r = 16; r < 235; r += 8) {
      ctx.beginPath();
      for (let n = 0; n <= 200; n++) {
        const t = (Math.PI * n) / 100,
          d =
            r *
            (1 +
              0.11 * Math.cos(3 * t + r / 70) +
              0.07 * Math.sin(5 * t) +
              0.06 * Math.sin(2 * t));
        ctx.lineTo(
          x + a * d * Math.cos(t),
          y + b * d * Math.sin(t) - 0.27 * d * Math.cos(t),
        );
      }
      ctx.strokeStyle = "#28866c24";
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }
  }
  ctx.strokeStyle = "#087966";
  ctx.lineWidth = 2.3;
  ctx.setLineDash([5, 6]);
  ctx.lineCap = "round";
  ctx.stroke(
    new Path2D(
      "M45 155 C102 158 95 98 151 113 S250 190 288 136 S208 43 219 84 S294 112 355 95",
    ),
  );
  ctx.setLineDash([]);
  for (const [x, y] of [
    [151, 113],
    [287, 137],
  ]) {
    circle(x, y, 7, "#087462");
    circle(x, y, 4, "white");
  }
  circle(355, 95, 24, "#06806221");
  circle(355, 95, 14, "#08796633");
  circle(355, 95, 5, "#006451");
  ctx.fillStyle = "#007563";
  ctx.fill(
    new Path2D(
      "M355 93 C350 86 331 68 331 53 A24 24 0 0 1 379 53 C379 68 360 86 355 93",
    ),
  );
  circle(355, 53, 9, "#ebfff6");
}
new ResizeObserver(draw).observe(canvas);
