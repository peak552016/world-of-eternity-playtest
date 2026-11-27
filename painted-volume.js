import * as T from './vendor/three.module.min.js';

const jobs = new Set(['Novice','Swordman','Mage','Archer','Acolyte','Merchant','Thief']);
const decoded = new Map();

async function readVolume(stem) {
  const response = await fetch(new URL('./art/volumes/' + stem + '.vol', import.meta.url));
  if (!response.ok) throw new Error('Could not load painted character geometry: ' + stem);
  const bytes = await response.arrayBuffer();
  const header = new DataView(bytes);
  if (bytes.byteLength < 16 || header.getUint32(0) !== 0x524f5756)
    throw new Error('Invalid ROW painted volume');
  const count = header.getUint32(4, true);
  const triangles = header.getUint32(8, true);
  const indexBytes = header.getUint32(12, true);
  const offset = 16 + count * 10;
  if (!count || !triangles || ![2,4].includes(indexBytes) || bytes.byteLength !== offset + triangles*3*indexBytes)
    throw new Error('Incomplete painted geometry: ' + stem);
  const position = Float32Array.from(new Int16Array(bytes,16,count*3), v => v / 32);
  const sourceUV = new Uint16Array(bytes,16+count*6,count*2);
  const uv = new Float32Array(sourceUV.length);
  for (let i=0; i<uv.length; i+=2) {
    uv[i] = sourceUV[i] / 65535;
    uv[i+1] = 1 - sourceUV[i+1] / 65535;
  }
  // A 32-bit index section may begin on a two-byte boundary after packed UVs.
  const payload = bytes.slice(offset);
  const index = indexBytes === 2 ? new Uint16Array(payload) : new Uint32Array(payload);
  return {position,uv,index};
}

export async function buildPaintedVolume(profile, paintedTurntableCanvas) {
  const job = jobs.has(profile.job) ? profile.job : 'Novice';
  const stem = job + '-' + (profile.gender === 'female' ? 'female' : 'male');
  if (!paintedTurntableCanvas?.width || paintedTurntableCanvas.width !== 5 * 384 || paintedTurntableCanvas.height !== 504)
    throw new Error('A 1920 × 504 painted character turnaround is required');
  if (!decoded.has(stem)) {
    const loading = readVolume(stem).catch(error => { decoded.delete(stem); throw error; });
    decoded.set(stem, loading);
  }
  const raw = await decoded.get(stem);
  const geometry = new T.BufferGeometry();
  // Animation of a caller's instance must never modify another avatar or the cache.
  geometry.setAttribute('position',new T.BufferAttribute(raw.position.slice(),3));
  geometry.setAttribute('uv',new T.BufferAttribute(raw.uv,2));
  geometry.setIndex(new T.BufferAttribute(raw.index,1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const paint = new T.CanvasTexture(paintedTurntableCanvas);
  paint.colorSpace = T.SRGBColorSpace;
  paint.anisotropy = 4;
  const material = new T.MeshBasicMaterial({map:paint,side:T.DoubleSide,alphaTest:.45});
  const body = new T.Mesh(geometry,material);
  body.name = 'paintedBody';
  // Copy before deformation, or read the immutable positions from this field.
  body.userData.bindPositions = raw.position;
  const figure = new T.Group();
  figure.name = 'Painted character volume';
  figure.add(body);
  return figure;
}
