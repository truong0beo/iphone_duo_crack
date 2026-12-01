import * as THREE from './vendor/three.module.min.js';
import { HALF_WIDTH, INNER_CAMERA } from './model.js?v=bilingual';

export const poses = {
  fold: {
    angle: 60, x: -0.025, y: 0.025, z: 0, zoom: 1.04,
    description: 'Kéo sang phải để mở nửa màn hình bên trái. Kéo sang trái để gập máy lại.',
    descriptionEn: 'Drag right to unfold the left half. Drag left to fold it back.',
  },
  landscape: {
    angle: 180, x: 0, y: 0, z: 0, zoom: 1.01,
    description: 'Mở hết bản lề để nhìn thẳng vào màn hình trong theo chiều ngang.',
    descriptionEn: 'Open the hinge fully to view the inner display in landscape.',
  },
  portrait: {
    angle: 180, x: -0.12, y: 0.11, z: 1.57, zoom: 1.03,
    description: 'Nhìn thẳng vào màn hình trong khi máy xoay dọc.',
    descriptionEn: 'View the inner display with the phone in portrait orientation.',
  },
  closed: {
    angle: 0, x: -0.02, y: -0.16, z: 0.025, zoom: 1.11,
    description: 'Gập hai nửa thân máy lại để quan sát màn hình ngoài và độ dày của máy.',
    descriptionEn: 'Fold both halves to see the outer display and the thickness of the folded phone.',
  },
  rightAngle: {
    angle: 90, x: 0.24, y: -0.10, z: Math.PI / 2, zoom: 1.16,
    laptopMix: 1,
    description: 'Nửa trên dựng ở góc 90° để xem video, nửa dưới nằm ngang để điều khiển phát.',
    descriptionEn: 'The top half plays video at a 90° angle. Playback controls sit on the flat lower half.',
  },
  tent: {
    angle: 48, x: Math.PI * 48 / 360, y: 0.32, z: -Math.PI / 2, zoom: 1.16,
    tentMix: 1,
    description: 'Máy tựa trên hai cạnh như chữ A, với màn hình ngoài hiển thị đồng hồ và lịch.',
    descriptionEn: 'The phone rests on its edges, with a clock and calendar on the outer display.',
  },
  detail: {
    angle: 35, x: 0.12, y: 1.45, z: -0.24, zoom: 1.4,
    focus: [0.14, 0.12, 0.13],
    description: 'Nhìn từ phía bản lề titan khi máy mở hé.',
    descriptionEn: 'Look along the titanium hinge with the phone partly unfolded.',
  },
  frontCamera: {
    angle: 180, x: 0.09, y: -0.16, z: -0.14, zoom: 3.15,
    focus: [INNER_CAMERA[0] - 0.20, INNER_CAMERA[1] - 0.25, INNER_CAMERA[2]],
    description: 'Tìm vệt tròn mờ sát mép trên, ngay giữa nửa màn hình bên phải.',
    descriptionEn: 'Look for a faint circle near the top, centered on the right half of the display.',
  },
  rearCamera: {
    angle: 0, x: 0.18, y: Math.PI - 0.23, z: 0.13, zoom: 1.80,
    focus: [HALF_WIDTH / 2 + 0.25, 0.78, -0.08],
    description: 'Nhìn từ mặt lưng khi gập máy để soi hai ống kính và đèn flash.',
    descriptionEn: 'View the folded phone from the back to see both lenses and the flash.',
  },
  side: {
    angle: 0, x: -0.11, y: -1.37, z: -0.19, zoom: 2.35,
    focus: [HALF_WIDTH, 0.17, 0.08],
    description: 'Nút Touch ID nhô lên, nút Tác vụ nằm thấp hơn và gần sát khung.',
    descriptionEn: 'The Touch ID button protrudes. The Action button below sits nearly flush with the frame.',
  },
  bottom: {
    angle: 0, x: -1.35, y: -0.10, z: 0.04, zoom: 1.83,
    focus: [HALF_WIDTH / 2, -1.48, 0.08],
    description: 'Cổng USB‑C ở nửa trên và hai dãy lỗ loa ở nửa dưới khi gập máy.',
    descriptionEn: 'When folded, the USB‑C port is on the upper half and both speaker grilles are on the lower half.',
  },
  orbit: {
    angle: 180, x: -0.025, y: 0.025, z: 0, zoom: 1.07,
    description: 'Kéo mô hình để xem mặt trước, mặt sau và các cạnh.',
    descriptionEn: 'Drag the model to see its front, back, and edges.',
  },
};

export function sampleFoldMotion(degrees, reducedMotion) {
  const progress = THREE.MathUtils.smoothstep(degrees, 0, 180);
  const sweep = reducedMotion ? 0 : Math.sin(Math.PI * progress);
  const earlyTurn = THREE.MathUtils.smoothstep(degrees, 0, 22)
    * (1 - THREE.MathUtils.smoothstep(degrees, 22, 60));
  const innerGlow = 0.25 * THREE.MathUtils.smoothstep(degrees, 0, 26);
  const innerReveal = 0.75 * THREE.MathUtils.smoothstep(degrees, 18, 111);
  const open = poses.fold;
  const closed = reducedMotion ? open : poses.closed;

  return {
    x: THREE.MathUtils.lerp(closed.x, open.x, progress) - 0.12 * sweep,
    y: THREE.MathUtils.lerp(closed.y, open.y, progress) + 0.32 * sweep - (reducedMotion ? 0 : 0.26 * earlyTurn),
    z: THREE.MathUtils.lerp(closed.z, open.z, progress) + 0.075 * sweep,
    zoom: THREE.MathUtils.lerp(closed.zoom, open.zoom, progress) - 0.028 * sweep,
    lift: 0.085 * sweep,
    outer: 1 - THREE.MathUtils.smoothstep(degrees, 23, 88),
    inner: innerGlow + innerReveal,
  };
}

// The interactive viewer and the scroll preview use the same model placement.
export function positionPhone(position, degrees, laptop = 0, tent = 0, lift = 0) {
  const closure = (1 + Math.cos(THREE.MathUtils.degToRad(degrees))) / 2;
  return position.set(
    -HALF_WIDTH * 0.46 * closure * (1 - laptop - tent) - 1.0 * laptop - 1.09 * tent,
    lift,
    -0.85 * laptop - 0.30 * tent,
  );
}
