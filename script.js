(() => {
  const canvas = document.getElementById("scene");
  const ctx = canvas.getContext("2d", { alpha: false });
  const input = document.getElementById("photoInput");
  const startButton = document.getElementById("startButton");
  const intro = document.getElementById("intro");
  const fileName = document.getElementById("fileName");
  const replayButton = document.getElementById("replayButton");
  const anotherPhotoButton = document.getElementById("anotherPhotoButton");
  const videoIntro = document.getElementById("videoIntro");
  const introVideo = document.getElementById("introVideo");
  const finalMessage = document.getElementById("finalMessage");

  let photo = null, particles = [], textParticles = [], animationFrame = 0;
  let startedAt = 0, phase = "idle", lastTime = 0;
  let width = 0, height = 0, dpr = 1, portraitRect = null;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function revealUploadScreen() {
    if (!videoIntro || videoIntro.classList.contains("hide")) return;
    videoIntro.classList.add("hide");
    intro.classList.add("ready");
  }

  // The upload card appears only after the opening clip has finished.
  // If the renamed video is missing, fail gracefully and show the card.
  if (introVideo) {
    introVideo.addEventListener("ended", revealUploadScreen, { once: true });
    introVideo.addEventListener("error", revealUploadScreen, { once: true });
    if (reducedMotion) revealUploadScreen();
  } else {
    revealUploadScreen();
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const rand = (a, b) => a + Math.random() * (b - a);

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth; height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (photo && phase === "idle") drawBlack();
  }
  window.addEventListener("resize", resize);
  resize();

  function drawBlack() {
    ctx.fillStyle = "#050505";
    ctx.fillRect(0, 0, width, height);
  }

  input.addEventListener("change", () => {
    const file = input.files && input.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      fileName.textContent = "Please choose an image file.";
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      photo = img;
      fileName.textContent = file.name;
      startButton.disabled = false;
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      fileName.textContent = "That photo could not be opened. Try another one.";
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });

  function getPortraitRect() {
    // Keep the complete uploaded photo visible inside the screen, with room for the signature.
    const maxW = Math.max(120, width * 0.92);
    const maxH = Math.max(140, height * 0.70);
    const ratio = photo.width / photo.height;
    let w = maxW, h = w / ratio;
    if (h > maxH) { h = maxH; w = h * ratio; }
    return { x: (width - w) / 2, y: (height - h) / 2 - Math.min(18, height * 0.02), w, h };
  }

  function samplePhoto() {
    portraitRect = getPortraitRect();
    const r = portraitRect;
    const off = document.createElement("canvas");
    const sampleW = Math.max(1, Math.round(r.w));
    const sampleH = Math.max(1, Math.round(r.h));
    off.width = sampleW; off.height = sampleH;
    const octx = off.getContext("2d", { willReadFrequently: true });
    octx.fillStyle = "#000"; octx.fillRect(0, 0, sampleW, sampleH);
    // Cover the portrait area without stretching the uploaded image.
    const scale = Math.min(sampleW / photo.width, sampleH / photo.height);
    const dw = photo.width * scale, dh = photo.height * scale;
    octx.drawImage(photo, (sampleW-dw)/2, (sampleH-dh)/2, dw, dh);
    const data = octx.getImageData(0, 0, sampleW, sampleH).data;
    const step = width < 600 ? 5 : 4;
    const result = [];
    for (let y = 0; y < sampleH; y += step) {
      for (let x = 0; x < sampleW; x += step) {
        const i = (y * sampleW + x) * 4;
        const a = data[i+3];
        if (a < 35) continue;
        const rr = data[i], gg = data[i+1], bb = data[i+2];
        const brightness = (rr + gg + bb) / 3;
        result.push({
          x: r.x + x / sampleW * r.w,
          y: r.y + y / sampleH * r.h,
          color: `rgb(${rr},${gg},${bb})`,
          gray: `rgb(${Math.round(brightness)},${Math.round(brightness)},${Math.round(brightness)})`,
          radius: rand(0.8, 1.65)
        });
      }
    }
    return result;
  }

  function drawUploadedPhoto(alpha = 1) {
    if (!photo || !portraitRect) return;
    const r = portraitRect;
    const scale = Math.min(r.w / photo.width, r.h / photo.height);
    const dw = photo.width * scale;
    const dh = photo.height * scale;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(photo, r.x + (r.w - dw) / 2, r.y + (r.h - dh) / 2, dw, dh);
    ctx.restore();
  }

  function makeTextParticles() {
    const r = portraitRect;
    const off = document.createElement("canvas");
    off.width = Math.max(1, Math.round(r.w));
    off.height = Math.max(1, Math.round(r.h));
    const c = off.getContext("2d", { willReadFrequently: true });
    c.clearRect(0, 0, off.width, off.height);
    const lines = ["lovee you", "chinnuuu"];
    const fontSize = Math.min(r.w * 0.19, r.h * 0.20, 82);
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillStyle = "#fff";
    c.font = `700 ${fontSize}px Georgia, serif`;
    lines.forEach((line, i) => c.fillText(line, off.width/2, off.height/2 + (i - .5) * fontSize * 1.05));
    const d = c.getImageData(0, 0, off.width, off.height).data;
    const pts = [];
    for (let y=0; y<off.height; y+=3) for (let x=0; x<off.width; x+=3) {
      if (d[(y*off.width+x)*4+3] > 80) {
        pts.push({ x:r.x+x/off.width*r.w, y:r.y+y/off.height*r.h, sx:rand(0,width), sy:rand(-height*1.4,-20), radius:rand(.8,1.7), delay:rand(0,650) });
      }
    }
    return pts;
  }

  function drawParticle(p, x, y, color, alpha=1, radius=p.radius) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI*2);
    ctx.fill();
  }

  function drawRomanticGlow(elapsed) {
    // Soft drifting stars and tiny heart-shaped glimmers around the lettering.
    ctx.save();
    for (let i = 0; i < 42; i++) {
      const seed = i * 17.31;
      const x = (seed * 37 + Math.sin(elapsed * 0.00035 + i) * 28 + width) % width;
      const y = (seed * 61 + elapsed * (0.012 + (i % 4) * 0.004)) % height;
      const pulse = 0.25 + (Math.sin(elapsed * 0.003 + i * 2) + 1) * 0.28;
      ctx.globalAlpha = pulse;
      ctx.fillStyle = i % 3 === 0 ? "#ffd3df" : "#ffe8c9";
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(x, y, i % 5 === 0 ? 2 : 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHeart(x, y, size, alpha, color) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(size / 18, size / 18);
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.bezierCurveTo(-19, -5, -9, -17, 0, -8);
    ctx.bezierCurveTo(9, -17, 19, -5, 0, 7);
    ctx.fill();
    ctx.restore();
  }

  function start() {
    if (!photo) return;
    cancelAnimationFrame(animationFrame);
    intro.classList.add("hide");
    finalMessage.classList.remove("show");
    replayButton.hidden = true;
    anotherPhotoButton.hidden = true;

    particles = samplePhoto();
    textParticles = makeTextParticles();
    startedAt = performance.now();
    phase = "black";
    drawBlack();
    animationFrame = requestAnimationFrame(animate);
  }

  function animate(now) {
    const elapsed = now - startedAt;
    drawBlack();
    ctx.globalAlpha = 1;

    if (elapsed < 1800) {
      phase = "black";
    } else if (elapsed < 5200) {
      phase = "text";
      const t = clamp((elapsed - 1800) / 3000, 0, 1);
      for (const p of textParticles) {
        const local = clamp((elapsed - 1800 - p.delay) / 1750, 0, 1);
        const e = ease(local);
        const x = p.sx + (p.x - p.sx) * e;
        const y = p.sy + (p.y - p.sy) * e;
        drawParticle(p, x, y, "#f2e9df", clamp(local * 1.6,0,1));
      }
      drawRomanticGlow(elapsed);
      for (let h = 0; h < 7; h++) {
        const hx = width * (0.16 + h * 0.115) + Math.sin(elapsed * 0.001 + h) * 18;
        const hy = height * 0.22 + Math.sin(elapsed * 0.0015 + h * 1.7) * 24;
        drawHeart(hx, hy, 9 + (h % 3) * 3, 0.25 + 0.18 * Math.sin(elapsed * 0.003 + h), "#f4a9bd");
      }
    } else if (elapsed < 8400) {
      phase = "portrait-mono";
      const t = clamp((elapsed - 5200) / 2700, 0, 1);
      // The lettering breaks apart while the uploaded image's dots arrive.
      for (const p of textParticles) {
        const scatter = ease(t);
        const x = p.x + Math.sin(p.x*0.03+p.y*0.02) * 90 * scatter;
        const y = p.y + (p.y < height/2 ? -1 : 1) * 150 * scatter;
        drawParticle(p, x, y, "#e8ded4", 1-scatter, p.radius*.9);
      }
      const reveal = ease(t);
      for (let i=0; i<particles.length; i++) {
        const p = particles[i];
        const delay = (i % 37) / 37 * .38;
        const k = ease(clamp((t-delay)/(1-delay),0,1));
        const sx = (i * 73.17 % width);
        const sy = (i * 41.93 % height);
        drawParticle(p, sx+(p.x-sx)*k, sy+(p.y-sy)*k, p.gray, reveal, p.radius);
      }
      drawRomanticGlow(elapsed);
    } else if (elapsed < 11900) {
      phase = "colour";
      const t = ease((elapsed - 8400) / 3000);
      // Blend grayscale to original colour with a soft, staggered wave.
      for (let i=0; i<particles.length; i++) {
        const p = particles[i];
        const delay = (i % 53) / 53 * .18;
        const k = ease(clamp((t-delay)/(1-delay),0,1));
        drawParticle(p, p.x, p.y, mixGrayToColor(p, k), 1, p.radius);
      }
      // Once the colour has arrived, gently resolve the particle portrait into the
      // visitor's sharp, original photograph instead of leaving it as dots.
      const photoFade = ease(clamp((elapsed - 10950) / 850, 0, 1));
      if (photoFade > 0) drawUploadedPhoto(photoFade);
      drawRomanticGlow(elapsed);
    } else {
      phase = "done";
      drawUploadedPhoto(1);
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const belowY = portraitRect.y + portraitRect.h + Math.min(42, height * 0.055);
      const signatureY = belowY < height - 22 ? belowY : height - 28;
      ctx.textAlign = "center";
      ctx.letterSpacing = "4px";
      ctx.font = `13px "Cormorant Garamond", Georgia, serif`;
      ctx.fillStyle = "rgba(255,224,237,.96)";
      ctx.shadowColor = "rgba(255,128,181,.95)";
      ctx.shadowBlur = 22;
      ctx.fillText("♡  WITH LOVE  ♡", width / 2, signatureY - 25);

      ctx.letterSpacing = "0px";
      ctx.font = `${Math.max(22, Math.min(40, width * .086))}px "Berkshire Swash", "Brush Script MT", cursive`;
      ctx.fillStyle = "rgba(255,222,237,1)";
      ctx.shadowColor = "rgba(255,105,170,.98)";
      ctx.shadowBlur = 28;
      ctx.fillText("from yours playful Cookie 😊", width / 2, signatureY + 8);
      ctx.restore();
      replayButton.hidden = false;
      anotherPhotoButton.hidden = false;
      finalMessage.classList.add("show");
      return;
    }
    ctx.globalAlpha = 1;
    animationFrame = requestAnimationFrame(animate);
  }

  function mixGrayToColor(p, amount) {
    // Interpolate the actual sampled RGB values so the final dot field matches the uploaded photo.
    const m = p.color.match(/\d+/g).map(Number);
    const gray = Math.round((m[0]+m[1]+m[2])/3);
    const r = Math.round(gray + (m[0]-gray)*amount);
    const g = Math.round(gray + (m[1]-gray)*amount);
    const b = Math.round(gray + (m[2]-gray)*amount);
    return `rgb(${r},${g},${b})`;
  }

  startButton.addEventListener("click", start);
  replayButton.addEventListener("click", start);
  anotherPhotoButton.addEventListener("click", () => {
    cancelAnimationFrame(animationFrame);
    phase = "idle";
    photo = null;
    particles = [];
    textParticles = [];
    input.value = "";
    fileName.textContent = "No photo selected";
    startButton.disabled = true;
    replayButton.hidden = true;
    intro.classList.remove("hide");
    intro.classList.add("ready");
    finalMessage.classList.remove("show");
    drawBlack();
  });

  // Keep the screen black until a photo is selected and the surprise is started.
  drawBlack();
})();
