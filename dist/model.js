import * as THREE from './vendor/three.module.min.js';

const HEIGHT = 3.32;
export const METERS_PER_UNIT = 0.1178 / HEIGHT;
const OPEN_WIDTH = 0.1646 / METERS_PER_UNIT;
const DEPTH = 0.0052 / METERS_PER_UNIT;
const CLOSED_DEPTH = 0.0113 / METERS_PER_UNIT;
const GAP = 0.056;
export const HALF_WIDTH = (OPEN_WIDTH - GAP) / 2;

const CORNER = 0.235;
const SCREEN_Z = DEPTH / 2 + 0.002;
const INNER_WIDTH = OPEN_WIDTH - 0.042;
const INNER_HEIGHT = HEIGHT - 0.052;
const FOLD_ZONE = 0.105;
const underDisplayUV = [0.75, 0.056];
export const INNER_CAMERA = [(underDisplayUV[0] - 0.5) * INNER_WIDTH, (0.5 - underDisplayUV[1]) * INNER_HEIGHT, SCREEN_Z];
const systemFont = '-apple-system, BlinkMacSystemFont, system-ui, "Helvetica Neue", Helvetica, Arial, sans-serif';
const textFont = `"SF Pro Text", ${systemFont}`;
const displayFont = `"SF Pro Display", ${systemFont}`;

function outline(width, height, radius, hingeRadius = radius, hingeSide = 0) {
  const x = width / 2;
  const y = height / 2;
  const left = hingeSide === -1 ? hingeRadius : radius;
  const right = hingeSide === 1 ? hingeRadius : radius;
  const shape = new THREE.Shape();
  shape.moveTo(-x + left, -y);
  shape.lineTo(x - right, -y);
  shape.quadraticCurveTo(x, -y, x, -y + right);
  shape.lineTo(x, y - right);
  shape.quadraticCurveTo(x, y, x - right, y);
  shape.lineTo(-x + left, y);
  shape.quadraticCurveTo(-x, y, -x, y - left);
  shape.lineTo(-x, -y + left);
  shape.quadraticCurveTo(-x, -y, -x + left, -y);
  return shape;
}

function solid(width, height, radius, depth, bevel, hingeSide = 0) {
  const geometry = new THREE.ExtrudeGeometry(
    outline(width - 2 * bevel, height - 2 * bevel, radius, 0.018, hingeSide),
    { depth: depth - 2 * bevel, steps: 1, curveSegments: 12, bevelSegments: 3,
      bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel },
  );
  return geometry.translate(0, 0, -depth / 2 + bevel);
}

function backMark() {
  const fruit = new THREE.Shape();
  fruit.moveTo(0, 0.16);
  fruit.bezierCurveTo(-0.074, 0.16, -0.11, 0.21, -0.178, 0.19);
  fruit.bezierCurveTo(-0.282, 0.158, -0.304, 0.048, -0.267, -0.055);
  fruit.bezierCurveTo(-0.238, -0.14, -0.181, -0.225, -0.122, -0.22);
  fruit.bezierCurveTo(-0.073, -0.22, -0.046, -0.187, 0.002, -0.187);
  fruit.bezierCurveTo(0.056, -0.187, 0.078, -0.219, 0.121, -0.214);
  fruit.bezierCurveTo(0.172, -0.208, 0.223, -0.135, 0.251, -0.065);
  fruit.bezierCurveTo(0.146, -0.031, 0.137, 0.094, 0.216, 0.15);
  fruit.bezierCurveTo(0.149, 0.231, 0.065, 0.187, 0, 0.16);

  const leaf = new THREE.Shape();
  leaf.moveTo(-0.002, 0.185);
  leaf.bezierCurveTo(-0.008, 0.246, 0.044, 0.309, 0.123, 0.317);
  leaf.bezierCurveTo(0.118, 0.237, 0.062, 0.178, -0.002, 0.185);
  return new THREE.ShapeGeometry([fruit, leaf], 18);
}

function coverSurface(width, height) {
  const geometry = new THREE.ShapeGeometry(outline(width, height, 0.21, 0.026, -1), 20);
  const points = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let index = 0; index < points.count; index += 1) {
    uv.setXY(index, points.getX(index) / width + 0.5, points.getY(index) / height + 0.5);
  }
  return geometry;
}

function paintWallpaper(inside, photo) {
  const canvas = document.createElement('canvas');
  canvas.width = inside ? 1440 : 720;
  canvas.height = 1024;
  const paint = canvas.getContext('2d');
  paint.scale(canvas.width, canvas.height);

  if (inside) {
    paint.fillStyle = '#101414';
    paint.fillRect(0, 0, 1, 1);
    const x = 0.0107;
    const y = 0.014;
    const rx = 0.038;
    const ry = 0.052;
    paint.beginPath();
    paint.moveTo(x + rx, y);
    paint.lineTo(1 - x - rx, y);
    paint.quadraticCurveTo(1 - x, y, 1 - x, y + ry);
    paint.lineTo(1 - x, 1 - y - ry);
    paint.quadraticCurveTo(1 - x, 1 - y, 1 - x - rx, 1 - y);
    paint.lineTo(x + rx, 1 - y);
    paint.quadraticCurveTo(x, 1 - y, x, 1 - y - ry);
    paint.lineTo(x, y + ry);
    paint.quadraticCurveTo(x, y, x + rx, y);
    paint.closePath();
    paint.clip();
  }

  if (photo) {
    const aspect = canvas.width / canvas.height;
    const cropWidth = Math.min(photo.width, photo.height * aspect);
    const cropHeight = Math.min(photo.height, photo.width / aspect);
    paint.drawImage(photo, (photo.width - cropWidth) / 2, (photo.height - cropHeight) / 2,
      cropWidth, cropHeight, 0, 0, 1, 1);
  } else {
    paintDunes(paint);
  }

  paint.save();
  const clockX = inside ? 0.5 : 0.49;
  paint.setTransform(1, 0, 0, 1, 0, 0);
  paint.fillStyle = '#f6fbffec';
  paint.font = `300 ${canvas.height * 0.2}px ${displayFont}`;
  paint.textAlign = 'center';
  paint.textBaseline = 'alphabetic';
  paint.fillText('09:41', canvas.width * clockX, canvas.height * 0.285, canvas.height * (inside ? 0.40 : 0.52));
  if (inside) {
    const [u, v] = underDisplayUV;
    const x = canvas.width * u;
    const y = canvas.height * v;
    const patch = paint.createRadialGradient(x - 1, y - 1, 1, x, y, 14);
    patch.addColorStop(0, 'rgba(40, 50, 66, .115)');
    patch.addColorStop(.55, 'rgba(47, 55, 72, .075)');
    patch.addColorStop(1, 'rgba(54, 60, 76, 0)');
    paint.fillStyle = patch;
    paint.fillRect(x - 14, y - 14, 28, 28);
    paint.beginPath();
    paint.arc(x, y, 8.1, 0, 2 * Math.PI);
    paint.strokeStyle = 'rgba(43, 54, 72, .17)';
    paint.lineWidth = 1.4;
    paint.stroke();
  }
  paint.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function paintDunes(paint) {
  const sky = paint.createLinearGradient(0, 0.03, 0.46, 0.76);
  sky.addColorStop(0, '#1a3449');
  sky.addColorStop(0.35, '#658196');
  sky.addColorStop(0.69, '#98aca0');
  sky.addColorStop(1, '#efd1a7');
  paint.fillStyle = sky;
  paint.fillRect(0, 0, 1, 1);

  const light = paint.createRadialGradient(0.69, 0.40, 0.04, 0.69, 0.40, 0.58);
  light.addColorStop(0, '#fff0c495');
  light.addColorStop(1, '#fff0c400');
  paint.fillStyle = light;
  paint.fillRect(0, 0, 1, 1);

  const hills = [
    { y: 0.51, curve: [0.08, -0.17, -0.13, 0.12], colors: ['#575e58', '#7b8272', '#b6a186'] },
    { y: 0.60, curve: [-0.04, 0.06, -0.16, -0.05], colors: ['#5f6259', '#9b977d', '#ceac80'] },
    { y: 0.68, curve: [-0.06, 0.23, -0.21, -0.01], colors: ['#55574c', '#a99878', '#eaca9d'] },
    { y: 0.78, curve: [0.02, -0.19, 0.10, -0.11], colors: ['#4e483e', '#8a765c', '#c6a578'] },
    { y: 0.87, curve: [-0.08, 0.11, -0.19, 0.035], colors: ['#353a37', '#6d624e', '#a68860'] },
  ];
  for (const { y, colors, curve } of hills) {
    const [start, left, right, end] = curve;
    const shading = paint.createLinearGradient(0.06, y + 0.30, 0.84, y - 0.16);
    shading.addColorStop(0, colors[0]);
    shading.addColorStop(0.49, colors[1]);
    shading.addColorStop(1, colors[2]);
    paint.beginPath();
    paint.moveTo(-0.04, y + start);
    paint.bezierCurveTo(0.32, y + left, 0.68, y + right, 1.04, y + end);
    paint.lineTo(1.04, 1.02);
    paint.lineTo(-0.04, 1.02);
    paint.closePath();
    paint.fillStyle = shading;
    paint.fill();
    paint.beginPath();
    paint.moveTo(-0.04, y + start);
    paint.bezierCurveTo(0.32, y + left, 0.68, y + right, 1.04, y + end);
    paint.strokeStyle = '#fff0be36';
    paint.lineWidth = 0.0017;
    paint.stroke();
  }

}

function makeFlexibleSurface(width, height, radius) {
  const limit = width / 2;
  const edge = limit - radius;
  const columns = [];
  for (let i = 0; i < 8; i += 1) columns.push(-limit + radius * i / 8);
  columns.push(-edge, -FOLD_ZONE);
  for (let i = 1; i <= 16; i += 1) columns.push(-FOLD_ZONE + 2 * FOLD_ZONE * i / 16);
  columns.push(edge);
  for (let i = 1; i <= 8; i += 1) columns.push(edge + radius * i / 8);

  const rows = 8;
  const positions = new Float32Array(columns.length * (rows + 1) * 3);
  const uv = [];
  const indices = [];
  for (const [column, x] of columns.entries()) {
    const cornerX = Math.max(0, Math.abs(x) - edge);
    const yLimit = height / 2 - radius + Math.sqrt(Math.max(0, radius ** 2 - cornerX ** 2));
    for (let row = 0; row <= rows; row += 1) {
      const vertex = column * (rows + 1) + row;
      const y = (2 * row / rows - 1) * yLimit;
      positions[vertex * 3 + 1] = y;
      uv.push(x / width + 0.5, y / height + 0.5);
      if (column && row) {
        const left = vertex - rows - 1;
        indices.push(left - 1, vertex - 1, vertex, left - 1, vertex, left);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));

  function bend(leftFoldAngle, offset, z) {
    const theta = -leftFoldAngle;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    const xEnd = cos * FOLD_ZONE + sin * z;
    const zEnd = -sin * FOLD_ZONE + cos * z + offset;
    // Shorter tangents at tighter angles keep the glass clear of the chassis.
    const bendAmount = Math.min(1, Math.abs(theta) / (Math.PI / 3));
    const handle = FOLD_ZONE * THREE.MathUtils.lerp(2 / 3, 0.23, bendAmount);
    const start = new THREE.Vector2(-FOLD_ZONE, z);
    const firstHandle = new THREE.Vector2(-FOLD_ZONE + handle, z);
    const lastHandle = new THREE.Vector2(xEnd - cos * handle, zEnd + sin * handle);
    const curve = new THREE.CubicBezierCurve(start, firstHandle, lastHandle, new THREE.Vector2(xEnd, zEnd));
    const point = new THREE.Vector2();

    for (const [column, worldX] of columns.entries()) {
      const x = -worldX;
      let px = x;
      let pz = z;
      // The center strip connects both glass planes with matching tangents.
      if (x >= FOLD_ZONE) {
        px = cos * x + sin * z;
        pz = -sin * x + cos * z + offset;
      } else if (x > -FOLD_ZONE) {
        curve.getPoint((x + FOLD_ZONE) / (2 * FOLD_ZONE), point);
        px = point.x;
        pz = point.y;
      }
      for (let row = 0; row <= rows; row += 1) {
        const position = (column * (rows + 1) + row) * 3;
        positions[position] = -px;
        positions[position + 2] = pz;
      }
    }

    geometry.getAttribute('position').needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  }

  return { geometry, bend };
}

function place(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function paintPoseTexture(pose, wallpaper, language) {
  const laptop = pose === 'laptop';
  const layout = document.createElement('canvas');
  layout.width = 1024;
  layout.height = laptop ? 1440 : 720;
  const paint = layout.getContext('2d');
  paint.fillStyle = laptop ? '#0e121d' : '#f6f1e7';
  paint.fillRect(0, 0, layout.width, layout.height);

  if (laptop) {
    const imageHeight = 720;
    if (wallpaper) {
      const aspect = layout.width / imageHeight;
      const cropWidth = Math.min(wallpaper.width, wallpaper.height * aspect);
      const cropHeight = Math.min(wallpaper.height, wallpaper.width / aspect);
      paint.drawImage(wallpaper, (wallpaper.width - cropWidth) / 2, (wallpaper.height - cropHeight) / 2,
        cropWidth, cropHeight, 0, 0, layout.width, imageHeight);
    } else {
      paint.save();
      paint.scale(layout.width, imageHeight);
      paintDunes(paint);
      paint.restore();
    }

    paint.fillStyle = '#1e2638';
    paint.fillRect(0, 720, 1024, 3);
    paint.fillStyle = '#34415c';
    paint.fillRect(116, 1194, 792, 8);
    paint.fillStyle = '#a5bafa';
    paint.fillRect(116, 1194, 320, 8);

    for (const [x, radius] of [[330, 36], [512, 62], [694, 36]]) {
      paint.beginPath();
      paint.arc(x, 1005, radius, 0, Math.PI * 2);
      paint.fillStyle = x === 512 ? '#c3cefc' : '#263149';
      paint.fill();
    }
    paint.fillStyle = '#1b2742';
    paint.fillRect(491, 980, 14, 50);
    paint.fillRect(518, 980, 14, 50);
    paint.fillStyle = '#c8d3f3';
    paint.font = `500 24px ${textFont}`;
    paint.textAlign = 'left';
    paint.fillText('01:24', 116, 1247);
    paint.textAlign = 'right';
    paint.fillText('03:28', 908, 1247);
  } else {
    const english = language === 'en';
    paint.fillStyle = '#213e3a';
    paint.font = `600 36px ${textFont}`;
    paint.fillText(english ? 'WEDNESDAY' : 'THỨ TƯ', 104, 215);
    paint.font = `500 154px ${displayFont}`;
    paint.fillText('09:41', 96, 389);
    paint.fillStyle = '#526d65';
    paint.font = `500 27px ${textFont}`;
    paint.fillText(english ? 'APRIL 1' : '1 THÁNG 4', 108, 456);
    paint.fillStyle = '#dedacf';
    paint.fillRect(580, 114, 2, 492);
    paint.fillStyle = '#213e3a';
    paint.font = `600 36px ${textFont}`;
    paint.fillText(english ? 'APRIL' : 'THÁNG 4', 635, 215);
    paint.font = `500 26px ${textFont}`;
    paint.textAlign = 'center';
    for (let day = 1; day <= 30; day += 1) {
      const weekday = day + 1;
      const x = 653 + weekday % 7 * 41;
      const y = 283 + Math.floor(weekday / 7) * 46;
      if (day === 1) {
        paint.fillStyle = '#216052';
        paint.beginPath();
        paint.arc(x, y - 8, 19, 0, Math.PI * 2);
        paint.fill();
      }
      paint.fillStyle = day === 1 ? '#ffffff' : '#213e3a';
      paint.fillText(String(day), x, y);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = layout.height;
  canvas.height = layout.width;
  const screen = canvas.getContext('2d');
  screen.fillStyle = '#0b1014';
  screen.fillRect(0, 0, canvas.width, canvas.height);
  screen.translate(laptop ? canvas.width : 0, laptop ? 0 : canvas.height);
  screen.rotate(laptop ? Math.PI / 2 : -Math.PI / 2);
  const inset = laptop ? 14 : 0;
  screen.drawImage(layout, inset, inset, layout.width - 2 * inset, layout.height - 2 * inset);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const screenMapWithFocus = THREE.ShaderChunk.map_fragment.replace(
  'texture2D( map, vMapUv )',
  'mix( texture2D( map, vMapUv, screenMipBias ), texture2D( poseMap, vMapUv, screenMipBias ), poseMapBlend )',
);
const screenEmissiveWithFocus = THREE.ShaderChunk.emissivemap_fragment.replace(
  'texture2D( emissiveMap, vEmissiveMapUv )',
  'mix( texture2D( emissiveMap, vEmissiveMapUv, screenMipBias ), texture2D( poseMap, vEmissiveMapUv, screenMipBias ), poseMapBlend )',
);

const screenFaultEffect = `
#ifdef USE_EMISSIVEMAP
  if (screenFault > 0.0) {
    vec2 panel = vEmissiveMapUv;
    vec2 antialias = max(fwidth(panel), vec2(0.0008));
    float rightHalf = step(0.505, panel.x);
    float panelBottom = 1.0 - step(0.402, panel.y);
    float row = 1.0 - smoothstep(0.0038, 0.0038 + antialias.y, abs(panel.y - 0.402));
    float secondRow = 1.0 - smoothstep(0.0017, 0.0017 + antialias.y, abs(panel.y - 0.386));
    float seam = 1.0 - smoothstep(0.0013, 0.0013 + antialias.x, abs(panel.x - 0.505));
    float faultLines = max(rightHalf * max(row, secondRow * 0.86), seam * panelBottom);
    totalEmissiveRadiance *= 1.0 - rightHalf * panelBottom * screenFault * 0.12;
    totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(0.81, 1.0, 0.93), faultLines * screenFault);
  }
#endif
`;

function createDisplayLighting(material) {
  const tint = material.color.clone();
  const intensity = material.emissiveIntensity;
  const focus = { value: 0 };
  const poseMap = { value: material.map };
  const poseMapBlend = { value: 0 };
  const screenFault = { value: 0 };

  material.onBeforeCompile = shader => {
    shader.uniforms.screenMipBias = focus;
    shader.uniforms.poseMap = poseMap;
    shader.uniforms.poseMapBlend = poseMapBlend;
    shader.uniforms.screenFault = screenFault;
    shader.fragmentShader = 'uniform float screenMipBias;\n'
      + 'uniform sampler2D poseMap;\nuniform float poseMapBlend;\nuniform float screenFault;\n'
      + shader.fragmentShader
        .replace('#include <map_fragment>', screenMapWithFocus)
        .replace('#include <emissivemap_fragment>', screenEmissiveWithFocus + screenFaultEffect);
  };

  return {
    light(level, reducedMotion, power) {
      material.color.copy(tint).multiplyScalar((0.12 + 0.88 * level) * power);
      const exposure = level * power;
      material.emissiveIntensity = intensity * exposure;
      focus.value = reducedMotion ? 0 : 4.5 * (1 - exposure);
    },
    present(texture, level = poseMapBlend.value) {
      poseMap.value = texture;
      poseMapBlend.value = level;
    },
    setFault(strength) {
      screenFault.value = strength;
    },
  };
}

export function createPhone(wallpaper, screenLanguage = 'vi') {
  const phone = new THREE.Group();
  phone.name = 'ArcFold';
  const frame = new THREE.MeshStandardMaterial({ color: 0xc4bfb3, roughness: 0.19, metalness: 0.86 });
  const edge = new THREE.MeshStandardMaterial({ color: 0xeee9db, roughness: 0.13, metalness: 0.87 });
  const rear = new THREE.MeshStandardMaterial({ color: 0xf3f1e9, roughness: 0.43, metalness: 0.03 });
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xf2efe5, roughness: 0.32, metalness: 0.08 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x111414, roughness: 0.43, metalness: 0.14 });
  const antenna = new THREE.MeshStandardMaterial({ color: 0x666960, roughness: 0.46, metalness: 0.16 });
  const lens = new THREE.MeshStandardMaterial({ color: 0x10171c, roughness: 0.17, metalness: 0.33 });
  const coating = new THREE.MeshStandardMaterial({ color: 0x25374a, roughness: 0.11, metalness: 0.57 });
  const flash = new THREE.MeshStandardMaterial({ color: 0xe7dfbd, roughness: 0.27, metalness: 0.25 });
  const inlay = new THREE.MeshStandardMaterial({ color: 0xdedbd3, roughness: 0.39, metalness: 0.10 });

  const interior = paintWallpaper(true, wallpaper);
  const cover = paintWallpaper(false, wallpaper);
  const innerDisplay = new THREE.MeshStandardMaterial({
    map: interior, color: 0x303437, emissive: 0xffffff, emissiveMap: interior,
    emissiveIntensity: 0.78, roughness: 0.69, toneMapped: false,
  });
  const outerDisplay = innerDisplay.clone();
  outerDisplay.map = cover;
  outerDisplay.emissiveMap = cover;
  outerDisplay.roughness = 0.33;
  const innerLight = createDisplayLighting(innerDisplay);
  const outerLight = createDisplayLighting(outerDisplay);
  let laptopTexture = paintPoseTexture('laptop', wallpaper);
  let tentTexture = paintPoseTexture('tent', undefined, screenLanguage);
  innerLight.present(laptopTexture, 0);
  outerLight.present(tentTexture, 0);

  const hinge = new THREE.Group();
  hinge.name = 'Hinge';
  phone.add(hinge);
  const spine = new THREE.Group();
  phone.add(spine);
  place(spine, solid(0.142, HEIGHT - 0.034, 0.059, 0.157, 0.026), edge);
  for (const y of [-1.50, 1.50]) {
    place(spine, new THREE.BoxGeometry(0.129, 0.012, 0.14), frame, 0, y, 0);
  }

  const innerGlass = makeFlexibleSurface(INNER_WIDTH, INNER_HEIGHT, 0.222);
  place(phone, innerGlass.geometry, innerDisplay);

  for (const side of [-1, 1]) {
    const coverHalf = side === -1;
    const half = new THREE.Group();
    half.name = coverHalf ? 'CoverHalf' : 'CameraHalf';
    half.position.x = side * (HALF_WIDTH + GAP) / 2;
    (coverHalf ? hinge : phone).add(half);
    place(half, solid(HALF_WIDTH, HEIGHT, CORNER, DEPTH, 0.024, -side), frame);

    const edgeSeal = solid(HALF_WIDTH - 0.016, HEIGHT - 0.016, CORNER - 0.012, 0.021, 0.006, -side);
    place(half, edgeSeal, trim, 0, 0, DEPTH / 2 - 0.0085);
    for (const x of [-HALF_WIDTH * 0.34, HALF_WIDTH * 0.34]) {
      for (const y of [-HEIGHT / 2, HEIGHT / 2]) {
        place(half, new THREE.BoxGeometry(0.021, 0.008, DEPTH - 0.031), antenna, x, y, 0);
      }
    }

    if (coverHalf) {
      const coverWidth = HALF_WIDTH - 0.118;
      const coverHeight = HEIGHT - 0.133;
      place(half, solid(HALF_WIDTH - 0.039, HEIGHT - 0.043, 0.22, 0.026, 0.007, 1), trim, 0, 0, -DEPTH / 2 + 0.010);
      place(half, coverSurface(coverWidth, coverHeight), outerDisplay, 0, 0, -SCREEN_Z - 0.007).rotation.y = Math.PI;
      const frontX = -coverWidth / 2 + 0.16;
      const frontY = coverHeight / 2 - 0.145;
      const cutout = place(half, new THREE.CircleGeometry(0.063, 48), trim, frontX, frontY, -SCREEN_Z - 0.008);
      cutout.name = 'FrontCameraCutout';
      cutout.rotation.y = Math.PI;
      place(half, new THREE.CircleGeometry(0.024, 28), lens, frontX, frontY, -SCREEN_Z - 0.009).rotation.y = Math.PI;
      place(half, new THREE.CircleGeometry(0.010, 16), coating, frontX + 0.006, frontY + 0.008, -SCREEN_Z - 0.0095).rotation.y = Math.PI;

      const sideX = -HALF_WIDTH / 2;
      const sideControl = (geometry, material, protrusion, y) => {
        const control = place(half, geometry, material, sideX - protrusion, y, -0.003);
        control.rotation.y = -Math.PI / 2;
        return control;
      };

      const touchY = 0.66;
      sideControl(solid(0.094, 0.452, 0.045, 0.018, 0.004), antenna, 0.003, touchY);
      sideControl(solid(0.081, 0.422, 0.038, 0.026, 0.006), edge, 0.015, touchY).name = 'TouchID';
      sideControl(solid(0.066, 0.392, 0.031, 0.008, 0.002), ceramic, 0.026, touchY).name = 'TouchIDSensor';

      const actionY = -0.37;
      const recess = outline(0.080, 0.285, 0.037);
      recess.holes.push(outline(0.067, 0.270, 0.030));
      sideControl(new THREE.ShapeGeometry(recess, 12), edge, 0.008, actionY).name = 'ActionButtonRim';
      sideControl(new THREE.ShapeGeometry(outline(0.073, 0.278, 0.034), 12), trim, 0.002, actionY);
      sideControl(solid(0.053, 0.250, 0.024, 0.005, 0.001), frame, 0.003, actionY).name = 'ActionButton';

      for (const x of [-0.31, -0.236, -0.162, -0.088, -0.014, 0.06]) {
        place(half, new THREE.SphereGeometry(0.018, 12, 8), trim, x, HEIGHT / 2 + 0.003, 0).scale.y = 0.25;
      }
      const port = place(half, solid(0.29, 0.076, 0.037, 0.012, 0.004), edge, 0, -HEIGHT / 2 - 0.002, 0);
      port.rotation.x = Math.PI / 2;
      port.name = 'USB-C';
      place(half, solid(0.252, 0.055, 0.025, 0.010, 0.003), trim, 0, -HEIGHT / 2 - 0.007, 0).rotation.x = Math.PI / 2;
      place(half, solid(0.165, 0.014, 0.006, 0.008, 0.002), antenna, 0, -HEIGHT / 2 - 0.012, 0).rotation.x = Math.PI / 2;
      for (const x of [-0.21, 0.21]) {
        place(half, new THREE.CircleGeometry(0.013, 20), antenna, x, -HEIGHT / 2 - 0.004, 0).rotation.x = Math.PI / 2;
      }
    } else {
      const rearZ = -DEPTH / 2;
      place(half, solid(HALF_WIDTH - 0.065, HEIGHT - 0.067, 0.157, 0.019, 0.006, -side), rear, 0, 0, rearZ + 0.002);

      place(half, backMark(), inlay, 0, -0.04, rearZ - 0.0085).rotation.y = Math.PI;

      const cameraIsland = place(half, solid(1.57, 0.556, 0.250, 0.070, 0.026), ceramic, 0.24, 1.193, rearZ - 0.026);
      cameraIsland.name = 'DualCameraIsland';
      for (const [x, radius] of [[0.685, 0.254], [0.153, 0.246]]) {
        const rimProfile = [
          [radius - 0.012, 0],
          [radius, 0.009],
          [radius - 0.001, 0.023],
          [radius - 0.019, 0.039],
          [radius - 0.033, 0.041],
          [radius - 0.045, 0.032],
        ].map(([r, h]) => new THREE.Vector2(r, h));
        place(half, new THREE.LatheGeometry(rimProfile, 56), edge, x, 1.193, rearZ - 0.057).rotation.x = -Math.PI / 2;
        const collar = new THREE.CircleGeometry(radius - 0.027, 56);
        place(half, collar, trim, x, 1.193, rearZ - 0.093).rotation.y = Math.PI;
        place(half, new THREE.SphereGeometry(radius - 0.060, 48, 20), lens, x, 1.193, rearZ - 0.098).scale.z = 0.075;
        place(half, new THREE.SphereGeometry(radius * 0.27, 28, 16), coating, x, 1.193, rearZ - 0.111).scale.z = 0.16;
      }
      for (let index = 0; index < 4; index += 1) {
        place(half, new THREE.CircleGeometry(0.010, 16), antenna, -0.333 + index * 0.020, 1.272, rearZ - 0.062).rotation.y = Math.PI;
      }
      place(half, new THREE.SphereGeometry(0.044, 24, 12), flash, -0.302, 1.108, rearZ - 0.062).scale.z = 0.19;

      for (const x of [0.20, 0.57]) {
        place(half, solid(0.284, 0.038, 0.019, 0.051, 0.009), edge, x, HEIGHT / 2 + 0.005, 0);
      }
      for (const center of [-0.58, 0.58]) {
        for (const offset of [-0.105, -0.035, 0.035, 0.105]) {
          const grille = place(half, new THREE.CircleGeometry(0.019, 20), trim, center + offset, -HEIGHT / 2 - 0.005, 0);
          grille.rotation.x = Math.PI / 2;
          grille.name = 'SpeakerGrille';
        }
      }
    }
  }

  function setFold(degrees) {
    const theta = THREE.MathUtils.degToRad(180 - degrees);
    const offset = (CLOSED_DEPTH - DEPTH) * Math.sin(theta / 2) ** 2;
    hinge.rotation.y = theta;
    hinge.position.z = offset;
    spine.position.z = offset * 0.44 - 0.015;
    spine.scale.z = 1 + offset * 3.4;
    innerGlass.bend(theta, offset, SCREEN_Z + 0.004);
  }

  setFold(180);
  function setWallpaper(photo) {
    laptopTexture.dispose();
    laptopTexture = paintPoseTexture('laptop', photo);
    for (const [material, inside] of [[innerDisplay, true], [outerDisplay, false]]) {
      material.map.dispose();
      material.map = paintWallpaper(inside, photo);
      material.emissiveMap = material.map;
      material.needsUpdate = true;
    }
  }

  function setDisplayLevels(outer, inner, reducedMotion, power) {
    outerLight.light(outer, reducedMotion, power);
    innerLight.light(inner, reducedMotion, power);
  }

  function setPoseScreens(laptop, tent) {
    innerLight.present(laptopTexture, laptop);
    outerLight.present(tentTexture, tent);
  }

  function setLanguage(next) {
    if (next === screenLanguage) return;
    const previousTexture = tentTexture;
    tentTexture = paintPoseTexture('tent', undefined, next);
    outerLight.present(tentTexture);
    previousTexture.dispose();
    screenLanguage = next;
  }

  return { phone, setFold, setWallpaper, setDisplayLevels, setPoseScreens, setLanguage, setScreenFault: innerLight.setFault };
}
