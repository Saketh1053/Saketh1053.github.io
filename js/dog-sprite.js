(function () {
  const dog = document.getElementById('dogSprite');
  if (!dog) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const hover = matchMedia('(hover: hover)');
  const homeSlot = document.getElementById('dogSlotHome');
  const aboutSlot = document.getElementById('dogSlotAbout');
  const heroContent = document.querySelector('.hero-inner');
  const aboutContent = document.querySelector('.about-body');
  const about = document.getElementById('about');
  const nav = document.querySelector('#navbar .nav-inner');
  const loader = document.getElementById('loader');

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
  let centerY = 0;
  let lastScrollTime = 0;
  let paceDirection = -1;
  let pacePaused = false;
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

  function lerp(start, end, progress) {
    return start + (end - start) * progress;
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
    const approachX = clamp(homeX - 48, heroCopy.right + halfWidth + CLEARANCE, homeX);
    const approachY = clamp(Math.max(homeY, height * 0.63), topLimit, bottomLimit);
    const aboutY = clamp(height * 0.4, topLimit, approachY);
    const crossStart = Math.max(0, heroCopy.bottom + scroll + halfHeight + CLEARANCE - approachY);
    const crossEnd = Math.max(crossStart + 1, aboutCopy.top + scroll - halfHeight - CLEARANCE - aboutY);

    // On narrow screens both resting spots share the right column. Walk left and
    // back across the clear space between sections before settling in About.
    const points = [{ at: 0, x: homeX, y: homeY }];
    if (crossStart > 0) points.push({ at: crossStart, x: approachX, y: approachY });
    if (sameRail) {
      points.push({ at: lerp(crossStart, crossEnd, 0.5), x: halfWidth + CLEARANCE, y: lerp(approachY, aboutY, 0.5) });
    }
    points.push({ at: crossEnd, x: aboutX, y: aboutY });
    const exitStart = Math.max(crossEnd, about.getBoundingClientRect().bottom + scroll - height);
    const exitX = aboutX < width / 2 ? -halfWidth - CLEARANCE : width + halfWidth + CLEARANCE;
    const rail = (x, left, right) => ({
      left: Math.max(left + halfWidth + CLEARANCE, x - 72),
      right: Math.min(right - halfWidth - CLEARANCE, x + 72),
    });
    const homeRail = rail(homeX, heroCopy.right, width);
    const aboutRail = sameRail ? rail(aboutX, aboutCopy.right, width) : rail(aboutX, 0, aboutCopy.left);
    route = { points, aboutX, aboutY, crossEnd, exitStart, exitX, halfWidth, halfHeight,
      exitRange: height * 0.4, homeRail, aboutRail };
    place(false);
  }

  function pointAt(points, scroll) {
    const index = points.findIndex((point) => point.at > scroll);
    if (index < 0) return points[points.length - 1];
    if (index === 0) return points[0];
    const start = points[index - 1];
    const end = points[index];
    const progress = (scroll - start.at) / (end.at - start.at);
    return { x: lerp(start.x, end.x, progress), y: lerp(start.y, end.y, progress) };
  }

  function draw(x, y) {
    centerX = x;
    centerY = y;
    dog.style.transform = `translate(${x - route.halfWidth}px, ${y - route.halfHeight}px) scaleX(${facing})`;
  }

  function place(scrolling) {
    const { points, aboutX, aboutY, exitStart, exitX, exitRange } = route;
    const scroll = window.scrollY;
    const exit = clamp((scroll - exitStart) / exitRange, 0, 1);
    const { x, y } = exit > 0
      ? { x: lerp(aboutX, exitX, exit), y: aboutY }
      : pointAt(points, scroll);
    const dx = x - centerX;
    const walking = scrolling && exit < 1 && (Math.abs(dx) > 0.1 || Math.abs(y - centerY) > 0.1);
    if (walking && Math.abs(dx) > 0.1) facing = Math.sign(dx);
    draw(x, y);
    dog.style.opacity = String(1 - exit);
    dog.classList.toggle('is-exiting', exit > 0);
    dog.hidden = exit >= 1;

    if (TRICKS.includes(state)) return;
    const next = walking ? 'walk' : 'idle';
    if (state !== next) setState(next);
  }

  window.addEventListener('scroll', () => {
    if (motion.matches) return;
    lastScrollTime = performance.now();
    place(true);
  }, { passive: true });

  document.addEventListener('pointermove', (event) => {
    if (motion.matches || dog.hidden || dog.classList.contains('is-exiting') || state !== 'idle') return;
    const direction = event.clientX > centerX ? 1 : -1;
    if (facing !== direction) {
      facing = direction;
      draw(centerX, centerY);
    }
  });

  dog.addEventListener('click', () => {
    pacePaused = !pacePaused;
    dog.title = pacePaused ? 'Click for a trick and resume walking' : 'Click for a trick and pause walking';
    dog.setAttribute('aria-label', dog.title);
    setState(TRICKS[Math.floor(Math.random() * TRICKS.length)]);
  });

  function pace(now, elapsed) {
    if (TRICKS.includes(state) || now - lastScrollTime < 180) return;
    const scroll = window.scrollY;
    const { homeRail, aboutRail, crossEnd, exitStart } = route;
    const restingRail = scroll <= 1 ? homeRail : scroll >= crossEnd && scroll < exitStart ? aboutRail : null;
    const ready = !loader || loader.classList.contains('done');
    const interacting = dog.matches(':focus-visible') || (hover.matches && dog.matches(':hover'));
    if (!ready || !restingRail || pacePaused || interacting) {
      if (state === 'walk') setState('idle');
      return;
    }

    const { left, right } = restingRail;
    const speed = clamp((right - left) / 2, 18, 48) / 1000;
    const x = clamp(centerX + paceDirection * speed * elapsed, left, right);
    if (x === left || x === right) paceDirection = x === left ? 1 : -1;
    if (x !== centerX) facing = Math.sign(x - centerX);
    if (state !== 'walk') setState('walk');
    draw(x, centerY);
  }

  let lastTime = 0;
  function tick(now) {
    const elapsed = Math.min(now - lastTime, 50);
    lastTime = now;
    if (!dog.hidden) {
      pace(now, elapsed);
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
