import * as THREE from './vendor/three.module.min.js';
import { createPhone } from './model.js?v=bilingual';
import { poses, positionPhone, sampleFoldMotion } from './poses.js?v=bilingual';
import { language, localize } from './language.js?v=language-fade';

const stage = document.querySelector('#stage');
const modelArea = document.querySelector('#model-area');
const fallback = document.querySelector('#model-fallback');
const reset = document.querySelector('#reset');
const angleOutput = document.querySelector('#angle');
const slider = document.querySelector('#hinge');
const description = document.querySelector('#view-description');
const buttons = [...document.querySelectorAll('[data-pose]')];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const arLink = document.querySelector('#ar-link');
const arSupported = arLink.relList.supports?.('ar');
const arLabel = document.querySelector('#ar-label');
const stageLabel = document.querySelector('#stage-label');
const stageInstruction = document.querySelector('#stage-instruction');

if (arSupported) {
  arLink.removeAttribute('download');
} else {
  arLink.removeAttribute('rel');
}

let activePose = 'fold';
let drag = null;
let hingeGesture = null;
let hingeRelease = null;
let poseTransition = null;
const poseDuration = 1120;
const orbitEntryDuration = 850;
const viewRotation = new THREE.Quaternion();
const target = { ...poses.fold, foldMix: 1, laptopMix: 0, tentMix: 0, orbitX: 0, orbitY: 0,
  focusX: 0, focusY: 0, focusZ: 0, focusMix: 0 };
const current = { ...target };
const display = { power: 1, laptopMix: 0, tentMix: 0 };
let animate = () => {};
let setScreenLanguage;

const motionProperties = ['angle', 'zoom', 'foldMix', 'laptopMix', 'tentMix', 'orbitX', 'orbitY',
  'focusX', 'focusY', 'focusZ', 'focusMix'];
const detentDistance = 14;
const velocityWindow = 80;
const coastDamping = 16;
const maxReleaseSpeed = 280;
const minReleaseSpeed = 48;

function foldDetent(degrees) {
  if (degrees <= detentDistance) return 0;
  if (degrees >= 180 - detentDistance) return 180;
  return null;
}

function describeAngle(degrees) {
  slider.setAttribute('aria-valuetext', localize(`${degrees} độ`, `${degrees} ${degrees === 1 ? 'degree' : 'degrees'}`));
}

function updateViewerLanguage() {
  arLabel.textContent = arSupported
    ? localize('Xem trong không gian', 'View in your space')
    : localize('Tải mô hình AR', 'Download AR model');
  stageLabel.textContent = modelArea.hidden
    ? localize('Xem thiết kế', 'Design preview')
    : localize('Mô hình 3D', '3D model');
  stageInstruction.textContent = modelArea.hidden
    ? localize('Dùng thanh bên để gập và mở', 'Use the slider to fold and unfold')
    : localize('Kéo mô hình để xoay', 'Drag the model to rotate');
  description.textContent = localize(target.description, target.descriptionEn);
  describeAngle(slider.valueAsNumber);
  setScreenLanguage?.(language);
  animate();
}

function writeSliderAngle(degrees) {
  if (slider.valueAsNumber !== degrees) slider.valueAsNumber = degrees;
  const label = `${degrees}°`;
  if (angleOutput.value === label) return;
  slider.style.setProperty('--fill', `${degrees / 1.8}%`);
  describeAngle(degrees);
  angleOutput.value = label;
}

function changeAngle(degrees) {
  hingeRelease = null;
  poseTransition = null;
  target.angle = degrees;
  const detent = hingeGesture ? foldDetent(degrees) : null;
  if (detent !== null && !motion.matches) {
    const proximity = 1 - Math.abs(detent - degrees) / detentDistance;
    target.angle = THREE.MathUtils.lerp(degrees, detent, 0.6 * proximity ** 2);
  }
  writeSliderAngle(degrees);
  animate();
}

function sampleHingePointer(gesture, event) {
  const { samples } = gesture;
  samples.push({ x: event.clientX, time: event.timeStamp });
  const cutoff = event.timeStamp - velocityWindow;
  while (samples.length > 2 && samples[1].time <= cutoff) samples.shift();
}

function releaseSpeed(gesture, event) {
  sampleHingePointer(gesture, event);
  const { samples } = gesture;
  let firstIndex = 0;
  let direction = 0;
  for (let index = samples.length - 1; index > 0; index -= 1) {
    const delta = samples[index].x - samples[index - 1].x;
    if (Math.abs(delta) < 1) continue;
    if (direction && direction !== Math.sign(delta)) {
      firstIndex = index;
      break;
    }
    direction = Math.sign(delta);
  }
  const first = samples[firstIndex];
  const second = samples[firstIndex + 1];
  const cutoff = Math.max(first.time, event.timeStamp - velocityWindow);
  const elapsed = event.timeStamp - cutoff;
  if (elapsed < 12 || gesture.trackWidth <= 0) return 0;

  // Interpolate the sample at the start of the window. Pausing before release
  // makes both ends of the window coincide, so an old flick cannot carry over.
  const fraction = second.time > first.time ? (cutoff - first.time) / (second.time - first.time) : 0;
  const start = THREE.MathUtils.lerp(first.x, second.x, fraction);
  const speed = (event.clientX - start) * 180000 / (gesture.trackWidth * elapsed);
  if (Math.abs(speed) < minReleaseSpeed) return 0;
  return THREE.MathUtils.clamp(speed, -maxReleaseSpeed, maxReleaseSpeed);
}

function startHingeRelease(degrees, velocity) {
  const detent = foldDetent(degrees);
  const direction = Math.sign(velocity);
  const snap = detent !== null && (!direction || direction === Math.sign(detent - degrees));
  if (degrees === 0 || degrees === 180 || (!snap && !velocity)) return;
  hingeRelease = {
    direction: snap ? Math.sign(detent - degrees) : direction,
    velocity: snap ? 0 : velocity,
  };
  target.angle = snap ? detent : degrees;
  animate();
}

function advanceHingeRelease(dt, reducedMotion) {
  const { direction, velocity } = hingeRelease;
  if (!velocity) return;

  const decay = reducedMotion ? 1 : Math.exp(-coastDamping * dt);
  const travel = velocity * (1 - decay) / coastDamping;
  const angle = THREE.MathUtils.clamp(target.angle + travel, 0, 180);
  const detent = foldDetent(angle);
  if ((detent === 0 && direction < 0) || (detent === 180 && direction > 0)) {
    target.angle = detent;
    hingeRelease.velocity = 0;
  } else {
    hingeRelease.velocity = reducedMotion || Math.abs(velocity * decay) < 7 ? 0 : velocity * decay;
    target.angle = hingeRelease.velocity ? angle : Math.round(angle);
  }
}

function syncReleasedThumb(degrees) {
  const displayed = slider.valueAsNumber;
  const rounded = Math.round(degrees);
  // During a fast release the renderer may still be catching up with the pointer.
  const next = hingeRelease.direction < 0 ? Math.min(displayed, rounded) : Math.max(displayed, rounded);
  writeSliderAngle(next);
  if (!hingeRelease.velocity && degrees === target.angle) hingeRelease = null;
}

function selectPose(id, angle = poses[id].angle, duration = 0) {
  const samePose = activePose === id && target.angle === angle;
  if (duration && samePose && poseTransition && id !== 'orbit') return;
  activePose = id;
  const { focus } = poses[id];
  const [focusX = 0, focusY = 0, focusZ = 0] = focus ?? [];
  Object.assign(target, { laptopMix: 0, tentMix: 0 }, poses[id], {
    foldMix: id === 'fold' ? 1 : 0, orbitX: 0, orbitY: 0,
    focusX, focusY, focusZ, focusMix: Number(Boolean(focus)),
  });
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.pose === id));
  description.textContent = localize(target.description, target.descriptionEn);
  changeAngle(angle);
  if (duration && !motion.matches && !modelArea.hidden) {
    current.orbitY = THREE.MathUtils.euclideanModulo(current.orbitY + Math.PI, 2 * Math.PI) - Math.PI;
    poseTransition = {
      from: { ...current }, rotation: viewRotation.clone(), duration, start: null,
      fadeDisplay: !samePose || display.power < 1, displayPower: display.power,
    };
  }
}

function updateDisplay(transition, phase, alpha) {
  const { lerp, smoothstep } = THREE.MathUtils;
  if (transition?.fadeDisplay) {
    // Swap the artwork while the display is off, between the two fades.
    display.power = transition.displayPower * (1 - smoothstep(phase, 0, 0.14))
      + smoothstep(phase, 0.35, 0.76);
    if (phase < 0.27) return true;
    alpha = 1;
  } else {
    display.power = lerp(display.power, 1, alpha);
    if (display.power >= 0.999) display.power = 1;
  }

  for (const layout of ['laptopMix', 'tentMix']) {
    const next = lerp(display[layout], target[layout], alpha);
    display[layout] = Math.abs(next - target[layout]) < 0.001 ? target[layout] : next;
  }
  return display.power < 1 || display.laptopMix !== target.laptopMix || display.tentMix !== target.tentMix;
}

function orbit(x, y) {
  if (x === 0 && y === 0) return;
  if (activePose !== 'orbit') selectPose('orbit', current.angle >= 108 ? 180 : 0, orbitEntryDuration);
  target.orbitX = THREE.MathUtils.clamp(target.orbitX + x, -1.18, 1.18);
  target.orbitY += y;
  animate();
}

function showStatic() {
  modelArea.hidden = true;
  reset.hidden = true;
  fallback.hidden = false;
  setScreenLanguage = undefined;
  animate = () => {
    if (hingeRelease) {
      hingeRelease.velocity = 0;
      target.angle = Math.round(target.angle);
      syncReleasedThumb(target.angle);
    }
    fallback.style.setProperty('--fallback-fold', `${180 - target.angle}deg`);
    const view = target.foldMix ? sampleFoldMotion(target.angle, motion.matches) : target;
    fallback.style.setProperty('--fallback-x', `${view.x}rad`);
    fallback.style.setProperty('--fallback-y', `${view.y}rad`);
    fallback.style.setProperty('--fallback-z', `${view.z}rad`);
    fallback.style.setProperty('--fallback-center', `${(target.angle - 180) / 4}%`);
    const poster = buttons.find(button => button.dataset.pose === activePose)?.dataset.poster;
    fallback.toggleAttribute('data-detail-poster', poster !== undefined);
    if (poster !== undefined) fallback.style.setProperty('--detail-poster-position', `${Number(poster) * 100 / 11}%`);
  };
  updateViewerLanguage();
}

function createStudio(renderer) {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x767b85);
  const geometry = new THREE.PlaneGeometry(1, 1);
  const cards = [
    { position: [-3.2, 3.2, 4.3], width: 5, height: 3.8, color: 0xfffbf2 },
    { position: [4.6, 0.9, 0.6], width: 1.9, height: 6, color: 0xe5ebf7 },
    { position: [-3.5, -0.8, -2], width: 2.4, height: 5.5, color: 0xe7eaf1 },
    { position: [0, 3.6, -4], width: 4.4, height: 1.8, color: 0xdadee9 },
  ];
  for (const card of cards) {
    const panel = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: card.color }));
    panel.position.set(...card.position);
    panel.scale.set(card.width, card.height, 1);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(studio, 0.05);
  pmrem.dispose();
  geometry.dispose();
  for (const panel of studio.children) panel.material.dispose();
  return environment;
}

function createShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const paint = canvas.getContext('2d');
  const gradient = paint.createRadialGradient(64, 64, 2, 64, 64, 64);
  gradient.addColorStop(0, '#0d0711a0');
  gradient.addColorStop(0.5, '#0d071150');
  gradient.addColorStop(1, '#0d071100');
  paint.fillStyle = gradient;
  paint.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.7, 0.56),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }),
  );
  shadow.position.set(0, -1.72, -2.8);
  return shadow;
}

function configure3D() {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) return showStatic();

  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.13;
  canvas.setAttribute('aria-hidden', 'true');
  modelArea.append(canvas);

  const scene = new THREE.Scene();
  const environment = createStudio(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 1.1;
  scene.add(new THREE.HemisphereLight(0xf7f5ef, 0x87909b, 1.68));
  const key = new THREE.DirectionalLight(0xfff9ed, 2.1);
  key.position.set(-3, 5, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xe4edff, 1.85);
  rim.position.set(5, 3, -6);
  scene.add(rim);

  const orbitGroup = new THREE.Group();
  const poseGroup = new THREE.Group();
  const { phone, setFold, setWallpaper, setDisplayLevels, setPoseScreens, setLanguage } = createPhone(undefined, language);
  setScreenLanguage = setLanguage;
  scene.add(createShadow(), orbitGroup);
  orbitGroup.add(poseGroup);
  poseGroup.add(phone);

  const camera = new THREE.PerspectiveCamera(31, 1, 0.1, 60);
  const lerp = THREE.MathUtils.lerp;
  const viewEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const desiredRotation = new THREE.Quaternion();
  const cameraFocus = new THREE.Vector3();
  const orientation = (fold, blend) => desiredRotation.setFromEuler(viewEuler.set(
    lerp(target.x, fold.x, blend), lerp(target.y, fold.y, blend), lerp(target.z, fold.z, blend),
  ));
  viewRotation.copy(orientation(sampleFoldMotion(current.angle, motion.matches), current.foldMix));
  let renderedAngle = 180;
  let animation = 0;
  let previous = 0;
  let available = true;

  function render(time) {
    animation = 0;
    if (!available) return;
    const dt = previous ? Math.min((time - previous) / 1000, 0.048) : 1 / 60;
    previous = time;
    const reducedMotion = motion.matches;
    const poseAlpha = reducedMotion ? 1 : 1 - Math.exp(-14 * dt);
    if (hingeRelease) advanceHingeRelease(dt, reducedMotion);
    const foldResponse = hingeRelease && !hingeRelease.velocity ? 18 : 32;
    const foldAlpha = reducedMotion ? 1 : 1 - Math.exp(-foldResponse * dt);
    let moving = Boolean(hingeRelease?.velocity);
    const transition = poseTransition;
    let phase = 1;
    if (transition && !reducedMotion) {
      transition.start ??= time;
      phase = Math.min((time - transition.start) / transition.duration, 1);
      moving ||= phase < 1;
    }
    const progress = THREE.MathUtils.smootherstep(phase, 0, 1);
    if (phase === 1) poseTransition = null;
    for (const prop of motionProperties) {
      const orbitInput = activePose === 'orbit' && (prop === 'orbitX' || prop === 'orbitY');
      if (transition && !orbitInput) {
        current[prop] = lerp(transition.from[prop], target[prop], progress);
        continue;
      }
      const alpha = prop === 'angle' && current.foldMix > 0.99 ? foldAlpha : poseAlpha;
      const next = lerp(current[prop], target[prop], alpha);
      const tolerance = prop === 'angle' ? 0.035 : 0.0008;
      if (Math.abs(target[prop] - next) <= tolerance) {
        current[prop] = target[prop];
      } else {
        current[prop] = next;
        moving = true;
      }
    }

    if (hingeRelease) syncReleasedThumb(current.angle);

    // The camera and both displays share the rendered angle, including when a drag reverses.
    const fold = sampleFoldMotion(current.angle, reducedMotion);
    const blend = current.foldMix;
    positionPhone(phone.position, current.angle, current.laptopMix, current.tentMix, fold.lift * blend);
    if (renderedAngle !== current.angle) {
      setFold(current.angle);
      renderedAngle = current.angle;
    }
    const displayMoving = updateDisplay(reducedMotion ? null : transition, phase, poseAlpha);
    moving ||= displayMoving;
    setDisplayLevels(lerp(1, fold.outer, blend), lerp(1, fold.inner, blend), reducedMotion, display.power);
    setPoseScreens(display.laptopMix, display.tentMix);
    if (transition) {
      const destination = orientation(sampleFoldMotion(target.angle, reducedMotion), target.foldMix);
      viewRotation.slerpQuaternions(transition.rotation, destination, progress);
    } else {
      const destination = orientation(fold, blend);
      if (reducedMotion || viewRotation.angleTo(destination) < 0.0008) viewRotation.copy(destination);
      else {
        viewRotation.slerp(destination, foldAlpha);
        moving = true;
      }
    }
    poseGroup.quaternion.copy(viewRotation);
    orbitGroup.rotation.set(current.orbitX, current.orbitY, 0, 'YXZ');
    cameraFocus.set(current.focusX, current.focusY, current.focusZ)
      .addScaledVector(phone.position, current.focusMix).applyQuaternion(viewRotation);
    camera.position.x = cameraFocus.x;
    camera.position.y = cameraFocus.y;
    camera.zoom = lerp(current.zoom, fold.zoom, blend);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    if (moving) animate();
    else previous = 0;
  }

  animate = () => {
    if (!animation && available) animation = requestAnimationFrame(render);
  };

  function resize() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    const ratio = width / Math.max(height, 1);
    const extent = Math.max(2.65, 2.86 / ratio);
    camera.aspect = ratio;
    camera.position.z = extent / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    renderer.setSize(width, height, false);
    animate();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  const handleMotion = () => animate();
  motion.addEventListener('change', handleMotion);
  canvas.addEventListener('webglcontextlost', () => {
    available = false;
    cancelAnimationFrame(animation);
    observer.disconnect();
    motion.removeEventListener('change', handleMotion);
    environment.dispose();
    showStatic();
  });

  const wallpaper = new Image();
  wallpaper.src = new URL('./dune-wallpaper.jpg', import.meta.url);
  wallpaper.decode().then(() => {
    if (!available) return;
    setWallpaper(wallpaper);
    animate();
  }, () => { /* Keep the built-in illustration if the photo cannot be loaded. */ });

  resize();
  modelArea.hidden = false;
  reset.hidden = false;
  fallback.hidden = true;
}

for (const button of buttons) {
  button.addEventListener('click', () => {
    hingeGesture = null;
    selectPose(button.dataset.pose, undefined, poseDuration);
  });
}

slider.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  hingeGesture = { id: event.pointerId, changed: false, trackWidth: slider.clientWidth, samples: [] };
  sampleHingePointer(hingeGesture, event);
  if (hingeRelease) changeAngle(slider.valueAsNumber);
});
slider.addEventListener('input', () => {
  const degrees = slider.valueAsNumber;
  if (hingeGesture) hingeGesture.changed = true;
  if (activePose === 'fold') changeAngle(degrees);
  else selectPose('fold', degrees);
});
window.addEventListener('pointermove', event => {
  if (hingeGesture?.id === event.pointerId) sampleHingePointer(hingeGesture, event);
}, { passive: true });
window.addEventListener('pointerup', event => {
  const gesture = hingeGesture;
  if (gesture?.id !== event.pointerId) return;
  const velocity = motion.matches || modelArea.hidden ? 0 : releaseSpeed(gesture, event);

  // Let the native range apply its last pointer input before reading the release value.
  requestAnimationFrame(() => {
    if (hingeGesture !== gesture) return;
    hingeGesture = null;
    if (!gesture.changed || activePose !== 'fold') return;

    startHingeRelease(slider.valueAsNumber, velocity);
  });
});
window.addEventListener('pointercancel', event => {
  if (hingeGesture?.id !== event.pointerId) return;
  hingeGesture = null;
  if (activePose === 'fold') changeAngle(slider.valueAsNumber);
});

reset.addEventListener('click', () => {
  if (activePose === 'orbit') selectPose('orbit', target.angle, orbitEntryDuration);
});

modelArea.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  modelArea.setPointerCapture(event.pointerId);
  modelArea.classList.add('is-dragging');
});
modelArea.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  orbit((event.clientY - drag.y) * 0.0052, (event.clientX - drag.x) * 0.0068);
  drag.x = event.clientX;
  drag.y = event.clientY;
});
function stopDrag(event) {
  if (drag?.id !== event.pointerId) return;
  drag = null;
  modelArea.classList.remove('is-dragging');
}
modelArea.addEventListener('pointerup', stopDrag);
modelArea.addEventListener('pointercancel', stopDrag);
modelArea.addEventListener('lostpointercapture', stopDrag);

modelArea.addEventListener('keydown', event => {
  const directions = { ArrowUp: [-0.14, 0], ArrowDown: [0.14, 0], ArrowLeft: [0, -0.18], ArrowRight: [0, 0.18] };
  const direction = directions[event.key];
  if (!direction) return;
  event.preventDefault();
  orbit(...direction);
});

const requestedPose = new URLSearchParams(location.search).get('pose');
if (buttons.some(button => button.dataset.pose === requestedPose)) {
  selectPose(requestedPose);
  Object.assign(current, target);
}

try {
  configure3D();
  updateViewerLanguage();
} catch (error) {
  console.warn('iPhone Duo WebGL renderer is unavailable.', error);
  showStatic();
}
document.addEventListener('reviewlanguagechange', updateViewerLanguage);

