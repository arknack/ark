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
let activeCladding = 'toran';
let syncCladdingUI = null;

const getHeroPanMetrics = () => {
  if (!panoramicHero || !heroFrame) return { scrollTravel: 0, maxPan: 1, progress: 0 };
  const rect = panoramicHero.getBoundingClientRect();
  const scrollDistance = Math.max(1, rect.height - window.innerHeight);
  const scrollTravel = Math.min(1, Math.max(0, -rect.top / scrollDistance));
  const renderedWidth = heroFrame.clientHeight * 1.06 * (2696 / 768);
  const maxPan = Math.max(1, renderedWidth - heroFrame.clientWidth);
  const progress = Math.min(1, Math.max(0, scrollTravel + panoramaDrag));
  return { rect, scrollTravel, maxPan, progress };
};

const updateHero3D = () => {
  if (!panoramicHero || !heroFrame) return;
  const { rect, maxPan, progress } = getHeroPanMetrics();
  if (rect.bottom < 0 || rect.top > window.innerHeight) return;
  const xOffset = reduceMotion ? 0 : -(progress * maxPan);
  const yOffset = reduceMotion ? 0 : pointerY * -14;
  heroFrame.style.setProperty('--panorama-x', `${xOffset.toFixed(2)}px`);
  heroFrame.style.setProperty('--panorama-y', `${yOffset.toFixed(2)}px`);
  const nextCladding = progress >= 0.5 ? 'code2' : 'toran';
  if (nextCladding !== activeCladding) {
    activeCladding = nextCladding;
    if (syncCladdingUI) syncCladdingUI(activeCladding);
  }
};

const updateShowcase3D = () => {
  if (!showcaseFrame || reduceMotion) return;
  if (window.innerWidth <= 760) {
    showcaseFrame.style.transform = '';
    return;
  }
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

if (!reduceMotion && heroFrame) {
  heroFrame.addEventListener('pointermove', (event) => {
    const { height, top } = event.currentTarget.getBoundingClientRect();
    if (window.matchMedia('(pointer:fine)').matches) {
      pointerY = (event.clientY - top) / height - .5;
    }
    if (panoramaDragging) {
      const { scrollTravel, maxPan } = getHeroPanMetrics();
      const rawDrag = panoramaStartDrag - (event.clientX - panoramaStartX) / maxPan;
      panoramaDrag = Math.min(1 - scrollTravel, Math.max(-scrollTravel, rawDrag));
    }
    scheduleUpdate();
  });
  heroFrame.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') return;
    panoramaDragging = true;
    panoramaStartX = event.clientX;
    panoramaStartDrag = panoramaDrag;
    heroFrame.setPointerCapture(event.pointerId);
    heroFrame.classList.add('is-dragging');
  });
  heroFrame.addEventListener('pointerup', (event) => {
    if (!panoramaDragging) return;
    panoramaDragging = false;
    heroFrame.releasePointerCapture(event.pointerId);
    heroFrame.classList.remove('is-dragging');
  });
  heroFrame.addEventListener('pointerleave', () => { pointerY = 0; scheduleUpdate(); });
}

const catalogueSearch = document.querySelector('[data-catalogue-search]');
if (catalogueSearch) {
  const catalogueGroups = [...document.querySelectorAll('.catalogue-group')];
  const catalogueStacks = [...document.querySelectorAll('.catalogue-col-stack')];
  const catalogueEmpty = document.querySelector('[data-catalogue-empty]');
  const catalogueQuery = document.querySelector('[data-catalogue-query]');
  const catalogueClears = [...document.querySelectorAll('[data-catalogue-clear]')];
  const catPills = [...document.querySelectorAll('[data-cat-filter]')];
  const cadCard = document.querySelector('[data-cad-card]');
  let activeDiscipline = 'all';

  // Stamp specimen binder codes ARK-01..ARK-37 onto each library row
  [...document.querySelectorAll('.catalogue-links a')].forEach((link, idx) => {
    const arrow = link.querySelector('b');
    const labelText = link.textContent.replace('↗', '').trim();
    const code = `ARK-${String(idx + 1).padStart(2, '0')}`;
    link.innerHTML = `<span><em class="cat-code" style="font-style:normal">${code}</em>${labelText}</span>`;
    if (arrow) link.appendChild(arrow);
  });

  const filterCatalogue = () => {
    const rawQuery = catalogueSearch.value.trim();
    const query = rawQuery.toLowerCase();
    let totalVisible = 0;
    catalogueGroups.forEach((group) => {
      const groupCat = group.getAttribute('data-cat-group') || 'all';
      const disciplineMatch = activeDiscipline === 'all' || groupCat === activeDiscipline;
      const links = [...group.querySelectorAll('.catalogue-links a')];
      let groupVisible = 0;
      links.forEach((link) => {
        const match = disciplineMatch && (!query || link.textContent.toLowerCase().includes(query));
        link.hidden = !match;
        if (match) groupVisible += 1;
      });
      group.hidden = !disciplineMatch || (Boolean(query) && groupVisible === 0);
      totalVisible += groupVisible;
    });
    catalogueStacks.forEach((stack) => {
      const anyGroupOpen = [...stack.querySelectorAll('.catalogue-group')].some((g) => !g.hidden);
      stack.hidden = !anyGroupOpen;
    });
    if (cadCard) {
      const cadText = `${cadCard.getAttribute('data-cad-keywords') || ''} ${cadCard.textContent}`.toLowerCase();
      const cadMatch = Boolean(query) && cadText.includes(query);
      cadCard.classList.toggle('is-highlighted', cadMatch);
      if (cadMatch) totalVisible += 1;
    }
    if (catalogueQuery) catalogueQuery.textContent = rawQuery;
    if (catalogueEmpty) catalogueEmpty.hidden = !query || totalVisible > 0;
    catalogueClears.forEach((btn) => {
      if (btn.classList.contains('catalogue-clear')) btn.hidden = !rawQuery;
    });
  };
  catalogueSearch.addEventListener('input', filterCatalogue);
  catPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      activeDiscipline = pill.getAttribute('data-cat-filter') || 'all';
      catPills.forEach((p) => p.classList.toggle('is-active', p === pill));
      filterCatalogue();
    });
  });
  catalogueClears.forEach((btn) => {
    btn.addEventListener('click', () => {
      catalogueSearch.value = '';
      activeDiscipline = 'all';
      catPills.forEach((p) => p.classList.toggle('is-active', p.getAttribute('data-cat-filter') === 'all'));
      filterCatalogue();
      catalogueSearch.focus();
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

  const waBtn = enquiryForm.querySelector('[data-form-whatsapp]');
  if (waBtn) {
    waBtn.addEventListener('click', () => {
      const data = new FormData(enquiryForm);
      const name = String(data.get('name') || '').trim();
      const material = String(data.get('material') || 'General enquiry');
      const note = String(data.get('note') || '').trim();
      const lines = [
        `Hi ARK Edappally, I'd like to enquire about *${material}*.`,
        name ? `Name: ${name}` : null,
        note ? `Project note: ${note}` : null
      ].filter(Boolean).join('\n');
      window.open(`https://wa.me/918714410444?text=${encodeURIComponent(lines)}`, '_blank', 'noopener,noreferrer');
    });
  }
}

// Interactive Explore by Space pairing lookbook
const SPACES_DATA = {
  media: {
    image: 'assets/space-media-wall.jpg',
    plainImage: 'assets/space-media-wall-plain.jpg?v=20261206g',
    alt: 'Charcoal fluted media wall with brass profiles in a living lounge',
    badge: 'Interior Dry · Acoustic & Metallic',
    caption: 'Charcoal Fluted Media Wall',
    heading: 'Vertical rhythm with warm brass dividers.',
    desc: 'Deep matte charcoal louvers absorb visual glare behind a screen while brushed metallic profiles break wide spans into crisp architectural bays.',
    linkHref: '#resources',
    linkLabel: 'Browse panel catalogues',
    recipe: [
      { id: 'recipe-charcoal-panels', name: 'Charcoal Louvers', category: 'Fluted Panel', image: 'assets/space-media-wall.jpg' },
      { id: 'recipe-brass-profiles', name: 'Brushed Brass Profiles', category: 'Metallic Trim', image: 'assets/space-media-wall.jpg' },
      { id: 'lime-wash', name: 'Contexture Lime Wash', category: 'Adjacent Wall Tone', image: 'assets/contexture-limewash-lounge.webp' }
    ]
  },
  bedroom: {
    image: 'assets/space-furrow-bedroom.jpg',
    plainImage: 'assets/space-furrow-bedroom-plain.jpg?v=20261207d',
    alt: 'Master bedroom headboard wall clad in Hey Concrete Furrow vertical ribbed panels',
    badge: 'Catalogue ARK-01 · Hey Concrete Walls',
    caption: 'Furrow Ribbed Concrete Headboard Wall',
    heading: 'Quiet mineral shadow behind a headboard.',
    desc: 'Linear concrete ribs transform a flat white bedroom wall into a calm architectural backdrop with natural acoustic mass and soft shadow depth.',
    linkHref: 'products/hey-concrete.html#furrow',
    linkLabel: 'Explore Hey Concrete Furrow',
    recipe: [
      { id: 'recipe-furrow', name: 'Furrow · Hey Concrete', category: 'ARK-01 Concrete Panels', image: 'assets/space-furrow-bedroom.jpg' },
      { id: 'recipe-lime-sidewall', name: 'Contexture Mineral Coat', category: 'Side Wall Pairing', image: 'assets/contexture-limewash-lounge.webp' }
    ]
  },
  foyer: {
    image: 'assets/space-paired-foyer.jpg',
    plainImage: 'assets/space-paired-foyer-plain.jpg?v=20261207d',
    alt: 'Sunlit arrival foyer console backed by ARK Paired Series fluted walnut and arch panels',
    badge: 'Catalogue ARK-08 · Handcrafted Paired Series',
    caption: 'Paired Series · Fluted Timber & Arch Bays',
    heading: 'Pre-composed arches without PVC or plastic.',
    desc: 'From ARK’s Handcrafted Paired Series catalogue—fluted walnut ribs frame soft matte arch bays to turn an empty foyer wall into an instant focal piece.',
    linkHref: 'https://drive.google.com/drive/folders/14iPbym3v17-r-7nULW05bXZMMPUM4GUT',
    linkLabel: 'Open Premium & Paired catalogue',
    recipe: [
      { id: 'recipe-paired-arch', name: 'ARK Paired Series Panels', category: 'ARK-08 Premium Panels', image: 'assets/space-paired-foyer.jpg' },
      { id: 'recipe-handcrafted-louvers', name: 'Handcrafted Fluted Louvers', category: 'Timber Rib Frame', image: 'assets/space-paired-foyer.jpg' }
    ]
  },
  prayer: {
    image: 'assets/space-cork-prayer.jpg',
    plainImage: 'assets/space-cork-prayer-plain.jpg?v=20261207d',
    alt: 'Traditional teak prayer space illuminated against a patterned cork laminate wall',
    badge: 'Catalogue ARK-11 · Natural Cork Sheets',
    caption: 'Patterned Cork Pooja & Prayer Niche',
    heading: 'Warmth, craft, and glowing organic grain.',
    desc: 'Natural patterned cork sheets replace a bare white niche wall with intricate artisanal motif and warm cove-lit depth behind carved timber shrines.',
    linkHref: 'products/cork-laminates.html',
    linkLabel: 'Explore Cork Laminates',
    recipe: [
      { id: 'recipe-cork-sheet', name: 'Patterned Cork Laminate', category: 'ARK-11 Cork Sheets', image: 'assets/space-cork-prayer.jpg' },
      { id: 'recipe-cove-profile', name: 'Concealed Perimeter Cove Profile', category: 'ARK-24 Profiles', image: 'assets/space-cork-prayer.jpg' }
    ]
  },
  courtyard: {
    image: 'assets/space-stone-courtyard.jpg',
    plainImage: 'assets/space-stone-courtyard-plain.jpg?v=20261207d',
    alt: 'Kerala residence entry courtyard with twin columns clad in natural split stone veneer',
    badge: 'Catalogue ARK-17 · Flexible Stone Veneer',
    caption: 'Natural Split Stone Courtyard Pillars',
    heading: 'Real quarried stone over standard masonry.',
    desc: 'Flexible natural stone veneer sheets wrap plain plastered portico columns in authentic split-stone veining—monsoon-ready without heavy stone blocks.',
    linkHref: 'products/stone-veneer.html',
    linkLabel: 'Explore Stone Veneer',
    recipe: [
      { id: 'recipe-stone-veneer', name: 'Flexible Natural Stone Veneer', category: 'ARK-17 Stone Veneer', image: 'assets/space-stone-courtyard.jpg' },
      { id: 'recipe-exterior-sealer', name: 'Matte Monsoon Stone Sealer', category: 'Exterior Protection', image: 'assets/stone-veneer-portico.jpeg' }
    ]
  },
  facade: {
    image: 'assets/space-hpl-facade.jpg',
    plainImage: 'assets/space-hpl-facade-plain.jpg?v=20261206g',
    alt: 'Contemporary exterior facade with vertical wood-tone HPL fins and stone base',
    badge: 'Exterior · Monsoon & UV Ready',
    caption: 'HPL Architectural Fins & Facade',
    heading: 'Monsoon-tested warmth for elevations.',
    desc: 'High-pressure exterior laminates bring timber warmth to double-height porticos without warping or fading under Kochi sun and rain.',
    linkHref: 'products/stone-veneer.html',
    linkLabel: 'Explore Stone Veneer',
    recipe: [
      { id: 'recipe-hpl-cladding', name: 'HPL Exterior Cladding', category: 'Weatherproof Fin', image: 'assets/space-hpl-facade.jpg' },
      { id: 'stone-veneer', name: 'Natural Stone Veneer', category: 'Portico Cladding', image: 'assets/stone-veneer-portico.jpeg' },
      { id: 'hey-concrete-code', name: 'Code · Hey Concrete', category: 'Exterior Relief', image: 'assets/code-exterior-panel-800.webp' }
    ]
  },
  hearth: {
    image: 'assets/space-pu-stone.jpg',
    plainImage: 'assets/space-pu-stone-plain.jpg?v=20261206g',
    alt: 'Stacked dark PU stone cladding on a double-height fireplace wall',
    badge: 'Interior & Semi-Outdoor · Lightweight Relief',
    caption: 'Stacked PU Stone Feature Wall',
    heading: 'Quarried stone depth at a fraction of the weight.',
    desc: 'Polyurethane stone panels deliver crisp split-face texture for double-height living walls and lobbies without heavy structural backing.',
    linkHref: '#resources',
    linkLabel: 'Open PU Panels folder',
    recipe: [
      { id: 'recipe-pu-panels', name: 'PU Stone Panels', category: 'Split-Face Relief', image: 'assets/space-pu-stone.jpg' },
      { id: 'recipe-charcoal-trim', name: 'Matte Black Profiles', category: 'Shadow Gap Trim', image: 'assets/space-pu-stone.jpg' }
    ]
  },
  alabaster: {
    image: 'assets/space-alabaster.jpg',
    plainImage: 'assets/space-alabaster-plain.jpg?v=20261206g',
    alt: 'Translucent backlit alabaster panels across a warm living room wall',
    badge: 'Feature Wall · Translucent Backlit',
    caption: 'Backlit Alabaster & Onyx Panels',
    heading: 'Soft diffused stone glow after dusk.',
    desc: 'Light-passing engineered stone sheets turn an evening feature wall, bar front, or foyer backdrop into a warm ambient luminaire.',
    linkHref: '#resources',
    linkLabel: 'Explore Light-Passing Panels',
    recipe: [
      { id: 'recipe-alabaster', name: 'Light-Passing Panels', category: 'Backlit Sheet', image: 'assets/space-alabaster.jpg' },
      { id: 'recipe-acrylic-diffuser', name: 'Translucent Acrylic Sheets', category: 'Light Diffuser', image: 'assets/space-alabaster.jpg' }
    ]
  },
  study: {
    image: 'assets/space-ss-inlay.jpg',
    plainImage: 'assets/space-ss-inlay-plain.jpg?v=20261206g',
    alt: 'Walnut laminate study wall with geometric stainless steel inlays',
    badge: 'Interior Custom · Bespoke Joinery',
    caption: 'Executive Study · SS Inlay & Laminates',
    heading: 'Precision metal geometry on rich veneer tones.',
    desc: 'Pair high-definition woodgrain laminates with flush stainless-steel inlay profiles and tactile cork panels for calm, bespoke studies.',
    linkHref: 'products/cork-laminates.html',
    linkLabel: 'Explore Cork Laminates',
    recipe: [
      { id: 'recipe-ss-panels', name: 'SS Inlay & Metallic Panels', category: 'Precision Trim', image: 'assets/space-ss-inlay.jpg' },
      { id: 'recipe-laminates', name: 'Architectural Laminates', category: 'Timber Tone', image: 'assets/space-ss-inlay.jpg' },
      { id: 'cork-laminates', name: 'Patterned Cork Laminates', category: 'Tactile Accent', image: 'assets/cork-laminate-home-office.jpeg' }
    ]
  },
  terrace: {
    image: 'assets/space-terrace-louvers.jpg',
    plainImage: 'assets/space-terrace-louvers-plain.jpg?v=20261206g',
    alt: 'Outdoor terrace dining space with WPC louvers and vertical garden',
    badge: 'Outdoor Wet · Terrace & Courtyard',
    caption: 'Terrace WPC Louvers & Vertical Garden',
    heading: 'Layered greenery framed by clean outdoor slats.',
    desc: 'Combine moisture-proof WPC louvers, artificial vertical garden modules, and ventilated breeze blocks for low-maintenance Kerala terraces.',
    linkHref: 'products/hey-concrete.html#toran',
    linkLabel: 'See Balcony Concrete Panels',
    recipe: [
      { id: 'recipe-wpc', name: 'Exterior WPC & Soffit', category: 'Outdoor Louvers', image: 'assets/space-terrace-louvers.jpg' },
      { id: 'recipe-vertical-garden', name: 'Vertical Garden', category: 'Landscape Wall', image: 'assets/space-terrace-louvers.jpg' },
      { id: 'hey-concrete-bb08', name: 'BB08 Breeze Blocks', category: 'Airflow Screen', image: 'assets/bb08-rooftop-breeze-block-800.webp' }
    ]
  }
};

const spaceTabs = [...document.querySelectorAll('[data-space-tab]')];
if (spaceTabs.length) {
  const spaceImage = document.querySelector('[data-space-image]');
  const spaceRawImage = document.querySelector('[data-space-raw-image]');
  const spaceBadge = document.querySelector('[data-space-badge]');
  const spaceCaption = document.querySelector('[data-space-caption]');
  const spaceHeading = document.querySelector('[data-space-heading]');
  const spaceDesc = document.querySelector('[data-space-desc]');
  const spaceRecipe = document.querySelector('[data-space-recipe]');
  const spaceLink = document.querySelector('[data-space-link]');

  const renderSpace = (key) => {
    const data = SPACES_DATA[key];
    if (!data) return;
    spaceTabs.forEach((tab) => {
      const active = tab.getAttribute('data-space-tab') === key;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    if (spaceImage) {
      spaceImage.src = data.image;
      spaceImage.alt = data.alt;
    }
    if (spaceRawImage) {
      spaceRawImage.src = data.plainImage || data.image;
    }
    if (spaceBadge) spaceBadge.textContent = data.badge;
    if (spaceCaption) spaceCaption.textContent = data.caption;
    if (spaceHeading) spaceHeading.textContent = data.heading;
    if (spaceDesc) spaceDesc.textContent = data.desc;
    if (spaceLink) {
      const external = data.linkHref.startsWith('http');
      spaceLink.href = data.linkHref;
      if (external) {
        spaceLink.setAttribute('target', '_blank');
        spaceLink.setAttribute('rel', 'noopener noreferrer');
      } else {
        spaceLink.removeAttribute('target');
        spaceLink.removeAttribute('rel');
      }
      spaceLink.innerHTML = `${data.linkLabel} <b>${external ? '↗' : '→'}</b>`;
    }
    if (spaceRecipe) {
      spaceRecipe.innerHTML = data.recipe.map((item) => `
        <div class="recipe-chip">
          <div>
            <small>${item.category}</small>
            <strong>${item.name}</strong>
          </div>
        </div>
      `).join('');
    }
  };

  spaceTabs.forEach((tab) => {
    tab.addEventListener('click', () => renderSpace(tab.getAttribute('data-space-tab')));
  });
  renderSpace('media');
}

// Interactive Light & Shadow relief study (curated indoor neutral relief walls)
const LIGHT_FINISHES = {
  toran: {
    id: 'hey-concrete-toran',
    name: 'Toran · Hey Concrete',
    image: 'assets/hc-toran-wall.jpg',
    pos: 'center 26%',
    alt: 'Toran double-height sculpted concrete arch wall under architectural light',
    label: 'Toran · Double-height recessed arch wall (300×900×25 mm)'
  },
  code2: {
    id: 'hey-concrete-code2',
    name: 'Code 2.0 · Hey Concrete',
    image: 'assets/hc-code2-wall.jpg',
    pos: 'center 32%',
    alt: 'Code 2.0 vertical fluted multi-tone concrete wall with warm point lights',
    label: 'Code 2.0 · Multi-tone vertical fluted wall'
  },
  drape: {
    id: 'hey-concrete-drape',
    name: 'Drape · Hey Concrete',
    image: 'assets/hc-drape-living.jpg',
    pos: 'center 38%',
    alt: 'Drape full-height fluted concrete wall in a neutral living lounge',
    label: 'Drape · Sculpted curtain-fold wall (355×2753×35 mm)'
  },
  legato: {
    id: 'hey-concrete-legato',
    name: 'Legato · Hey Concrete',
    image: 'assets/hc-legato-living.jpg',
    pos: 'center 42%',
    alt: 'Legato modular concrete arch and rib feature wall in a sunlit room',
    label: 'Legato · Modular arch & rib relief (300×300×30 mm)'
  },
  nverse: {
    id: 'hey-concrete-nverse',
    name: 'N\'Verse · Hey Concrete',
    image: 'assets/hc-nverse-living.jpg',
    pos: 'center 34%',
    alt: 'N\'Verse faceted geometric concrete feature wall catching directional light',
    label: 'N\'Verse · Angled geometric relief (300×450×20 mm)'
  },
  endless: {
    id: 'hey-concrete-endless',
    name: 'Endless · Hey Concrete',
    image: 'assets/illuminated-linear-wall-800.webp',
    pos: 'center center',
    alt: 'Endless Hey Concrete sculpted wall panel under directional light',
    label: 'Endless · Continuous linear ribbon relief'
  },
  furrow: {
    id: 'hey-concrete-furrow',
    name: 'Furrow · Hey Concrete',
    image: 'assets/furrow-bedroom-panel-800.webp',
    pos: 'center center',
    alt: 'Furrow ribbed concrete wall panel washed by ceiling cove light',
    label: 'Furrow · Vertical fluted calm'
  }
};

const LIGHT_MOOD_NOTES = {
  daylight: 'Crisp neutral daylight reveals subtle joint alignment and matte mineral texture.',
  warm: '3000K grazing light warms concrete undertones and softens recessed curves.',
  raking: 'Low-angle dusk light amplifies shadow depth across every rib and arch.'
};

const finishPills = [...document.querySelectorAll('[data-light-finish]')];
const moodPills = [...document.querySelectorAll('[data-light-mood]')];
if (finishPills.length && moodPills.length) {
  let activeFinish = 'toran';
  let activeMood = 'daylight';
  const lightStage = document.querySelector('.light-stage');
  const lightImage = document.querySelector('[data-light-image]');
  const lightLabel = document.querySelector('[data-light-label]');
  const lightNote = document.querySelector('[data-light-note]');

  const updateLightStudy = () => {
    const finish = LIGHT_FINISHES[activeFinish];
    if (!finish) return;
    finishPills.forEach((btn) => btn.classList.toggle('is-active', btn.getAttribute('data-light-finish') === activeFinish));
    moodPills.forEach((btn) => btn.classList.toggle('is-active', btn.getAttribute('data-light-mood') === activeMood));
    if (lightStage) lightStage.setAttribute('data-light-mode', activeMood);
    if (lightImage) {
      lightImage.src = finish.image;
      lightImage.alt = finish.alt;
      lightImage.style.objectPosition = finish.pos || 'center center';
    }
    if (lightLabel) lightLabel.textContent = finish.label;
    if (lightNote) lightNote.textContent = LIGHT_MOOD_NOTES[activeMood];
  };

  finishPills.forEach((btn) => btn.addEventListener('click', () => {
    activeFinish = btn.getAttribute('data-light-finish');
    updateLightStudy();
  }));
  moodPills.forEach((btn) => btn.addEventListener('click', () => {
    activeMood = btn.getAttribute('data-light-mood');
    if (lightStage) lightStage.classList.remove('is-custom-sun');
    const sunSlider = document.querySelector('[data-sun-slider]');
    const sunTime = document.querySelector('[data-sun-time]');
    if (sunSlider) {
      const presetVal = activeMood === 'daylight' ? 22 : activeMood === 'raking' ? 68 : 92;
      sunSlider.value = String(presetVal);
    }
    if (sunTime) {
      sunTime.textContent = activeMood === 'daylight' ? '10:30 AM · Crisp Daylight' : activeMood === 'raking' ? '05:30 PM · Raking Dusk' : '09:00 PM · Warm Cove 3000K';
    }
    updateLightStudy();
  }));

  const sunSlider = document.querySelector('[data-sun-slider]');
  const sunTime = document.querySelector('[data-sun-time]');
  if (sunSlider && lightStage) {
    sunSlider.addEventListener('input', () => {
      const v = Number(sunSlider.value);
      lightStage.classList.add('is-custom-sun');
      const sunX = 12 + (v * 0.76);
      const sunY = 14 + Math.sin((v / 100) * Math.PI) * 32;
      const warmth = (v / 100) * 0.24;
      const contrast = 1.0 + (v / 100) * 0.28;
      const bright = 1.05 - (v / 100) * 0.2;
      lightStage.style.setProperty('--sun-x', `${sunX.toFixed(1)}%`);
      lightStage.style.setProperty('--sun-y', `${sunY.toFixed(1)}%`);
      lightStage.style.setProperty('--sun-warmth', warmth.toFixed(2));
      lightStage.style.setProperty('--sun-contrast', contrast.toFixed(2));
      lightStage.style.setProperty('--sun-bright', bright.toFixed(2));

      let phase = '07:30 AM · Cool Morning';
      if (v >= 20 && v < 48) { phase = '12:00 PM · High Zenith'; activeMood = 'daylight'; }
      else if (v >= 48 && v < 78) { phase = '05:30 PM · Golden Grazing'; activeMood = 'raking'; }
      else if (v >= 78) { phase = '09:00 PM · Cove 3000K Wash'; activeMood = 'warm'; }
      else { activeMood = 'daylight'; }

      if (sunTime) sunTime.textContent = phase;
      if (lightNote) lightNote.textContent = LIGHT_MOOD_NOTES[activeMood];
      moodPills.forEach((btn) => btn.classList.toggle('is-active', btn.getAttribute('data-light-mood') === activeMood));
    });
  }
}

// Hero Day-to-Night Sun/Moon Timeline Controller
const heroTimebar = document.querySelector('[data-hero-timebar]');
const heroTimeline = document.querySelector('[data-hero-timeline]');
const heroClock = document.querySelector('[data-hero-clock]');
const heroPhase = document.querySelector('[data-hero-phase]');
const timePresetBtns = [...document.querySelectorAll('[data-time-preset]')];
const claddingBtns = [...document.querySelectorAll('[data-hero-cladding-btn]')];

if (heroTimebar && heroTimeline && heroFrame) {
  let animFrameId = null;
  let panAnimId = null;

  // Preload day & night avenue layers right after initial sunset paint
  window.setTimeout(() => {
    const suffix = window.innerWidth <= 760 ? '-1600' : '';
    ['day', 'night'].forEach((phase) => {
      const img = new Image();
      img.src = `assets/avenue-${phase}${suffix}.jpg`;
    });
  }, 150);

  const formatClock = (val) => {
    // Map 0..100 -> 6:30 AM (390 mins) to 10:30 PM (1350 mins)
    const totalMins = Math.round(390 + (val / 100) * 960);
    const hrs24 = Math.floor(totalMins / 60) % 24;
    const mins = Math.floor((totalMins % 60) / 15) * 15;
    const period = hrs24 >= 12 ? 'PM' : 'AM';
    const hrs12 = hrs24 % 12 || 12;
    return `${String(hrs12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${period}`;
  };

  const applyHeroTime = (rawVal) => {
    const v = Math.max(0, Math.min(100, Number(rawVal)));
    let sunsetAlpha = 0;
    let nightAlpha = 0;

    if (v <= 52) {
      sunsetAlpha = 0;
      nightAlpha = 0;
    } else if (v <= 74) {
      sunsetAlpha = (v - 52) / 22;
      nightAlpha = 0;
    } else {
      sunsetAlpha = Math.max(0, 1 - ((v - 74) / 26) * 0.92);
      nightAlpha = (v - 74) / 26;
    }

    const scrimBoost = Math.max(0, 1 - v / 58);
    heroFrame.style.setProperty('--sunset-alpha', sunsetAlpha.toFixed(3));
    heroFrame.style.setProperty('--night-alpha', nightAlpha.toFixed(3));
    heroFrame.style.setProperty('--scrim-boost', scrimBoost.toFixed(3));

    if (heroClock) heroClock.textContent = formatClock(v);
    if (heroPhase) {
      const nightLabel = activeCladding === 'code2' ? 'Night · Code 2.0 slot LEDs on' : 'Night · Toran arch LEDs on';
      if (v <= 52) heroPhase.textContent = 'Daylight · Natural shadows';
      else if (v <= 75) heroPhase.textContent = 'Golden hour · Lights warming';
      else heroPhase.textContent = nightLabel;
    }

    const isNightMode = v > 64;
    timePresetBtns.forEach((btn) => {
      const target = btn.getAttribute('data-time-preset');
      btn.classList.toggle('is-active', target === (isNightMode ? 'night' : 'day'));
    });
  };

  const animateTimelineTo = (targetVal) => {
    if (animFrameId) cancelAnimationFrame(animFrameId);
    const startVal = Number(heroTimeline.value);
    const delta = targetVal - startVal;
    if (Math.abs(delta) < 0.5 || reduceMotion) {
      heroTimeline.value = String(targetVal);
      applyHeroTime(targetVal);
      return;
    }
    const duration = 560;
    const startTime = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = startVal + delta * eased;
      heroTimeline.value = current.toFixed(1);
      applyHeroTime(current);
      if (t < 1) animFrameId = requestAnimationFrame(step);
    };
    animFrameId = requestAnimationFrame(step);
  };

  heroTimeline.addEventListener('input', () => {
    if (animFrameId) cancelAnimationFrame(animFrameId);
    applyHeroTime(heroTimeline.value);
  });

  timePresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-time-preset');
      animateTimelineTo(mode === 'day' ? 24 : 94);
    });
  });

  syncCladdingUI = (mode) => {
    heroFrame.setAttribute('data-hero-cladding', mode);
    claddingBtns.forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-hero-cladding-btn') === mode));
    applyHeroTime(heroTimeline.value);

    const tImg = document.querySelector('[data-totem-img]');
    const tCode = document.querySelector('[data-totem-code]');
    const tTitle = document.querySelector('[data-totem-title]');
    if (mode === 'code2') {
      if (tImg) { tImg.src = 'assets/hc-code2-wall.jpg'; tImg.alt = 'Code 2.0 Hey Concrete surface specimen'; }
      if (tCode) tCode.textContent = 'FAÇADE · RECESSED SLOT';
      if (tTitle) tTitle.textContent = 'Code 2.0 · Hey Concrete';
    } else {
      if (tImg) { tImg.src = 'assets/hc-toran-wall.jpg'; tImg.alt = 'Toran Hey Concrete surface specimen'; }
      if (tCode) tCode.textContent = 'FAÇADE · RECESSED ARCH';
      if (tTitle) tTitle.textContent = 'Toran · Hey Concrete';
    }
  };

  const animatePanoramaTo = (targetProgress) => {
    if (panAnimId) cancelAnimationFrame(panAnimId);
    const { scrollTravel } = getHeroPanMetrics();
    const targetDrag = targetProgress - scrollTravel;
    const startDrag = panoramaDrag;
    const delta = targetDrag - startDrag;
    if (Math.abs(delta) < 0.005 || reduceMotion) {
      panoramaDrag = targetDrag;
      updateHero3D();
      return;
    }
    const duration = 640;
    const startTime = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      panoramaDrag = startDrag + delta * eased;
      updateHero3D();
      if (t < 1) panAnimId = requestAnimationFrame(step);
    };
    panAnimId = requestAnimationFrame(step);
  };

  claddingBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetMode = btn.getAttribute('data-hero-cladding-btn') || 'toran';
      activeCladding = targetMode;
      syncCladdingUI(targetMode);
      animatePanoramaTo(targetMode === 'code2' ? 1 : 0);
    });
  });

  ['pointerdown', 'pointermove'].forEach((evt) => {
    heroTimebar.addEventListener(evt, (e) => e.stopPropagation());
  });

  applyHeroTime(heroTimeline.value);
}

// Atelier Creative Interactions: Hero Torchlight + Specimen Totem + Ribbon + Arch Portal + Wall Slider
const heroTotemImg = document.querySelector('[data-totem-img]');
const heroTotemCode = document.querySelector('[data-totem-code]');
const heroTotemTitle = document.querySelector('[data-totem-title]');
document.querySelectorAll('[data-hero-specimen]').forEach((swatch) => {
  const activate = () => {
    if (heroTotemImg) heroTotemImg.src = swatch.getAttribute('data-specimen-img');
    if (heroTotemCode) heroTotemCode.textContent = swatch.getAttribute('data-specimen-code');
    if (heroTotemTitle) heroTotemTitle.textContent = swatch.getAttribute('data-specimen-title');
  };
  swatch.addEventListener('pointerenter', activate);
  swatch.addEventListener('focus', activate);
});

if (panoramicHero && heroFrame && window.matchMedia('(pointer:fine)').matches) {
  panoramicHero.addEventListener('pointermove', (event) => {
    const rect = heroFrame.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    heroFrame.style.setProperty('--spot-x', `${x.toFixed(1)}%`);
    heroFrame.style.setProperty('--spot-y', `${y.toFixed(1)}%`);
  });
}

const ribbonTrack = document.querySelector('[data-ribbon-track]');
if (ribbonTrack) {
  ribbonTrack.innerHTML += ribbonTrack.innerHTML;
}

const portalImg = document.querySelector('[data-portal-img]');
const portalCode = document.querySelector('[data-portal-code]');
const portalName = document.querySelector('[data-portal-name]');
const ledgerItems = [...document.querySelectorAll('[data-ledger-item]')];
ledgerItems.forEach((card) => {
  const preview = () => {
    ledgerItems.forEach((c) => c.classList.toggle('is-active', c === card));
    if (portalImg) {
      portalImg.src = card.getAttribute('data-portal-src');
      portalImg.alt = card.getAttribute('data-portal-label');
    }
    if (portalCode) portalCode.textContent = card.getAttribute('data-portal-tag');
    if (portalName) portalName.textContent = card.getAttribute('data-portal-label');
  };
  card.addEventListener('pointerenter', preview);
  card.addEventListener('focus', preview);
});

const wallTransformer = document.querySelector('[data-wall-transformer]');
const wallRange = document.querySelector('[data-wall-range]');
if (wallTransformer && wallRange) {
  const syncWall = () => {
    wallTransformer.style.setProperty('--wipe', `${wallRange.value}%`);
  };
  wallRange.value = '38';
  syncWall();
  wallRange.addEventListener('input', syncWall);
}

// Gentle scroll-settle reveal across editorial sections
if (!reduceMotion && 'IntersectionObserver' in window) {
  const revealTargets = document.querySelectorAll('.product-intro, .product-card, .popular-picks-head, .spaces-head, .spaces-stage, .light-study-copy, .light-stage, .stone-project-intro, .stone-project-gallery figure, .cork-project-copy, .cork-project-gallery figure, .contexture-copy, .contexture-gallery figure, .trade-head, .trade-card, .catalogue-hero, .catalogue-feature');
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-revealed');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });

  revealTargets.forEach((el) => {
    el.classList.add('ark-reveal');
    revealObserver.observe(el);
  });
}
