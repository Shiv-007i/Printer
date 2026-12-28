import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// The landing page's printer, in decimetres, so an A4 sheet is 2.1 x 2.97.
// The page stays an ordinary page; scrolling only moves the camera between the four shots below
// (method from github.com/Shiv-007i/3D-Engine, docs/web/page.md).

type Vec = [number, number, number];
interface Shot {
  eye: Vec;
  look: Vec;
  /** Where the subject stands on a wide screen: -1 left, 1 right. The text takes the other side. */
  side: -1 | 1;
  /** Height of the subject from this eye, as a share of the screen's height. */
  size: number;
  /** Height of the subject's middle: what a phone looks at, so nothing hangs into the text. */
  middle: number;
}
const SHOTS: Shot[] = [
  { eye: [-5.2, 4.6, 11.5], look: [0, 2.35, 0], side: 1, size: 0.84, middle: 2.4 },
  { eye: [1.1, 4.3, 8.6], look: [0, 3.9, 0.6], side: -1, size: 1.34, middle: 2.75 },
  { eye: [-5.6, 5, 11.4], look: [0, 1.5, 0.8], side: 1, size: 0.6, middle: 1.5 },
  { eye: [1.5, 4.6, 13], look: [0, 2.35, 1.2], side: -1, size: 0.72, middle: 2.2 },
];

const A4 = { w: 2.1, h: 2.97 };
const NAVY = '#14213f';
const MAGENTA = '#bd1259';
const SLOT = { top: 1.84, z: -0.78, front: 1.0 };

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const FONT = '"Schibsted Grotesk Variable", system-ui, sans-serif';

function drawTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** A page of lecture notes in black and white, like everything the shop prints. */
const drawNotes = (c: CanvasRenderingContext2D) => {
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 1050, 1485);
  c.fillStyle = '#1c1c1c';
  c.font = `800 82px ${FONT}`;
  c.fillText('Process scheduling', 90, 180);
  c.font = `500 34px ${FONT}`;
  c.fillText('Operating Systems, unit 3', 92, 238);
  c.fillRect(90, 275, 870, 5);
  const lines = [
    'The scheduler decides which ready process gets the',
    'CPU next. First come, first served runs processes in',
    'the order they arrive, so a long one holds up the rest.',
  ];
  c.font = `400 35px ${FONT}`;
  lines.forEach((line, i) => c.fillText(line, 90, 350 + i * 52));

  c.font = `700 40px ${FONT}`;
  c.fillText('Three processes on one CPU', 90, 560);
  const bars: [string, number, string, string][] = [
    ['P1', 420, '#2b2b2b', '#fff'],
    ['P2', 180, '#8d8d8d', '#111'],
    ['P3', 270, '#d2d2d2', '#111'],
  ];
  let x = 90;
  for (const [name, width, fill, ink] of bars) {
    c.fillStyle = fill;
    c.fillRect(x, 600, width - 6, 130);
    c.fillStyle = ink;
    c.fillText(name, x + 24, 680);
    x += width;
  }
  c.fillStyle = '#1c1c1c';
  c.font = `400 35px ${FONT}`;
  [
    'P2 needs very little time but still waits for P1.',
    'Shortest job first would run P2, then P3, then P1,',
    'and the average wait drops.',
  ].forEach((line, i) => c.fillText(line, 90, 810 + i * 52));
  c.font = `700 40px ${FONT}`;
  c.fillText('Average waiting time', 90, 1040);
  c.lineWidth = 4;
  c.strokeStyle = '#1c1c1c';
  c.strokeRect(90, 1080, 864, 240);
  c.beginPath();
  for (const y of [1160, 1240]) {
    c.moveTo(90, y);
    c.lineTo(954, y);
  }
  c.moveTo(640, 1080);
  c.lineTo(640, 1320);
  c.stroke();
  c.font = `500 35px ${FONT}`;
  [
    ['Method', 'Wait'],
    ['First come, first served', '34 ms'],
    ['Shortest job first', '21 ms'],
  ].forEach(
    ([a, b], i) => (c.fillText(a!, 116, 1133 + i * 80), c.fillText(b!, 670, 1133 + i * 80)),
  );
};

const drawSlip = (c: CanvasRenderingContext2D) => {
  c.fillStyle = '#fff';
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(1000, 0);
  c.lineTo(1000, 760);
  for (let x = 1000; x > 0; x -= 50) {
    c.lineTo(x - 25, 795);
    c.lineTo(x - 50, 760);
  }
  c.fill();
  c.textAlign = 'center';
  c.fillStyle = '#475676';
  c.font = `500 52px ${FONT}`;
  c.fillText('Your pickup token', 500, 175);
  c.fillStyle = NAVY;
  c.font = `800 186px ${FONT}`;
  c.fillText('K7P-3QX', 500, 400);
  c.fillStyle = MAGENTA;
  c.fillRect(110, 500, 780, 130);
  c.fillStyle = '#fff';
  c.font = `700 58px ${FONT}`;
  c.fillText('Ready to collect', 500, 585);
};

/** Space at the top of a phone's screen for the header, in pixels. */
const HEADER = 76;

/**
 * Starts the scene. Throws without WebGL. Both functions are read every frame.
 * `position`: 0 to 3, see lib/story.ts. `textTop`: where each part's text starts, in pixels from
 * the top of the screen; on phones the printer has to fit above it.
 */
export async function startPrintScene(
  canvas: HTMLCanvasElement,
  position: () => number,
  textTop: (part: number) => number,
) {
  await document.fonts.load(`800 80px ${FONT}`).catch(() => undefined);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.55;
  room.dispose();
  pmrem.dispose();

  const sun = new THREE.DirectionalLight('#fff', 2.1);
  sun.position.set(-4, 9, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 6, bottom: -4, far: 24 });
  scene.add(sun);

  const shell = new THREE.MeshStandardMaterial({ color: '#f3f6fb', roughness: 0.42 });
  const dark = new THREE.MeshStandardMaterial({ color: NAVY, roughness: 0.5 });
  const hollow = new THREE.MeshStandardMaterial({ color: '#070c18', roughness: 1 });
  const accent = new THREE.MeshStandardMaterial({ color: MAGENTA, roughness: 0.4 });
  const box = (
    size: Vec,
    at: Vec,
    material: THREE.Material,
    { radius = 0.08, tilt = 0 }: { radius?: number; tilt?: number } = {},
  ) => {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 5, radius), material);
    mesh.position.set(...at);
    mesh.rotation.x = tilt;
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };
  // Lower body, two cheeks and an overhanging top leave a real opening for the paper.
  box([3.7, 0.72, 2.6], [0, 0.4, 0], shell, { radius: 0.16 });
  box([3.3, 0.7, 2.1], [0, 0.95, -0.15], hollow);
  for (const x of [-1.6, 1.6]) box([0.5, 0.9, 2.56], [x, 0.98, 0], shell, { radius: 0.1 });
  box([3.7, 0.66, 2.6], [0, 1.5, 0], shell, { radius: 0.16 });
  box([3.1, 0.05, 0.95], [0, 1.83, 0.62], dark, { radius: 0.024 });
  box([2.5, 0.05, 0.3], [0, 1.83, SLOT.z], hollow, { radius: 0.024 });
  box([2.4, 1.5, 0.08], [0, 2.4, -1.22], dark, { radius: 0.035, tilt: -0.2 });
  box([2.5, 0.07, 1.9], [0, 0.72, 2.1], dark, { radius: 0.03, tilt: -0.05 });
  box([0.42, 0.06, 0.42], [1.2, 1.87, 0.62], accent, { radius: 0.028 });
  box([3.72, 0.07, 0.02], [0, 0.42, 1.3], accent, { radius: 0.009 });

  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 0.26),
    new THREE.MeshStandardMaterial({
      transparent: true,
      roughness: 0.6,
      map: drawTexture(650, 130, (c) => {
        c.fillStyle = NAVY;
        c.font = `800 92px ${FONT}`;
        c.fillText('CampusPrint', 4, 96);
      }),
    }),
  );
  badge.position.set(-0.95, 1.5, 1.305);
  scene.add(badge);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.ShadowMaterial({ opacity: 0.2 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.03;
  floor.receiveShadow = true;
  scene.add(floor);

  const notes = drawTexture(1050, 1485, drawNotes);
  const sheet = (map: THREE.Texture, w: number, h: number, clip?: THREE.Plane) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h, 1, 24),
      new THREE.MeshStandardMaterial({
        map,
        roughness: 0.85,
        side: THREE.DoubleSide,
        alphaTest: 0.5,
        clippingPlanes: clip ? [clip] : null,
        clipShadows: true,
      }),
    );
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };
  const bend = (mesh: THREE.Mesh, amount: number, wave = 0) => {
    const points = mesh.geometry.getAttribute('position');
    for (let i = 0; i < points.count; i++) {
      const v = points.getY(i) / (A4.h / 2);
      points.setZ(i, amount * v * v + wave * Math.sin(v * 2.4));
    }
    points.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  };

  // Going in: gone below the top slot. Coming out: only seen in front of the opening.
  const page = sheet(notes, A4.w, A4.h, new THREE.Plane(new THREE.Vector3(0, 1, 0), -SLOT.top));
  const printed = Array.from({ length: 3 }, () =>
    sheet(notes, A4.w, A4.h, new THREE.Plane(new THREE.Vector3(0, 0, 1), -SLOT.front)),
  );
  for (const p of printed) bend(p, 0.03);
  const slip = sheet(drawTexture(1000, 800, drawSlip), 3, 2.4);
  bend(slip, 0.05);

  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = (e.clientY / innerHeight) * 2 - 1;
  };

  let ratio = Math.min(devicePixelRatio, innerWidth < 700 ? 1.5 : 2);
  const resize = () => {
    renderer.setPixelRatio(ratio);
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  };

  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const to = new THREE.Vector3();
  const place = (at: number, seconds: number) => {
    const i = Math.min(SHOTS.length - 2, Math.floor(at));
    const t = at - i;
    const a = SHOTS[i]!;
    const b = SHOTS[i + 1]!;
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    // Same breakpoint as the text (Tailwind's lg): below it the text sits under the printer.
    const tall = w < 1024;

    look.set(...a.look).lerp(to.set(...b.look), t);
    if (tall) look.y = lerp(a.middle, b.middle, t);
    eye.set(...a.eye).lerp(to.set(...b.eye), t);
    eye.x += pointer.sx * 0.7;
    eye.y -= pointer.sy * 0.4;
    // Narrow screens stand further back, so the whole printer still fits.
    const room = (part: number) => Math.max(textTop(part) - HEADER, h * 0.2);
    const space = lerp(room(i), room(i + 1), t);
    const back = tall
      ? Math.max(1.12 / Math.min(1, (w / h) * 1.45), (lerp(a.size, b.size, t) * h) / space)
      : Math.max(1, 1.5 / (w / h));
    eye.sub(look).multiplyScalar(back).add(look);
    camera.position.copy(eye);
    camera.lookAt(look);
    camera.aspect = w / h;
    // Room for the text: beside the printer on a wide screen, below it on a phone.
    const shift = tall ? 0 : lerp(a.side, b.side, t) * w * 0.23;
    camera.setViewOffset(w, h, -shift, tall ? h / 2 - HEADER - space / 2 : 0, w, h);

    // The page: hovers, comes near, lines up with the slot and drops in.
    const near = smoothstep(at, 0, 1) * (1 - smoothstep(at, 1, 1.45));
    const upright = smoothstep(at, 1, 1.45);
    const drop = smoothstep(at, 1.45, 1.8);
    const bob = Math.sin(seconds * 1.1) * 0.05 * (1 - upright);
    page.visible = drop < 1;
    page.position.set(0, 3.62 + near * 0.3 + bob - drop * 3.4, lerp(SLOT.z, 0.9, near));
    page.rotation.set(-0.12 * (1 - upright), lerp(-0.18, 0.12, near) * (1 - upright), 0.03 * near);
    bend(page, -0.12 * (1 - upright), Math.sin(seconds * 1.3) * 0.03 * (1 - upright));

    // The prints: out of the front, one after another, onto the tray.
    printed.forEach((p, n) => {
      const out = smoothstep(at, 1.55 + n * 0.12, 1.76 + n * 0.12);
      p.visible = out > 0;
      p.position.set((n - 1) * 0.05, 0.82 + n * 0.02, lerp(-0.6, 1.75, out));
      p.rotation.set(-Math.PI / 2 - 0.05, 0, (n - 1) * 0.035);
    });

    // The token: lifts off the prints and turns to the reader.
    const lift = smoothstep(at, 2.25, 2.95);
    slip.visible = lift > 0;
    slip.position.set(0, lerp(0.9, 3.35, lift) + (lift === 1 ? bob : 0), lerp(1.9, 2.1, lift));
    slip.rotation.set(lerp(-Math.PI / 2, -0.08, lift), 0.12 * lift, 0);
    slip.scale.setScalar(lerp(0.55, 1, lift));
  };

  let at = position();
  let last = performance.now();
  let slow = 0;
  const frame = (now: number) => {
    const ms = now - last;
    last = now;
    const dt = Math.min(ms / 1000, 0.05);
    at = calm.matches ? Math.round(position()) : lerp(position(), at, Math.exp(-dt * 8));
    const ease = 1 - Math.exp(-dt * 3);
    pointer.sx += ((calm.matches ? 0 : pointer.x) - pointer.sx) * ease;
    pointer.sy += ((calm.matches ? 0 : pointer.y) - pointer.sy) * ease;
    // A slow computer gets fewer pixels instead of a jerky picture.
    slow = clamp(slow + (ms > 26 && ms < 250 ? 1 : -1), 0, 40);
    if (slow === 40 && ratio > 0.7) {
      ratio *= 0.8;
      slow = 0;
      resize();
    }
    place(at, calm.matches ? 0 : now / 1000);
    renderer.render(scene, camera);
  };

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  addEventListener('pointermove', onPointer);
  renderer.setAnimationLoop(frame);

  return () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    removeEventListener('pointermove', onPointer);
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      const material = o.material as THREE.MeshStandardMaterial;
      material.map?.dispose();
      material.dispose();
    });
    sun.dispose();
    environment.dispose();
    renderer.dispose();
  };
}
