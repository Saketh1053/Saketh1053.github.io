(function () {
  const dog = document.getElementById('dogSprite');
  if (!dog) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const homeSlot = document.getElementById('dogSlotHome');
  const aboutSlot = document.getElementById('dogSlotAbout');
  const heroContent = document.querySelector('.hero-inner');
  const aboutContent = document.querySelector('.about-body');
  const about = document.getElementById('about');
  const nav = document.querySelector('#navbar .nav-inner');

  // Rows and columns correspond to the 6 × 6 sprite sheet.
  const ANIM = {
    walk: { row: 0, fps: 10 },
    idle: { row: 1, fps: 3 },
    jump: { row: 2, fps: 10 },
    playbow: { row: 3, fps: 8 },
    pawwave: { row: 4, fps: 8 },
    rollover: { row: 5, fps: 8 },
  };
  const TRICKS = ['jump', 'playbow', 'pawwave', 'rollover'];
  const FRAMES = 6;
  const CLEARANCE = 8;
  let route;
  let state = 'idle';
  let frame = 0;
  let frameElapsed = 0;
  let facing = -1;
  let centerX = 0;
  let lastScroll = window.scrollY;
  let scrollIdleTimer;
  let animation;

  function setState(next) {
    state = next;
    frame = 0;
    frameElapsed = 0;
    paintFrame();
  }

  function paintFrame() {
    dog.style.backgroundPosition = `${frame / (FRAMES - 1) * 100}% ${ANIM[state].row * 20}%`;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function measureRoute() {
    if (motion.matches) return;
    const home = homeSlot.getBoundingClientRect();
    const destination = aboutSlot.getBoundingClientRect();
    const heroCopy = heroContent.getBoundingClientRect();
    const aboutCopy = aboutContent.getBoundingClientRect();
    const halfWidth = home.width / 2;
    const halfHeight = home.height / 2;
    const scroll = window.scrollY;
    const height = window.innerHeight;
    const width = document.documentElement.clientWidth;
    const bottomLimit = height - halfHeight - CLEARANCE;
    const topLimit = Math.min(bottomLimit, nav.getBoundingClientRect().bottom + halfHeight + CLEARANCE);
    const homeX = home.left + halfWidth;
    const homeY = clamp(home.top + scroll + halfHeight, topLimit, bottomLimit);
    const aboutX = destination.left + halfWidth;
    const sameRail = Math.min(home.left, destination.left) >= Math.max(heroCopy.right, aboutCopy.right);
    const aboutY = sameRail
      ? clamp(height * 0.47, topLimit, bottomLimit)
      : clamp(height * 0.4, topLimit, homeY);

    // A shared rail allows movement immediately. Crossing columns needs the gap between sections.
    const walkStart = sameRail ? 0 : Math.max(0, heroCopy.bottom + scroll + halfHeight + CLEARANCE - homeY);
    const walkEnd = sameRail
      ? height * 0.9
      : Math.max(walkStart + 1, aboutCopy.top + scroll - halfHeight - CLEARANCE - aboutY);
    const exitStart = Math.max(walkEnd, about.getBoundingClientRect().bottom + scroll - height);
    const exitX = aboutX < width / 2 ? -halfWidth - CLEARANCE : width + halfWidth + CLEARANCE;
    route = { homeX, homeY, aboutX, aboutY, walkStart, walkEnd, exitStart, exitX, halfWidth, halfHeight, height };
    place(false);
  }

  function place(scrolling) {
    const { homeX, homeY, aboutX, aboutY, walkStart, walkEnd, exitStart, exitX, halfWidth, halfHeight, height } = route;
    const scroll = window.scrollY;
    const walk = clamp((scroll - walkStart) / (walkEnd - walkStart), 0, 1);
    const exit = clamp((scroll - exitStart) / (height * 0.4), 0, 1);
    const dx = exit > 0 ? exitX - aboutX : aboutX - homeX;
    if (scrolling && dx && scroll !== lastScroll && (walk > 0 && walk < 1 || exit > 0 && exit < 1)) {
      facing = Math.sign(dx * (scroll - lastScroll));
    }
    lastScroll = scroll;

    centerX = homeX + (aboutX - homeX) * walk + (exitX - aboutX) * exit;
    const y = homeY + (aboutY - homeY) * walk;
    dog.style.transform = `translate(${centerX - halfWidth}px, ${y - halfHeight}px) scaleX(${facing})`;
    dog.style.opacity = String(1 - exit);
    dog.classList.toggle('is-exiting', exit > 0);
    dog.hidden = exit >= 1;

    if (TRICKS.includes(state)) return;
    const walking = scrolling && (walk > 0 && walk < 1 || exit > 0 && exit < 1);
    const next = walking ? 'walk' : 'idle';
    if (state !== next) setState(next);
  }

  window.addEventListener('scroll', () => {
    if (motion.matches) return;
    place(true);
    clearTimeout(scrollIdleTimer);
    if (state === 'walk') {
      scrollIdleTimer = setTimeout(() => {
        if (state === 'walk') setState('idle');
      }, 150);
    }
  }, { passive: true });

  document.addEventListener('pointermove', (event) => {
    if (motion.matches || dog.hidden || dog.classList.contains('is-exiting') || state !== 'idle') return;
    const direction = event.clientX > centerX ? 1 : -1;
    if (facing !== direction) {
      facing = direction;
      place(false);
    }
  });

  dog.addEventListener('click', () => {
    setState(TRICKS[Math.floor(Math.random() * TRICKS.length)]);
  });

  let lastTime = 0;
  function tick(now) {
    const elapsed = Math.min(now - lastTime, 50);
    lastTime = now;
    if (!dog.hidden) {
      frameElapsed += elapsed;
      const duration = 1000 / ANIM[state].fps;
      if (frameElapsed >= duration) {
        frameElapsed -= duration;
        frame += 1;
        if (frame === FRAMES && TRICKS.includes(state)) {
          setState('idle');
        } else {
          frame %= FRAMES;
          paintFrame();
        }
      }
    }
    animation = requestAnimationFrame(tick);
  }

  function applyMotionPreference() {
    clearTimeout(scrollIdleTimer);
    cancelAnimationFrame(animation);
    setState('idle');
    dog.classList.toggle('is-following', !motion.matches);
    dog.disabled = motion.matches;
    if (motion.matches) {
      dog.hidden = false;
      dog.classList.remove('is-exiting');
      dog.style.transform = '';
      dog.style.opacity = '';
      return;
    }
    measureRoute();
    lastTime = performance.now();
    animation = requestAnimationFrame(tick);
  }

  const observer = new ResizeObserver(measureRoute);
  for (const element of [homeSlot, aboutSlot, heroContent, aboutContent, about, nav]) {
    observer.observe(element);
  }
  window.addEventListener('resize', measureRoute);
  motion.addEventListener('change', applyMotionPreference);
  applyMotionPreference();
})();
