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
  let facing = 1;
  let centerX = 0;
  let centerY = 0;
  let pointerX;
  let crossingSpace = 0;
  let scrollIdleTimer;
  let animation;

  function setState(next) {
    state = next;
    frame = 0;
    frameElapsed = 0;
    paintFrame();
    if (next === 'idle') lookAtPointer();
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

  function draw() {
    dog.style.transform = `translate(${centerX - route.halfWidth}px, ${centerY - route.halfHeight}px) scaleX(${facing})`;
  }

  function lookAtPointer() {
    if (!route || motion.matches || dog.hidden || state !== 'idle' || pointerX === undefined) return;
    const dx = pointerX - centerX;
    if (Math.abs(dx) <= CLEARANCE || Math.sign(dx) === facing) return;
    facing = Math.sign(dx);
    draw();
  }

  function measureRoute() {
    if (motion.matches) return;
    const home = homeSlot.getBoundingClientRect();
    const heroCopy = heroContent.getBoundingClientRect();
    const aboutCopy = aboutContent.getBoundingClientRect();
    const halfWidth = home.width / 2;
    const halfHeight = home.height / 2;
    const height = Math.min(window.innerHeight, 1040);
    const scroll = window.scrollY;
    const bottom = height - halfHeight - CLEARANCE;
    const top = Math.min(bottom, nav.getBoundingClientRect().bottom + halfHeight + CLEARANCE);
    const homeX = home.left + halfWidth;
    const homeY = clamp(Math.min(home.top + scroll + halfHeight, height * 0.48), top, bottom);
    const approachX = Math.min(homeX + 48, Math.max(homeX, heroCopy.left - halfWidth - CLEARANCE));
    const approachY = clamp(heroCopy.bottom + scroll + halfHeight - 80, homeY, bottom);
    const aboutBounds = about.getBoundingClientRect();
    const aboutX = (aboutCopy.right + aboutBounds.right) / 2;
    const landingY = Math.min(top + 12, approachY);
    const aboutY = clamp(height * 0.52, landingY, bottom);
    const crossStart = Math.max(1, heroCopy.bottom + scroll + halfHeight + CLEARANCE - approachY);

    // Keep the whole sprite between the text blocks during the crossing.
    // Use the viewport's vertical travel for the walk and add only the clearance the sprite needs.
    const naturalCrossEnd = aboutCopy.top + scroll - crossingSpace - halfHeight - CLEARANCE - landingY;
    const crossLength = approachY - landingY + 24;
    const nextSpace = Math.ceil(Math.max(0, crossStart + crossLength - naturalCrossEnd));
    const aboutStart = aboutBounds.top + scroll + nextSpace - crossingSpace;
    const aboutEnd = aboutStart + aboutBounds.height;
    if (nextSpace !== crossingSpace) {
      crossingSpace = nextSpace;
      about.style.setProperty('--dog-crossing-space', `${crossingSpace}px`);
    }
    const crossEnd = naturalCrossEnd + crossingSpace;
    const exitStart = Math.max(crossEnd, aboutStart, aboutEnd - height);
    const settleRange = Math.max(1, Math.min(height * 0.4, exitStart - crossEnd));
    const exitRange = Math.max(1, aboutEnd - exitStart - aboutY - halfHeight - CLEARANCE);

    route = { homeX, homeY, approachX, approachY, aboutX, landingY, aboutY, crossStart, crossEnd,
      halfWidth, halfHeight, settleRange, exitStart, exitRange };
    place(false);
  }

  function place(scrolling) {
    const { homeX, homeY, approachX, approachY, aboutX, landingY, aboutY, crossStart, crossEnd,
      settleRange, exitStart, exitRange } = route;
    const scroll = window.scrollY;
    const approach = clamp(scroll / crossStart, 0, 1);
    const cross = clamp((scroll - crossStart) / (crossEnd - crossStart), 0, 1);
    const settle = clamp((scroll - crossEnd) / settleRange, 0, 1);
    const exit = clamp((scroll - exitStart) / exitRange, 0, 1);
    // Curve the crossing while keeping its vertical clearance.
    const sweep = cross + 0.12 * Math.sin(Math.PI * cross);
    const x = approach < 1 ? lerp(homeX, approachX, approach) : lerp(approachX, aboutX, sweep);
    const y = approach < 1
      ? lerp(homeY, approachY, approach)
      : lerp(approachY, landingY, cross) + (aboutY - landingY) * settle;
    const dx = x - centerX;
    const walking = scrolling && exit < 1 && (Math.abs(dx) > 0.01 || Math.abs(y - centerY) > 0.01);
    if (walking && Math.abs(dx) > 0.01) facing = Math.sign(dx);
    centerX = x;
    centerY = y;
    draw();
    dog.style.opacity = String(1 - exit);
    dog.classList.toggle('is-exiting', exit > 0);
    dog.hidden = exit >= 1;

    if (TRICKS.includes(state)) return;
    const next = walking ? 'walk' : 'idle';
    if (state !== next) setState(next);
    else if (!walking) lookAtPointer();
  }

  window.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    pointerX = event.clientX;
    lookAtPointer();
  }, { passive: true });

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
  for (const element of [homeSlot, heroContent, aboutContent, about, nav]) {
    observer.observe(element);
  }
  window.addEventListener('resize', measureRoute);
  motion.addEventListener('change', applyMotionPreference);
  applyMotionPreference();
})();
