import {
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';

/*
 * Company logos wrapped onto the fabric. The curves match ENVELOPE and
 * parachute() in models/world.py.
 */
const curve = (points: [number, number][]) =>
  new CatmullRomCurve3(
    points.map(([r, y]) => new Vector3(r, y, 0)),
    false,
    'catmullrom',
    0.5
  );
export const ENVELOPE = curve([
  [0.85, 0],
  [1.15, 0.7],
  [1.75, 1.8],
  [2.55, 3.1],
  [3.3, 4.5],
  [3.72, 5.9],
  [3.7, 7.1],
  [3.2, 8.2],
  [2.25, 9.0],
  [1.1, 9.4],
  [0, 9.5],
]);
export const CANOPY = curve(
  [86, 78, 68, 56, 43, 30, 17, 5, 0].map((degrees) => {
    const a = (degrees * Math.PI) / 180;
    return [3.1 * Math.sin(a), 2 * Math.cos(a) + 3.4];
  })
);

/** A logo on a white roundel, drawn once per company. */
export async function logoTexture(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const size = 384;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fffdf8';
  context.beginPath();
  context.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
  context.fill();
  const ratio = (image.naturalWidth || 1) / (image.naturalHeight || 1);
  // Fit the logo's corners inside the roundel.
  const diagonal = size * 0.78;
  const height = diagonal / Math.hypot(ratio, 1);
  const width = height * ratio;
  context.drawImage(
    image,
    (size - width) / 2,
    (size - height) / 2,
    width,
    height
  );
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** `copies` roundels of radius `size` around the surface, centred at `at` (0..1 along the curve). */
export function wrapLogo(
  texture: CanvasTexture,
  profile: CatmullRomCurve3,
  at: number,
  size: number,
  copies: number,
  lift: number
) {
  const n = 14;
  const length = profile.getLength();
  const vertices: number[] = [];
  const uvs: number[] = [];
  const faces: number[] = [];
  const point = new Vector3();
  for (let j = 0; j <= n; j++) {
    const v = (j / n) * 2 - 1;
    profile.getPointAt(Math.min(at + (v * size) / length, 1), point);
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1;
      const angle = (u * size) / Math.max(point.x, 0.6);
      vertices.push(
        Math.sin(angle) * point.x * lift,
        point.y + (lift - 1) * 1.2,
        Math.cos(angle) * point.x * lift
      );
      uvs.push(i / n, j / n);
      if (i < n && j < n) {
        const a = j * (n + 1) + i;
        faces.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const material = new MeshStandardMaterial({
    map: texture,
    alphaTest: 0.5,
    roughness: 0.6,
  });
  const group = new Group();
  for (let k = 0; k < copies; k++) {
    const patch = new Mesh(geometry, material);
    patch.rotation.y = (k * Math.PI * 2) / copies;
    group.add(patch);
  }
  return group;
}
