import * as THREE from '../vendor/three.module.min.js';
import { createPhone } from '../model.js?v=bilingual';
import { poses, positionPhone, sampleFoldMotion } from '../poses.js?v=bilingual';
import { language } from '../language.js?v=language-fade';

const stage = document.querySelector('#story-stage');
const visual = document.querySelector('#story-visual');
const chapters = [...document.querySelectorAll('.chapter')];
const copies = chapters.map(chapter => chapter.querySelector('.chapter-copy'));
const links = [...document.querySelectorAll('.story-navigation a[href^="#"]')];
const presetList = document.querySelector('.preset-links');
const sourcesLink = document.querySelector('.story-source-link');
const sources = document.querySelector(sourcesLink.hash);
const interactive = document.querySelector('#interactive-view');
const interactiveUrl = new URL(interactive.href);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const { clamp, lerp, smoothstep, degToRad } = THREE.MathUtils;

const framing = {
  fold: [5.02, 3.65],
  landscape: [3.97, 5.13],
  portrait: [5.58, 3.95],
  closed: [4.12, 2.88],
  rightAngle: [4.21, 4.12],
  tent: [3.87, 4.41],
  detail: [3.55, 3.18],
  frontCamera: [1.44, 2.02],
  rearCamera: [2.47, 2.64],
  side: [1.98, 1.60],
  bottom: [1.85, 2.78],
};
const views = chapters.map(chapter => {
  const preset = chapter.dataset.pose;
  const { angle: fold, laptopMix: laptop = 0, tentMix: tent = 0 } = poses[preset];
  const view = preset === 'fold' ? sampleFoldMotion(fold, false) : poses[preset];
  // Moving the camera by the inverse pose reproduces the interactive model's view.
  const orientation = new THREE.Euler(view.x, view.y, view.z, 'YXZ');
  const rotation = new THREE.Quaternion().setFromEuler(orientation).invert();
  const focus = view.focus ?? positionPhone(new THREE.Vector3(), fold, laptop, tent, view.lift).negate().toArray();
  const [height, width] = framing[preset];
  return { fold, focus, rotation, laptop, tent, height, width, naturalLighting: 1 - laptop - tent };
});

function makeStudio(renderer, scene) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x86808b);
  const geometry = new THREE.PlaneGeometry(1, 1);
  const cards = [
    [[-4, 4, 4], 5, 3, 0xffefe6],
    [[4.6, 0.2, 1.9], 1.1, 6, 0xe8e7ff],
    [[-3.5, -2, -4], 3, 5, 0x8e839d],
    [[1.5, 4, -3.5], 4, 2, 0xffeee1],
    [[0, 0.5, -5], 2.1, 3.5, 0xe5e3ef],
  ];
  for (const [position, width, height, color] of cards) {
    const card = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color }));
    card.position.set(...position);
    card.scale.set(width, height, 1);
    card.lookAt(0, 0, 0);
    room.add(card);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room);
  pmrem.dispose();
  geometry.dispose();
  for (const card of room.children) card.material.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 1.05;
  scene.add(new THREE.HemisphereLight(0xffeeeb, 0x8b8195, 1.65));
  for (const [color, intensity, position] of [
    [0xfff6ef, 2.05, [-3, 4, 5]],
    [0xe9e6ff, 1.9, [4, 2, -5]],
    [0xf2d3bf, 0.6, [-4, -3, 0.5]],
  ]) {
    const light = new THREE.DirectionalLight(color, intensity);
    light.position.set(...position);
    scene.add(light);
  }
  return environment;
}

function makeViewer() {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.09;
  const scene = new THREE.Scene();
  const environment = makeStudio(renderer, scene);
  const { phone, setFold, setDisplayLevels, setPoseScreens, setScreenFault, setWallpaper, setLanguage } = createPhone(undefined, language);
  scene.add(phone);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.06, 65);
  const aim = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const sideRotation = new THREE.Quaternion();
  const photo = new Image();
  let renderedFold = -1;
  let previousWidth = 0;
  let previousHeight = 0;
  let disposed = false;

  photo.src = new URL('../dune-wallpaper.jpg', import.meta.url);
  photo.decode().then(() => {
    if (disposed) return;
    setWallpaper(photo);
    requestFrame();
  }, () => { /* The model already has a generated wallpaper. */ });
  visual.append(canvas);

  return {
    render(from, to, t, breath, fault, openingPower, yawOffset = 0) {
      const width = visual.clientWidth;
      const height = visual.clientHeight;
      if (!width || !height || disposed) return;
      if (width !== previousWidth || height !== previousHeight) {
        previousWidth = width;
        previousHeight = height;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      }

      const fold = lerp(from.fold, to.fold, t);
      if (renderedFold !== fold) {
        renderedFold = fold;
        setFold(fold);
      }
      const lighting = lerp(from.naturalLighting, to.naturalLighting, t);
      const display = t < 0.5 ? from : to;
      const changingDisplay = from.laptop !== to.laptop || from.tent !== to.tent;
      const transitionPower = changingDisplay ? 1 - smoothstep(t, 0.14, 0.43) + smoothstep(t, 0.57, 0.85) : 1;
      const power = transitionPower * openingPower;
      const { outer, inner } = sampleFoldMotion(fold, true);
      const innerLevel = lerp(1, inner, lighting);
      setDisplayLevels(lerp(1, outer, lighting), innerLevel, motion.matches, power);
      setPoseScreens(display.laptop, display.tent);
      setScreenFault(fault ? innerLevel * power : 0);

      aim.set(
        lerp(from.focus[0], to.focus[0], t),
        lerp(from.focus[1], to.focus[1], t),
        lerp(from.focus[2], to.focus[2], t),
      );
      const frameHeight = Math.max(lerp(from.height, to.height, t), lerp(from.width, to.width, t) / camera.aspect);
      const distance = frameHeight * (1 + breath) / (2 * Math.tan(degToRad(camera.fov / 2)));
      camera.quaternion.slerpQuaternions(from.rotation, to.rotation, t);
      if (yawOffset) camera.quaternion.premultiply(sideRotation.setFromAxisAngle(up, yawOffset));
      camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion).add(aim);
      renderer.render(scene, camera);
    },
    dispose() {
      disposed = true;
      environment.dispose();
      renderer.dispose();
      canvas.remove();
    },
    canvas,
    setLanguage,
  };
}

const stopPositions = [];
const lastStep = views.length - 1;
const closedStep = lastStep - 1;
const lastPosterFrame = 11;
const finaleHash = `#${chapters[lastStep].id}`;
const jamProgress = 30 / 180;
const jamViewYaw = 0.72;
const jamApproachDuration = 145;
const wheelGestureGap = 180;
const wheelSettleTime = 110;
const stutterDuration = 320;
const openingDuration = 215;
let viewer;
let animation = 0;
let active = links.findIndex(link => link.hasAttribute('aria-current'));
let finale = 'idle';
let screenDamaged = false;
let directFinale = location.hash === finaleHash;
let gesture = 0;
let jammedGesture = 0;
let jamStartedAt = 0;
let jammedAt = 0;
let openingAt = null;
let lastWheelAt = -Infinity;
let wheelStartedAt = -Infinity;
let steppedWheelGesture = -1;
let swipe = null;
let vibrationPending = false;

function setFinale(state) {
  finale = state;
  stage.dataset.finale = state;
  // The scroll sequence can reset for a replay, but the screen stays damaged for this page visit.
  if (!screenDamaged && (state === 'opening' || state === 'revealed')) {
    screenDamaged = true;
    stage.setAttribute('data-screen-fault', '');
  }
  if (state !== 'jammed') vibrationPending = false;
  if (state === 'idle') {
    openingAt = null;
  }
}

function vibrateIfPending() {
  if (vibrationPending && !motion.matches) vibrationPending = !navigator.vibrate(30);
}

function queueOpening() {
  if ((finale !== 'jamming' && finale !== 'jammed') || openingAt !== null) return false;
  openingAt = performance.now();
  window.scrollTo({ top: stopPositions[lastStep], behavior: 'instant' });
  requestFrame();
  return true;
}

function sampleFinale(time, y) {
  const start = stopPositions[closedStep];
  const end = stopPositions[lastStep];
  if (y > end && location.hash === sourcesLink.hash) return null;
  const span = end - start;
  const gate = start + clamp(span * 0.09, 28, 72);
  if (y < gate - 10) {
    if (finale !== 'idle') setFinale('idle');
    return null;
  }

  if (finale === 'idle' && y >= gate) {
    if (directFinale) {
      directFinale = false;
      setFinale('revealed');
    } else {
      jammedGesture = gesture;
      jamStartedAt = performance.now();
      setFinale('jamming');
    }
  }

  if (y > end + 1 && ['jamming', 'jammed', 'opening'].includes(finale)) {
    // The notes below the story must not absorb the scroll while the phone is opening.
    window.scrollTo({ top: end, behavior: 'instant' });
  }

  if (finale === 'jamming') {
    const progress = motion.matches ? 1 : smoothstep(time - jamStartedAt, 0, jamApproachDuration);
    if (progress < 1) {
      requestFrame();
      return jamProgress * progress;
    }
    jammedAt = performance.now();
    setFinale('jammed');
    vibrationPending = !motion.matches && navigator.maxTouchPoints > 0 && typeof navigator.vibrate === 'function';
    vibrateIfPending();
  }

  if (finale === 'jammed') {
    if (openingAt === null) return jamProgress;
    openingAt = Math.max(openingAt, jammedAt + (motion.matches ? 0 : stutterDuration));
    if (time < openingAt) {
      requestFrame();
      return jamProgress;
    }
    setFinale('opening');
  }

  if (finale === 'opening') {
    const timeProgress = motion.matches ? 1 : clamp((time - openingAt) / openingDuration, 0, 1);
    if (timeProgress < 1) requestFrame();
    else setFinale('revealed');
    return lerp(jamProgress, 1, 1 - (1 - timeProgress) ** 2);
  }
  return null;
}

function measure() {
  for (let index = 0; index < chapters.length; index += 1) {
    stopPositions[index] = chapters[index].getBoundingClientRect().top + scrollY;
  }
  requestFrame();
}

function advanceChapter() {
  const next = stopPositions.findIndex((top, index) => index <= closedStep && top > scrollY + 2);
  if (next === -1) return false;
  window.scrollTo({ top: stopPositions[next], behavior: motion.matches ? 'instant' : 'smooth' });
  return true;
}

function keepPresetInView(link, behavior) {
  const linkBounds = link.getBoundingClientRect();
  const listBounds = presetList.getBoundingClientRect();
  if (linkBounds.left < listBounds.left || linkBounds.right > listBounds.right) {
    const center = (linkBounds.left + linkBounds.right - listBounds.left - listBounds.right) / 2;
    presetList.scrollBy({ left: center, behavior });
  }
}

function updateStory(time) {
  animation = 0;
  const actualY = scrollY;
  const override = sampleFinale(time, actualY);
  const y = override === null ? actualY : lerp(stopPositions[closedStep], stopPositions[lastStep], override);
  const last = lastStep;
  const overviewOffset = override === null ? Math.max(0, actualY - stopPositions[last]) : 0;
  stage.style.setProperty('--overview-shift', `${-overviewOffset}px`);
  let index = 0;
  while (index < last && y >= stopPositions[index + 1]) index += 1;
  const next = Math.min(index + 1, last);
  const fraction = next === index ? 0 : clamp((y - stopPositions[index]) / (stopPositions[next] - stopPositions[index]), 0, 1);
  const step = fraction < 0.5 ? index : next;
  const reduced = motion.matches;
  const t = override !== null && index === closedStep ? override
    : reduced ? Number(step === next && next !== index) : smoothstep(fraction, 0.08, 0.92);
  const breath = reduced ? 0 : Math.sin(Math.PI * t) * 0.12;
  const opening = finale === 'opening';
  const elapsed = time - openingAt;
  // Keep the defect on the inner panel as it comes back on during the unfold.
  const openingPower = opening ? 1 - smoothstep(elapsed, 0, 18) + smoothstep(elapsed, 48, 104) : 1;
  // Look toward the open edge at the 30° stop, then return to the original landscape framing.
  const yawOffset = override !== null && index === closedStep
    ? jamViewYaw * smoothstep(t, 0, jamProgress) * (1 - smoothstep(t, jamProgress, 0.79)) : 0;
  if (opening) stage.style.setProperty('--opening-power', openingPower);
  if (active !== step) {
    stage.toggleAttribute('data-overview', step === last);
    links[active]?.removeAttribute('aria-current');
    const link = links[step];
    if (link) {
      link.setAttribute('aria-current', 'location');
      keepPresetInView(link, reduced ? 'instant' : 'smooth');
    }
    stage.dataset.scene = step;
    stage.dataset.pose = chapters[step].dataset.pose;
    stage.style.setProperty('--poster-view', `${Number(chapters[step].dataset.poster) * 100 / lastPosterFrame}%`);
    interactiveUrl.searchParams.set('pose', stage.dataset.pose);
    interactiveUrl.searchParams.set('lang', language);
    interactive.href = interactiveUrl.href;
    active = step;
  }
  viewer?.render(views[index], views[next], t, breath, screenDamaged, openingPower, yawOffset);

  for (let chapter = 0; chapter < copies.length; chapter += 1) {
    const visibility = reduced ? Number(override === null || chapter === step)
      : 1 - smoothstep(Math.abs(index + fraction - chapter), 0.14, 0.45);
    copies[chapter].style.setProperty('--copy-visibility', visibility);
    const distance = actualY - stopPositions[chapter];
    const readingOverview = chapter === last && distance >= 0 && override === null;
    const copyShift = override !== null ? distance : reduced || readingOverview ? 0 : distance * 0.82;
    copies[chapter].style.setProperty('--copy-shift', visibility ? `${copyShift}px` : '0px');
  }
}

function requestFrame() {
  if (!animation) animation = requestAnimationFrame(updateStory);
}

function useStaticPoster() {
  stage.dataset.visual = 'unavailable';
  for (const asset of ['./fault-views.webp?v=upper-camera', './jammed-view.webp?v=upper-camera']) {
    const poster = new Image();
    poster.src = new URL(asset, import.meta.url);
  }
}

try {
  viewer = makeViewer();
  viewer.canvas.addEventListener('webglcontextlost', () => {
    viewer.dispose();
    viewer = null;
    useStaticPoster();
  }, { once: true });
} catch {
  useStaticPoster();
}

window.addEventListener('scroll', requestFrame, { passive: true });
window.addEventListener('wheel', event => {
  if (event.defaultPrevented || event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
  const now = performance.now();
  if (now - lastWheelAt > wheelGestureGap) {
    gesture += 1;
    wheelStartedAt = now;
  }
  lastWheelAt = now;
  if (event.deltaY <= 0) return;

  // A trackpad's momentum belongs to the same gesture, including when it lands at Price.
  if (steppedWheelGesture === gesture || (event.cancelable && advanceChapter())) {
    steppedWheelGesture = gesture;
    if (event.cancelable) event.preventDefault();
    return;
  }

  // A wheel delivery may arrive just after the native scroll that caused the jam.
  if (gesture !== jammedGesture && wheelStartedAt >= jamStartedAt + wheelSettleTime) queueOpening();
}, { passive: false });
window.addEventListener('touchstart', event => {
  const touch = event.touches[0];
  swipe = event.touches.length === 1 ? { id: ++gesture, x: touch.clientX, y: touch.clientY, stepped: false } : null;
}, { passive: true });
window.addEventListener('touchmove', event => {
  if (!swipe || event.defaultPrevented || event.touches.length !== 1) return;
  const touch = event.touches[0];
  const distance = swipe.y - touch.clientY;
  const movingDown = distance > Math.max(5, Math.abs(swipe.x - touch.clientX));

  if (swipe.stepped || (movingDown && event.cancelable && advanceChapter())) {
    swipe.stepped = true;
    if (event.cancelable) event.preventDefault();
    return;
  }

  if (swipe.id !== jammedGesture && distance > 16) queueOpening();
}, { passive: false });
window.addEventListener('touchend', () => {
  swipe = null;
  vibrateIfPending();
}, { passive: true });
window.addEventListener('touchcancel', () => { swipe = null; }, { passive: true });
window.addEventListener('keydown', event => {
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
    || event.target.closest?.('button, input, textarea, select, [contenteditable]')) return;
  if (['ArrowDown', 'PageDown', 'End', ' '].includes(event.key)) {
    gesture += 1;
    if (queueOpening()) event.preventDefault();
  }
});
sourcesLink.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  history.pushState(null, '', sourcesLink.hash);
  sources.scrollIntoView({ behavior: 'instant' });
  sources.focus({ preventScroll: true });
});
links[lastStep].addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (finale === 'idle') directFinale = true;
  else queueOpening();
});
window.addEventListener('hashchange', () => {
  directFinale = finale === 'idle' && location.hash === finaleHash;
});
window.addEventListener('pageshow', requestFrame);
document.addEventListener('reviewlanguagechange', () => {
  viewer?.setLanguage(language);
  keepPresetInView(links[active], 'instant');
  measure();
});
motion.addEventListener('change', requestFrame);
const observer = new ResizeObserver(measure);
observer.observe(document.querySelector('#story-chapters'));
observer.observe(visual);
measure();
if (location.hash === links[closedStep].hash) {
  window.scrollTo({ top: stopPositions[closedStep], behavior: 'instant' });
}
