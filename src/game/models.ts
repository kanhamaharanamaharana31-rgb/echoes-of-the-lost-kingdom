import * as THREE from 'three';
import { CharacterTexturePack } from './characterTextures';
import { EnemyType, GraphicsQuality } from './types';

export interface ExplorerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  scarfTail: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  leftElbow: THREE.Group;
  rightArm: THREE.Group;
  rightElbow: THREE.Group;
  leftLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightLeg: THREE.Group;
  rightKnee: THREE.Group;
  bladeMesh: THREE.Group;
  staffMesh: THREE.Group;
  shieldMesh: THREE.Mesh;
  torchGroup: THREE.Group;
  torchLight: THREE.PointLight;
  contactShadow: THREE.Mesh;
}

export interface EnemyRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  leftElbow: THREE.Group;
  rightArm: THREE.Group;
  rightElbow: THREE.Group;
  leftLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightLeg: THREE.Group;
  rightKnee: THREE.Group;
  coreMesh: THREE.Mesh;
  telegraphRing: THREE.Mesh;
  contactShadow: THREE.Mesh;
  materialsToFlash: THREE.MeshStandardMaterial[];
}

function qualitySegs(q: GraphicsQuality): { radial: number; sphere: number } {
  switch (q) {
    case 'low':
      return { radial: 8, sphere: 10 };
    case 'medium':
      return { radial: 10, sphere: 12 };
    case 'high':
      return { radial: 12, sphere: 14 };
    case 'ultra':
      return { radial: 14, sphere: 16 };
  }
}

export function createExplorerModel(
  contactShadowMap: THREE.Texture,
  charTextures?: CharacterTexturePack,
  quality: GraphicsQuality = 'high'
): ExplorerRig {
  const seg = qualitySegs(quality);
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const jacketMat = new THREE.MeshStandardMaterial({
    map: charTextures?.explorerJacketMap ?? null,
    bumpMap: charTextures?.explorerJacketBump ?? null,
    bumpScale: 0.04,
    color: charTextures ? 0xffffff : 0x2e5c45,
    roughness: 0.78,
    metalness: 0.04,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xd8cdb8,
    roughness: 0.86,
    metalness: 0.02,
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: 0x8a4b2a,
    roughness: 0.88,
    metalness: 0.03,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    map: charTextures?.explorerLeatherMap ?? null,
    bumpMap: charTextures?.explorerLeatherBump ?? null,
    bumpScale: 0.04,
    color: charTextures ? 0xffffff : 0x563520,
    roughness: 0.56,
    metalness: 0.12,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    map: charTextures?.explorerPantsMap ?? null,
    color: charTextures ? 0xffffff : 0x353b42,
    roughness: 0.82,
    metalness: 0.04,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    map: charTextures?.explorerSkinMap ?? null,
    color: charTextures ? 0xffffff : 0xe0ae8b,
    roughness: 0.58,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x241913,
    roughness: 0.84,
    metalness: 0.04,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.25 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x23382c, roughness: 0.18 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a84e, roughness: 0.25, metalness: 0.86 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd7dfe6, roughness: 0.2, metalness: 0.92 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x1c1816, roughness: 0.92, metalness: 0.05 });

  // Pelvis / hip core (y = 0.88)
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.165, 0.175, 0.18, seg.radial),
    pantsMat
  );
  pelvis.scale.set(1.12, 1, 0.82);
  pelvis.position.y = 0.88;
  pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  // Utility belt, brass buckle, side pouch & canteen
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.182, 0.184, 0.08, seg.radial),
    leatherMat
  );
  belt.scale.set(1.12, 1, 0.86);
  belt.position.y = 0.94;
  belt.castShadow = true;
  bodyPivot.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.068, 0.03), brassMat);
  buckle.position.set(0, 0.94, 0.16);
  bodyPivot.add(buckle);

  const sidePouch = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.13, 0.11), leatherMat);
  sidePouch.position.set(0.21, 0.89, 0.02);
  sidePouch.castShadow = true;
  bodyPivot.add(sidePouch);

  const canteen = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.11, 8), brassMat);
  canteen.rotation.z = 0.2;
  canteen.position.set(-0.21, 0.89, -0.02);
  bodyPivot.add(canteen);

  // Articulated Upper Torso Group (pivots from waist y = 0.94)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.94, 0);
  bodyPivot.add(torsoGroup);

  // Sculpted human chest/waist via Lathe profile
  const torsoProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.16, 0.01),
    new THREE.Vector2(0.155, 0.14),
    new THREE.Vector2(0.205, 0.34),
    new THREE.Vector2(0.18, 0.45),
    new THREE.Vector2(0.075, 0.48),
    new THREE.Vector2(0.0, 0.48),
  ];
  const torsoMesh = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, seg.radial), jacketMat);
  torsoMesh.scale.set(1.08, 1, 0.72);
  torsoMesh.castShadow = true;
  torsoGroup.add(torsoMesh);

  // Tailored lower jacket hem draping over the belt/hips
  const jacketHem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.168, 0.192, 0.16, seg.radial),
    jacketMat
  );
  jacketHem.scale.set(1.12, 1, 0.82);
  jacketHem.position.y = -0.04;
  jacketHem.castShadow = true;
  torsoGroup.add(jacketHem);

  // Inner henley collar & V-opening
  const innerShirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.078, 0.095, 0.2, 10),
    shirtMat
  );
  innerShirt.position.set(0, 0.4, 0.065);
  innerShirt.scale.set(0.95, 1, 0.55);
  torsoGroup.add(innerShirt);

  // Jacket collar & brass chest clasp
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.125, 0.032, 6, seg.radial, Math.PI * 1.45),
    jacketMat
  );
  collar.rotation.x = Math.PI * 0.48;
  collar.rotation.z = Math.PI * 0.78;
  collar.position.set(0, 0.455, 0.01);
  torsoGroup.add(collar);

  // Scarf wrap + flowing tail (secondary cloth motion)
  const scarfWrap = new THREE.Mesh(
    new THREE.TorusGeometry(0.145, 0.038, 7, seg.radial),
    scarfMat
  );
  scarfWrap.rotation.x = Math.PI * 0.46;
  scarfWrap.scale.set(1.08, 0.9, 1.0);
  scarfWrap.position.set(0, 0.455, 0.01);
  scarfWrap.castShadow = true;
  torsoGroup.add(scarfWrap);

  const scarfTail = new THREE.Group();
  scarfTail.position.set(-0.08, 0.43, -0.11);
  const scarfTailMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.028), scarfMat);
  scarfTailMesh.position.set(0, -0.17, -0.02);
  scarfTailMesh.rotation.x = 0.22;
  scarfTailMesh.castShadow = true;
  scarfTail.add(scarfTailMesh);
  torsoGroup.add(scarfTail);

  // Shoulder backpack harness straps
  for (const sx of [-0.11, 0.11]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.43, 0.24), leatherMat);
    strap.position.set(sx, 0.24, 0);
    torsoGroup.add(strap);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 5, 10), brassMat);
    ring.position.set(sx, 0.26, 0.125);
    torsoGroup.add(ring);
  }

  // Contoured Expedition Backpack + Flap + Side Pockets + Bedroll + Coiled Rope
  const packGroup = new THREE.Group();
  packGroup.position.set(0, 0.23, -0.19);
  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.16), leatherMat);
  packBody.castShadow = true;
  const packFlap = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.13, 0.18), leatherMat);
  packFlap.position.set(0, 0.15, -0.01);
  const packLatch = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.06, 0.03), brassMat);
  packLatch.position.set(0, 0.08, -0.095);
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.38, 10), scarfMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.25, -0.02);
  bedroll.castShadow = true;
  const ropeCoil = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 6, 14), shirtMat);
  ropeCoil.position.set(0, -0.05, -0.095);
  packGroup.add(packBody, packFlap, packLatch, bedroll, ropeCoil);
  torsoGroup.add(packGroup);

  // Neck & Detailed Anatomically Proportioned Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.066, 0.12, 10), skinMat);
  neck.position.set(0, 0.51, 0.01);
  torsoGroup.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.62, 0.02);
  torsoGroup.add(head);

  // Cranium & sculpted jawline
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.125, seg.sphere, seg.sphere), skinMat);
  cranium.scale.set(0.88, 1.08, 0.96);
  cranium.castShadow = true;
  head.add(cranium);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.09, 0.13), skinMat);
  jaw.position.set(0, -0.068, 0.022);
  head.add(jaw);

  // Nose bridge & Ears
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.052, 5), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, -0.012, 0.122);
  head.add(nose);

  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), skinMat);
    ear.scale.set(0.45, 1.0, 0.75);
    ear.position.set(sx * 0.112, -0.01, -0.005);
    head.add(ear);

    // Eyes (sclera + iris) + Brows
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 6), eyeWhiteMat);
    sclera.scale.set(1.15, 0.78, 0.6);
    sclera.position.set(sx * 0.044, 0.018, 0.105);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), irisMat);
    iris.position.set(sx * 0.044, 0.018, 0.114);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.011, 0.016), hairMat);
    brow.position.set(sx * 0.044, 0.042, 0.109);
    brow.rotation.z = sx * -0.08;
    head.add(sclera, iris, brow);
  }

  // Natural layered hairstyle (crown + swept side-parted hair + rear nape volume, clear of brows/eyes)
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.132, seg.sphere, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCrown.scale.set(0.92, 1.04, 1.02);
  hairCrown.rotation.x = -0.34;
  hairCrown.position.set(0, 0.025, -0.015);
  hairCrown.castShadow = true;
  head.add(hairCrown);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.118, 10, 8), hairMat);
  hairBack.scale.set(0.9, 1.02, 0.75);
  hairBack.position.set(0, -0.015, -0.055);
  head.add(hairBack);

  const hairFrontSwept = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), hairMat);
  hairFrontSwept.scale.set(1.28, 0.52, 0.85);
  hairFrontSwept.position.set(0.018, 0.095, 0.055);
  hairFrontSwept.rotation.set(0.18, 0.12, -0.18);
  hairFrontSwept.castShadow = true;
  head.add(hairFrontSwept);

  // Articulated Arms (Shoulder -> Upper Arm -> Elbow -> Forearm -> Gloved Hand)
  const makeArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group; hand: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.245, 0.39, 0);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 8), jacketMat);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.052, 0.25, seg.radial),
      jacketMat
    );
    upperArm.position.y = -0.125;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.25, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.052, 7, 7), jacketMat);
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.042, 0.22, seg.radial),
      jacketMat
    );
    forearm.position.y = -0.11;
    forearm.castShadow = true;
    elbow.add(forearm);

    const bracer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.049, 0.045, 0.09, 8),
      leatherMat
    );
    bracer.position.y = -0.17;
    elbow.add(bracer);

    const hand = new THREE.Group();
    hand.position.set(0, -0.24, 0.01);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.085, 0.055), leatherMat);
    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.052, 0.042), skinMat);
    fingers.position.set(0, -0.055, 0.008);
    hand.add(palm, fingers);
    elbow.add(hand);

    torsoGroup.add(shoulder);
    return { shoulder, elbow, hand };
  };

  const leftArmRig = makeArm(-1);
  const rightArmRig = makeArm(1);

  // Articulated Legs (Hip -> Thigh -> Knee -> Shin -> Laced Hiking Boot grounded at y = 0)
  const makeLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115, 0.85, 0);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.072, 0.39, seg.radial),
      pantsMat
    );
    thigh.position.y = -0.195;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.39, 0);
    hip.add(knee);

    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), leatherMat);
    kneePad.scale.set(0.95, 0.85, 1.05);
    knee.add(kneePad);

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.056, 0.31, seg.radial),
      pantsMat
    );
    shin.position.y = -0.155;
    shin.castShadow = true;
    knee.add(shin);

    // Sculpted Hiking Boot (shaft + foot + toe cap + lugged sole touching y = 0)
    const bootCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.062, 0.14, 8), leatherMat);
    bootCuff.position.y = -0.33;
    bootCuff.castShadow = true;
    const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.085, 0.21), leatherMat);
    bootFoot.position.set(0, -0.405, 0.038);
    bootFoot.castShadow = true;
    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.028, 0.224), soleMat);
    bootSole.position.set(0, -0.446, 0.038);
    knee.add(bootCuff, bootFoot, bootSole);

    bodyPivot.add(hip);
    return { hip, knee };
  };

  const leftLegRig = makeLeg(-1);
  const rightLegRig = makeLeg(1);

  // Weapon 1: Explorer Steel Short-Sword gripped naturally in right hand (angled down-forward)
  const bladeMesh = new THREE.Group();
  bladeMesh.position.set(0.01, -0.02, 0.035);
  bladeMesh.rotation.set(Math.PI * 0.28, 0, -0.14);
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.2, 8), leatherMat);
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), brassMat);
  pommel.position.y = -0.11;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.032, 0.048), brassMat);
  guard.position.y = 0.11;
  const steelBlade = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.68, 0.018), steelMat);
  steelBlade.position.y = 0.46;
  steelBlade.castShadow = true;
  bladeMesh.add(hilt, pommel, guard, steelBlade);
  rightArmRig.hand.add(bladeMesh);

  // Weapon 2: Ancient Energy Staff gripped in right hand
  const staffMesh = new THREE.Group();
  staffMesh.position.set(0, -0.02, 0.03);
  staffMesh.rotation.x = Math.PI * 0.42;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.38, 8), leatherMat);
  shaft.position.y = 0.35;
  const crown = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 8, 16), brassMat);
  crown.position.y = 1.07;
  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.075, 0),
    new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      emissive: 0x14b8a6,
      emissiveIntensity: 2.2,
      roughness: 0.15,
      metalness: 0.1,
    })
  );
  orb.position.y = 1.07;
  staffMesh.add(shaft, crown, orb);
  staffMesh.visible = false;
  rightArmRig.hand.add(staffMesh);

  // Block energy/buckler shield mounted cleanly on left forearm/hand
  const shieldMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.045, 16),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.3,
      transparent: true,
      opacity: 0.65,
      roughness: 0.2,
    })
  );
  shieldMesh.rotation.x = Math.PI / 2;
  shieldMesh.position.set(0, 0.01, 0.12);
  shieldMesh.visible = false;
  leftArmRig.hand.add(shieldMesh);

  // Explorer Torch gripped in left hand
  const torchGroup = new THREE.Group();
  torchGroup.position.set(0, -0.02, 0.03);
  torchGroup.rotation.x = Math.PI * 0.32;
  const tStick = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 0.44, 8), leatherMat);
  tStick.position.y = 0.18;
  const tFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.07, 0.17, 8),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf97316,
      emissiveIntensity: 3.0,
      roughness: 0.3,
    })
  );
  tFlame.position.y = 0.45;
  const torchLight = new THREE.PointLight(0xff9d3b, 3.2, 16, 1.8);
  torchLight.position.set(0, 0.5, 0);
  torchGroup.add(tStick, tFlame, torchLight);
  torchGroup.visible = false;
  leftArmRig.hand.add(torchGroup);

  // Contact shadow disc grounded at y = 0.02
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 20),
    new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  return {
    root,
    bodyPivot,
    torsoGroup,
    scarfTail,
    head,
    leftArm: leftArmRig.shoulder,
    leftElbow: leftArmRig.elbow,
    rightArm: rightArmRig.shoulder,
    rightElbow: rightArmRig.elbow,
    leftLeg: leftLegRig.hip,
    leftKnee: leftLegRig.knee,
    rightLeg: rightLegRig.hip,
    rightKnee: rightLegRig.knee,
    bladeMesh,
    staffMesh,
    shieldMesh,
    torchGroup,
    torchLight,
    contactShadow,
  };
}

export function createEnemyModel(
  type: EnemyType,
  isBoss: boolean,
  contactShadowMap: THREE.Texture,
  charTextures?: CharacterTexturePack,
  quality: GraphicsQuality = 'high'
): EnemyRig {
  const seg = qualitySegs(quality);
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const scale = isBoss ? 1.55 : 1.0;
  bodyPivot.scale.setScalar(scale);

  const materialsToFlash: THREE.MeshStandardMaterial[] = [];

  const torsoGroup = new THREE.Group();
  const headGroup = new THREE.Group();
  const leftArm = new THREE.Group();
  const leftElbow = new THREE.Group();
  const rightArm = new THREE.Group();
  const rightElbow = new THREE.Group();
  const leftLeg = new THREE.Group();
  const leftKnee = new THREE.Group();
  const rightLeg = new THREE.Group();
  const rightKnee = new THREE.Group();
  let coreMesh: THREE.Mesh;

  if (type === 'forest_guardian') {
    const peltMat = new THREE.MeshStandardMaterial({
      map: charTextures?.guardianPeltMap ?? null,
      bumpMap: charTextures?.guardianPeltBump ?? null,
      bumpScale: 0.08,
      color: charTextures ? 0xffffff : 0x45382a,
      roughness: 0.88,
      metalness: 0.04,
    });
    const mossMat = new THREE.MeshStandardMaterial({
      color: 0x2f5e34,
      roughness: 0.9,
      metalness: 0.02,
    });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x2b2219, roughness: 0.6, metalness: 0.08 });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x86efac,
      emissive: 0x22c55e,
      emissiveIntensity: 2.6,
      roughness: 0.2,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x16a34a,
      emissiveIntensity: 2.0,
      roughness: 0.22,
    });
    materialsToFlash.push(peltMat, mossMat, hornMat);

    // Muscular pelvis & torso
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.26, seg.radial), peltMat);
    pelvis.scale.set(1.15, 1, 0.9);
    pelvis.position.y = 0.9;
    pelvis.castShadow = true;
    bodyPivot.add(pelvis);

    torsoGroup.position.set(0, 0.96, 0);
    bodyPivot.add(torsoGroup);

    const chestProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.22, 0.02),
      new THREE.Vector2(0.32, 0.24),
      new THREE.Vector2(0.42, 0.56),
      new THREE.Vector2(0.34, 0.78),
      new THREE.Vector2(0.14, 0.85),
      new THREE.Vector2(0, 0.85),
    ];
    const chest = new THREE.Mesh(new THREE.LatheGeometry(chestProfile, seg.radial), peltMat);
    chest.scale.set(1.18, 1, 0.84);
    chest.castShadow = true;
    torsoGroup.add(chest);

    const mossMantle = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, seg.sphere, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
      mossMat
    );
    mossMantle.scale.set(1.12, 0.72, 0.86);
    mossMantle.position.set(0, 0.58, -0.02);
    torsoGroup.add(mossMantle);

    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), coreMat);
    coreMesh.position.set(0, 0.48, 0.34);
    torsoGroup.add(coreMesh);

    // Bestial Woodland Head + Snout + Glowing Eyes + Branching Antlers
    headGroup.position.set(0, 0.92, 0.14);
    torsoGroup.add(headGroup);

    const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.23, 1), peltMat);
    skull.scale.set(0.95, 1.05, 1.12);
    skull.castShadow = true;
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.22), peltMat);
    snout.position.set(0, -0.06, 0.18);
    headGroup.add(skull, snout);

    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), eyeMat);
      eye.position.set(sx * 0.095, 0.03, 0.2);
      headGroup.add(eye);

      // Multi-tined forest stag antlers
      const antlerMain = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.048, 0.55, 6), hornMat);
      antlerMain.position.set(sx * 0.2, 0.34, -0.02);
      antlerMain.rotation.z = sx * -0.45;
      antlerMain.rotation.x = -0.18;
      const antlerFork = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.28, 5), hornMat);
      antlerFork.position.set(sx * 0.28, 0.42, 0.09);
      antlerFork.rotation.z = sx * -0.25;
      antlerFork.rotation.x = 0.45;
      headGroup.add(antlerMain, antlerFork);
    }

    // Articulated Forearms & Claws
    const buildArm = (side: -1 | 1, shoulderGrp: THREE.Group, elbowGrp: THREE.Group) => {
      shoulderGrp.position.set(side * 0.48, 0.68, 0.04);
      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), mossMat);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.46, 8), peltMat);
      upper.position.y = -0.22;
      upper.castShadow = true;
      shoulderGrp.add(deltoid, upper);

      elbowGrp.position.set(0, -0.46, 0);
      shoulderGrp.add(elbowGrp);
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.082, 0.44, 8), peltMat);
      fore.position.y = -0.22;
      fore.castShadow = true;
      elbowGrp.add(fore);

      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.14, 5), hornMat);
        claw.position.set(c * 0.042, -0.48, 0.04);
        claw.rotation.x = Math.PI * 0.88;
        elbowGrp.add(claw);
      }
      torsoGroup.add(shoulderGrp);
    };
    buildArm(-1, leftArm, leftElbow);
    buildArm(1, rightArm, rightElbow);

    // Articulated Legs & Hoof/Paw Feet
    const buildLeg = (side: -1 | 1, hipGrp: THREE.Group, kneeGrp: THREE.Group) => {
      hipGrp.position.set(side * 0.21, 0.86, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.45, 8), peltMat);
      thigh.position.y = -0.22;
      thigh.castShadow = true;
      hipGrp.add(thigh);

      kneeGrp.position.set(0, -0.45, 0);
      hipGrp.add(kneeGrp);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.088, 0.36, 8), peltMat);
      shin.position.y = -0.18;
      shin.castShadow = true;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.1, 0.28), hornMat);
      foot.position.set(0, -0.36, 0.05);
      kneeGrp.add(shin, foot);
      bodyPivot.add(hipGrp);
    };
    buildLeg(-1, leftLeg, leftKnee);
    buildLeg(1, rightLeg, rightKnee);
  } else if (type === 'mountain_beast') {
    const furMat = new THREE.MeshStandardMaterial({
      map: charTextures?.beastFurMap ?? null,
      bumpMap: charTextures?.beastFurBump ?? null,
      bumpScale: 0.09,
      color: isBoss ? 0xdbe7f2 : 0xb2c3d4,
      roughness: 0.9,
      metalness: 0.04,
    });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x4b5b6e, roughness: 0.72, metalness: 0.05 });
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 1.6,
      roughness: 0.16,
      metalness: 0.22,
    });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x263140, roughness: 0.35, metalness: 0.25 });
    materialsToFlash.push(furMat, skinMat);

    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.28, seg.radial), furMat);
    pelvis.scale.set(1.2, 1, 0.95);
    pelvis.position.y = 0.86;
    pelvis.castShadow = true;
    bodyPivot.add(pelvis);

    torsoGroup.position.set(0, 0.92, 0);
    bodyPivot.add(torsoGroup);

    // Massive hunched beast torso + fur ruff
    const beastProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.28, 0.02),
      new THREE.Vector2(0.42, 0.28),
      new THREE.Vector2(0.52, 0.56),
      new THREE.Vector2(0.42, 0.78),
      new THREE.Vector2(0.2, 0.88),
      new THREE.Vector2(0, 0.88),
    ];
    const chest = new THREE.Mesh(new THREE.LatheGeometry(beastProfile, seg.radial), furMat);
    chest.scale.set(1.18, 1, 0.92);
    chest.castShadow = true;
    torsoGroup.add(chest);

    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), iceMat);
    coreMesh.position.set(0, 0.46, 0.42);
    torsoGroup.add(coreMesh);

    // Dorsal frost-crystal ridge spines
    for (let s = 0; s < 3; s++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11 - s * 0.02, 0.42 - s * 0.06, 5), iceMat);
      spike.position.set(0, 0.72 - s * 0.2, -0.34 - s * 0.05);
      spike.rotation.x = -0.65;
      torsoGroup.add(spike);
    }

    // Beast Head, Heavy Brow, Fang Jaw, Piercing Ice Eyes & Curved Horns
    headGroup.position.set(0, 0.86, 0.28);
    torsoGroup.add(headGroup);

    const headSkull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.27, 1), furMat);
    headSkull.scale.set(1.02, 0.95, 1.05);
    headSkull.castShadow = true;
    const faceMask = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.16), skinMat);
    faceMask.position.set(0, -0.04, 0.18);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.2), skinMat);
    jaw.position.set(0, -0.17, 0.18);
    headGroup.add(headSkull, faceMask, jaw);

    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), iceMat);
      eye.position.set(sx * 0.095, 0.03, 0.26);
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.09, 5), hornMat);
      fang.position.set(sx * 0.085, -0.1, 0.27);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.44, 7), hornMat);
      horn.position.set(sx * 0.22, 0.24, 0.02);
      horn.rotation.set(0.35, 0, sx * -0.45);
      headGroup.add(eye, fang, horn);
    }

    // Heavy Muscular Arms & Claws
    const buildBeastArm = (side: -1 | 1, shoulderGrp: THREE.Group, elbowGrp: THREE.Group) => {
      shoulderGrp.position.set(side * 0.58, 0.66, 0.06);
      const shoulderFur = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), furMat);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.48, 8), furMat);
      upper.position.y = -0.24;
      upper.castShadow = true;
      shoulderGrp.add(shoulderFur, upper);

      elbowGrp.position.set(0, -0.48, 0);
      shoulderGrp.add(elbowGrp);
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.12, 0.46, 8), furMat);
      fore.position.y = -0.22;
      fore.castShadow = true;
      const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), skinMat);
      fist.position.y = -0.46;
      elbowGrp.add(fore, fist);

      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.15, 5), hornMat);
        claw.position.set(c * 0.05, -0.52, 0.07);
        claw.rotation.x = Math.PI * 0.85;
        elbowGrp.add(claw);
      }
      torsoGroup.add(shoulderGrp);
    };
    buildBeastArm(-1, leftArm, leftElbow);
    buildBeastArm(1, rightArm, rightElbow);

    // Heavy Legs
    const buildBeastLeg = (side: -1 | 1, hipGrp: THREE.Group, kneeGrp: THREE.Group) => {
      hipGrp.position.set(side * 0.24, 0.82, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.135, 0.42, 8), furMat);
      thigh.position.y = -0.21;
      thigh.castShadow = true;
      hipGrp.add(thigh);

      kneeGrp.position.set(0, -0.42, 0);
      hipGrp.add(kneeGrp);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.34, 8), furMat);
      shin.position.y = -0.17;
      shin.castShadow = true;
      const paw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.32), skinMat);
      paw.position.set(0, -0.34, 0.06);
      kneeGrp.add(shin, paw);
      bodyPivot.add(hipGrp);
    };
    buildBeastLeg(-1, leftLeg, leftKnee);
    buildBeastLeg(1, rightLeg, rightKnee);
  } else {
    // Ancient Temple Protector: Cracked Basalt Stone Warrior + Bronze Armor + Glowing Runes
    const stoneArmorMat = new THREE.MeshStandardMaterial({
      map: charTextures?.protectorStoneMap ?? null,
      bumpMap: charTextures?.protectorStoneBump ?? null,
      bumpScale: 0.08,
      color: charTextures ? 0xffffff : 0x353942,
      roughness: 0.65,
      metalness: 0.25,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xc28e3c, roughness: 0.26, metalness: 0.86 });
    const runeMat = new THREE.MeshStandardMaterial({
      color: isBoss ? 0xfde047 : 0xf59e0b,
      emissive: isBoss ? 0xd97706 : 0xb45309,
      emissiveIntensity: 2.4,
      roughness: 0.18,
    });
    materialsToFlash.push(stoneArmorMat, bronzeMat);

    // Armored Waist Tassets
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.32, 8), stoneArmorMat);
    pelvis.position.y = 0.9;
    pelvis.castShadow = true;
    const beltTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 8), bronzeMat);
    beltTrim.position.y = 1.02;
    bodyPivot.add(pelvis, beltTrim);

    torsoGroup.position.set(0, 1.0, 0);
    bodyPivot.add(torsoGroup);

    // Sculpted Armored Cuirass + Glowing Rune Inlays + Sun Halo
    const cuirass = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.72, 8), stoneArmorMat);
    cuirass.scale.set(1.15, 1, 0.78);
    cuirass.position.y = 0.36;
    cuirass.castShadow = true;
    const collarTrim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 6, 12), bronzeMat);
    collarTrim.rotation.x = Math.PI / 2;
    collarTrim.position.y = 0.72;
    const chestRuneBand = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.52), runeMat);
    chestRuneBand.position.y = 0.48;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.038, 8, 22), runeMat);
    halo.position.set(0, 0.85, -0.32);
    torsoGroup.add(cuirass, collarTrim, chestRuneBand, halo);

    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), runeMat);
    coreMesh.position.set(0, 0.42, 0.35);
    torsoGroup.add(coreMesh);

    // Sculpted Guardian Helm with Glowing Visor Eyes & Crest
    headGroup.position.set(0, 0.92, 0.02);
    torsoGroup.add(headGroup);

    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.36, 8), stoneArmorMat);
    helm.castShadow = true;
    const helmCrest = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.34), bronzeMat);
    helmCrest.position.set(0, 0.2, -0.02);
    const visorSlit = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.05), runeMat);
    visorSlit.position.set(0, 0.02, 0.18);
    headGroup.add(helm, helmCrest, visorSlit);

    // Articulated Armored Arms + Tower Shield + Engraved Halberd
    const buildWarriorArm = (side: -1 | 1, shoulderGrp: THREE.Group, elbowGrp: THREE.Group) => {
      shoulderGrp.position.set(side * 0.56, 0.64, 0);
      const pauldron = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 8, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
        bronzeMat
      );
      pauldron.rotation.z = side * -0.35;
      pauldron.castShadow = true;
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.42, 8), stoneArmorMat);
      upper.position.y = -0.21;
      shoulderGrp.add(pauldron, upper);

      elbowGrp.position.set(0, -0.42, 0);
      shoulderGrp.add(elbowGrp);
      const vambrace = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.38, 8), bronzeMat);
      vambrace.position.y = -0.19;
      vambrace.castShadow = true;
      const gauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), stoneArmorMat);
      gauntlet.position.y = -0.4;
      elbowGrp.add(vambrace, gauntlet);
      torsoGroup.add(shoulderGrp);
    };

    buildWarriorArm(-1, leftArm, leftElbow);
    buildWarriorArm(1, rightArm, rightElbow);

    // Left Shield attached cleanly to left forearm/hand
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.88, 0.58), bronzeMat);
    shield.position.set(-0.1, -0.32, 0.12);
    shield.castShadow = true;
    const shieldBoss = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), runeMat);
    shieldBoss.position.set(-0.07, 0, 0);
    shield.add(shieldBoss);
    leftElbow.add(shield);

    // Right Halberd gripped in right gauntlet
    const halberd = new THREE.Group();
    halberd.position.set(0, -0.4, 0.08);
    halberd.rotation.x = Math.PI * 0.36;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 1.75, 8), stoneArmorMat);
    shaft.position.y = 0.4;
    const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.32), bronzeMat);
    axeHead.position.set(0, 1.12, 0.12);
    const spearTip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.38, 4), runeMat);
    spearTip.position.y = 1.42;
    halberd.add(shaft, axeHead, spearTip);
    rightElbow.add(halberd);

    // Articulated Stone & Bronze Greaves
    const buildWarriorLeg = (side: -1 | 1, hipGrp: THREE.Group, kneeGrp: THREE.Group) => {
      hipGrp.position.set(side * 0.2, 0.86, 0);
      const cuisse = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.44, 8), stoneArmorMat);
      cuisse.position.y = -0.22;
      cuisse.castShadow = true;
      hipGrp.add(cuisse);

      kneeGrp.position.set(0, -0.44, 0);
      hipGrp.add(kneeGrp);
      const poleyn = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 7), bronzeMat);
      const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.105, 0.34, 8), bronzeMat);
      greave.position.y = -0.17;
      greave.castShadow = true;
      const sabaton = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.28), stoneArmorMat);
      sabaton.position.set(0, -0.37, 0.05);
      kneeGrp.add(poleyn, greave, sabaton);
      bodyPivot.add(hipGrp);
    };
    buildWarriorLeg(-1, leftLeg, leftKnee);
    buildWarriorLeg(1, rightLeg, rightKnee);
  }

  // Telegraph ring on ground (hidden until windup)
  const telegraphRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95 * scale, 1.35 * scale, 24),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    })
  );
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.06;
  telegraphRing.visible = false;
  root.add(telegraphRing);

  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.75 * scale, 20),
    new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  return {
    root,
    bodyPivot,
    torsoGroup,
    headGroup,
    leftArm,
    leftElbow,
    rightArm,
    rightElbow,
    leftLeg,
    leftKnee,
    rightLeg,
    rightKnee,
    coreMesh,
    telegraphRing,
    contactShadow,
    materialsToFlash,
  };
}

export function createTreasureChestMesh(stoneMap: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3e22, roughness: 0.78, metalness: 0.1 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.25,
    metalness: 0.88,
    emissive: 0x854d0e,
    emissiveIntensity: 0.35,
  });
  const plinthMat = new THREE.MeshStandardMaterial({ map: stoneMap, color: 0xffffff, roughness: 0.85 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 1.05), plinthMat);
  plinth.position.y = 0.08;
  plinth.receiveShadow = true;

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.52, 0.72), woodMat);
  base.position.y = 0.42;
  base.castShadow = true;

  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.06, 12, 1, false, 0, Math.PI), woodMat);
  lid.rotation.z = Math.PI / 2;
  lid.rotation.y = Math.PI / 2;
  lid.position.y = 0.68;
  lid.castShadow = true;

  const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.76), goldMat);
  bandL.position.set(-0.36, 0.44, 0);
  const bandR = bandL.clone();
  bandR.position.x = 0.36;

  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.08), goldMat);
  clasp.position.set(0, 0.58, 0.38);

  group.add(plinth, base, lid, bandL, bandR, clasp);
  return group;
}

export function createCampfireMesh(): THREE.Group {
  const group = new THREE.Group();
  const logMat = new THREE.MeshStandardMaterial({ color: 0x4b2e19, roughness: 0.9 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x646b73, roughness: 0.85 });

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), stoneMat);
    rock.position.set(Math.cos(a) * 0.72, 0.12, Math.sin(a) * 0.72);
    group.add(rock);
  }
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.0, 8), logMat);
    log.position.y = 0.14;
    log.rotation.z = Math.PI / 2.3;
    log.rotation.y = (i / 3) * Math.PI;
    group.add(log);
  }
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.62, 7),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 3.2,
      roughness: 0.3,
    })
  );
  flame.position.y = 0.42;
  group.add(flame);

  // Canvas tent beside camp
  const tentMat = new THREE.MeshStandardMaterial({ color: 0xc8b08a, roughness: 0.88, side: THREE.DoubleSide });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x4b2e19, roughness: 0.85 });
  const tent = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.85, 4), tentMat);
  tent.position.set(-2.5, 0.92, -1.6);
  tent.rotation.y = Math.PI / 4;
  tent.castShadow = true;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.05, 6), poleMat);
  pole.position.set(-2.5, 1.02, -1.6);
  group.add(tent, pole);

  return group;
}

export function createShrinePedestalMesh(
  stoneMap: THREE.Texture,
  orbColor: number
): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneMap,
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xd4a449,
    roughness: 0.28,
    metalness: 0.82,
  });

  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.5, 0.26, 8), stoneMat);
  step1.position.y = 0.13;
  step1.receiveShadow = true;

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 1.15, 8), stoneMat);
  pillar.position.y = 0.82;
  pillar.castShadow = true;

  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.16, 1.05), trimMat);
  cap.position.y = 1.44;
  cap.castShadow = true;

  const relic = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshStandardMaterial({
      color: orbColor,
      emissive: orbColor,
      emissiveIntensity: 2.2,
      roughness: 0.15,
      metalness: 0.2,
    })
  );
  relic.position.y = 1.98;
  relic.name = 'floatingOrb';

  group.add(step1, pillar, cap, relic);
  return group;
}

export function createPortalArchMesh(stoneMap: THREE.Texture, portalColor: number): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneMap, color: 0xffffff, roughness: 0.85 });
  const energyMat = new THREE.MeshStandardMaterial({
    color: portalColor,
    emissive: portalColor,
    emissiveIntensity: 2.0,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.3, 1.5), stoneMat);
  base.position.y = 0.15;

  const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.6, 0.8), stoneMat);
  leftPillar.position.set(-1.35, 2.0, 0);
  leftPillar.castShadow = true;

  const rightPillar = leftPillar.clone();
  rightPillar.position.x = 1.35;

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.65, 0.95), stoneMat);
  lintel.position.set(0, 4.05, 0);
  lintel.castShadow = true;

  const vortex = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 3.4), energyMat);
  vortex.position.set(0, 2.0, 0);
  vortex.name = 'portalVortex';

  group.add(base, leftPillar, rightPillar, lintel, vortex);
  return group;
}
