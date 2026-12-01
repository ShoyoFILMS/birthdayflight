"use strict";

const MAX_EDGE = 4096;
const MAX_PIXELS = 12_000_000;
const ACCEPTED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const COLORS = ["#f45b8b", "#7155d9", "#ffbd3e", "#3eb9ad", "#ff785a", "#78a7ff"];
const EMBER_COLORS = ["#ff3b1f", "#ff6b1a", "#ff9f1a", "#ffd24a"];
const BIRTHDAY_LETTERS = [..."HAPPYBIRTHDAY"];

const elements = {
  backgroundInput: document.querySelector("#background-input"),
  backgroundLabel: document.querySelector("#background-file-label"),
  customInput: document.querySelector("#custom-input"),
  customLabel: document.querySelector("#custom-file-label"),
  customSection: document.querySelector("#custom-image-section"),
  celebrationInputs: [...document.querySelectorAll('input[name="celebration"]')],
  motionInputs: [...document.querySelectorAll('input[name="motion"]')],
  colorModeInputs: [...document.querySelectorAll('input[name="color-mode"]')],
  colorInput: document.querySelector("#color-input"),
  colorPickerField: document.querySelector("#color-picker-field"),
  colorSwatch: document.querySelector(".color-mode-card__single"),
  flyButton: document.querySelector("#fly-button"),
  status: document.querySelector("#status"),
  canvas: document.querySelector("#celebration-canvas"),
  emptyState: document.querySelector("#empty-state"),
  previewBadge: document.querySelector("#preview-badge"),
};

const context = elements.canvas.getContext("2d", { alpha: false });

const state = {
  backgroundImage: null,
  backgroundName: "",
  customImage: null,
  customName: "",
  selectedType: "balloon",
  selectedMotion: "sway-up",
  colorMode: "multi",
  selectedColor: "#f45b8b",
  animationFrame: null,
  animationToken: 0,
};

elements.backgroundInput.addEventListener("change", handleBackgroundChange);
elements.customInput.addEventListener("change", handleCustomChange);
elements.flyButton.addEventListener("click", startAnimation);

elements.celebrationInputs.forEach((input) => {
  input.addEventListener("change", () => {
    state.selectedType = input.value;
    elements.customSection.hidden = input.value !== "custom";
    updateButtonState();
    setStatus(getReadyMessage());
  });
});

elements.motionInputs.forEach((input) => {
  input.addEventListener("change", () => {
    state.selectedMotion = input.value;
    setStatus(getReadyMessage());
  });
});

elements.colorModeInputs.forEach((input) => {
  input.addEventListener("change", () => {
    state.colorMode = input.value;
    const usesSingleColor = input.value === "single";
    elements.colorInput.disabled = !usesSingleColor;
    elements.colorPickerField.classList.toggle("is-disabled", !usesSingleColor);
  });
});

elements.colorInput.addEventListener("input", () => {
  state.selectedColor = elements.colorInput.value;
  elements.colorSwatch.style.backgroundColor = state.selectedColor;
});

async function handleBackgroundChange(event) {
  const [file] = event.target.files;
  if (!file) return;

  if (!isSupportedImage(file)) {
    resetFileInput(event.target);
    setStatus("PNG、JPEG、WebPの画像を選んでください。", true);
    return;
  }

  setStatus("画像を読み込んでいます…");
  elements.flyButton.disabled = true;

  try {
    const dataUrl = await readAsDataUrl(file);
    const image = await loadImage(dataUrl);
    state.backgroundImage = image;
    state.backgroundName = file.name;
    elements.backgroundLabel.textContent = file.name;
    prepareCanvas(image);
    drawBackground();
    elements.canvas.classList.add("is-visible");
    elements.emptyState.hidden = true;
    elements.previewBadge.textContent = "準備できました";
    elements.previewBadge.classList.add("is-ready");
    setStatus(getReadyMessage());
  } catch (error) {
    console.error(error);
    state.backgroundImage = null;
    elements.backgroundLabel.textContent = "画像を選択";
    resetFileInput(event.target);
    setStatus("画像を読み込めませんでした。別の画像をお試しください。", true);
  }

  updateButtonState();
}

async function handleCustomChange(event) {
  const [file] = event.target.files;
  if (!file) return;

  if (!isSupportedImage(file)) {
    state.customImage = null;
    state.customName = "";
    elements.customLabel.textContent = "飛ばす画像を選択";
    resetFileInput(event.target);
    setStatus("PNG、JPEG、WebPの画像を選んでください。", true);
    updateButtonState();
    return;
  }

  setStatus("飛ばす画像を読み込んでいます…");

  try {
    const dataUrl = await readAsDataUrl(file);
    state.customImage = await loadImage(dataUrl);
    state.customName = file.name;
    elements.customLabel.textContent = file.name;
    setStatus(getReadyMessage());
  } catch (error) {
    console.error(error);
    state.customImage = null;
    state.customName = "";
    elements.customLabel.textContent = "飛ばす画像を選択";
    resetFileInput(event.target);
    setStatus("飛ばす画像を読み込めませんでした。", true);
  }

  updateButtonState();
}

function isSupportedImage(file) {
  return ACCEPTED_TYPES.has(file.type);
}

function resetFileInput(input) {
  input.value = "";
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(reader.result));
    reader.addEventListener("error", () => reject(reader.error));
    reader.readAsDataURL(file);
  });
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image), { once: true });
    image.addEventListener("error", reject, { once: true });
    image.src = source;
  });
}

function prepareCanvas(image) {
  const edgeScale = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
  const pixelScale = Math.min(1, Math.sqrt(MAX_PIXELS / (image.naturalWidth * image.naturalHeight)));
  const scale = Math.min(edgeScale, pixelScale);

  elements.canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  elements.canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
}

function drawBackground() {
  if (!state.backgroundImage) return;
  context.clearRect(0, 0, elements.canvas.width, elements.canvas.height);
  context.drawImage(state.backgroundImage, 0, 0, elements.canvas.width, elements.canvas.height);
}

function updateButtonState() {
  const customIsMissing = state.selectedType === "custom" && !state.customImage;
  elements.flyButton.disabled = !state.backgroundImage || customIsMissing;
}

function getReadyMessage() {
  if (!state.backgroundImage) return "まずは背景画像を選んでください";
  if (state.selectedType === "custom" && !state.customImage) {
    return "飛ばしたい画像を選んでください";
  }
  return "準備完了。何度でも飛ばせます！";
}

function setStatus(message, isError = false) {
  elements.status.textContent = message;
  elements.status.classList.toggle("is-error", isError);
}

function startAnimation() {
  if (elements.flyButton.disabled || !state.backgroundImage) return;

  cancelAnimationFrame(state.animationFrame);
  state.animationToken += 1;
  const currentToken = state.animationToken;
  const particles = createParticles(
    state.selectedType,
    state.selectedMotion,
    state.colorMode,
    state.selectedColor,
  );
  const startTime = performance.now();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const speedMultiplier = reducedMotion ? 2.2 : 1;
  const maxDuration = Math.max(...particles.map((particle) => particle.endTime)) / speedMultiplier;

  elements.flyButton.querySelector("span:first-child").textContent = "もう一度飛ばす";
  setStatus("お祝いを飛ばしています！");

  const render = (now) => {
    if (currentToken !== state.animationToken) return;

    const elapsed = now - startTime;
    drawBackground();

    particles.forEach((particle) => {
      const localTime = elapsed * speedMultiplier - particle.delay;
      if (localTime < 0 || localTime > particle.life) return;
      drawParticle(particle, localTime);
    });

    if (elapsed < maxDuration) {
      state.animationFrame = requestAnimationFrame(render);
    } else {
      drawBackground();
      setStatus("お祝いが空へ飛んでいきました。もう一度飛ばせます！");
      state.animationFrame = null;
    }
  };

  state.animationFrame = requestAnimationFrame(render);
}

function createParticles(type, motion, colorMode = "multi", selectedColor = "#f45b8b") {
  const width = elements.canvas.width;
  const height = elements.canvas.height;
  const shortSide = Math.min(width, height);
  const count = getParticleCount(type, width);
  const particles = [];

  for (let index = 0; index < count; index += 1) {
    const size = getParticleSize(type, shortSide);
    const delay = getParticleDelay(type, index);
    const verticalSpeed = randomBetween(height * 0.12, height * 0.23);
    const horizontalSpeed = randomBetween(width * 0.12, width * 0.23);
    const isHorizontal = motion === "spin-left";
    const speed = isHorizontal ? horizontalSpeed : verticalSpeed;
    const distance = (isHorizontal ? width : height) + size * 3;
    const life = (distance / speed) * 1000;
    const start = getParticleStart(motion, size, width, height);
    const usesSelectedColor = colorMode === "single" && type !== "custom";

    particles.push({
      type,
      motion,
      x: start.x,
      y: start.y,
      size,
      speed,
      swayWidth: randomBetween(shortSide * 0.015, shortSide * 0.075),
      swaySpeed: randomBetween(0.0011, 0.0026),
      phase: randomBetween(0, Math.PI * 2),
      rotation: randomBetween(-0.35, 0.35),
      rotationSpeed: randomSpinSpeed(),
      color: getParticleColor(type, index, usesSelectedColor, selectedColor),
      usesSelectedColor,
      letter: type === "birthday" ? BIRTHDAY_LETTERS[index] : "",
      delay,
      life,
      endTime: delay + life,
    });
  }

  return particles;
}

function getParticleColor(type, index, usesSelectedColor, selectedColor) {
  if (usesSelectedColor) return selectedColor;
  if (type === "snow") return "#ffffff";
  if (type === "feather") return "#f8fbff";
  if (type === "rock") return "#747079";
  if (type === "ember") return EMBER_COLORS[index % EMBER_COLORS.length];
  return COLORS[index % COLORS.length];
}

function getParticleCount(type, width) {
  if (type === "birthday") return BIRTHDAY_LETTERS.length;
  if (type === "confetti") return 70;
  if (type === "snow") return 46;
  if (type === "ember") return 58;
  if (type === "rock") return 16;
  return Math.max(14, Math.min(24, Math.round(width / 80)));
}

function getParticleSize(type, shortSide) {
  switch (type) {
    case "confetti":
      return randomBetween(shortSide * 0.012, shortSide * 0.027);
    case "snow":
      return randomBetween(shortSide * 0.018, shortSide * 0.05);
    case "ember":
      return randomBetween(shortSide * 0.012, shortSide * 0.036);
    case "birthday":
      return randomBetween(shortSide * 0.075, shortSide * 0.12);
    case "rock":
      return randomBetween(shortSide * 0.06, shortSide * 0.12);
    case "feather":
      return randomBetween(shortSide * 0.065, shortSide * 0.13);
    default:
      return randomBetween(shortSide * 0.075, shortSide * 0.145);
  }
}

function getParticleDelay(type, index) {
  if (type === "birthday") {
    const wordGap = index >= 5 ? 420 : 0;
    return index * 280 + wordGap;
  }
  if (type === "confetti" || type === "snow" || type === "ember") {
    return randomBetween(0, 2700);
  }
  return randomBetween(0, 3600);
}

function getParticleStart(motion, size, width, height) {
  switch (motion) {
    case "spin-fall":
      return {
        x: randomBetween(width * 0.72, width + size),
        y: -size * randomBetween(0.4, 2),
      };
    case "sway-down":
      return {
        x: randomBetween(size * 0.25, width - size * 0.25),
        y: -size * randomBetween(0.4, 2.2),
      };
    case "spin-left":
      return {
        x: width + size * randomBetween(0.4, 2.2),
        y: randomBetween(size * 0.25, height - size * 0.25),
      };
    default:
      return {
        x: randomBetween(size * 0.25, width - size * 0.25),
        y: height + size * randomBetween(0.4, 2.2),
      };
  }
}

function randomSpinSpeed() {
  const direction = Math.random() < 0.5 ? -1 : 1;
  return direction * randomBetween(0.001, 0.0024);
}

function drawParticle(particle, localTime) {
  const position = calculateParticlePosition(particle, localTime);

  context.save();
  context.translate(position.x, position.y);
  context.rotate(position.rotation);

  switch (particle.type) {
    case "star":
      drawStar(particle.size, particle.color);
      break;
    case "snow":
      drawSnow(particle.size, particle.color);
      break;
    case "confetti":
      drawConfetti(particle.size, particle.color);
      break;
    case "heart":
      drawHeart(particle.size, particle.color);
      break;
    case "feather":
      drawFeather(particle.size, particle.color);
      break;
    case "rock":
      drawRock(particle.size, particle.color, particle.usesSelectedColor);
      break;
    case "ember":
      drawEmber(particle.size, particle.color, localTime);
      break;
    case "birthday":
      drawBirthdayLetter(particle.letter, particle.size, particle.color);
      break;
    case "custom":
      drawCustomImage(particle.size);
      break;
    default:
      drawBalloon(particle.size, particle.color);
  }

  context.restore();
}

function calculateParticlePosition(particle, localTime) {
  const seconds = localTime / 1000;
  const sway = Math.sin(localTime * particle.swaySpeed + particle.phase) * particle.swayWidth;
  const spinningRotation = particle.rotation + localTime * particle.rotationSpeed;

  switch (particle.motion) {
    case "spin-fall":
      return {
        x: particle.x - particle.speed * 0.38 * seconds,
        y: particle.y + particle.speed * seconds,
        rotation: spinningRotation,
      };
    case "sway-down":
      return {
        x: particle.x + sway,
        y: particle.y + particle.speed * seconds,
        rotation: 0,
      };
    case "spin-up":
      return {
        x: particle.x,
        y: particle.y - particle.speed * seconds,
        rotation: spinningRotation,
      };
    case "spin-left":
      return {
        x: particle.x - particle.speed * seconds,
        y: particle.y,
        rotation: spinningRotation,
      };
    default:
      return {
        x: particle.x + sway,
        y: particle.y - particle.speed * seconds,
        rotation: 0,
      };
  }
}

function drawBalloon(size, color) {
  const balloonWidth = size * 0.72;
  const balloonHeight = size;

  context.save();
  context.shadowColor = "rgba(36, 26, 48, 0.2)";
  context.shadowBlur = size * 0.12;
  context.shadowOffsetY = size * 0.07;
  context.fillStyle = color;
  context.beginPath();
  context.ellipse(0, -size * 0.17, balloonWidth / 2, balloonHeight / 2, 0, 0, Math.PI * 2);
  context.fill();
  context.shadowColor = "transparent";

  const shine = context.createRadialGradient(
    -size * 0.13,
    -size * 0.4,
    0,
    -size * 0.13,
    -size * 0.4,
    size * 0.25,
  );
  shine.addColorStop(0, "rgba(255,255,255,0.8)");
  shine.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = shine;
  context.beginPath();
  context.ellipse(-size * 0.1, -size * 0.36, size * 0.13, size * 0.2, -0.35, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = color;
  context.beginPath();
  context.moveTo(-size * 0.08, size * 0.31);
  context.lineTo(size * 0.08, size * 0.31);
  context.lineTo(0, size * 0.45);
  context.closePath();
  context.fill();

  context.strokeStyle = "rgba(80, 61, 84, 0.52)";
  context.lineWidth = Math.max(1, size * 0.012);
  context.beginPath();
  context.moveTo(0, size * 0.43);
  context.bezierCurveTo(size * 0.12, size * 0.63, -size * 0.12, size * 0.82, 0, size * 1.04);
  context.stroke();
  context.restore();
}

function drawHeart(size, color) {
  context.save();
  context.shadowColor = "rgba(36, 26, 48, 0.2)";
  context.shadowBlur = size * 0.12;
  context.shadowOffsetY = size * 0.06;
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(0, size * 0.42);
  context.bezierCurveTo(-size * 0.58, size * 0.06, -size * 0.5, -size * 0.42, -size * 0.2, -size * 0.44);
  context.bezierCurveTo(-size * 0.05, -size * 0.45, 0, -size * 0.33, 0, -size * 0.23);
  context.bezierCurveTo(0, -size * 0.33, size * 0.05, -size * 0.45, size * 0.2, -size * 0.44);
  context.bezierCurveTo(size * 0.5, -size * 0.42, size * 0.58, size * 0.06, 0, size * 0.42);
  context.fill();
  context.restore();
}

function drawStar(size, color) {
  const outerRadius = size * 0.52;
  const innerRadius = size * 0.23;
  context.save();
  context.shadowColor = "rgba(36, 26, 48, 0.2)";
  context.shadowBlur = size * 0.11;
  context.shadowOffsetY = size * 0.06;
  context.fillStyle = color;
  context.beginPath();
  for (let index = 0; index < 10; index += 1) {
    const radius = index % 2 === 0 ? outerRadius : innerRadius;
    const angle = -Math.PI / 2 + (index * Math.PI) / 5;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.closePath();
  context.fill();
  context.restore();
}

function drawSnow(size, color) {
  context.save();
  context.shadowColor = "rgba(98, 139, 174, 0.5)";
  context.shadowBlur = size * 0.35;
  context.fillStyle = color;
  context.strokeStyle = "rgba(139, 174, 201, 0.8)";
  context.lineWidth = Math.max(1, size * 0.07);
  context.beginPath();
  context.arc(0, 0, size * 0.5, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.restore();
}

function drawConfetti(size, color) {
  context.fillStyle = color;
  roundedRect(-size * 0.65, -size * 0.22, size * 1.3, size * 0.44, size * 0.16);
  context.fill();
}

function drawFeather(size, color) {
  context.save();
  context.shadowColor = "rgba(67, 92, 112, 0.28)";
  context.shadowBlur = size * 0.13;
  context.shadowOffsetY = size * 0.04;
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(0, -size * 0.62);
  context.lineTo(-size * 0.12, -size * 0.47);
  context.lineTo(-size * 0.24, -size * 0.35);
  context.lineTo(-size * 0.17, -size * 0.32);
  context.lineTo(-size * 0.31, -size * 0.16);
  context.lineTo(-size * 0.22, -size * 0.13);
  context.lineTo(-size * 0.33, size * 0.04);
  context.lineTo(-size * 0.22, size * 0.05);
  context.lineTo(-size * 0.27, size * 0.23);
  context.lineTo(-size * 0.14, size * 0.19);
  context.quadraticCurveTo(-size * 0.11, size * 0.39, -size * 0.02, size * 0.52);
  context.quadraticCurveTo(size * 0.1, size * 0.35, size * 0.15, size * 0.16);
  context.lineTo(size * 0.27, size * 0.19);
  context.lineTo(size * 0.21, size * 0.02);
  context.lineTo(size * 0.32, 0);
  context.lineTo(size * 0.2, -size * 0.15);
  context.lineTo(size * 0.29, -size * 0.19);
  context.lineTo(size * 0.15, -size * 0.34);
  context.lineTo(size * 0.21, -size * 0.38);
  context.lineTo(size * 0.09, -size * 0.5);
  context.closePath();
  context.fill();
  context.shadowColor = "transparent";

  context.strokeStyle = "rgba(108, 137, 158, 0.6)";
  context.lineWidth = Math.max(1, size * 0.018);
  context.stroke();

  context.strokeStyle = "rgba(121, 145, 162, 0.72)";
  context.lineWidth = Math.max(1, size * 0.028);
  context.beginPath();
  context.moveTo(-size * 0.08, size * 0.62);
  context.quadraticCurveTo(0, size * 0.04, size * 0.02, -size * 0.54);
  context.stroke();

  context.lineWidth = Math.max(0.8, size * 0.012);
  for (let index = 0; index < 6; index += 1) {
    const y = -size * 0.38 + index * size * 0.11;
    const stemX = -size * 0.005 - (y / size) * size * 0.025;
    const reach = size * (0.18 + index * 0.012);
    context.beginPath();
    context.moveTo(stemX, y + size * 0.055);
    context.quadraticCurveTo(-reach * 0.55, y, -reach, y - size * 0.055);
    context.moveTo(stemX, y + size * 0.035);
    context.quadraticCurveTo(reach * 0.55, y - size * 0.015, reach, y - size * 0.075);
    context.stroke();
  }
  context.restore();
}

function drawRock(size, color, usesSelectedColor) {
  context.save();
  context.shadowColor = "rgba(30, 26, 34, 0.3)";
  context.shadowBlur = size * 0.12;
  context.shadowOffsetY = size * 0.08;
  if (usesSelectedColor) {
    context.fillStyle = color;
  } else {
    const gradient = context.createLinearGradient(
      -size * 0.4,
      -size * 0.4,
      size * 0.45,
      size * 0.45,
    );
    gradient.addColorStop(0, "#aaa5ad");
    gradient.addColorStop(0.55, "#747079");
    gradient.addColorStop(1, "#4f4b54");
    context.fillStyle = gradient;
  }
  context.beginPath();
  context.moveTo(-size * 0.48, size * 0.14);
  context.lineTo(-size * 0.31, -size * 0.37);
  context.lineTo(size * 0.12, -size * 0.5);
  context.lineTo(size * 0.48, -size * 0.16);
  context.lineTo(size * 0.38, size * 0.38);
  context.lineTo(-size * 0.13, size * 0.49);
  context.closePath();
  context.fill();

  context.shadowColor = "transparent";
  context.fillStyle = "rgba(255, 255, 255, 0.2)";
  context.beginPath();
  context.moveTo(-size * 0.28, -size * 0.27);
  context.lineTo(size * 0.08, -size * 0.4);
  context.lineTo(size * 0.22, -size * 0.2);
  context.lineTo(-size * 0.17, -size * 0.08);
  context.closePath();
  context.fill();
  context.restore();
}

function drawEmber(size, color, localTime) {
  const pulse = 0.76 + Math.sin(localTime * 0.018) * 0.2;
  context.save();
  context.globalAlpha = pulse;
  context.shadowColor = color;
  context.shadowBlur = size * 0.9;
  const glow = context.createRadialGradient(0, 0, 0, 0, 0, size * 0.55);
  glow.addColorStop(0, "#fff8ad");
  glow.addColorStop(0.35, color);
  glow.addColorStop(1, "rgba(255, 73, 31, 0)");
  context.fillStyle = glow;
  context.beginPath();
  context.arc(0, 0, size * 0.62, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawCustomImage(size) {
  if (!state.customImage) return;
  const ratio = state.customImage.naturalWidth / state.customImage.naturalHeight;
  const width = ratio >= 1 ? size : size * ratio;
  const height = ratio >= 1 ? size / ratio : size;
  context.save();
  context.shadowColor = "rgba(36, 26, 48, 0.22)";
  context.shadowBlur = size * 0.1;
  context.shadowOffsetY = size * 0.06;
  context.drawImage(state.customImage, -width / 2, -height / 2, width, height);
  context.restore();
}

function drawBirthdayLetter(letter, size, color) {
  context.save();
  context.font = `900 ${size}px "Arial Rounded MT Bold", "Hiragino Sans", sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.lineWidth = Math.max(2, size * 0.08);
  context.strokeStyle = "rgba(255, 255, 255, 0.92)";
  context.shadowColor = "rgba(36, 26, 48, 0.3)";
  context.shadowBlur = size * 0.13;
  context.shadowOffsetY = size * 0.06;
  context.strokeText(letter, 0, 0);
  context.fillStyle = color;
  context.fillText(letter, 0, 0);
  context.restore();
}

function roundedRect(x, y, width, height, radius) {
  const safeRadius = Math.min(radius, Math.abs(width) / 2, Math.abs(height) / 2);
  context.beginPath();
  context.roundRect(x, y, width, height, safeRadius);
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}
