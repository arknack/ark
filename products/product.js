(() => {
  const frames = [...document.querySelectorAll('.inspect-frame')];
  if (!frames.length) return;

  const lightbox = document.createElement('dialog');
  lightbox.className = 'ark-lightbox';
  lightbox.innerHTML = `
    <button type="button" class="ark-lightbox-close" aria-label="Close image preview">×</button>
    <img src="" alt="" />
    <p class="ark-lightbox-caption"></p>
  `;
  document.body.appendChild(lightbox);

  const lbImg = lightbox.querySelector('img');
  const lbCaption = lightbox.querySelector('.ark-lightbox-caption');
  const lbClose = lightbox.querySelector('.ark-lightbox-close');

  const closeLightbox = () => {
    if (lightbox.open) lightbox.close();
  };

  lbClose.addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', (event) => {
    if (event.target === lightbox) closeLightbox();
  });

  const isFinePointer = window.matchMedia('(pointer: fine)').matches;

  frames.forEach((frame) => {
    const img = frame.querySelector('img');
    if (!img) return;

    if (isFinePointer) {
      frame.addEventListener('pointermove', (event) => {
        const rect = frame.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width) * 100;
        const y = ((event.clientY - rect.top) / rect.height) * 100;
        frame.style.setProperty('--zx', `${x.toFixed(1)}%`);
        frame.style.setProperty('--zy', `${y.toFixed(1)}%`);
      });
    }

    frame.addEventListener('click', () => {
      lbImg.src = img.currentSrc || img.src;
      lbImg.alt = img.alt;
      lbCaption.textContent = img.alt || '';
      lightbox.showModal();
    });
  });
})();
