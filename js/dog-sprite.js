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
  const CROSSING_RATE = 0.8;
  let route;
  let state = 'idle';
  let frame = 0;
  let frameElapsed = 0;
  let facing = 1;
  let centerX = 0;
  let centerY = 0;
  let crossingSpace = 0;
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

  function lerp(from, to, progress) {
    return from + (to - from) * progress;
  }

  function measureRoute() {
    if (motion.matches) return;
    const home = homeSlot.getBoundingClientRect();
    const destination = aboutSlot.getBoundingClientRect();
    const heroCopy = heroContent.getBoundingClientRect();
    const aboutCopy = aboutContent.getBoundingClientRect();
    const halfWidth = home.width / 2;
    const halfHeight = home.height / 2;
    const height = window.innerHeight;
    const scroll = window.scrollY;
    const bottom = height - halfHeight - CLEARANCE;
    const top = Math.min(bottom, nav.getBoundingClientRect().bottom + halfHeight + CLEARANCE);
    const homeX = home.left + halfWidth;
    const homeY = clamp(Math.min(home.top + scroll + halfHeight, height * 0.48), top, bottom);
    const approachX = Math.min(homeX + 48, Math.max(homeX, heroCopy.left - halfWidth - CLEARANCE));
    const approachY = clamp(Math.min(height * 0.8, heroCopy.bottom + scroll + halfHeight - 80), homeY, bottom);
    const aboutX = destination.left + halfWidth;
    const aboutY = clamp(height * 0.34, top, approachY);
    const crossStart = Math.max(1, heroCopy.bottom + scroll + halfHeight + CLEARANCE - approachY);

    // Keep the whole sprite between the text blocks during the crossing.
    // Only add space when the existing gap would make the walk too fast.
    const naturalCrossEnd = aboutCopy.top + scroll - crossingSpace - halfHeight - CLEARANCE - aboutY;
    const crossLength = Math.ceil(Math.abs(aboutX - approachX) / CROSSING_RATE);
    const nextSpace = Math.ceil(Math.max(0, crossStart + crossLength - naturalCrossEnd));
    const aboutEnd = about.getBoundingClientRect().bottom + scroll + nextSpace - crossingSpace;
    if (nextSpace !== crossingSpace) {
      crossingSpace = nextSpace;
      about.style.setProperty('--dog-crossing-space', `${crossingSpace}px`);
    }
    const crossEnd = naturalCrossEnd + crossingSpace;
    const exitStart = Math.max(crossEnd, aboutEnd - height);
    const exitRange = Math.max(1, height - aboutY - halfHeight - CLEARANCE);

    route = { homeX, homeY, approachX, approachY, aboutX, aboutY, crossStart, crossEnd,
      halfWidth, halfHeight, exitStart, exitRange };
    place(false);
  }

  function place(scrolling) {
    const { homeX, homeY, approachX, approachY, aboutX, aboutY, crossStart, crossEnd,
      halfWidth, halfHeight, exitStart, exitRange } = route;
    const scroll = window.scrollY;
    const approach = clamp(scroll / crossStart, 0, 1);
    const cross = clamp((scroll - crossStart) / (crossEnd - crossStart), 0, 1);
    const exit = clamp((scroll - exitStart) / exitRange, 0, 1);
    const x = approach < 1 ? lerp(homeX, approachX, approach) : lerp(approachX, aboutX, cross);
    const y = approach < 1 ? lerp(homeY, approachY, approach) : lerp(approachY, aboutY, cross);
    const dx = x - centerX;
    const walking = scrolling && exit < 1 && (Math.abs(dx) > 0.01 || Math.abs(y - centerY) > 0.01);
    if (walking && Math.abs(dx) > 0.01) facing = Math.sign(dx);
    centerX = x;
    centerY = y;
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
      crossingSpace = 0;
      about.style.removeProperty('--dog-crossing-space');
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
