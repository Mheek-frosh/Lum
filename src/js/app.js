let Lenis;
try {
  const module = await Promise.race([
    import('lenis'),
    new Promise((_, reject) => setTimeout(() => reject(new Error('Lenis CDN timeout')), 3000))
  ]);
  Lenis = module.default;
} catch {
  // Keep the entire site functional if the CDN is unavailable.
  Lenis = class LenisFallback {
    raf() {}
    start() {}
    stop() {}
  };
}

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Keep the page at the top while the loader and entrance animation are active.
window.scrollTo(0, 0);
const lenis = new Lenis({ smoothWheel: true });
let scrollEnabled = true;

function lenisFrame(time) {
  lenis.raf(time);
  requestAnimationFrame(lenisFrame);
}
requestAnimationFrame(lenisFrame);

function stopScroll() {
  if (!scrollEnabled) return;
  scrollEnabled = false;
  lenis.stop();
  const root = document.documentElement;
  root.style.position = 'relative';
  root.style.overflow = 'hidden';
  root.style.height = '100%';
}

function startScroll() {
  scrollEnabled = true;
  lenis.start();
  const root = document.documentElement;
  root.style.removeProperty('position');
  root.style.removeProperty('overflow');
  root.style.removeProperty('height');
}

function applyAdaptiveGrid() {
  // Above the desktop breakpoint, scale rem units gradually instead of letting
  // the layout grow at the same rate as the viewport.
  const FONT_BASE = 16;
  const baseWidth = 1920;
  const coef = 0.6666;
  const widthReduction = ((baseWidth - window.innerWidth) / baseWidth) * 100;
  const size = FONT_BASE - (FONT_BASE * (widthReduction * coef)) / 100;
  if (size > FONT_BASE) document.documentElement.style.fontSize = `${size}px`;
  else document.documentElement.style.removeProperty('font-size');
}
applyAdaptiveGrid();
window.addEventListener('resize', applyAdaptiveGrid);

function smoothScrollTo(id) {
  const target = document.getElementById(id);
  if (!target) return;
  scrollEnabled = false;
  setTimeout(() => {
    window.scrollTo({ top: target.getBoundingClientRect().top + window.pageYOffset, behavior: 'smooth' });
  }, 50);
  setTimeout(() => { scrollEnabled = true; }, 100);
}

/* Loader: lock scrolling until the initial entrance animation is complete. */
stopScroll();
const loader = $('#page-loader');
const loaderFill = $('#loader-fill');
const loaderCount = $('#loader-count');
const FILL_MS = 1300;

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
}

function runLoader() {
  if (reducedMotion) {
    loaderFill.style.width = '100%';
    loaderCount.textContent = '100';
    finishLoader();
    return;
  }
  const started = performance.now();
  function tick(now) {
    const t = Math.min((now - started) / FILL_MS, 1);
    const progress = Math.round(easeInOutCubic(t) * 100);
    loaderFill.style.width = `${progress}%`;
    loaderCount.textContent = String(progress).padStart(3, '0');
    if (t < 1) requestAnimationFrame(tick);
    else setTimeout(finishLoader, 80);
  }
  requestAnimationFrame(tick);
}

function finishLoader() {
  loader.classList.add('exiting');
  const delay = reducedMotion ? 0 : 700;
  setTimeout(() => {
    document.body.classList.add('intro-ready');
    startScroll();
    loader.remove();
  }, delay);
}

window.addEventListener('load', runLoader, { once: true });

/* Live clock: update every visible clock/date pair from the visitor's timezone. */
const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
function updateClock() {
  const now = new Date();
  const hours = now.getHours();
  const time = `${hours % 12 || 12}:${String(now.getMinutes()).padStart(2, '0')}${hours >= 12 ? 'pm' : 'am'}`;
  const date = `${now.getDate()} ${months[now.getMonth()]}, ${now.getFullYear()}`;
  $$('.live-time').forEach((el) => { el.textContent = time; });
  $$('.live-date').forEach((el) => { el.textContent = date; });
}
updateClock();
setInterval(updateClock, 1000);

/* Reveal observers: animate sections once when they enter the viewport. */
function prepareWordReveal(element) {
  const words = [];
  let index = 0;
  const childNodes = [...element.childNodes];
  element.innerHTML = '';
  childNodes.forEach((node) => {
    // Element children contain the muted phrase; bare text remains prominent.
    const muted = node.nodeType === Node.ELEMENT_NODE;
    const text = node.textContent.trim();
    if (!text) return;
    text.split(/\s+/).forEach((word) => {
      const span = document.createElement('span');
      span.className = `word${muted ? ' muted-word' : ''}`;
      span.textContent = word;
      span.style.setProperty('--word-delay', `${index * 35}ms`);
      element.append(span, document.createTextNode(' '));
      words.push(span);
      index += 1;
    });
  });
  return words;
}
$$('[data-word-reveal]').forEach(prepareWordReveal);

const revealObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('visible');
    observer.unobserve(entry.target);
  });
}, { threshold: 0.12, rootMargin: '0px 0px -4% 0px' });

$$('.reveal, .line-reveal, .word-reveal').forEach((element) => revealObserver.observe(element));

/* Menu and modal: share scroll locking and return focus to the triggering control. */
const menu = $('#nav-menu');
const menuOpen = $('#menu-open');
const menuClose = $('#menu-close');
const modal = $('#request-modal');
const modalPanel = $('.modal-panel', modal);
const modalClose = $('#modal-close');
const successClose = $('#success-close');
const requestForm = $('#request-form');
const formState = $('.modal-form-state');
const successState = $('.modal-success');
let lastFocus = null;
let resetTimer = null;

function openMenu() {
  lastFocus = document.activeElement;
  menu.classList.add('open');
  menu.setAttribute('aria-hidden', 'false');
  menuOpen.setAttribute('aria-expanded', 'true');
  stopScroll();
  setTimeout(() => menuClose.focus(), 80);
}

function closeMenu(unlock = true) {
  menu.classList.remove('open');
  menu.setAttribute('aria-hidden', 'true');
  menuOpen.setAttribute('aria-expanded', 'false');
  if (unlock) startScroll();
  if (lastFocus && unlock) lastFocus.focus();
}

function openModal() {
  lastFocus = document.activeElement;
  clearTimeout(resetTimer);
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  stopScroll();
  setTimeout(() => modalPanel.focus(), 80);
}

function closeModal() {
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  startScroll();
  if (lastFocus) lastFocus.focus();
  resetTimer = setTimeout(() => {
    requestForm.reset();
    formState.hidden = false;
    successState.hidden = true;
    $('#submit-label').textContent = 'Send request';
  }, 300);
}

menuOpen.addEventListener('click', openMenu);
menuClose.addEventListener('click', () => closeMenu());
modalClose.addEventListener('click', closeModal);
successClose.addEventListener('click', closeModal);
modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(); });

$$('.open-contact').forEach((button) => button.addEventListener('click', () => {
  if (menu.classList.contains('open')) {
    // Preserve the scroll lock while one overlay transitions into the other.
    closeMenu(false);
    setTimeout(openModal, 260);
  } else openModal();
}));

$$('.scroll-link').forEach((link) => link.addEventListener('click', (event) => {
  event.preventDefault();
  const id = link.dataset.target;
  if (menu.classList.contains('open')) closeMenu();
  setTimeout(() => smoothScrollTo(id), menu.classList.contains('open') ? 200 : 0);
}));

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (modal.classList.contains('open')) closeModal();
  else if (menu.classList.contains('open')) closeMenu();
});

requestForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const label = $('#submit-label');
  label.textContent = 'Sending…';
  setTimeout(() => {
    formState.hidden = true;
    successState.hidden = false;
    successClose.focus();
  }, 700);
});

/* Hero mini carousel: replace the copy while preserving the existing control layout. */
const carouselItems = [
  { caption: 'Conversion design', title: 'Crafted to convert.' },
  { caption: 'Engineering', title: 'Built to scale.' },
  { caption: 'Brand systems', title: 'Designed to last.' }
];
let carouselIndex = 0;
let carouselBusy = false;
const carouselSlot = $('#carousel-slot');
const carouselDots = $$('#carousel-dots i');

function moveCarousel(step) {
  if (carouselBusy) return;
  carouselBusy = true;
  const next = (carouselIndex + step + carouselItems.length) % carouselItems.length;
  carouselSlot.style.transform = `translateY(${step > 0 ? '-14px' : '14px'})`;
  carouselSlot.style.opacity = '0';
  setTimeout(() => {
    carouselIndex = next;
    carouselSlot.innerHTML = `<small>${carouselItems[next].caption}</small><strong>${carouselItems[next].title}</strong>`;
    carouselDots.forEach((dot, i) => dot.classList.toggle('active', i === next));
    carouselSlot.style.transition = 'none';
    carouselSlot.style.transform = `translateY(${step > 0 ? '14px' : '-14px'})`;
    // Two frames ensure the browser commits the reset before animating it.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      carouselSlot.style.transition = '';
      carouselSlot.style.transform = '';
      carouselSlot.style.opacity = '';
      setTimeout(() => { carouselBusy = false; }, 240);
    }));
  }, 220);
}

$('#carousel-prev').addEventListener('click', (event) => { event.stopPropagation(); moveCarousel(-1); });
$('#carousel-next').addEventListener('click', (event) => { event.stopPropagation(); moveCarousel(1); });
$('#hero-card').addEventListener('click', () => moveCarousel(1));

/* Scroll-driven stats: throttle DOM updates to roughly 30 frames per second. */
let lastStatsUpdate = 0;
function updateStats(now = performance.now()) {
  if (now - lastStatsUpdate < 30) return;
  lastStatsUpdate = now;
  const viewport = window.innerHeight;
  $$('.stat-number').forEach((number) => {
    const item = number.closest('li');
    const rect = item.getBoundingClientRect();
    const distance = viewport / 2 + rect.height / 2;
    // Reach the configured total as the item's center approaches mid-viewport.
    const progress = Math.max(0, Math.min(1, (viewport - rect.top) / distance));
    number.textContent = String(Math.round(progress * Number(number.dataset.value)));
  });
}
window.addEventListener('scroll', () => updateStats(), { passive: true });
window.addEventListener('resize', () => updateStats(), { passive: true });
updateStats();

/* Cursor-painted before/after hero: reveal the loaded image through a fading canvas mask. */
function initLiquidReveal() {
  if (reducedMotion) return;
  const container = $('#liquid-reveal');
  const canvas = $('#liquid-canvas');
  const context = canvas.getContext('2d');
  const cover = document.createElement('canvas');
  const coverContext = cover.getContext('2d');
  const brush = document.createElement('canvas');
  const brushContext = brush.getContext('2d');
  const source = new Image();
  source.crossOrigin = 'anonymous';
  source.src = 'https://api.getlayers.ai/storage/v1/object/public/public/assets/lumora-e8b711fc68/hero/before.jpg';

  const brushRadius = 143;
  const decay = 0.016;
  const fadeFrames = 120;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let radius = brushRadius * dpr;
  let diameter = Math.ceil(radius * 2);
  let points = [];
  let last = null;
  let idle = fadeFrames + 1;
  let sourceReady = false;

  function sizeCanvas() {
    const rect = container.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    cover.width = canvas.width;
    cover.height = canvas.height;
    radius = brushRadius * dpr;
    diameter = Math.ceil(radius * 2);
    brush.width = diameter;
    brush.height = diameter;
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (sourceReady) drawCover();
  }

  function drawCover() {
    coverContext.clearRect(0, 0, cover.width, cover.height);
    // Match object-fit: cover so the painted layer aligns with the hero image.
    const scale = Math.max(cover.width / source.naturalWidth, cover.height / source.naturalHeight);
    const width = source.naturalWidth * scale;
    const height = source.naturalHeight * scale;
    coverContext.drawImage(source, (cover.width - width) / 2, (cover.height - height) / 2, width, height);
  }

  function stamp(x, y) {
    const center = diameter / 2;
    brushContext.clearRect(0, 0, diameter, diameter);
    brushContext.globalCompositeOperation = 'source-over';
    const gradient = brushContext.createRadialGradient(center, center, 0, center, center, center);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(.55, 'rgba(255,255,255,.82)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    brushContext.fillStyle = gradient;
    brushContext.fillRect(0, 0, diameter, diameter);
    // Clip the source image to the soft circular brush before stamping it.
    brushContext.globalCompositeOperation = 'source-in';
    brushContext.drawImage(cover, x - center, y - center, diameter, diameter, 0, 0, diameter, diameter);
    context.globalCompositeOperation = 'source-over';
    context.drawImage(brush, x - center, y - center);
  }

  function pointerMove(event) {
    if (!sourceReady) return;
    const rect = container.getBoundingClientRect();
    const x = (event.clientX - rect.left) * dpr;
    const y = (event.clientY - rect.top) * dpr;
    if (x < -radius || y < -radius || x > canvas.width + radius || y > canvas.height + radius) {
      last = null;
      return;
    }
    if (!last) {
      points.push({ x, y });
    } else {
      const dx = x - last.x;
      const dy = y - last.y;
      const distance = Math.hypot(dx, dy);
      const step = Math.max(radius * .3, 1);
      const count = Math.min(Math.ceil(distance / step), 60);
      for (let i = 1; i <= count; i += 1) points.push({ x: last.x + dx * (i / count), y: last.y + dy * (i / count) });
    }
    last = { x, y };
  }

  function drawFrame() {
    const drawing = points.length > 0;
    if (drawing) idle = 0;
    else idle += 1;
    if (idle <= fadeFrames) {
      const fade = drawing ? decay : Math.min(decay + idle * .004, .5);
      // destination-out erases the previous stamps, producing a fading trail.
      context.globalCompositeOperation = 'destination-out';
      context.fillStyle = `rgba(0,0,0,${fade})`;
      context.fillRect(0, 0, canvas.width, canvas.height);
      if (drawing) {
        points.forEach((point) => stamp(point.x, point.y));
        points = [];
      }
      if (idle === fadeFrames) context.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(drawFrame);
  }

  source.addEventListener('load', () => { sourceReady = true; drawCover(); });
  source.addEventListener('error', () => { canvas.style.display = 'none'; });
  window.addEventListener('pointermove', pointerMove, { passive: true });
  window.addEventListener('pointerleave', () => { last = null; });
  new ResizeObserver(sizeCanvas).observe(container);
  sizeCanvas();
  requestAnimationFrame(drawFrame);
}
initLiquidReveal();
