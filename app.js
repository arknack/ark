const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('nav');
const progress = document.querySelector('.scroll-progress span');
const heroFrame = document.querySelector('.hero-image');
const panoramaSurface = document.querySelector('.panorama-surface');
const panoramicHero = document.querySelector('.panoramic-hero');
const showcaseFrame = document.querySelector('.showcase-frame');
const showcaseLogo = document.querySelector('.showcase-logo');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let pointerY = 0;
let panoramaDrag = 0;
let panoramaDragging = false;
let panoramaStartX = 0;
let panoramaStartDrag = 0;

const updateHero3D = () => {
  if (reduceMotion || !panoramicHero || !panoramaSurface) return;
  const rect = panoramicHero.getBoundingClientRect();
  if (rect.bottom < 0 || rect.top > window.innerHeight) return;
  const scrollDistance = Math.max(1, rect.height - window.innerHeight);
  const travel = Math.min(1, Math.max(0, -rect.top / scrollDistance));
  const angle = travel * 360 + panoramaDrag;
  if (panoramaSurface) {
    const renderedPanoramaWidth = heroFrame.clientHeight * (window.innerWidth <= 760 ? 2.08 : 2.16);
    panoramaSurface.style.setProperty('--panorama-x', `${-(angle / 360) * renderedPanoramaWidth}px`);
    panoramaSurface.style.setProperty('--panorama-y', `${pointerY * -18}px`);
  }
};

const updateShowcase3D = () => {
  if (!showcaseFrame || reduceMotion) return;
  const rect = showcaseFrame.getBoundingClientRect();
  const position = Math.min(1, Math.max(0, (window.innerHeight - rect.top) / (window.innerHeight + rect.height)));
  const tilt = (position - .5) * -5.5;
  showcaseFrame.style.transform = `perspective(1400px) rotateX(${tilt}deg) rotateY(${tilt * .35}deg) translateY(${tilt * 2}px)`;
  showcaseLogo.style.setProperty('--ark-reveal', position);
};

menu.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menu.setAttribute('aria-expanded', open);
});

document.querySelectorAll('nav a').forEach(link => link.addEventListener('click', () => {
  nav.classList.remove('open');
  menu.setAttribute('aria-expanded', 'false');
}));

const updateProgress = () => {
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  progress.style.transform = `scaleX(${scrollable ? window.scrollY / scrollable : 0})`;
  updateHero3D();
  updateShowcase3D();
};
let framePending = false;
const scheduleUpdate = () => {
  if (framePending) return;
  framePending = true;
  requestAnimationFrame(() => {
    framePending = false;
    updateProgress();
  });
};
window.addEventListener('scroll', scheduleUpdate, { passive: true });
window.addEventListener('resize', scheduleUpdate);
updateProgress();

if (!reduceMotion && window.matchMedia('(pointer:fine)').matches && heroFrame) {
  heroFrame.addEventListener('pointermove', (event) => {
    const { height, top } = event.currentTarget.getBoundingClientRect();
    pointerY = (event.clientY - top) / height - .5;
    if (panoramaDragging) panoramaDrag = panoramaStartDrag + (event.clientX - panoramaStartX) * -.24;
    scheduleUpdate();
  });
  heroFrame.addEventListener('pointerdown', (event) => {
    panoramaDragging = true;
    panoramaStartX = event.clientX;
    panoramaStartDrag = panoramaDrag;
    heroFrame.setPointerCapture(event.pointerId);
    heroFrame.classList.add('is-dragging');
  });
  heroFrame.addEventListener('pointerup', (event) => {
    panoramaDragging = false;
    heroFrame.releasePointerCapture(event.pointerId);
    heroFrame.classList.remove('is-dragging');
  });
  heroFrame.addEventListener('pointerleave', () => { pointerY = 0; scheduleUpdate(); });
}

const catalogueSearch = document.querySelector('[data-catalogue-search]');
if (catalogueSearch) {
  const catalogueLinks = [...document.querySelectorAll('.catalogue-links a')];
  catalogueSearch.addEventListener('input', () => {
    const query = catalogueSearch.value.trim().toLowerCase();
    catalogueLinks.forEach((link) => {
      link.hidden = Boolean(query) && !link.textContent.toLowerCase().includes(query);
    });
  });
}

const materialTrack = document.querySelector('[data-material-track]');
if (materialTrack && !reduceMotion) {
  const prepareTrack = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    prepareTrack.disconnect();
    [...materialTrack.children].forEach((card) => {
    const duplicate = card.cloneNode(true);
    duplicate.setAttribute('aria-hidden', 'true');
    duplicate.tabIndex = -1;
    materialTrack.appendChild(duplicate);
    });
    materialTrack.classList.add("track-ready");
  }, {rootMargin:"350px"});
  prepareTrack.observe(materialTrack.parentElement);
}

const enquiryForm = document.querySelector('[data-enquiry-form]');
if (enquiryForm) {
  enquiryForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(enquiryForm);
    const name = data.get('name');
    const material = data.get('material');
    const note = data.get('note');
    const subject = `ARK enquiry · ${material}`;
    const body = `Name: ${name}\nMaterial: ${material}\n\nProject note:\n${note}`;
    window.location.href = `mailto:arknack.info@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
}
