import * as THREE from 'three';
import { EnemyRig, ExplorerRig } from './models';
import { EnemySimData } from './types';

export interface ExplorerAnimInput {
  elapsed: number;
  walkDistance: number;
  speed: number;
  isSprinting: boolean;
  isGrounded: boolean;
  vy: number;
  isCrouching: boolean;
  isSwimming: boolean;
  isClimbing: boolean;
  isBlocking: boolean;
  torchActive: boolean;
  dodgeTimer: number;
  attackAnimTimer: number;
  turnRate: number;
  squashY: number;
  landTimer: number;
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.damp(current, target, lambda, dt);
}

export function animateExplorerRig(rig: ExplorerRig, input: ExplorerAnimInput, dt: number): void {
  const {
    elapsed,
    walkDistance,
    speed,
    isSprinting,
    isGrounded,
    vy,
    isCrouching,
    isSwimming,
    isClimbing,
    isBlocking,
    torchActive,
    dodgeTimer,
    attackAnimTimer,
    turnRate,
    squashY,
    landTimer,
  } = input;

  const invXZ = 1 / Math.sqrt(Math.max(0.5, squashY));
  const crouchScale = isCrouching ? 0.8 : 1.0;
  rig.bodyPivot.scale.set(invXZ, squashY * crouchScale, invXZ);

  const isMoving = speed > 0.35;
  const moveFactor = THREE.MathUtils.clamp(speed / 6.5, 0, 1.35);
  const strideFreq = isSprinting ? 1.85 : 2.15;
  const phase = walkDistance * strideFreq;
  const sinP = Math.sin(phase);
  const cosP = Math.cos(phase);

  // Pelvis vertical bob & landing compression
  let pelvisY = 0;
  let bodyPitch = 0;
  let bodyBank = THREE.MathUtils.clamp(-turnRate * 0.055, -0.18, 0.18);

  if (dodgeTimer > 0) {
    // Forward combat roll
    const rollT = 1 - dodgeTimer / 0.34;
    bodyPitch = rollT * Math.PI * 2;
    pelvisY = Math.sin(rollT * Math.PI) * 0.18;
    rig.bodyPivot.rotation.x = bodyPitch;
    rig.bodyPivot.rotation.z = 0;
    rig.bodyPivot.position.y = pelvisY;

    rig.torsoGroup.rotation.set(0.45, 0, 0);
    rig.leftLeg.rotation.set(-0.95, 0, 0);
    rig.leftKnee.rotation.set(1.35, 0, 0);
    rig.rightLeg.rotation.set(-0.95, 0, 0);
    rig.rightKnee.rotation.set(1.35, 0, 0);
    rig.leftArm.rotation.set(-1.1, 0, 0.25);
    rig.leftElbow.rotation.set(-1.25, 0, 0);
    rig.rightArm.rotation.set(-1.1, 0, -0.25);
    rig.rightElbow.rotation.set(-1.25, 0, 0);
    rig.scarfTail.rotation.x = 0.9;
    return;
  }

  let targetTorsoX = 0;
  let targetTorsoY = 0;
  let targetTorsoZ = bodyBank * 0.45;
  let targetHeadX = 0;
  let targetHeadY = 0;

  let tLeftLegX = 0;
  let tLeftKneeX = 0.05;
  let tRightLegX = 0;
  let tRightKneeX = 0.05;

  let tLeftArmX = 0;
  let tLeftArmZ = -0.1;
  let tLeftElbowX = -0.22;

  let tRightArmX = 0;
  let tRightArmZ = 0.1;
  let tRightElbowX = -0.22;

  if (isSwimming) {
    bodyPitch = 0.55 + Math.sin(elapsed * 3.8) * 0.06;
    pelvisY = Math.sin(elapsed * 3.8) * 0.05;
    const stroke = Math.sin(elapsed * 5.2);
    tLeftArmX = -1.25 + stroke * 0.55;
    tLeftArmZ = -0.35 - Math.cos(elapsed * 5.2) * 0.35;
    tLeftElbowX = -0.45;
    tRightArmX = -1.25 - stroke * 0.55;
    tRightArmZ = 0.35 + Math.cos(elapsed * 5.2) * 0.35;
    tRightElbowX = -0.45;
    tLeftLegX = 0.25 + Math.sin(elapsed * 7.5) * 0.35;
    tLeftKneeX = 0.35 + Math.max(0, Math.cos(elapsed * 7.5)) * 0.35;
    tRightLegX = 0.25 - Math.sin(elapsed * 7.5) * 0.35;
    tRightKneeX = 0.35 + Math.max(0, -Math.cos(elapsed * 7.5)) * 0.35;
    targetHeadX = -0.35;
  } else if (isClimbing) {
    // Active incline scrambling / climbing gait
    const cPhase = walkDistance * 2.8;
    const cSin = Math.sin(cPhase);
    pelvisY = Math.abs(cSin) * 0.05;
    targetTorsoX = 0.28;
    targetTorsoY = cSin * 0.14;
    tLeftLegX = -0.55 + cSin * 0.58;
    tLeftKneeX = 0.72 - cSin * 0.42;
    tRightLegX = -0.55 - cSin * 0.58;
    tRightKneeX = 0.72 + cSin * 0.42;
    tLeftArmX = -1.35 - cSin * 0.48;
    tLeftElbowX = -0.82;
    tRightArmX = -1.35 + cSin * 0.48;
    tRightElbowX = -0.82;
    targetHeadX = -0.22;
  } else if (!isGrounded) {
    // Jump / Airborne pose
    const rise = THREE.MathUtils.clamp(vy / 9.5, -1, 1);
    pelvisY = 0;
    targetTorsoX = isSprinting ? 0.16 : 0.08 - rise * 0.08;
    tLeftLegX = -0.55 + (1 - rise) * 0.15;
    tLeftKneeX = 0.95;
    tRightLegX = 0.24 - rise * 0.15;
    tRightKneeX = 0.45;
    tLeftArmX = -0.85 + rise * -0.35;
    tLeftArmZ = -0.28;
    tLeftElbowX = -0.65;
    tRightArmX = 0.35;
    tRightArmZ = 0.24;
    tRightElbowX = -0.55;
    targetHeadX = -rise * 0.12;
  } else if (isMoving) {
    // Grounded Walk / Run / Sprint locomotion
    const amp = isSprinting ? 0.74 : 0.52 * Math.min(1, moveFactor);
    pelvisY = Math.abs(cosP) * (isSprinting ? 0.065 : 0.038) - (landTimer > 0 ? 0.1 : 0);
    targetTorsoX = (isSprinting ? 0.22 : 0.08) + (isCrouching ? 0.18 : 0);
    targetTorsoY = -sinP * (isSprinting ? 0.16 : 0.09);

    // Legs: hip swings smoothly, knee bends naturally ONLY backward (+X rotation)
    tLeftLegX = sinP * amp - (isCrouching ? 0.25 : 0);
    tRightLegX = -sinP * amp - (isCrouching ? 0.25 : 0);
    tLeftKneeX = Math.max(0.08, (sinP > 0 ? sinP * 0.65 : -sinP * 0.95) * (isSprinting ? 1.15 : 0.85));
    tRightKneeX = Math.max(0.08, (-sinP > 0 ? -sinP * 0.65 : sinP * 0.95) * (isSprinting ? 1.15 : 0.85));

    // Arms counter-swing with bent elbows
    const armAmp = isSprinting ? 0.78 : 0.52;
    tLeftArmX = -sinP * armAmp;
    tRightArmX = sinP * armAmp;
    tLeftElbowX = isSprinting ? -1.12 + sinP * 0.2 : -0.45 + sinP * 0.15;
    tRightElbowX = isSprinting ? -1.12 - sinP * 0.2 : -0.45 - sinP * 0.15;
    targetHeadX = -targetTorsoX * 0.45;
  } else {
    // Natural Idle stance with weight shift & breathing
    const breath = Math.sin(elapsed * 2.1);
    const sway = Math.sin(elapsed * 0.95);
    pelvisY = breath * 0.014 - (landTimer > 0 ? 0.12 : 0);
    targetTorsoX = (landTimer > 0 ? 0.16 : 0.03) + breath * 0.02 + (isCrouching ? 0.2 : 0);
    targetTorsoY = sway * 0.04;
    targetHeadY = Math.sin(elapsed * 0.65) * 0.12;
    targetHeadX = breath * 0.025;

    tLeftLegX = isCrouching ? -0.35 : -0.05;
    tRightLegX = isCrouching ? -0.35 : 0.06;
    tLeftKneeX = isCrouching ? 0.68 : 0.08;
    tRightKneeX = isCrouching ? 0.68 : 0.12;

    tLeftArmX = 0.04 + sway * 0.03;
    tRightArmX = -0.04 - sway * 0.03;
    tLeftArmZ = -0.14;
    tRightArmZ = 0.14;
    tLeftElbowX = -0.24 + breath * 0.04;
    tRightElbowX = -0.26 - breath * 0.04;
  }

  // Torch carry override (left arm holds torch forward/up cleanly)
  if (torchActive && !isBlocking && !isClimbing && !isSwimming) {
    tLeftArmX = -0.82;
    tLeftArmZ = -0.16;
    tLeftElbowX = -0.68;
  }

  // Shield Block guard pose override
  if (isBlocking) {
    targetTorsoY = Math.max(targetTorsoY, 0.35);
    tLeftArmX = -1.15;
    tLeftArmZ = 0.32;
    tLeftElbowX = -0.85;
    tRightArmX = -0.35;
    tRightArmZ = 0.22;
    tRightElbowX = -0.75;
    targetHeadY = -0.18;
  }

  // Attack swing arc override (torso twist + shoulder & elbow slash follow-through)
  if (attackAnimTimer > 0) {
    const t = THREE.MathUtils.clamp(1 - attackAnimTimer / 0.28, 0, 1);
    const swingArc = Math.sin(t * Math.PI);
    targetTorsoY = -0.35 + swingArc * 0.72;
    targetTorsoX = Math.max(targetTorsoX, swingArc * 0.22);
    tRightArmX = -1.75 + swingArc * 2.15;
    tRightArmZ = 0.25 - swingArc * 0.45;
    tRightElbowX = -0.95 + swingArc * 0.72;
    tLeftArmX = 0.32;
    tLeftElbowX = -0.65;
  }

  // Smooth damped interpolation across all skeletal joints
  const k = 16;
  const limbK = attackAnimTimer > 0 ? 28 : 16;
  rig.bodyPivot.position.y = dampAngle(rig.bodyPivot.position.y, pelvisY, 18, dt);
  rig.bodyPivot.rotation.x = dampAngle(rig.bodyPivot.rotation.x, bodyPitch, 14, dt);
  rig.bodyPivot.rotation.z = dampAngle(rig.bodyPivot.rotation.z, bodyBank, 10, dt);

  rig.torsoGroup.rotation.x = dampAngle(rig.torsoGroup.rotation.x, targetTorsoX, k, dt);
  rig.torsoGroup.rotation.y = dampAngle(rig.torsoGroup.rotation.y, targetTorsoY, limbK, dt);
  rig.torsoGroup.rotation.z = dampAngle(rig.torsoGroup.rotation.z, targetTorsoZ, k, dt);

  rig.head.rotation.x = dampAngle(rig.head.rotation.x, targetHeadX, 12, dt);
  rig.head.rotation.y = dampAngle(rig.head.rotation.y, targetHeadY, 10, dt);

  rig.leftLeg.rotation.x = dampAngle(rig.leftLeg.rotation.x, tLeftLegX, 18, dt);
  rig.leftKnee.rotation.x = dampAngle(rig.leftKnee.rotation.x, tLeftKneeX, 18, dt);
  rig.rightLeg.rotation.x = dampAngle(rig.rightLeg.rotation.x, tRightLegX, 18, dt);
  rig.rightKnee.rotation.x = dampAngle(rig.rightKnee.rotation.x, tRightKneeX, 18, dt);

  rig.leftArm.rotation.x = dampAngle(rig.leftArm.rotation.x, tLeftArmX, limbK, dt);
  rig.leftArm.rotation.z = dampAngle(rig.leftArm.rotation.z, tLeftArmZ, limbK, dt);
  rig.leftElbow.rotation.x = dampAngle(rig.leftElbow.rotation.x, tLeftElbowX, limbK, dt);

  rig.rightArm.rotation.x = dampAngle(rig.rightArm.rotation.x, tRightArmX, limbK, dt);
  rig.rightArm.rotation.z = dampAngle(rig.rightArm.rotation.z, tRightArmZ, limbK, dt);
  rig.rightElbow.rotation.x = dampAngle(rig.rightElbow.rotation.x, tRightElbowX, limbK, dt);

  // Flowing scarf tail cloth motion
  const scarfTrail =
    0.12 +
    Math.min(0.85, speed * 0.08) +
    Math.sin(elapsed * (3.5 + speed * 0.8)) * (0.08 + speed * 0.015) +
    Math.max(0, -vy * 0.06);
  rig.scarfTail.rotation.x = dampAngle(rig.scarfTail.rotation.x, scarfTrail, 12, dt);
  rig.scarfTail.rotation.z = dampAngle(
    rig.scarfTail.rotation.z,
    Math.sin(elapsed * 4.2) * 0.06 - turnRate * 0.05,
    10,
    dt
  );
}

export function animateEnemyRig(
  rig: EnemyRig,
  sim: EnemySimData,
  index: number,
  elapsed: number,
  dt: number
): boolean {
  const baseScale = sim.isBoss ? 1.55 : 1.0;

  // Hit-flash emissive highlight
  const flashOn = sim.hitFlashTimer > 0;
  for (let m = 0; m < rig.materialsToFlash.length; m++) {
    const mat = rig.materialsToFlash[m];
    mat.emissive.setHex(flashOn ? 0xffffff : 0x000000);
    mat.emissiveIntensity = flashOn ? 0.65 : 0;
  }

  // Defeat collapse animation (grounded topple before removal)
  if (sim.aiState === 'ko') {
    rig.telegraphRing.visible = false;
    rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, -Math.PI * 0.48, 9, dt);
    rig.bodyPivot.rotation.z = THREE.MathUtils.damp(rig.bodyPivot.rotation.z, 0.22, 8, dt);
    rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, 0.2 * baseScale, 9, dt);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.8, 10, dt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.7, 10, dt);

    // Gentle dissolve scale only in final 0.25s of KO timer
    if (sim.stateTimer < 0.25) {
      const fade = Math.max(0.05, sim.stateTimer / 0.25);
      rig.bodyPivot.scale.setScalar(baseScale * fade);
      (rig.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.46 * fade;
    }
    return sim.stateTimer <= 0;
  }

  rig.bodyPivot.scale.setScalar(baseScale);
  (rig.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.46;
  rig.telegraphRing.visible = sim.aiState === 'windup';
  if (sim.aiState === 'windup') {
    rig.telegraphRing.scale.setScalar(1 + Math.sin(elapsed * 24) * 0.12);
  }

  const speed = Math.hypot(sim.vx, sim.vz);
  const strideFreq = sim.type === 'temple_protector' ? 4.4 : sim.type === 'mountain_beast' ? 6.8 : 6.0;
  const walkSin = Math.sin(elapsed * strideFreq + index * 1.7);
  const walkAmp = speed > 0.3 ? Math.min(0.62, speed * 0.12) : 0;

  let tBodyX = 0;
  let tBodyY = 0;
  let tTorsoX = sim.type === 'mountain_beast' ? 0.18 : sim.type === 'forest_guardian' ? 0.1 : 0.02;
  let tTorsoY = 0;
  let tHeadX = 0;
  let tHeadY = 0;

  let tLArmX = walkSin * walkAmp * 0.85;
  let tLArmZ = -0.14;
  let tLElbowX = -0.35;

  let tRArmX = -walkSin * walkAmp * 0.85;
  let tRArmZ = 0.14;
  let tRElbowX = -0.35;

  let tLLegX = -walkSin * walkAmp;
  let tLKneeX = walkAmp > 0.05 ? Math.max(0.08, Math.abs(walkSin) * 0.55) : 0.08;
  let tRLegX = walkSin * walkAmp;
  let tRKneeX = walkAmp > 0.05 ? Math.max(0.08, Math.abs(walkSin) * 0.55) : 0.08;

  if (sim.aiState === 'windup') {
    // Threatening telegraphed windup pose
    tTorsoX = -0.28;
    tBodyY = 0.08 * baseScale;
    tHeadX = 0.16;
    if (sim.type === 'temple_protector') {
      tTorsoY = -0.45;
      tRArmX = -1.95;
      tRArmZ = 0.32;
      tRElbowX = -0.65;
      tLArmX = -0.95;
      tLArmZ = -0.25;
      tLElbowX = -0.85;
    } else if (sim.type === 'mountain_beast') {
      tTorsoX = -0.38;
      tLArmX = -1.75;
      tLArmZ = -0.35;
      tRArmX = -1.75;
      tRArmZ = 0.35;
      tLElbowX = -0.55;
      tRElbowX = -0.55;
    } else {
      tTorsoY = -0.35;
      tRArmX = -1.65;
      tLArmX = -1.15;
      tRElbowX = -0.75;
      tLElbowX = -0.75;
    }
  } else if (sim.aiState === 'attack') {
    if (sim.type === 'temple_protector') {
      // Heavy halberd sweep forward
      tTorsoX = 0.32;
      tTorsoY = 0.55;
      tRArmX = 0.55;
      tRArmZ = -0.25;
      tRElbowX = -0.18;
      tLArmX = -0.65;
      tLArmZ = -0.45;
    } else if (sim.type === 'mountain_beast') {
      // Low head-down bull rush & twin slam
      tTorsoX = 0.48;
      tHeadX = -0.25;
      tLArmX = 0.45;
      tRArmX = 0.45;
      tLElbowX = -0.4;
      tRElbowX = -0.4;
    } else {
      // Forest Guardian lunge claw slash
      tTorsoX = 0.42;
      tTorsoY = 0.45;
      tRArmX = 0.65;
      tRArmZ = -0.2;
      tRElbowX = -0.22;
      tLArmX = -0.45;
    }
  } else if (sim.aiState === 'recover') {
    tTorsoX = 0.22;
    tHeadX = 0.14;
    tLArmX = 0.25;
    tRArmX = 0.2;
    tLElbowX = -0.45;
    tRElbowX = -0.45;
  } else if (speed > 0.2) {
    // Patrol or Chase stride
    tBodyY = Math.abs(Math.cos(elapsed * strideFreq + index * 1.7)) * 0.045 * baseScale;
    tTorsoY = walkSin * (sim.type === 'temple_protector' ? 0.07 : 0.12);
    if (sim.type === 'temple_protector') {
      tLArmX = -0.75 + walkSin * 0.12; // Shield forward
      tLElbowX = -0.65;
      tRArmX = -0.35 - walkSin * 0.22; // Halberd poised
      tRElbowX = -0.58;
    }
  } else {
    // Idle guard breathing
    const b = Math.sin(elapsed * 2.0 + index);
    tBodyY = b * 0.02 * baseScale;
    tHeadY = Math.sin(elapsed * 0.9 + index) * 0.15;
    if (sim.type === 'temple_protector') {
      tLArmX = -0.68;
      tLElbowX = -0.62;
      tRArmX = -0.28;
      tRElbowX = -0.52;
    }
  }

  // Damage recoil flinch reaction
  if (sim.hitFlashTimer > 0) {
    tTorsoX -= 0.42;
    tHeadX -= 0.32;
    tBodyX = -0.14;
    tLArmZ -= 0.32;
    tRArmZ += 0.32;
  }

  const k = 15;
  rig.bodyPivot.rotation.x = dampAngle(rig.bodyPivot.rotation.x, tBodyX, k, dt);
  rig.bodyPivot.rotation.z = dampAngle(rig.bodyPivot.rotation.z, 0, k, dt);
  rig.bodyPivot.position.y = dampAngle(rig.bodyPivot.position.y, tBodyY, k, dt);

  rig.torsoGroup.rotation.x = dampAngle(rig.torsoGroup.rotation.x, tTorsoX, k, dt);
  rig.torsoGroup.rotation.y = dampAngle(rig.torsoGroup.rotation.y, tTorsoY, k, dt);
  rig.headGroup.rotation.x = dampAngle(rig.headGroup.rotation.x, tHeadX, k, dt);
  rig.headGroup.rotation.y = dampAngle(rig.headGroup.rotation.y, tHeadY, 10, dt);

  rig.leftArm.rotation.x = dampAngle(rig.leftArm.rotation.x, tLArmX, k, dt);
  rig.leftArm.rotation.z = dampAngle(rig.leftArm.rotation.z, tLArmZ, k, dt);
  rig.leftElbow.rotation.x = dampAngle(rig.leftElbow.rotation.x, tLElbowX, k, dt);

  rig.rightArm.rotation.x = dampAngle(rig.rightArm.rotation.x, tRArmX, k, dt);
  rig.rightArm.rotation.z = dampAngle(rig.rightArm.rotation.z, tRArmZ, k, dt);
  rig.rightElbow.rotation.x = dampAngle(rig.rightElbow.rotation.x, tRElbowX, k, dt);

  rig.leftLeg.rotation.x = dampAngle(rig.leftLeg.rotation.x, tLLegX, k, dt);
  rig.leftKnee.rotation.x = dampAngle(rig.leftKnee.rotation.x, tLKneeX, k, dt);
  rig.rightLeg.rotation.x = dampAngle(rig.rightLeg.rotation.x, tRLegX, k, dt);
  rig.rightKnee.rotation.x = dampAngle(rig.rightKnee.rotation.x, tRKneeX, k, dt);

  return false;
}
