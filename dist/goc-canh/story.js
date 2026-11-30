import * as THREE from '../vendor/three.module.min.js';
import { createPhone } from '../model.js';
import { poses, positionPhone, sampleFoldMotion } from '../poses.js';

const stage = document.querySelector('#story-stage');
const visual = document.querySelector('#story-visual');
const chapters = [...document.querySelectorAll('.chapter')];
const copies = chapters.map(chapter => chapter.querySelector('.chapter-copy'));
const links = [...document.querySelectorAll('.story-navigation a[href^="#"]')];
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
};
const views = chapters.map(chapter => {
  const preset = chapter.dataset.pose;
  const { angle: fold, laptopMix: laptop = 0, tentMix: tent = 0 } = poses[preset];
  const view = preset === 'fold' ? sampleFoldMotion(fold, false) : poses[preset];
  // Moving the camera by the inverse pose reproduces the interactive model's view.
  const orientation = new THREE.Euler(view.x, view.y, view.z, 'YXZ');
  const rotation = new THREE.Quaternion().setFromEuler(orientation).invert();
  const focus = positionPhone(new THREE.Vector3(), fold, laptop, tent, view.lift).multiplyScalar(-1).toArray();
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
  const { phone, setFold, setDisplayLevels, setPoseScreens, setScreenFault, setWallpaper } = createPhone();
  scene.add(phone);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.06, 65);
  const aim = new THREE.Vector3();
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
    render(from, to, t, breath, fault, openingPower) {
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
      setDisplayLevels(lerp(1, outer, lighting), innerLevel, true, power);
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
  };
}

const stopPositions = [];
const lastStep = views.length - 1;
const closedStep = lastStep - 1;
const wheelGestureGap = 180;
const wheelSettleTime = 110;
const stutterDuration = 320;
const openingDuration = 215;
let viewer;
let animation = 0;
let active = links.findIndex(link => link.hasAttribute('aria-current'));
let finale = 'idle';
let screenDamaged = false;
let directFinale = location.hash === links[lastStep].hash;
let gesture = 0;
let jammedGesture = 0;
let jammedAt = 0;
let openingAt = null;
let lastWheelAt = -Infinity;
let wheelStartedAt = -Infinity;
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
  if (finale !== 'jammed' || openingAt !== null) return;
  openingAt = Math.max(performance.now(), jammedAt + (motion.matches ? 0 : stutterDuration));
  window.scrollTo({ top: stopPositions[lastStep], behavior: 'instant' });
  requestFrame();
}

function sampleFinale(time, y) {
  const start = stopPositions[closedStep];
  const span = stopPositions[lastStep] - start;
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
      jammedAt = performance.now();
      setFinale('jammed');
      vibrationPending = !motion.matches && navigator.maxTouchPoints > 0 && typeof navigator.vibrate === 'function';
      vibrateIfPending();
    }
  }

  if (finale === 'jammed') {
    if (openingAt === null) return 0;
    if (time < openingAt) {
      requestFrame();
      return 0;
    }
    setFinale('opening');
  }

  if (finale === 'opening') {
    const timeProgress = motion.matches ? 1 : clamp((time - openingAt) / openingDuration, 0, 1);
    if (timeProgress < 1) requestFrame();
    else setFinale('revealed');
    return 1 - (1 - timeProgress) ** 2;
  }
  return null;
}

function measure() {
  for (let index = 0; index < chapters.length; index += 1) {
    stopPositions[index] = chapters[index].getBoundingClientRect().top + scrollY;
  }
  requestFrame();
}

function updateStory(time) {
  animation = 0;
  const actualY = scrollY;
  const override = sampleFinale(time, actualY);
  const y = override === null ? actualY : lerp(stopPositions[closedStep], stopPositions[lastStep], override);
  const last = lastStep;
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
  if (opening) stage.style.setProperty('--opening-power', openingPower);
  viewer?.render(views[index], views[next], t, breath, screenDamaged, openingPower);

  if (active !== step) {
    links[active]?.removeAttribute('aria-current');
    links[step].setAttribute('aria-current', 'location');
    stage.dataset.scene = step;
    stage.style.setProperty('--poster-view', `${step * 100 / last}%`);
    interactiveUrl.searchParams.set('pose', chapters[step].dataset.pose);
    interactive.href = interactiveUrl.href;
    active = step;
  }

  for (let chapter = 0; chapter < copies.length; chapter += 1) {
    const visibility = reduced ? Number(override === null || chapter === step)
      : 1 - smoothstep(Math.abs(index + fraction - chapter), 0.14, 0.45);
    copies[chapter].style.setProperty('--copy-visibility', visibility);
    const distance = actualY - stopPositions[chapter];
    const copyShift = override !== null ? distance : reduced ? 0 : distance * 0.82;
    copies[chapter].style.setProperty('--copy-shift', visibility ? `${copyShift}px` : '0px');
  }
}

function requestFrame() {
  if (!animation) animation = requestAnimationFrame(updateStory);
}

function useStaticPoster() {
  stage.dataset.visual = 'unavailable';
  const damagedPoster = new Image();
  damagedPoster.src = new URL('./fault-views.webp', import.meta.url);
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
  if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
  const now = performance.now();
  if (now - lastWheelAt > wheelGestureGap) {
    gesture += 1;
    wheelStartedAt = now;
  }
  lastWheelAt = now;
  // A passive wheel delivery may arrive just after the scroll that caused the jam.
  if (event.deltaY > 0 && gesture !== jammedGesture && wheelStartedAt >= jammedAt + wheelSettleTime) queueOpening();
}, { passive: true });
window.addEventListener('touchstart', event => {
  swipe = event.touches.length === 1 ? { id: ++gesture, y: event.touches[0].clientY } : null;
}, { passive: true });
window.addEventListener('touchmove', event => {
  if (swipe && swipe.id !== jammedGesture && event.touches.length === 1 && swipe.y - event.touches[0].clientY > 16) {
    queueOpening();
  }
}, { passive: true });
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
    queueOpening();
  }
});
links[lastStep].addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (finale === 'jammed') queueOpening();
  else if (finale === 'idle') directFinale = true;
});
window.addEventListener('hashchange', () => {
  directFinale = finale === 'idle' && location.hash === links[lastStep].hash;
});
window.addEventListener('pageshow', requestFrame);
motion.addEventListener('change', requestFrame);
const observer = new ResizeObserver(measure);
observer.observe(document.querySelector('#story-chapters'));
observer.observe(visual);
measure();
