// The "Unbox. Cut. Color. Build. Crank." flow graphic and the animation under it.
// Needs film.js (class Film) and color-scene.js (class ColorScene) loaded first.

// The kit section's button also ticks "A kit to build with at home" on the waitlist form.
document.getElementById('kit-cta').addEventListener('click', () => {
  document.getElementById('i-kit').checked = true;
});

{
  const $ = (id) => document.getElementById(id);

  // Each step plays one or more clips, in order.
  //   clips: { from, to } is a stretch of the source animation, { seconds } is how long it takes on screen.
  //     For Film steps, from/to are seconds of the 58 second film. For the Color step they run 0 to 1.
  //   thumb: { at } is the moment shown in the small picture, { x, y, size } is the crop in 1360 x 620 film pixels.
  const FILM_W = 1360;
  const FILM_H = 620;
  const small = innerWidth <= 600; // phones get square thumbnails
  const steps = [
    {
      name: 'Unbox',
      caption: 'Lift out the parts, then unfold the box until it lies flat.',
      clips: [
        { from: 0.3, to: 5.8, seconds: 2.4 },
        { from: 6, to: 14.4, seconds: 1.9 },
        { from: 15.2, to: 18.4, seconds: 1.7 },
      ],
      thumb: { at: 5.5, x: 330, y: 60, size: 620 },
    },
    {
      name: 'Cut',
      caption:
        'Cut out the shapes. This takes a ChompSaw, which isn’t included, or a grown-up with a cutter.',
      clips: [{ from: 29.6, to: 35.3, seconds: 3.4 }],
      thumb: { at: 33.5, x: 370, y: 0, size: 620 },
    },
    {
      name: 'Color',
      caption: 'Paint or color the pieces any way you like.',
      kids: true, // drawn by ColorScene instead of Film
      clips: [{ from: 0, to: 1, seconds: 5 }],
      thumb: { at: 0.62, x: small ? 120 : 370, y: 0, size: 620 },
    },
    {
      name: 'Build',
      caption: 'Add the gears, then peg everything in place.',
      clips: [{ from: 44, to: 52, seconds: 3.8 }],
      thumb: { at: 49.2, x: 330, y: 10, size: 620 },
    },
    {
      name: 'Crank',
      caption: 'Turn the handle. The pterosaur circles and the T. rex swings.',
      clips: [{ from: 52, to: 56.5, seconds: 4.5 }],
      thumb: { at: 54, x: 330, y: 10, size: 620 },
    },
  ];
  const PAUSE_BETWEEN_STEPS = 0.5;
  const FADE_IN = 0.25;

  const stage = $('film');
  const list = $('steps');
  const stagePainters = { film: new Film(stage), kids: new ColorScene(stage) };

  // From second 52 the gears run, turning 36 degrees a second.
  const drawFrame = (painters, step, at) =>
    step.kids ? painters.kids.draw(at) : painters.film.draw(at, Math.max(0, at - 52) * 36);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0; // which step
  let elapsed = 0; // seconds into that step
  let playing = !reducedMotion.matches;
  let onScreen = true;

  const duration = (step) => step.clips.reduce((sum, clip) => sum + clip.seconds, 0);

  function paint() {
    const step = steps[current];
    let left = elapsed;
    let clip = step.clips[0];
    for (clip of step.clips) {
      if (left <= clip.seconds || clip === step.clips.at(-1)) break;
      left -= clip.seconds;
    }
    drawFrame(stagePainters, step, clip.from + (clip.to - clip.from) * Math.min(1, left / clip.seconds));
    stage.style.opacity = playing ? 0.25 + 0.75 * Math.min(1, left / FADE_IN) : 1;
    setProgress(current, Math.min(1, elapsed / duration(step)));
  }

  function setProgress(index, amount) {
    list.children[index].querySelector('.progress').style.transform = `scaleX(${amount})`;
  }

  function goTo(index, atEnd = false) {
    current = index;
    elapsed = atEnd ? duration(steps[index]) : 0;
    [...list.children].forEach((item, i) => {
      const button = item.firstChild;
      if (i === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
      setProgress(i, i < index ? 1 : 0);
    });
    $('say').textContent = steps[index].caption;
    paint();
  }

  function setPlaying(value) {
    playing = value;
    $('play').textContent = playing ? 'Pause' : 'Play';
  }

  function buildButtons() {
    const offscreen = document.createElement('canvas');
    offscreen.width = FILM_W;
    offscreen.height = FILM_H;
    const painters = { film: new Film(offscreen), kids: new ColorScene(offscreen) };

    const items = steps.map((step, index) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      const picture = document.createElement('canvas');
      const name = document.createElement('b');
      const progress = document.createElement('i');
      button.type = 'button';
      button.className = 'step';
      name.textContent = step.name;
      progress.className = 'progress';
      picture.width = small ? 240 : 480;
      picture.height = small ? 240 : 300;
      picture.setAttribute('aria-hidden', 'true');

      const { at, x, y, size } = step.thumb;
      drawFrame(painters, step, at);
      const height = Math.min(size, FILM_H - y);
      const width = (height * picture.width) / picture.height;
      picture
        .getContext('2d')
        .drawImage(
          offscreen,
          x + size / 2 - width / 2,
          y,
          width,
          height,
          0,
          0,
          picture.width,
          picture.height,
        );

      button.append(picture, name, progress);
      button.onclick = () => goTo(index, !playing); // paused: show the step's last frame
      item.append(button);
      return item;
    });
    list.replaceChildren(...items);
  }

  $('play').onclick = () => {
    if (!playing && elapsed >= duration(steps[current])) elapsed = 0;
    setPlaying(!playing);
  };
  reducedMotion.onchange = () => {
    setPlaying(!reducedMotion.matches);
    goTo(current, reducedMotion.matches);
  };
  const visibility = new IntersectionObserver((entries) => {
    onScreen = entries[0].isIntersecting;
  });
  visibility.observe(stage);

  buildButtons();
  setPlaying(playing);
  goTo(0, !playing);
  document.fonts?.ready.then(paint); // the box label uses the page's fonts

  let last = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    if (now - last < 30) return; // about 30 frames a second is plenty
    const delta = Math.min(now - last, 100) / 1000;
    last = now;
    if (!playing || !onScreen) return;
    elapsed += delta;
    if (elapsed > duration(steps[current]) + PAUSE_BETWEEN_STEPS) goTo((current + 1) % steps.length);
    else paint();
  }
  requestAnimationFrame(tick);
}
