(function () {
  const dog = document.getElementById('dogSprite');
  if (!dog) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const homeSlot = document.getElementById('dogSlotHome');
  const heroContent = document.querySelector('.hero-inner');
  const aboutContent = document.querySelector('.about-body');
  const about = document.getElementById('about');
  const nav = document.querySelector('#navbar .nav-inner');

  // Rows and columns correspond to the 6 × 6 sprite sheet.
  const ANIM = {
    walk: { row: 0, fps: 7 },
    idle: { row: 1 },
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
  let walkDistance = 0;
  let previousScroll = window.scrollY;
  let lastScrollTime = 0;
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
    const copyEdge = Math.max(heroContent.getBoundingClientRect().right, aboutContent.getBoundingClientRect().right);
    const halfWidth = home.width / 2;
    const halfHeight = home.height / 2;
    const height = window.innerHeight;
    const scroll = window.scrollY;
    const right = document.documentElement.clientWidth - halfWidth - CLEARANCE;
    const left = Math.min(right, copyEdge + halfWidth + CLEARANCE);
    const bottom = height - halfHeight - CLEARANCE;
    const top = Math.min(bottom, nav.getBoundingClientRect().bottom + halfHeight + CLEARANCE);
    const y = clamp(Math.min(home.top + scroll + halfHeight, height * 0.48), top, bottom);
    const aboutEnd = about.getBoundingClientRect().bottom + scroll;
    const exitStart = Math.max(0, aboutEnd - height);
    const exitRange = Math.max(1, height - y - halfHeight - CLEARANCE);
    const homeX = clamp(home.left + halfWidth, left, right);

    route = { left, right, homeX, y, halfWidth, halfHeight, exitStart, exitRange };
    previousScroll = scroll;
    place(false);
  }

  function place(scrolling) {
    const { left, right, homeX, y, halfWidth, halfHeight, exitStart, exitRange } = route;
    const exit = clamp((window.scrollY - exitStart) / exitRange, 0, 1);
    const span = right - left;
    // Reflect the scroll distance at the ends of the reserved column.
    const path = span ? ((right - homeX + walkDistance) % (2 * span) + 2 * span) % (2 * span) : 0;
    const x = right - Math.min(path, 2 * span - path);
    const dx = x - centerX;
    const walking = scrolling && exit < 1 && Math.abs(dx) > 0.01;
    if (walking) facing = Math.sign(dx);
    centerX = x;
    dog.style.transform = `translate(${x - halfWidth}px, ${y - halfHeight}px) scaleX(${facing})`;
    dog.style.opacity = String(1 - exit);
    dog.classList.toggle('is-exiting', exit > 0);
    dog.hidden = exit >= 1;

    if (TRICKS.includes(state)) return;
    const next = walking ? 'walk' : 'idle';
    if (state !== next) setState(next);
  }

  window.addEventListener('scroll', () => {
    if (motion.matches) return;
    const now = performance.now();
    // Cap travel per scroll event so a trackpad fling cannot send it racing across the page.
    const maxStep = Math.min(now - lastScrollTime, 80) * 0.095;
    const scroll = window.scrollY;
    walkDistance += clamp((scroll - previousScroll) * 0.22, -maxStep, maxStep);
    previousScroll = scroll;
    lastScrollTime = now;
    place(true);
    clearTimeout(scrollIdleTimer);
    if (state === 'walk') {
      scrollIdleTimer = setTimeout(() => {
        if (state === 'walk') setState('idle');
      }, 150);
    }
  }, { passive: true });

  dog.addEventListener('click', () => {
    setState(TRICKS[Math.floor(Math.random() * TRICKS.length)]);
  });

  let lastTime = 0;
  function tick(now) {
    const elapsed = Math.min(now - lastTime, 50);
    lastTime = now;
    if (!dog.hidden && state !== 'idle') {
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
  for (const element of [homeSlot, heroContent, aboutContent, about, nav]) {
    observer.observe(element);
  }
  window.addEventListener('resize', measureRoute);
  motion.addEventListener('change', applyMotionPreference);
  applyMotionPreference();
})();
