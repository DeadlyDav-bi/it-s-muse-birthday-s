const MESSAGE = [
  'Je ne vais pas faire un long discours. Je voulais simplement marquer cette journée à ma manière.',
  'Je te souhaite une année remplie de bonheur, de belles surprises, de réussite et de moments qui te donnent envie de sourire.',
  'Profite de ta journée, tu le mérites.',
];
const TYPING_DELAY = 40;           
const HEARTBEATS_BEFORE_EXPLOSION = 4;
const MUSIC_VOLUME = 0.5;          

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const particleColors = ['#ED416B', '#F3B8C6', '#E8C9A8', '#8E1738'];

const stage = document.querySelector('#stage');
const canvas = document.querySelector('#particles');
const canvasContext = canvas.getContext('2d');
const bigHeart = document.querySelector('.big-heart');
const flash = document.querySelector('#flash');
const messageElement = document.querySelector('#message');
const photoFrame = document.querySelector('.photo-frame');
const photo = document.querySelector('#photo');
const handwrittenLove = document.querySelector('#handwritten-love');
const startButton = document.querySelector('#start-button');
const replayButton = document.querySelector('#replay-button');
const soundButton = document.querySelector('#sound-button');

const music = new Audio('assets/music/muse.mp3');
music.loop = true;
music.volume = 0;

let particles = [];
let stageWidth = 0;
let stageHeight = 0;
let currentScene = null;

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const randomBetween = (min, max) => min + Math.random() * (max - min);


function resizeStage() {
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  stageWidth = stage.clientWidth;
  stageHeight = stage.clientHeight;
  canvas.width = stageWidth * pixelRatio;
  canvas.height = stageHeight * pixelRatio;
  canvasContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  stage.style.setProperty('--unit', stageWidth / 100 + 'px');
}


function createDust() {
  return {
    isFragment: false,
    x: randomBetween(0, stageWidth), y: randomBetween(0, stageHeight),
    size: randomBetween(0.8, 2.2), color: particleColors[Math.floor(Math.random() * 3)],
    riseSpeed: randomBetween(0.08, 0.3), twinklePhase: randomBetween(0, 6.28),
  };
}

function createFragment() {
  const angle = randomBetween(0, 6.28);
  const speed = randomBetween(1, 8);
  const lifetime = randomBetween(80, 180);
  return {
    isFragment: true,
    x: stageWidth / 2, y: stageHeight / 2,
    speedX: Math.cos(angle) * speed, speedY: Math.sin(angle) * speed - 1,
    size: randomBetween(1, 3.2), color: particleColors[Math.floor(Math.random() * 4)],
    lifetime, remainingLife: lifetime,
  };
}

function drawGlowingDot(x, y, size, color, opacity) {
  canvasContext.fillStyle = color;
  canvasContext.globalAlpha = opacity * 0.25;
  canvasContext.beginPath();
  canvasContext.arc(x, y, size * 3, 0, Math.PI * 2);
  canvasContext.fill();
  canvasContext.globalAlpha = opacity;
  canvasContext.beginPath();
  canvasContext.arc(x, y, size, 0, Math.PI * 2);
  canvasContext.fill();
}

function updateDust(dust) {
  dust.y -= dust.riseSpeed;
  dust.twinklePhase += 0.03;
  if (dust.y < -8) { dust.y = stageHeight + 8; dust.x = randomBetween(0, stageWidth); }
  drawGlowingDot(dust.x, dust.y, dust.size, dust.color, 0.25 + 0.25 * Math.sin(dust.twinklePhase));
}

function updateFragment(fragment) {
  fragment.speedX *= 0.985;
  fragment.speedY = fragment.speedY * 0.985 + 0.035; // légère gravité
  fragment.x += fragment.speedX;
  fragment.y += fragment.speedY;
  fragment.remainingLife -= 1;
  const brightness = Math.max(0, fragment.remainingLife / fragment.lifetime);
  drawGlowingDot(fragment.x, fragment.y, fragment.size * (0.5 + brightness / 2), fragment.color, brightness);
}

function animateParticles() {
  canvasContext.clearRect(0, 0, stageWidth, stageHeight);
  canvasContext.globalCompositeOperation = 'lighter'; // les lumières s'additionnent
  particles.forEach((p) => (p.isFragment ? updateFragment(p) : updateDust(p)));
  particles = particles.filter((p) => !p.isFragment || p.remainingLife > 0);
  requestAnimationFrame(animateParticles);
}

function explodeHeart() {
  bigHeart.classList.add('exploding');
  flash.classList.remove('on');
  void flash.offsetWidth; // permet de relancer l'animation du flash
  flash.classList.add('on');
  if (prefersReducedMotion) return;
  for (let i = 0; i < 150; i++) particles.push(createFragment());
}


let volumeAnimation = 0;
function fadeMusicTo(targetVolume, duration = 2800) {
  cancelAnimationFrame(volumeAnimation);
  const startVolume = music.volume;
  const startTime = performance.now();
  function step(now) {
    const progress = Math.min(1, (now - startTime) / duration);
    music.volume = Math.min(1, Math.max(0, startVolume + (targetVolume - startVolume) * progress)); // le volume doit rester entre 0 et 1
    if (progress < 1) volumeAnimation = requestAnimationFrame(step);
  }
  volumeAnimation = requestAnimationFrame(step);
}

function toggleSound() {
  music.muted = !music.muted;
  soundButton.classList.toggle('muted', music.muted);
  soundButton.setAttribute('aria-pressed', music.muted);
  soundButton.setAttribute('aria-label', music.muted ? 'Activer le son' : 'Couper le son');
}


music.addEventListener('error', () => soundButton.classList.remove('available'));

/* ---------- Scènes ---------- */
function showScene(sceneId) {
  const nextScene = document.getElementById(sceneId);
  if (currentScene) currentScene.classList.remove('visible');
  nextScene.classList.remove('played');
  void nextScene.offsetWidth; // repart de zéro pour que les animations se rejouent
  nextScene.classList.add('played', 'visible');
  nextScene.removeAttribute('aria-hidden');
  currentScene = nextScene;
}

function prepareMessage() {
  messageElement.setAttribute('aria-label', MESSAGE.join(' '));
  messageElement.innerHTML = MESSAGE.map((paragraph) => {
    const letters = [...paragraph].map((char) => (char === ' ' ? ' ' : `<span class="letter">${char}</span>`));
    return `<span class="paragraph" aria-hidden="true">${letters.join('')}</span>`;
  }).join('');
}

async function typeMessage() {
  const typingDelay = prefersReducedMotion ? 10 : TYPING_DELAY;
  for (const letter of messageElement.querySelectorAll('.letter')) {
    letter.classList.add('shown');
    const char = letter.textContent;
    const isEndOfParagraph = !letter.nextElementSibling;
    if (char === '.') await wait(typingDelay * 10);
    else if (char === ',') await wait(typingDelay * 4);
    else await wait(typingDelay);
    if (isEndOfParagraph) await wait(typingDelay * 12);
  }
}

async function writeLoveByHand() {
  handwrittenLove.classList.add('writing');
  await wait(prefersReducedMotion ? 300 : 3000);
}

async function playExperience() {
  showScene('scene-heart');
  fadeMusicTo(MUSIC_VOLUME);
  await wait(1300 + HEARTBEATS_BEFORE_EXPLOSION * 1150 - 1000);
  explodeHeart();

  await wait(1500);
  showScene('scene-reveal');

  await wait(6600);
  showScene('scene-message');
  fadeMusicTo(MUSIC_VOLUME * 0.75);
  await wait(1600);
  await typeMessage();
  await wait(800);
  await writeLoveByHand();
  await wait(3000);

  showScene('scene-final');
  fadeMusicTo(MUSIC_VOLUME * 1.1);
}

function start() {
  startButton.disabled = true;
  soundButton.classList.add('available');
  music.currentTime = 0;
  music.play().catch(() => {}); // si le navigateur refuse, on continue sans musique
  playExperience();
}

function restart() {
  bigHeart.classList.remove('exploding');
  handwrittenLove.classList.remove('writing');
  messageElement.querySelectorAll('.shown').forEach((letter) => letter.classList.remove('shown'));
  startButton.disabled = false;
  showScene('scene-intro');
  fadeMusicTo(MUSIC_VOLUME * 0.6, 1500);
}


const removePhotoFrame = () => photoFrame.remove();
photo.addEventListener('error', removePhotoFrame);
if (photo.complete && photo.naturalWidth === 0) removePhotoFrame();

// Quand l'onglet est caché, la musique se met en pause ; elle reprend au retour.
document.addEventListener('visibilitychange', () => {
  if (startButton.disabled) document.hidden ? music.pause() : music.play().catch(() => {});
});

startButton.addEventListener('click', start);
replayButton.addEventListener('click', restart);
soundButton.addEventListener('click', toggleSound);
window.addEventListener('resize', resizeStage);

resizeStage();
prepareMessage();
for (let i = 0; i < (prefersReducedMotion ? 10 : 24); i++) particles.push(createDust());
animateParticles();
showScene('scene-intro');