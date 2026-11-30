import * as THREE from './vendor/three.module.min.js';
import { HALF_WIDTH } from './model.js';

export const poses = {
  fold: {
    angle: 60, x: -0.025, y: 0.025, z: 0, zoom: 1.04,
    description: 'Kéo sang phải để mở nửa màn hình bên trái. Kéo sang trái để gập máy lại.',
  },
  landscape: {
    angle: 180, x: 0, y: 0, z: 0, zoom: 1.01,
    description: 'Mở hết bản lề để nhìn thẳng vào màn hình trong theo chiều ngang.',
  },
  portrait: {
    angle: 180, x: -0.12, y: 0.11, z: 1.57, zoom: 1.03,
    description: 'Nhìn thẳng vào màn hình trong khi máy xoay dọc.',
  },
  closed: {
    angle: 0, x: -0.02, y: -0.16, z: 0.025, zoom: 1.11,
    description: 'Gập hai nửa thân máy lại để quan sát màn hình ngoài và độ dày của máy.',
  },
  rightAngle: {
    angle: 90, x: 0.24, y: -0.10, z: Math.PI / 2, zoom: 1.16,
    laptopMix: 1,
    description: 'Nửa trên dựng ở góc 90° để xem video, nửa dưới nằm ngang để điều khiển phát.',
  },
  tent: {
    angle: 48, x: Math.PI * 48 / 360, y: 0.32, z: -Math.PI / 2, zoom: 1.16,
    tentMix: 1,
    description: 'Máy tựa trên hai cạnh như chữ A, với màn hình ngoài hiển thị đồng hồ và lịch.',
  },
  detail: {
    angle: 135, x: -0.23, y: 2.81, z: -0.12, zoom: 1.09,
    description: 'Xem gần hơn cụm camera, mép khung và phần vỏ quanh bản lề.',
  },
  orbit: {
    angle: 180, x: -0.025, y: 0.025, z: 0, zoom: 1.07,
    description: 'Kéo mô hình để xem mặt trước, mặt sau và các cạnh.',
  },
};

export function sampleFoldMotion(degrees, reducedMotion) {
  const progress = THREE.MathUtils.smoothstep(degrees, 0, 180);
  const sweep = reducedMotion ? 0 : Math.sin(Math.PI * progress);
  const open = poses.fold;
  const closed = reducedMotion ? open : poses.closed;

  return {
    x: THREE.MathUtils.lerp(closed.x, open.x, progress) - 0.12 * sweep,
    y: THREE.MathUtils.lerp(closed.y, open.y, progress) + 0.32 * sweep,
    z: THREE.MathUtils.lerp(closed.z, open.z, progress) + 0.075 * sweep,
    zoom: THREE.MathUtils.lerp(closed.zoom, open.zoom, progress) - 0.028 * sweep,
    lift: 0.085 * sweep,
    outer: 1 - THREE.MathUtils.smoothstep(degrees, 23, 88),
    inner: THREE.MathUtils.smoothstep(degrees, 31, 111),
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
