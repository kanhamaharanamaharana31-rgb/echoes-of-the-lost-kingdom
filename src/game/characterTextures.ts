import * as THREE from 'three';

export interface CharacterTexturePack {
  explorerJacketMap: THREE.CanvasTexture;
  explorerJacketBump: THREE.CanvasTexture;
  explorerLeatherMap: THREE.CanvasTexture;
  explorerLeatherBump: THREE.CanvasTexture;
  explorerPantsMap: THREE.CanvasTexture;
  explorerSkinMap: THREE.CanvasTexture;
  guardianPeltMap: THREE.CanvasTexture;
  guardianPeltBump: THREE.CanvasTexture;
  beastFurMap: THREE.CanvasTexture;
  beastFurBump: THREE.CanvasTexture;
  protectorStoneMap: THREE.CanvasTexture;
  protectorStoneBump: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return [c, c.getContext('2d')!];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createCharacterTextures(maxAnisotropy: number): CharacterTexturePack {
  const aniso = Math.max(1, Math.min(maxAnisotropy, 8));
  const created: THREE.Texture[] = [];

  const regColor = (canvas: HTMLCanvasElement, repeat = 1): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = aniso;
    created.push(t);
    return t;
  };

  const regData = (canvas: HTMLCanvasElement, repeat = 1): THREE.CanvasTexture => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = aniso;
    created.push(t);
    return t;
  };

  // 1. Explorer Waxed-Canvas Field Jacket (olive-sage weave, stitched seams, pockets)
  const [ejC, ejCtx] = makeCanvas(256);
  const [ejBC, ejBCtx] = makeCanvas(256);
  const r1 = seededRand(1101);
  ejCtx.fillStyle = '#335946';
  ejCtx.fillRect(0, 0, 256, 256);
  ejBCtx.fillStyle = '#808080';
  ejBCtx.fillRect(0, 0, 256, 256);

  // Subtle canvas cross-weave threads
  for (let y = 0; y < 256; y += 3) {
    ejCtx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
    ejCtx.fillRect(0, y, 256, 1.5);
    ejBCtx.fillStyle = y % 6 === 0 ? 'rgba(170,170,170,0.4)' : 'rgba(105,105,105,0.4)';
    ejBCtx.fillRect(0, y, 256, 1.5);
  }
  for (let x = 0; x < 256; x += 3) {
    ejCtx.fillStyle = x % 6 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    ejCtx.fillRect(x, 0, 1.5, 256);
  }
  // Natural fabric crease & weather variation
  for (let i = 0; i < 420; i++) {
    const x = r1() * 256;
    const y = r1() * 256;
    const w = 6 + r1() * 18;
    ejCtx.fillStyle = r1() > 0.5 ? 'rgba(30,52,40,0.12)' : 'rgba(95,128,105,0.09)';
    ejCtx.fillRect(x, y, w, 3);
  }
  // Tailored seam lines & tan heavy thread top-stitching
  ejCtx.strokeStyle = 'rgba(24,38,30,0.65)';
  ejCtx.lineWidth = 2;
  ejCtx.strokeRect(10, 10, 236, 236);
  ejCtx.strokeStyle = '#c49d68';
  ejCtx.setLineDash([4, 3]);
  ejCtx.lineWidth = 1.5;
  ejCtx.strokeRect(15, 15, 226, 226);
  ejCtx.beginPath();
  ejCtx.moveTo(128, 12);
  ejCtx.lineTo(128, 244);
  ejCtx.stroke();
  ejCtx.setLineDash([]);

  const explorerJacketMap = regColor(ejC, 2);
  const explorerJacketBump = regData(ejBC, 2);

  // 2. Weathered Saddle Leather (straps, backpack, boots, belt) with grain & stitching
  const [elC, elCtx] = makeCanvas(256);
  const [elBC, elBCtx] = makeCanvas(256);
  const r2 = seededRand(1203);
  elCtx.fillStyle = '#5a3721';
  elCtx.fillRect(0, 0, 256, 256);
  elBCtx.fillStyle = '#808080';
  elBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 950; i++) {
    const x = r2() * 256;
    const y = r2() * 256;
    const rad = 2 + r2() * 7;
    const v = Math.floor(62 + r2() * 38);
    elCtx.fillStyle = `rgba(${v + 24},${v - 2},${Math.max(12, v - 22)},0.24)`;
    elCtx.beginPath();
    elCtx.arc(x, y, rad, 0, Math.PI * 2);
    elCtx.fill();
    const bv = Math.floor(96 + r2() * 64);
    elBCtx.fillStyle = `rgba(${bv},${bv},${bv},0.3)`;
    elBCtx.fillRect(x, y, 2, 2);
  }
  // Scuffs and edge stitching
  for (let i = 0; i < 40; i++) {
    const x = r2() * 256;
    const y = r2() * 256;
    elCtx.strokeStyle = 'rgba(130,86,52,0.28)';
    elCtx.lineWidth = 1;
    elCtx.beginPath();
    elCtx.moveTo(x, y);
    elCtx.lineTo(x + (r2() - 0.5) * 20, y + (r2() - 0.5) * 14);
    elCtx.stroke();
  }
  elCtx.strokeStyle = '#d1ac73';
  elCtx.setLineDash([4, 3]);
  elCtx.lineWidth = 1.5;
  elCtx.strokeRect(8, 8, 240, 240);
  elCtx.setLineDash([]);

  const explorerLeatherMap = regColor(elC, 2);
  const explorerLeatherBump = regData(elBC, 2);

  // 3. Rugged Charcoal-Slate Expedition Trousers
  const [epC, epCtx] = makeCanvas(256);
  const r3 = seededRand(1305);
  epCtx.fillStyle = '#383f47';
  epCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    epCtx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
    epCtx.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 400; i++) {
    epCtx.fillStyle = r3() > 0.5 ? 'rgba(72,78,86,0.18)' : 'rgba(38,42,48,0.18)';
    epCtx.fillRect(r3() * 256, r3() * 256, 4 + r3() * 10, 2);
  }
  epCtx.strokeStyle = '#6c727a';
  epCtx.setLineDash([3, 3]);
  epCtx.strokeRect(10, 6, 236, 244);
  epCtx.setLineDash([]);
  const explorerPantsMap = regColor(epC, 2);

  // 4. Warm Human Skin Texture (subtle pore/tonal warmth)
  const [esC, esCtx] = makeCanvas(128);
  const r4 = seededRand(1407);
  esCtx.fillStyle = '#e0ae8b';
  esCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 320; i++) {
    const x = r4() * 128;
    const y = r4() * 128;
    esCtx.fillStyle = r4() > 0.5 ? 'rgba(232,188,156,0.2)' : 'rgba(196,138,104,0.16)';
    esCtx.beginPath();
    esCtx.arc(x, y, 2 + r4() * 5, 0, Math.PI * 2);
    esCtx.fill();
  }
  const explorerSkinMap = regColor(esC, 1);

  // 5. Forest Guardian Mossy Bark-Pelt Fur Texture
  const [gpC, gpCtx] = makeCanvas(256);
  const [gpBC, gpBCtx] = makeCanvas(256);
  const r5 = seededRand(1509);
  gpCtx.fillStyle = '#3c3428';
  gpCtx.fillRect(0, 0, 256, 256);
  gpBCtx.fillStyle = '#808080';
  gpBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    const x = r5() * 256;
    const y = r5() * 256;
    const len = 8 + r5() * 18;
    const isMoss = r5() > 0.65;
    gpCtx.strokeStyle = isMoss
      ? `rgba(${42 + Math.floor(r5() * 24)},${88 + Math.floor(r5() * 34)},${46},0.62)`
      : `rgba(${68 + Math.floor(r5() * 30)},${54 + Math.floor(r5() * 22)},${38 + Math.floor(r5() * 16)},0.68)`;
    gpCtx.lineWidth = 1.6 + r5() * 1.4;
    gpCtx.beginPath();
    gpCtx.moveTo(x, y);
    gpCtx.lineTo(x + (r5() - 0.5) * 5, y + len);
    gpCtx.stroke();

    const bv = isMoss ? 150 : Math.floor(60 + r5() * 110);
    gpBCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.6)`;
    gpBCtx.lineWidth = 2;
    gpBCtx.beginPath();
    gpBCtx.moveTo(x, y);
    gpBCtx.lineTo(x + (r5() - 0.5) * 4, y + len);
    gpBCtx.stroke();
  }
  const guardianPeltMap = regColor(gpC, 2);
  const guardianPeltBump = regData(gpBC, 2);

  // 6. Mountain Beast Shaggy Frost Fur Texture
  const [bfC, bfCtx] = makeCanvas(256);
  const [bfBC, bfBCtx] = makeCanvas(256);
  const r6 = seededRand(1611);
  bfCtx.fillStyle = '#8da0b2';
  bfCtx.fillRect(0, 0, 256, 256);
  bfBCtx.fillStyle = '#808080';
  bfBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) {
    const x = r6() * 256;
    const y = r6() * 256;
    const len = 10 + r6() * 22;
    const v = Math.floor(135 + r6() * 88);
    bfCtx.strokeStyle = `rgba(${v - 10},${v},${Math.min(255, v + 14)},0.66)`;
    bfCtx.lineWidth = 1.8 + r6() * 1.5;
    bfCtx.beginPath();
    bfCtx.moveTo(x, y);
    bfCtx.lineTo(x + (r6() - 0.5) * 7, y + len);
    bfCtx.stroke();

    const bv = Math.floor(80 + r6() * 120);
    bfBCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.65)`;
    bfBCtx.lineWidth = 2;
    bfBCtx.beginPath();
    bfBCtx.moveTo(x, y);
    bfBCtx.lineTo(x + (r6() - 0.5) * 6, y + len);
    bfBCtx.stroke();
  }
  const beastFurMap = regColor(bfC, 2);
  const beastFurBump = regData(bfBC, 2);

  // 7. Ancient Temple Protector Cracked Stone Armor Texture
  const [psC, psCtx] = makeCanvas(256);
  const [psBC, psBCtx] = makeCanvas(256);
  const r7 = seededRand(1713);
  psCtx.fillStyle = '#383b42';
  psCtx.fillRect(0, 0, 256, 256);
  psBCtx.fillStyle = '#909090';
  psBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 700; i++) {
    const x = r7() * 256;
    const y = r7() * 256;
    const v = Math.floor(45 + r7() * 38);
    psCtx.fillStyle = `rgba(${v},${v + 2},${v + 7},0.35)`;
    psCtx.fillRect(x, y, 4 + r7() * 8, 4 + r7() * 8);
  }
  // Carved cracks and bronze-gold border inlays
  for (let i = 0; i < 28; i++) {
    let cx = r7() * 256;
    let cy = r7() * 256;
    psCtx.strokeStyle = 'rgba(18,20,24,0.8)';
    psCtx.lineWidth = 1.8;
    psBCtx.strokeStyle = 'rgba(20,20,20,0.9)';
    psBCtx.lineWidth = 2.6;
    psCtx.beginPath();
    psBCtx.beginPath();
    psCtx.moveTo(cx, cy);
    psBCtx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (r7() - 0.4) * 28;
      cy += (r7() - 0.4) * 24;
      psCtx.lineTo(cx, cy);
      psBCtx.lineTo(cx, cy);
    }
    psCtx.stroke();
    psBCtx.stroke();
  }
  psCtx.strokeStyle = '#c4923f';
  psCtx.lineWidth = 4;
  psCtx.strokeRect(6, 6, 244, 244);

  const protectorStoneMap = regColor(psC, 2);
  const protectorStoneBump = regData(psBC, 2);

  return {
    explorerJacketMap,
    explorerJacketBump,
    explorerLeatherMap,
    explorerLeatherBump,
    explorerPantsMap,
    explorerSkinMap,
    guardianPeltMap,
    guardianPeltBump,
    beastFurMap,
    beastFurBump,
    protectorStoneMap,
    protectorStoneBump,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
