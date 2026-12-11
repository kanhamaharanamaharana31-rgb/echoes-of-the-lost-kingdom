import { groundHeightAt, BoxCollider, CylinderCollider, resolveHorizontalCollisions } from './terrain';
import { EnemySimData, RealmId } from './types';

export function createRealmEnemies(realm: RealmId, defeatedBossIds: string[]): EnemySimData[] {
  const list: EnemySimData[] = [];

  if (realm === 'forest') {
    list.push(
      makeEnemy('fg_1', 'forest_guardian', 'Forest Guardian', realm, false, -10, -14),
      makeEnemy('fg_2', 'forest_guardian', 'Moss Sentinel', realm, false, 14, -18),
      makeEnemy('fg_3', 'forest_guardian', 'Canopy Stalker', realm, false, -18, 0)
    );
  } else if (realm === 'mountains') {
    list.push(
      makeEnemy('mb_1', 'mountain_beast', 'Mountain Beast', realm, false, -10, -15),
      makeEnemy('mb_2', 'mountain_beast', 'Frost Prowler', realm, false, 16, -12),
      makeEnemy('mb_alpha', 'mountain_beast', 'Mountain Beast Alpha', realm, true, 4, -28, 'crystal')
    );
  } else if (realm === 'temple') {
    list.push(
      makeEnemy('tp_1', 'temple_protector', 'Temple Sentinel', realm, false, -10, -2),
      makeEnemy('tp_2', 'temple_protector', 'Stone Warden', realm, false, 10, -2),
      makeEnemy('tp_boss', 'temple_protector', 'Ancient Temple Protector', realm, true, 0, -22, 'ancient_key')
    );
  } else {
    list.push(
      makeEnemy('cv_1', 'temple_protector', 'Crystal Sentinel', realm, false, 14, -8),
      makeEnemy('cv_2', 'forest_guardian', 'Cavern Stalker', realm, false, -14, -18),
      makeEnemy('cv_boss', 'temple_protector', 'Kingdom Warden', realm, true, 0, -23, 'crystal')
    );
  }

  return list.filter((e) => !(e.isBoss && defeatedBossIds.includes(e.id)));
}

function makeEnemy(
  id: string,
  type: EnemySimData['type'],
  name: string,
  realm: RealmId,
  isBoss: boolean,
  x: number,
  z: number,
  rewardItem?: EnemySimData['rewardItem']
): EnemySimData {
  const baseHp = type === 'forest_guardian' ? 75 : type === 'mountain_beast' ? 105 : 120;
  const maxHp = isBoss ? Math.round(baseHp * 2.15) : baseHp;
  const moveSpeed = type === 'forest_guardian' ? 4.4 : type === 'mountain_beast' ? 5.1 : 3.4;
  const damage = isBoss ? 24 : type === 'mountain_beast' ? 18 : 14;
  return {
    id,
    type,
    name,
    realm,
    isBoss,
    x,
    y: groundHeightAt(realm, x, z),
    z,
    vx: 0,
    vz: 0,
    yaw: 0,
    homeX: x,
    homeZ: z,
    patrolAngle: (x * 0.7 + z * 0.3) % (Math.PI * 2),
    hp: maxHp,
    maxHp,
    aiState: 'patrol',
    stateTimer: 0,
    hitFlashTimer: 0,
    attackCooldown: 0.6,
    hasDealtHit: false,
    chargeDirX: 0,
    chargeDirZ: 1,
    detectRadius: isBoss ? 22 : 16,
    attackRange: type === 'temple_protector' ? (isBoss ? 5.2 : 4.2) : isBoss ? 3.1 : 2.35,
    moveSpeed: isBoss ? moveSpeed * 1.12 : moveSpeed,
    damage,
    rewardItem,
  };
}

export interface EnemyStepResult {
  playerDamaged: number;
  attackTelegraphStarted: boolean;
  enemyAttacked: boolean;
}

export function stepEnemyAI(
  enemy: EnemySimData,
  allEnemies: EnemySimData[],
  playerX: number,
  playerZ: number,
  playerBlocking: boolean,
  playerDodging: boolean,
  dt: number,
  cylinders: CylinderCollider[],
  boxes: BoxCollider[]
): EnemyStepResult {
  const result: EnemyStepResult = {
    playerDamaged: 0,
    attackTelegraphStarted: false,
    enemyAttacked: false,
  };

  if (enemy.hitFlashTimer > 0) {
    enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
  }
  if (enemy.attackCooldown > 0) {
    enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
  }

  if (enemy.aiState === 'ko') {
    enemy.stateTimer -= dt;
    enemy.vx *= Math.max(0, 1 - dt * 5);
    enemy.vz *= Math.max(0, 1 - dt * 5);
    const nextKoX = enemy.x + enemy.vx * dt;
    const nextKoZ = enemy.z + enemy.vz * dt;
    const resolvedKo = resolveHorizontalCollisions(
      nextKoX,
      nextKoZ,
      enemy.isBoss ? 1.05 : 0.65,
      cylinders,
      boxes
    );
    enemy.x = resolvedKo.x;
    enemy.z = resolvedKo.z;
    enemy.y = groundHeightAt(enemy.realm, enemy.x, enemy.z);
    return result;
  }

  const dx = playerX - enemy.x;
  const dz = playerZ - enemy.z;
  const distToPlayer = Math.hypot(dx, dz);
  const distToHome = Math.hypot(enemy.x - enemy.homeX, enemy.z - enemy.homeZ);

  // Crowd attack token limit: max 2 enemies winding up/attacking at once
  const activeAttackers = allEnemies.filter(
    (e) => e.id !== enemy.id && (e.aiState === 'windup' || e.aiState === 'attack')
  ).length;

  if (enemy.aiState === 'patrol') {
    enemy.patrolAngle += dt * 0.55;
    const targetX = enemy.homeX + Math.cos(enemy.patrolAngle) * 4.5;
    const targetZ = enemy.homeZ + Math.sin(enemy.patrolAngle) * 4.5;
    const pdx = targetX - enemy.x;
    const pdz = targetZ - enemy.z;
    const pdist = Math.hypot(pdx, pdz);
    if (pdist > 0.2) {
      // Return briskly toward home territory if far away after player escaped
      const spd = distToHome > 6.5 ? enemy.moveSpeed * 0.72 : enemy.moveSpeed * 0.42;
      enemy.vx = (pdx / pdist) * spd;
      enemy.vz = (pdz / pdist) * spd;
      enemy.yaw = Math.atan2(enemy.vx, enemy.vz);
    }
    if (distToPlayer < enemy.detectRadius) {
      enemy.aiState = 'chase';
      enemy.stateTimer = 0;
    }
  } else if (enemy.aiState === 'chase') {
    if (distToPlayer > enemy.detectRadius * 1.45 || distToHome > 30) {
      enemy.aiState = 'patrol';
      return result;
    }

    if (distToPlayer > 0.01) {
      const dirX = dx / distToPlayer;
      const dirZ = dz / distToPlayer;
      enemy.yaw = Math.atan2(dirX, dirZ);

      // Distinct movement policies per enemy archetype
      if (enemy.type === 'temple_protector' && distToPlayer < 6.0 && distToPlayer > 3.0) {
        // Orbits/strafes while lining up arcane sweep
        enemy.vx = -dirZ * enemy.moveSpeed * 0.65;
        enemy.vz = dirX * enemy.moveSpeed * 0.65;
      } else {
        enemy.vx = dirX * enemy.moveSpeed;
        enemy.vz = dirZ * enemy.moveSpeed;
      }
    }

    const triggerRange =
      enemy.type === 'mountain_beast' ? enemy.attackRange * 2.1 : enemy.attackRange;
    if (distToPlayer <= triggerRange && enemy.attackCooldown <= 0 && activeAttackers < 2) {
      enemy.aiState = 'windup';
      enemy.stateTimer = enemy.type === 'mountain_beast' ? 0.62 : 0.46;
      enemy.hasDealtHit = false;
      if (distToPlayer > 0.01) {
        enemy.chargeDirX = dx / distToPlayer;
        enemy.chargeDirZ = dz / distToPlayer;
        enemy.yaw = Math.atan2(enemy.chargeDirX, enemy.chargeDirZ);
      }
      enemy.vx = 0;
      enemy.vz = 0;
      result.attackTelegraphStarted = true;
    }
  } else if (enemy.aiState === 'windup') {
    enemy.vx *= 0.8;
    enemy.vz *= 0.8;
    if (distToPlayer > 0.01 && enemy.type !== 'mountain_beast') {
      enemy.chargeDirX = dx / distToPlayer;
      enemy.chargeDirZ = dz / distToPlayer;
      enemy.yaw = Math.atan2(enemy.chargeDirX, enemy.chargeDirZ);
    }
    enemy.stateTimer -= dt;
    if (enemy.stateTimer <= 0) {
      enemy.aiState = 'attack';
      enemy.stateTimer = enemy.type === 'mountain_beast' ? 0.42 : 0.28;
      result.enemyAttacked = true;
    }
  } else if (enemy.aiState === 'attack') {
    if (enemy.type === 'mountain_beast') {
      // Bull-rush charge forward
      enemy.vx = enemy.chargeDirX * enemy.moveSpeed * 2.25;
      enemy.vz = enemy.chargeDirZ * enemy.moveSpeed * 2.25;
    } else if (enemy.type === 'forest_guardian') {
      // Lunge forward
      enemy.vx = enemy.chargeDirX * enemy.moveSpeed * 1.35;
      enemy.vz = enemy.chargeDirZ * enemy.moveSpeed * 1.35;
    } else {
      enemy.vx = 0;
      enemy.vz = 0;
    }

    if (!enemy.hasDealtHit && distToPlayer <= enemy.attackRange + 0.6) {
      enemy.hasDealtHit = true;
      if (!playerDodging) {
        const dmg = playerBlocking ? Math.max(2, Math.round(enemy.damage * 0.25)) : enemy.damage;
        result.playerDamaged = dmg;
      }
    }

    enemy.stateTimer -= dt;
    if (enemy.stateTimer <= 0) {
      enemy.aiState = 'recover';
      enemy.stateTimer = 0.55;
      enemy.attackCooldown = enemy.isBoss ? 1.05 : 1.4;
      enemy.vx = 0;
      enemy.vz = 0;
    }
  } else if (enemy.aiState === 'recover') {
    enemy.vx *= 0.85;
    enemy.vz *= 0.85;
    enemy.stateTimer -= dt;
    if (enemy.stateTimer <= 0) {
      enemy.aiState = 'chase';
    }
  }

  // Integrate position & resolve environment collisions
  const nextX = enemy.x + enemy.vx * dt;
  const nextZ = enemy.z + enemy.vz * dt;
  const resolved = resolveHorizontalCollisions(nextX, nextZ, enemy.isBoss ? 1.05 : 0.65, cylinders, boxes);
  enemy.x = resolved.x;
  enemy.z = resolved.z;
  enemy.y = groundHeightAt(enemy.realm, enemy.x, enemy.z);

  return result;
}

export function applyDamageToEnemy(
  enemy: EnemySimData,
  amount: number,
  knockDirX: number,
  knockDirZ: number,
  knockForce = 4.5
): { killed: boolean } {
  if (enemy.aiState === 'ko') return { killed: false };
  enemy.hp = Math.max(0, enemy.hp - amount);
  enemy.hitFlashTimer = 0.18;
  enemy.x += knockDirX * knockForce * 0.16;
  enemy.z += knockDirZ * knockForce * 0.16;

  if (enemy.hp <= 0) {
    enemy.aiState = 'ko';
    enemy.stateTimer = 0.95;
    enemy.vx = knockDirX * 3.2;
    enemy.vz = knockDirZ * 3.2;
    return { killed: true };
  }
  if (enemy.aiState === 'patrol') {
    enemy.aiState = 'chase';
  }
  return { killed: false };
}
