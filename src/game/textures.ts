import * as THREE from 'three';

export interface ProceduralTexturePack {
  forestGroundMap: THREE.CanvasTexture;
  forestGroundBump: THREE.CanvasTexture;
  stoneMap: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  rockMap: THREE.CanvasTexture;
  rockBump: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  leafClusterMap: THREE.CanvasTexture;
  pineNeedleMap: THREE.CanvasTexture;
  snowMap: THREE.CanvasTexture;
  snowBump: THREE.CanvasTexture;
  woodPlankMap: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  particleGlowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size = 256, height = size): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const aniso = Math.max(1, Math.min(maxAnisotropy, 8));
  const created: THREE.Texture[] = [];

  const regColor = (canvas: HTMLCanvasElement, repeatX = 1, repeatY = repeatX): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = aniso;
    created.push(tex);
    return tex;
  };

  const regData = (canvas: HTMLCanvasElement, repeatX = 1, repeatY = repeatX): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = aniso;
    created.push(tex);
    return tex;
  };

  // Helper for seamless wrap drawing across tile boundaries
  const drawWrapped = (
    ctx: CanvasRenderingContext2D,
    size: number,
    x: number,
    y: number,
    fn: (ox: number, oy: number) => void
  ) => {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const ox = x + dx * size;
        const oy = y + dy * size;
        if (ox < -64 || ox > size + 64 || oy < -64 || oy > size + 64) continue;
        fn(ox, oy);
      }
    }
  };

  // 1. High-detail seamless Forest Floor (organic soil, moss, humus, fallen leaves & fine pebbles)
  const fgSize = 512;
  const [fgC, fgCtx] = makeCanvas(fgSize);
  const [fgBC, fgBCtx] = makeCanvas(fgSize);
  const rand1 = seededRand(101);
  fgCtx.fillStyle = '#4c573c';
  fgCtx.fillRect(0, 0, fgSize, fgSize);
  fgBCtx.fillStyle = '#808080';
  fgBCtx.fillRect(0, 0, fgSize, fgSize);

  // Soft organic soil & moss blotches (seamless)
  for (let i = 0; i < 240; i++) {
    const x = rand1() * fgSize;
    const y = rand1() * fgSize;
    const rad = 16 + rand1() * 34;
    const isMoss = rand1() > 0.38;
    const cMain = isMoss
      ? `rgba(${68 + Math.floor(rand1() * 26)},${92 + Math.floor(rand1() * 32)},${52 + Math.floor(rand1() * 18)},0.22)`
      : `rgba(${86 + Math.floor(rand1() * 24)},${72 + Math.floor(rand1() * 20)},${52 + Math.floor(rand1() * 16)},0.22)`;
    const bv = isMoss ? 150 : 108;
    drawWrapped(fgCtx, fgSize, x, y, (ox, oy) => {
      const g = fgCtx.createRadialGradient(ox, oy, 1, ox, oy, rad);
      g.addColorStop(0, cMain);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      fgCtx.fillStyle = g;
      fgCtx.beginPath();
      fgCtx.arc(ox, oy, rad, 0, Math.PI * 2);
      fgCtx.fill();

      const bg = fgBCtx.createRadialGradient(ox, oy, 1, ox, oy, rad);
      bg.addColorStop(0, `rgba(${bv},${bv},${bv},0.22)`);
      bg.addColorStop(1, 'rgba(128,128,128,0)');
      fgBCtx.fillStyle = bg;
      fgBCtx.beginPath();
      fgBCtx.arc(ox, oy, rad, 0, Math.PI * 2);
      fgBCtx.fill();
    });
  }

  // Fine organic twigs, leaf litter, roots, and soil grit
  for (let i = 0; i < 3600; i++) {
    const x = rand1() * fgSize;
    const y = rand1() * fgSize;
    const len = 2 + rand1() * 7;
    const ang = rand1() * Math.PI * 2;
    const kind = rand1();
    if (kind < 0.45) {
      // Fine soil/stone grain
      const v = Math.floor(66 + rand1() * 52);
      fgCtx.fillStyle = `rgba(${v + 12},${v + 4},${v - 8},0.45)`;
      fgCtx.fillRect(x, y, 1.5 + rand1() * 2, 1.5 + rand1() * 2);
      const bv = Math.floor(95 + rand1() * 65);
      fgBCtx.fillStyle = `rgba(${bv},${bv},${bv},0.5)`;
      fgBCtx.fillRect(x, y, 2, 2);
    } else if (kind < 0.8) {
      // Pine needles / grass blades / root fibers
      const g = Math.floor(72 + rand1() * 44);
      fgCtx.strokeStyle = `rgba(${Math.floor(g * 0.65)},${g},${Math.floor(g * 0.48)},0.48)`;
      fgCtx.lineWidth = 1.1;
      fgCtx.beginPath();
      fgCtx.moveTo(x, y);
      fgCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      fgCtx.stroke();
    } else {
      // Dry fallen leaf specks
      fgCtx.fillStyle = `rgba(${104 + Math.floor(rand1() * 34)},${78 + Math.floor(rand1() * 24)},${44 + Math.floor(rand1() * 18)},0.42)`;
      fgCtx.beginPath();
      fgCtx.ellipse(x, y, 2.5, 1.2, ang, 0, Math.PI * 2);
      fgCtx.fill();
    }
  }
  const forestGroundMap = regColor(fgC, 22);
  const forestGroundBump = regData(fgBC, 22);

  // 2. Ancient temple carved stone masonry
  const [stC, stCtx] = makeCanvas(256);
  const [stBC, stBCtx] = makeCanvas(256);
  const rand2 = seededRand(202);
  stCtx.fillStyle = '#6f6c64';
  stCtx.fillRect(0, 0, 256, 256);
  stBCtx.fillStyle = '#9a9a9a';
  stBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = rand2() * 256;
    const y = rand2() * 256;
    const w = 2 + rand2() * 5;
    const v = Math.floor(92 + rand2() * 38);
    stCtx.fillStyle = `rgb(${v},${v - 3},${v - 9})`;
    stCtx.fillRect(x, y, w, w);
    const bv = Math.floor(110 + rand2() * 55);
    stBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    stBCtx.fillRect(x, y, w, w);
  }
  stCtx.strokeStyle = 'rgba(32,30,26,0.55)';
  stCtx.lineWidth = 3;
  stBCtx.strokeStyle = '#303030';
  stBCtx.lineWidth = 4;
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    stCtx.beginPath();
    stCtx.moveTo(0, y);
    stCtx.lineTo(256, y);
    stCtx.stroke();
    stBCtx.beginPath();
    stBCtx.moveTo(0, y);
    stBCtx.lineTo(256, y);
    stBCtx.stroke();
    const offset = (row % 2) * 64;
    for (let col = 0; col < 2; col++) {
      const x = (col * 128 + offset) % 256;
      stCtx.beginPath();
      stCtx.moveTo(x, y);
      stCtx.lineTo(x, y + 64);
      stCtx.stroke();
      stBCtx.beginPath();
      stBCtx.moveTo(x, y);
      stBCtx.lineTo(x, y + 64);
      stBCtx.stroke();
    }
  }
  const stoneMap = regColor(stC, 4);
  const stoneBump = regData(stBC, 4);

  // 2b. Natural fractured forest rock & moss-flecked granite
  const [rkC, rkCtx] = makeCanvas(256);
  const [rkBC, rkBCtx] = makeCanvas(256);
  const rand2b = seededRand(252);
  rkCtx.fillStyle = '#6c706a';
  rkCtx.fillRect(0, 0, 256, 256);
  rkBCtx.fillStyle = '#808080';
  rkBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = rand2b() * 256;
    const y = rand2b() * 256;
    const r = 6 + rand2b() * 22;
    const tone = Math.floor(84 + rand2b() * 48);
    const moss = rand2b() > 0.82;
    drawWrapped(rkCtx, 256, x, y, (ox, oy) => {
      const g = rkCtx.createRadialGradient(ox, oy, 1, ox, oy, r);
      g.addColorStop(
        0,
        moss
          ? `rgba(${68 + Math.floor(rand2b() * 18)},${96 + Math.floor(rand2b() * 24)},${58},0.36)`
          : `rgba(${tone},${tone + 2},${tone - 4},0.3)`
      );
      g.addColorStop(1, 'rgba(0,0,0,0)');
      rkCtx.fillStyle = g;
      rkCtx.beginPath();
      rkCtx.arc(ox, oy, r, 0, Math.PI * 2);
      rkCtx.fill();

      const bv = Math.floor(80 + rand2b() * 95);
      rkBCtx.fillStyle = `rgba(${bv},${bv},${bv},0.26)`;
      rkBCtx.beginPath();
      rkBCtx.arc(ox, oy, r * 0.7, 0, Math.PI * 2);
      rkBCtx.fill();
    });
  }
  // Natural mineral strata & rock cracks
  for (let i = 0; i < 38; i++) {
    let cx = rand2b() * 256;
    let cy = rand2b() * 256;
    rkCtx.strokeStyle = 'rgba(34,36,33,0.42)';
    rkCtx.lineWidth = 1.2 + rand2b() * 1.4;
    rkBCtx.strokeStyle = 'rgba(35,35,35,0.65)';
    rkBCtx.lineWidth = 2;
    rkCtx.beginPath();
    rkBCtx.beginPath();
    rkCtx.moveTo(cx, cy);
    rkBCtx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rand2b() - 0.35) * 24;
      cy += (rand2b() - 0.5) * 16;
      rkCtx.lineTo(cx, cy);
      rkBCtx.lineTo(cx, cy);
    }
    rkCtx.stroke();
    rkBCtx.stroke();
  }
  const rockMap = regColor(rkC, 2);
  const rockBump = regData(rkBC, 2);

  // 3. Detailed Furrowed Tree Bark & Matching Bark Bump
  const [bkC, bkCtx] = makeCanvas(256, 512);
  const [bkBC, bkBCtx] = makeCanvas(256, 512);
  const rand3 = seededRand(303);
  bkCtx.fillStyle = '#584130';
  bkCtx.fillRect(0, 0, 256, 512);
  bkBCtx.fillStyle = '#888888';
  bkBCtx.fillRect(0, 0, 256, 512);

  // Vertical bark ridges & dark fissures
  for (let i = 0; i < 420; i++) {
    const x = rand3() * 256;
    const y = rand3() * 512;
    const h = 24 + rand3() * 90;
    const w = 2 + rand3() * 6;
    const isFissure = rand3() < 0.42;
    const sway = (rand3() - 0.5) * 8;
    const base = isFissure ? 38 + Math.floor(rand3() * 22) : 82 + Math.floor(rand3() * 44);
    bkCtx.strokeStyle = `rgba(${base + 18},${base + 4},${Math.max(10, base - 10)},0.65)`;
    bkCtx.lineWidth = w;
    bkCtx.lineCap = 'round';
    const bv = isFissure ? 36 : 168;
    bkBCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.65)`;
    bkBCtx.lineWidth = w;
    bkBCtx.lineCap = 'round';

    for (const dy of [-512, 0, 512]) {
      bkCtx.beginPath();
      bkCtx.moveTo(x, y + dy);
      bkCtx.quadraticCurveTo(x + sway, y + dy + h * 0.5, x + (rand3() - 0.5) * 4, y + dy + h);
      bkCtx.stroke();

      bkBCtx.beginPath();
      bkBCtx.moveTo(x, y + dy);
      bkBCtx.quadraticCurveTo(x + sway, y + dy + h * 0.5, x + (rand3() - 0.5) * 4, y + dy + h);
      bkBCtx.stroke();
    }
  }
  // Bark knots & moss flecks near lower trunk
  for (let i = 0; i < 65; i++) {
    const kx = rand3() * 256;
    const ky = rand3() * 512;
    const moss = ky > 360 && rand3() > 0.4;
    bkCtx.fillStyle = moss ? 'rgba(66,94,48,0.45)' : 'rgba(42,29,20,0.45)';
    bkCtx.beginPath();
    bkCtx.ellipse(kx, ky, 3 + rand3() * 6, 6 + rand3() * 14, 0, 0, Math.PI * 2);
    bkCtx.fill();
  }
  const barkMap = regColor(bkC, 2, 3);
  const barkBump = regData(bkBC, 2, 3);

  // 3b. Alpha-masked Botanical Leaf Cluster Texture (broadleaf sprigs with twig & leaf shading)
  const lcSize = 256;
  const [lcC, lcCtx] = makeCanvas(lcSize);
  const randL = seededRand(347);
  lcCtx.clearRect(0, 0, lcSize, lcSize);

  // Inner woody twigs
  lcCtx.strokeStyle = '#4d3a27';
  lcCtx.lineWidth = 4;
  lcCtx.lineCap = 'round';
  lcCtx.beginPath();
  lcCtx.moveTo(128, 240);
  lcCtx.quadraticCurveTo(124, 150, 128, 52);
  lcCtx.moveTo(126, 175);
  lcCtx.lineTo(64, 110);
  lcCtx.moveTo(128, 155);
  lcCtx.lineTo(192, 96);
  lcCtx.moveTo(127, 110);
  lcCtx.lineTo(80, 62);
  lcCtx.stroke();

  // Back shaded leaves -> mid leaves -> bright sunlit outer leaves
  for (let layer = 0; layer < 3; layer++) {
    const count = layer === 0 ? 75 : layer === 1 ? 90 : 70;
    for (let i = 0; i < count; i++) {
      const ang = randL() * Math.PI * 2;
      const rad = Math.pow(randL(), 0.65) * 96;
      const lx = 128 + Math.cos(ang) * rad;
      const ly = 124 + Math.sin(ang) * rad * 0.92;
      const rx = 12 + randL() * 11;
      const ry = 7 + randL() * 6;
      const rot = ang + (randL() - 0.5) * 0.9;

      const lightBase = layer === 0 ? 44 : layer === 1 ? 74 : 104;
      const g = Math.min(165, lightBase + Math.floor(randL() * 34));
      const r = Math.min(130, Math.floor(g * (0.56 + randL() * 0.16)));
      const b = Math.min(95, Math.floor(g * (0.34 + randL() * 0.1)));

      lcCtx.save();
      lcCtx.translate(lx, ly);
      lcCtx.rotate(rot);
      lcCtx.fillStyle = `rgb(${r},${g},${b})`;
      lcCtx.beginPath();
      lcCtx.moveTo(-rx, 0);
      lcCtx.quadraticCurveTo(0, -ry * 1.15, rx, 0);
      lcCtx.quadraticCurveTo(0, ry * 1.15, -rx, 0);
      lcCtx.fill();

      // Subtle leaf midrib
      lcCtx.strokeStyle = `rgba(${Math.min(165, r + 20)},${Math.min(185, g + 22)},${b + 10},0.45)`;
      lcCtx.lineWidth = 1;
      lcCtx.beginPath();
      lcCtx.moveTo(-rx * 0.75, 0);
      lcCtx.lineTo(rx * 0.75, 0);
      lcCtx.stroke();
      lcCtx.restore();
    }
  }
  const leafClusterMap = new THREE.CanvasTexture(lcC);
  leafClusterMap.colorSpace = THREE.SRGBColorSpace;
  leafClusterMap.anisotropy = aniso;
  created.push(leafClusterMap);

  // 3c. Alpha-masked Evergreen Pine / Spruce Bough Texture
  const pnSize = 256;
  const [pnC, pnCtx] = makeCanvas(pnSize);
  const randP = seededRand(389);
  pnCtx.clearRect(0, 0, pnSize, pnSize);

  // Central woody bough + lateral shoots
  const boughs: [number, number, number, number][] = [
    [128, 244, 128, 22],
    [128, 195, 50, 128],
    [128, 195, 206, 128],
    [128, 145, 58, 76],
    [128, 145, 198, 76],
    [128, 95, 78, 38],
    [128, 95, 178, 38],
  ];
  pnCtx.strokeStyle = '#3d2c1e';
  pnCtx.lineWidth = 3.5;
  boughs.forEach(([x0, y0, x1, y1]) => {
    pnCtx.beginPath();
    pnCtx.moveTo(x0, y0);
    pnCtx.lineTo(x1, y1);
    pnCtx.stroke();
  });

  // Layered conifer needle fans along each shoot
  boughs.forEach(([x0, y0, x1, y1]) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const baseAng = Math.atan2(dy, dx);
    for (let t = 0.08; t <= 1.0; t += 0.032) {
      const sx = x0 + dx * t;
      const sy = y0 + dy * t;
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const nAng = baseAng + side * (0.45 + randP() * 0.65);
          const nLen = (15 + randP() * 14) * (1.12 - t * 0.45);
          const g = Math.floor(54 + randP() * 48);
          const r = Math.floor(g * 0.46);
          const b = Math.floor(g * 0.44);
          pnCtx.strokeStyle = `rgb(${r},${g},${b})`;
          pnCtx.lineWidth = 2.6;
          pnCtx.lineCap = 'round';
          pnCtx.beginPath();
          pnCtx.moveTo(sx, sy);
          pnCtx.lineTo(sx + Math.cos(nAng) * nLen, sy + Math.sin(nAng) * nLen);
          pnCtx.stroke();
        }
      }
    }
  });
  const pineNeedleMap = new THREE.CanvasTexture(pnC);
  pineNeedleMap.colorSpace = THREE.SRGBColorSpace;
  pineNeedleMap.anisotropy = aniso;
  created.push(pineNeedleMap);

  // 4. Snow & glacial frost
  const [snC, snCtx] = makeCanvas(256);
  const [snBC, snBCtx] = makeCanvas(256);
  const rand4 = seededRand(404);
  snCtx.fillStyle = '#d9e5ef';
  snCtx.fillRect(0, 0, 256, 256);
  snBCtx.fillStyle = '#888888';
  snBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const x = rand4() * 256;
    const y = rand4() * 256;
    const r = 2 + rand4() * 8;
    const v = Math.floor(208 + rand4() * 38);
    snCtx.fillStyle = `rgb(${v - 6},${v},${Math.min(255, v + 8)})`;
    snCtx.fillRect(x, y, r, r * 0.7);
    const bv = Math.floor(110 + rand4() * 45);
    snBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    snBCtx.fillRect(x, y, r, r * 0.7);
  }
  const snowMap = regColor(snC, 16);
  const snowBump = regData(snBC, 16);

  // 5. Wood planks (bridges, camp)
  const [wpC, wpCtx] = makeCanvas(256);
  const rand5 = seededRand(505);
  wpCtx.fillStyle = '#6f4a2d';
  wpCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    const y = p * 32;
    const tone = Math.floor(90 + rand5() * 30);
    wpCtx.fillStyle = `rgb(${tone + 18},${tone - 4},${tone - 26})`;
    wpCtx.fillRect(0, y + 1, 256, 30);
    wpCtx.fillStyle = '#311e10';
    wpCtx.fillRect(0, y, 256, 2);
  }
  const woodPlankMap = regColor(wpC, 2);

  // 6. Water bump ripples
  const [wbC, wbCtx] = makeCanvas(256);
  const rand6 = seededRand(606);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 320; i++) {
    const x = rand6() * 256;
    const y = rand6() * 256;
    const rx = 8 + rand6() * 22;
    const ry = 3 + rand6() * 8;
    const v = Math.floor(95 + rand6() * 65);
    wbCtx.strokeStyle = `rgb(${v},${v},${v})`;
    wbCtx.lineWidth = 1.5;
    wbCtx.beginPath();
    wbCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    wbCtx.stroke();
  }
  const waterBump = regData(wbC, 6);

  // 7. Radial contact shadow
  const [csC, csCtx] = makeCanvas(128);
  const grad = csCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.85)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.38)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(csC);
  created.push(contactShadowMap);

  // 8. Soft particle glow sprite
  const [pgC, pgCtx] = makeCanvas(64);
  const pGrad = pgCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pGrad.addColorStop(0, 'rgba(255,255,255,1)');
  pGrad.addColorStop(0.4, 'rgba(255,255,255,0.65)');
  pGrad.addColorStop(1, 'rgba(255,255,255,0)');
  pgCtx.fillStyle = pGrad;
  pgCtx.fillRect(0, 0, 64, 64);
  const particleGlowMap = new THREE.CanvasTexture(pgC);
  created.push(particleGlowMap);

  return {
    forestGroundMap,
    forestGroundBump,
    stoneMap,
    stoneBump,
    rockMap,
    rockBump,
    barkMap,
    barkBump,
    leafClusterMap,
    pineNeedleMap,
    snowMap,
    snowBump,
    woodPlankMap,
    waterBump,
    contactShadowMap,
    particleGlowMap,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
