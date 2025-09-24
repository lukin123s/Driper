// script.js
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

canvas.addEventListener("contextmenu", function(event){
  event.preventDefault();
})

const bg = '#ffffff';
const MAX_GROWTH = 150;

let splats = [];
let color = randomColor();
let density = 0.2;
let spread = 58;
let maxRadius = 10;

let last = { x: null, y: null, t: Date.now() };
let stationaryTimer = null;
let growing = false;

// mód kreslení: "line" nebo "splats"
let mode = "line";

// --- resize / DPR handling ---
function resize() {
  const dpr = window.devicePixelRatio || 1;
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  redrawAll();
}
window.addEventListener('resize', resize);
resize();

// --- utils ---
function rand(min, max) { return Math.random() * (max - min) + min; }
function randomColor() {
  let colors = ["#CC2A2F", "#2C2929", "#EFD949", "#4488DD", "#F4F3EC","#204591", "#9953A2", "#5DBEAB", "#E37E5A", 
    "#B3B3B3", "#C9585C","#6EA5B0","#895959","#2E2237","#CB858A","#8D7F83","#4D4556","#62E2E5","#477FA5",
    "#A12E3F","#AAAD9E","#E0D969","#303B86", "#DBD3BF", "#040207", "#65293A", "#E02F3A", "#BE9453", "#5F6A79"];
  let randomIndex = Math.floor(Math.random() * colors.length);
  return colors[randomIndex];
}

// --- čára (tah štětce) ---
function drawStroke(x1, y1, x2, y2, color, thickness) {
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// --- splat generation / drawing ---
function generateSplat(x, y, speed) {
  const base = Math.min(maxRadius, Math.max(1, speed * 0.35 + rand(-1.5, 3)));
  const count = Math.max(1, Math.round((density * 2) * (1 + speed / 40)));
  const splat = {
    x, y,
    parts: [],
    color,
    alpha: rand(0.6, 1),
    growRate: rand(0.6, 1.4)
  };
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.abs(rand(0, spread));
    const px = x + Math.cos(angle) * r * (0.5 + Math.random());
    const py = y + Math.sin(angle) * r * (0.5 + Math.random());
    const radius = Math.max(1, base * rand(0.25, 1.0));
    splat.parts.push({ x: px, y: py, r: radius });
  }
  splat.parts.push({ x, y, r: base });
  return splat;
}

function drawSplat(s) {
  for (const p of s.parts) {
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function redrawAll() {
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width / (window.devicePixelRatio || 1), canvas.height / (window.devicePixelRatio || 1));
  for (const s of splats) drawSplat(s);
}

// --- pointer handlers ---
canvas.addEventListener('pointermove', function (e) {
  const x = e.clientX;
  const y = e.clientY;
  const t = Date.now();

  let speed = 0;
  if (last.x !== null) {
    const dx = x - last.x;
    const dy = y - last.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const dt = Math.max(1, t - last.t);
    speed = (dist / dt) * 60;

    if (mode === "line") {
      // kreslení čáry
      drawStroke(last.x, last.y, x, y, color, Math.min(20, 2 + speed / 5));

      // občas přidáme i kaňku kolem čáry
      if (Math.random() < 0.15) {
        const s = generateSplat(x, y, speed);
        splats.push(s);
        drawSplat(s);
      }
    } else if (mode === "splats") {
      // kreslení kaňek
      const s = generateSplat(x, y, speed);
      splats.push(s);
      drawSplat(s);
    }
  }
  last = { x, y, t };

  if (stationaryTimer) clearTimeout(stationaryTimer);
  growing = false;
  stationaryTimer = setTimeout(() => {
    const s2 = generateSplat(x, y, 0.75);
    splats.push(s2);
    drawSplat(s2);
    growing = true;
    requestAnimationFrame(growStep);
  }, 150);
});

canvas.addEventListener('pointerleave', () => {
  if (stationaryTimer) { clearTimeout(stationaryTimer); stationaryTimer = null; }
  growing = false;
  last.x = null;
});

canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 2) {
    // levé tlačítko → přepni režim
    mode = (mode === "line") ? "splats" : "line";
    console.log("Levým tlačítkem → přepnuto na režim:", mode);
  } else if(e.button === 0){
    // jinak → jen nová barva
    color = randomColor();
  }

  if (stationaryTimer) { clearTimeout(stationaryTimer); stationaryTimer = null; }
  growing = false;
});

// --- animace růstu ---
function growStep() {
  if (!growing) return;
  const lastS = splats[splats.length - 1];
  if (!lastS) { growing = false; return; }
  let changed = false;
  for (const p of lastS.parts) {
    if (p.r < MAX_GROWTH) {
      p.r = Math.min(MAX_GROWTH, p.r + lastS.growRate * rand(0.6, 1.2));
      changed = true;
    }
  }
  if (changed) {
    drawSplat(lastS);
    requestAnimationFrame(growStep);
  } else {
    growing = false;
  }
}

// --- ovládání (klávesnice jen pro clear) ---
window.addEventListener('keydown', (ev) => {
  if (ev.key === 'c' || ev.key === 'C') {
    splats = [];
    redrawAll();
  }else if ((ev.key === 'event.ctrlKey' || ev.key === 'z') || (ev.key === 'event.ctrlKey' || ev.key === 'Z')){
    splats = [];
    redrawAll();
  }
});

// --- dotykové ovládání ---
// každé zvednutí prstu = nová barva
canvas.addEventListener("touchstart", (e) => {
  e.preventDefault();
  const touch = e.touches[0];
  last = { x: touch.clientX, y: touch.clientY, t: Date.now() };
}, { passive: false });

canvas.addEventListener("touchmove", (e) => {
  e.preventDefault();
  const touch = e.touches[0];
  const evt = new PointerEvent("pointermove", {
    clientX: touch.clientX,
    clientY: touch.clientY,
    pointerId: 1,
    pointerType: "touch"
  });
  canvas.dispatchEvent(evt);
}, { passive: false });

canvas.addEventListener("touchend", (e) => {
  e.preventDefault();
  const evt = new PointerEvent("pointerleave", { pointerId: 1, pointerType: "touch" });
  canvas.dispatchEvent(evt);

  // nová barva po každém přerušení dotyku
  color = randomColor();
}, { passive: false });

// --- otřes přepíná režim ---
window.addEventListener("devicemotion", (e) => {
  let acc = e.accelerationIncludingGravity;
  if (!acc) return;
  let strength = Math.abs(acc.x) + Math.abs(acc.y) + Math.abs(acc.z);

  if (strength > 25) { // prahová hodnota citlivosti
    mode = (mode === "line") ? "splats" : "line";
    console.log("Shake → přepnuto na režim:", mode);
  }
});
