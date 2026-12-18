import fs from 'fs';
import path from 'path';

type Vec3 = [number, number, number];

function writeBinarySTL(filePath: string, triangles: Array<[Vec3, Vec3, Vec3]>) {
  const header = Buffer.alloc(80, 0);
  header.write('PRINTORA Studio Parametric STL Geometry', 0, 'ascii');
  const countBuf = Buffer.alloc(4);
  countBuf.writeUInt32LE(triangles.length, 0);

  const chunks: Buffer[] = [header, countBuf];
  for (const [a, b, c] of triangles) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;

    const buf = Buffer.alloc(50);
    buf.writeFloatLE(nx, 0);
    buf.writeFloatLE(ny, 4);
    buf.writeFloatLE(nz, 8);
    buf.writeFloatLE(a[0], 12);
    buf.writeFloatLE(a[1], 16);
    buf.writeFloatLE(a[2], 20);
    buf.writeFloatLE(b[0], 24);
    buf.writeFloatLE(b[1], 28);
    buf.writeFloatLE(b[2], 32);
    buf.writeFloatLE(c[0], 36);
    buf.writeFloatLE(c[1], 40);
    buf.writeFloatLE(c[2], 44);
    buf.writeUInt16LE(0, 48);
    chunks.push(buf);
  }
  fs.writeFileSync(filePath, Buffer.concat(chunks));
}

function buildTwistedVaseTriangles(): Array<[Vec3, Vec3, Vec3]> {
  const tris: Array<[Vec3, Vec3, Vec3]> = [];
  const stacks = 28;
  const slices = 36;
  const height = 42;

  const ringPoint = (i: number, j: number): Vec3 => {
    const v = i / stacks;
    const u = (j / slices) * Math.PI * 2;
    const twist = v * Math.PI * 1.1;
    const baseR = 11 + 4.5 * Math.sin(v * Math.PI * 1.15);
    const ripple = 1.4 * Math.cos(u * 8 + twist * 4);
    const r = baseR + ripple;
    return [r * Math.cos(u), r * Math.sin(u), v * height - height / 2];
  };

  for (let i = 0; i < stacks; i++) {
    for (let j = 0; j < slices; j++) {
      const p00 = ringPoint(i, j);
      const p10 = ringPoint(i + 1, j);
      const p11 = ringPoint(i + 1, (j + 1) % slices);
      const p01 = ringPoint(i, (j + 1) % slices);
      tris.push([p00, p10, p11]);
      tris.push([p00, p11, p01]);
    }
  }
  // Bottom cap
  const centerBottom: Vec3 = [0, 0, -height / 2];
  for (let j = 0; j < slices; j++) {
    tris.push([centerBottom, ringPoint(0, (j + 1) % slices), ringPoint(0, j)]);
  }
  return tris;
}

function buildTorusKnotTriangles(): Array<[Vec3, Vec3, Vec3]> {
  const tris: Array<[Vec3, Vec3, Vec3]> = [];
  const tubularSegments = 96;
  const radialSegments = 16;
  const p = 2, q = 3, R = 14, rTube = 3.6;

  const knotPos = (t: number): Vec3 => {
    const cu = Math.cos(p * t), su = Math.sin(p * t);
    const cq = Math.cos(q * t), sq = Math.sin(q * t);
    const c = R + 4.5 * cq;
    return [c * cu, c * su, 5.5 * sq];
  };

  const ring = (i: number, j: number): Vec3 => {
    const t = (i / tubularSegments) * Math.PI * 2;
    const dt = 0.001;
    const p0 = knotPos(t);
    const p1 = knotPos(t + dt);
    const tx = p1[0] - p0[0], ty = p1[1] - p0[1], tz = p1[2] - p0[2];
    const tLen = Math.hypot(tx, ty, tz) || 1;
    const T: Vec3 = [tx / tLen, ty / tLen, tz / tLen];
    const up: Vec3 = Math.abs(T[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    let nx = T[1] * up[2] - T[2] * up[1];
    let ny = T[2] * up[0] - T[0] * up[2];
    let nz = T[0] * up[1] - T[1] * up[0];
    const nLen = Math.hypot(nx, ny, nz) || 1;
    nx /= nLen; ny /= nLen; nz /= nLen;
    const bx = T[1] * nz - T[2] * ny;
    const by = T[2] * nx - T[0] * nz;
    const bz = T[0] * ny - T[1] * nx;
    const a = (j / radialSegments) * Math.PI * 2;
    const ca = Math.cos(a) * rTube, sa = Math.sin(a) * rTube;
    return [p0[0] + ca * nx + sa * bx, p0[1] + ca * ny + sa * by, p0[2] + ca * nz + sa * bz];
  };

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = ring(i, j);
      const b = ring((i + 1) % tubularSegments, j);
      const c = ring((i + 1) % tubularSegments, (j + 1) % radialSegments);
      const d = ring(i, (j + 1) % radialSegments);
      tris.push([a, b, c], [a, c, d]);
    }
  }
  return tris;
}

function buildGearTriangles(): Array<[Vec3, Vec3, Vec3]> {
  const tris: Array<[Vec3, Vec3, Vec3]> = [];
  const teeth = 16;
  const steps = teeth * 4;
  const z0 = -4, z1 = 4;
  const innerR = 6.5;

  const outerPoint = (k: number): [number, number] => {
    const a = (k / steps) * Math.PI * 2;
    const phase = k % 4;
    const r = phase === 1 || phase === 2 ? 18.5 : 14.5;
    return [r * Math.cos(a), r * Math.sin(a)];
  };

  for (let k = 0; k < steps; k++) {
    const [ox0, oy0] = outerPoint(k);
    const [ox1, oy1] = outerPoint((k + 1) % steps);
    const a0 = (k / steps) * Math.PI * 2;
    const a1 = (((k + 1) % steps) / steps) * Math.PI * 2;
    const ix0 = innerR * Math.cos(a0), iy0 = innerR * Math.sin(a0);
    const ix1 = innerR * Math.cos(a1), iy1 = innerR * Math.sin(a1);

    // Outer wall
    tris.push([[ox0, oy0, z0], [ox1, oy1, z0], [ox1, oy1, z1]]);
    tris.push([[ox0, oy0, z0], [ox1, oy1, z1], [ox0, oy0, z1]]);
    // Inner bore
    tris.push([[ix0, iy0, z0], [ix1, iy1, z1], [ix1, iy1, z0]]);
    tris.push([[ix0, iy0, z0], [ix0, iy0, z1], [ix1, iy1, z1]]);
    // Top face
    tris.push([[ix0, iy0, z1], [ox0, oy0, z1], [ox1, oy1, z1]]);
    tris.push([[ix0, iy0, z1], [ox1, oy1, z1], [ix1, iy1, z1]]);
    // Bottom face
    tris.push([[ix0, iy0, z0], [ox1, oy1, z0], [ox0, oy0, z0]]);
    tris.push([[ix0, iy0, z0], [ix1, iy1, z0], [ox1, oy1, z0]]);
  }
  return tris;
}

export function ensureSeedModels(modelsDir: string) {
  fs.mkdirSync(modelsDir, { recursive: true });
  const files: Array<{ name: string; gen: () => Array<[Vec3, Vec3, Vec3]> }> = [
    { name: 'fluted-vase.stl', gen: buildTwistedVaseTriangles },
    { name: 'mobius-sculpture.stl', gen: buildTorusKnotTriangles },
    { name: 'planetary-gear.stl', gen: buildGearTriangles },
  ];

  for (const item of files) {
    const out = path.join(modelsDir, item.name);
    if (!fs.existsSync(out)) {
      writeBinarySTL(out, item.gen());
    }
  }
}
