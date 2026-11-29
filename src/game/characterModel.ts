import * as THREE from 'three';
import { EquippedArmor, ItemId, SkinConfig } from '../types/game';
import { ITEM_META } from './constants';
import { applyMinecraftBoxUVs, MC_SKIN_REGIONS } from './minecraftSkin';
import { createMinecraftItemMesh } from './itemSprites';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  torso: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  mainHandHolder: THREE.Group;
  offhandHolder: THREE.Group;
  hairGroup: THREE.Group;
  outfitGroup: THREE.Group;
  armorGroups: {
    helmet: THREE.Group;
    chestplate: THREE.Group;
    chestArmL: THREE.Group;
    chestArmR: THREE.Group;
    leggingsHip: THREE.Group;
    leggingsL: THREE.Group;
    leggingsR: THREE.Group;
    bootsL: THREE.Group;
    bootsR: THREE.Group;
  };
  proceduralParts: THREE.Object3D[];
  customParts: THREE.Object3D[];
  customMaterial: THREE.MeshStandardMaterial;
  customHatMaterial: THREE.MeshStandardMaterial;
  lastCustomDataUrl: string | null;
  materials: {
    skin: THREE.MeshStandardMaterial;
    hair: THREE.MeshStandardMaterial;
    eyes: THREE.MeshStandardMaterial;
    shirt: THREE.MeshStandardMaterial;
    pants: THREE.MeshStandardMaterial;
    shoes: THREE.MeshStandardMaterial;
  };
}

export interface AnimationState {
  time: number;
  walkPhase: number;
  speedNorm: number; // 0..1.5
  sprinting: boolean;
  crouching: boolean;
  sitting: boolean;
  swimming: boolean;
  inAir: boolean;
  verticalVel: number;
  landSquash: number;
  rightSwing: number; // 0..1
  leftSwing: number; // 0..1 (eat/place)
}

export function createHeldItemMesh(item: ItemId | null): THREE.Group | null {
  if (!item) return null;
  return createMinecraftItemMesh(item, false);
}

export function buildCharacterRig(skin: SkinConfig): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.75;
  root.add(bodyPivot);

  const materials = {
    skin: new THREE.MeshStandardMaterial({ color: skin.skinColor, roughness: 0.78 }),
    hair: new THREE.MeshStandardMaterial({ color: skin.hairColor, roughness: 0.82 }),
    eyes: new THREE.MeshStandardMaterial({ color: skin.eyeColor, roughness: 0.25 }),
    shirt: new THREE.MeshStandardMaterial({
      color: skin.shirtColor,
      roughness: skin.outfitStyle === 'armor' ? 0.35 : 0.78,
      metalness: skin.outfitStyle === 'armor' ? 0.65 : 0.05,
    }),
    pants: new THREE.MeshStandardMaterial({ color: skin.pantsColor, roughness: 0.85 }),
    shoes: new THREE.MeshStandardMaterial({ color: skin.shoesColor, roughness: 0.65 }),
  };

  const customMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.04,
  });
  const customHatMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.04,
    alphaTest: 0.4,
    transparent: true,
    side: THREE.DoubleSide,
  });

  const proceduralParts: THREE.Object3D[] = [];
  const customParts: THREE.Object3D[] = [];

  // Torso (slim for female, wider shoulders for male)
  const torso = new THREE.Group();
  torso.position.y = 0.36;
  bodyPivot.add(torso);

  const outfitGroup = new THREE.Group();
  torso.add(outfitGroup);
  proceduralParts.push(outfitGroup);

  const chestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.72, 0.28), materials.shirt);
  chestMesh.castShadow = true;
  outfitGroup.add(chestMesh);

  const customTorsoMesh = new THREE.Mesh(
    applyMinecraftBoxUVs(new THREE.BoxGeometry(0.5, 0.72, 0.25), MC_SKIN_REGIONS.torso),
    customMaterial
  );
  customTorsoMesh.visible = false;
  torso.add(customTorsoMesh);
  customParts.push(customTorsoMesh);

  // Head
  const head = new THREE.Group();
  head.position.y = 0.72;
  bodyPivot.add(head);

  const procHeadGroup = new THREE.Group();
  head.add(procHeadGroup);
  proceduralParts.push(procHeadGroup);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), materials.skin);
  skull.position.y = 0.23;
  skull.castShadow = true;
  procHeadGroup.add(skull);

  // Eyes (-Z is forward in Three.js)
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xfafafa });
  for (const sx of [-0.1, 0.1]) {
    const sclera = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.02), whiteMat);
    sclera.position.set(sx, 0.24, -0.232);
    const iris = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, 0.024), materials.eyes);
    iris.position.set(sx, 0.24, -0.235);
    procHeadGroup.add(sclera, iris);
  }

  const hairGroup = new THREE.Group();
  procHeadGroup.add(hairGroup);

  const customHeadGroup = new THREE.Group();
  customHeadGroup.visible = false;
  const customHeadMesh = new THREE.Mesh(
    applyMinecraftBoxUVs(new THREE.BoxGeometry(0.46, 0.46, 0.46), MC_SKIN_REGIONS.head),
    customMaterial
  );
  customHeadMesh.position.y = 0.23;
  const customHatMesh = new THREE.Mesh(
    applyMinecraftBoxUVs(new THREE.BoxGeometry(0.5, 0.5, 0.5), MC_SKIN_REGIONS.hat),
    customHatMaterial
  );
  customHatMesh.position.y = 0.23;
  customHeadGroup.add(customHeadMesh, customHatMesh);
  head.add(customHeadGroup);
  customParts.push(customHeadGroup);

  // Arms
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.35, 0.66, 0);
  bodyPivot.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.35, 0.66, 0);
  bodyPivot.add(rightArmPivot);

  const armUpperL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.36, 0.2), materials.shirt);
  armUpperL.position.y = -0.18;
  armUpperL.castShadow = true;
  const armLowerL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 0.18), materials.skin);
  armLowerL.position.y = -0.5;
  leftArmPivot.add(armUpperL, armLowerL);
  proceduralParts.push(armUpperL, armLowerL);

  const armUpperR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.36, 0.2), materials.shirt);
  armUpperR.position.y = -0.18;
  armUpperR.castShadow = true;
  const armLowerR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 0.18), materials.skin);
  armLowerR.position.y = -0.5;
  rightArmPivot.add(armUpperR, armLowerR);
  proceduralParts.push(armUpperR, armLowerR);

  const customArmL = new THREE.Mesh(
    applyMinecraftBoxUVs(new THREE.BoxGeometry(0.22, 0.68, 0.22), MC_SKIN_REGIONS.leftArm),
    customMaterial
  );
  customArmL.position.y = -0.34;
  customArmL.visible = false;
  leftArmPivot.add(customArmL);
  customParts.push(customArmL);

  const customArmR = new THREE.Mesh(
    applyMinecraftBoxUVs(new THREE.BoxGeometry(0.22, 0.68, 0.22), MC_SKIN_REGIONS.rightArm),
    customMaterial
  );
  customArmR.position.y = -0.34;
  customArmR.visible = false;
  rightArmPivot.add(customArmR);
  customParts.push(customArmR);

  const offhandHolder = new THREE.Group();
  offhandHolder.position.set(-0.04, -0.62, -0.18);
  offhandHolder.rotation.set(-Math.PI * 0.35, 0, 0.14); // Forward (-Z) clearing upper arm cleanly
  leftArmPivot.add(offhandHolder);

  const mainHandHolder = new THREE.Group();
  mainHandHolder.position.set(0.04, -0.62, -0.18);
  mainHandHolder.rotation.set(-Math.PI * 0.35, 0, -0.14); // Forward (-Z) clearing upper arm cleanly
  rightArmPivot.add(mainHandHolder);

  // Legs
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.13, 0, 0);
  bodyPivot.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.13, 0, 0);
  bodyPivot.add(rightLegPivot);

  const buildLeg = (pivot: THREE.Group, region: typeof MC_SKIN_REGIONS.leftLeg) => {
    const pant = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.24), materials.pants);
    pant.position.y = -0.28;
    pant.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.18, 0.28), materials.shoes);
    shoe.position.set(0, -0.64, -0.02);
    shoe.castShadow = true;
    pivot.add(pant, shoe);
    proceduralParts.push(pant, shoe);

    const customLeg = new THREE.Mesh(
      applyMinecraftBoxUVs(new THREE.BoxGeometry(0.24, 0.72, 0.24), region),
      customMaterial
    );
    customLeg.position.y = -0.36;
    customLeg.visible = false;
    pivot.add(customLeg);
    customParts.push(customLeg);
  };
  buildLeg(leftLegPivot, MC_SKIN_REGIONS.leftLeg);
  buildLeg(rightLegPivot, MC_SKIN_REGIONS.rightLeg);

  // Equippable 3D Armor overlay groups
  const armorGroups = {
    helmet: new THREE.Group(),
    chestplate: new THREE.Group(),
    chestArmL: new THREE.Group(),
    chestArmR: new THREE.Group(),
    leggingsHip: new THREE.Group(),
    leggingsL: new THREE.Group(),
    leggingsR: new THREE.Group(),
    bootsL: new THREE.Group(),
    bootsR: new THREE.Group(),
  };
  head.add(armorGroups.helmet);
  torso.add(armorGroups.chestplate, armorGroups.leggingsHip);
  leftArmPivot.add(armorGroups.chestArmL);
  rightArmPivot.add(armorGroups.chestArmR);
  leftLegPivot.add(armorGroups.leggingsL, armorGroups.bootsL);
  rightLegPivot.add(armorGroups.leggingsR, armorGroups.bootsR);

  const rig: CharacterRig = {
    root,
    bodyPivot,
    head,
    torso,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    mainHandHolder,
    offhandHolder,
    hairGroup,
    outfitGroup,
    armorGroups,
    proceduralParts,
    customParts,
    customMaterial,
    customHatMaterial,
    lastCustomDataUrl: null,
    materials,
  };

  applySkinToRig(rig, skin);
  return rig;
}

function clearGroup(g: THREE.Group) {
  while (g.children.length > 0) {
    const child = g.children[0] as THREE.Mesh;
    child.geometry?.dispose?.();
    g.remove(child);
  }
}

export function applyArmorToRig(rig: CharacterRig, armor: EquippedArmor) {
  Object.values(rig.armorGroups).forEach(clearGroup);

  const makeMat = (itemId: ItemId) => {
    const tier = ITEM_META[itemId]?.armorTier ?? 'iron';
    const color =
      tier === 'leather' ? 0x9b5a30 : tier === 'iron' ? 0xd2dae2 : tier === 'gold' ? 0xffcf33 : 0x35e2f5;
    const isMetal = tier !== 'leather';
    return new THREE.MeshStandardMaterial({
      color,
      metalness: isMetal ? 0.65 : 0.08,
      roughness: isMetal ? 0.28 : 0.78,
    });
  };

  // Helmet
  if (armor.helmet.item) {
    const mat = makeMat(armor.helmet.item);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.54), mat);
    cap.position.set(0, 0.44, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.36, 0.12), mat);
    back.position.set(0, 0.26, 0.22);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.44), mat);
    sideL.position.set(-0.23, 0.28, 0.02);
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.44), mat);
    sideR.position.set(0.23, 0.28, 0.02);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.08), mat);
    nose.position.set(0, 0.34, -0.25);
    rig.armorGroups.helmet.add(cap, back, sideL, sideR, nose);
  }

  // Chestplate
  if (armor.chestplate.item) {
    const mat = makeMat(armor.chestplate.item);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.66, 0.32), mat);
    plate.position.set(0, 0.02, 0);
    rig.armorGroups.chestplate.add(plate);

    const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.3, 0.27), mat);
    pauldronL.position.set(0, -0.14, 0);
    rig.armorGroups.chestArmL.add(pauldronL);

    const pauldronR = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.3, 0.27), mat);
    pauldronR.position.set(0, -0.14, 0);
    rig.armorGroups.chestArmR.add(pauldronR);
  }

  // Leggings
  if (armor.leggings.item) {
    const mat = makeMat(armor.leggings.item);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.18, 0.31), mat);
    belt.position.set(0, -0.3, 0);
    rig.armorGroups.leggingsHip.add(belt);

    const legArmorGeo = new THREE.BoxGeometry(0.27, 0.44, 0.28);
    const legL = new THREE.Mesh(legArmorGeo, mat);
    legL.position.set(0, -0.24, 0);
    rig.armorGroups.leggingsL.add(legL);

    const legR = new THREE.Mesh(legArmorGeo, mat);
    legR.position.set(0, -0.24, 0);
    rig.armorGroups.leggingsR.add(legR);
  }

  // Boots
  if (armor.boots.item) {
    const mat = makeMat(armor.boots.item);
    const bootGeo = new THREE.BoxGeometry(0.28, 0.26, 0.31);
    const bootL = new THREE.Mesh(bootGeo, mat);
    bootL.position.set(0, -0.6, -0.02);
    rig.armorGroups.bootsL.add(bootL);

    const bootR = new THREE.Mesh(bootGeo, mat);
    bootR.position.set(0, -0.6, -0.02);
    rig.armorGroups.bootsR.add(bootR);
  }
}

export function applySkinToRig(
  rig: CharacterRig,
  skin: SkinConfig,
  onTextureLoaded?: () => void
) {
  const useCustomPng = Boolean(skin.customSkinDataUrl);
  for (const obj of rig.proceduralParts) obj.visible = !useCustomPng;
  for (const obj of rig.customParts) obj.visible = useCustomPng;

  if (useCustomPng && skin.customSkinDataUrl) {
    if (rig.lastCustomDataUrl !== skin.customSkinDataUrl) {
      rig.lastCustomDataUrl = skin.customSkinDataUrl;
      const img = new Image();
      img.onload = () => {
        const tex = new THREE.Texture(img);
        tex.magFilter = THREE.NearestFilter;
        tex.minFilter = THREE.NearestFilter;
        tex.generateMipmaps = false;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;

        rig.customMaterial.map?.dispose();
        rig.customMaterial.map = tex;
        rig.customMaterial.needsUpdate = true;

        rig.customHatMaterial.map = tex;
        rig.customHatMaterial.needsUpdate = true;
        onTextureLoaded?.();
      };
      img.src = skin.customSkinDataUrl;
    }
    return;
  }

  rig.lastCustomDataUrl = null;
  rig.materials.skin.color.set(skin.skinColor);
  rig.materials.hair.color.set(skin.hairColor);
  rig.materials.eyes.color.set(skin.eyeColor);
  rig.materials.shirt.color.set(skin.shirtColor);
  rig.materials.pants.color.set(skin.pantsColor);
  rig.materials.shoes.color.set(skin.shoesColor);
  rig.materials.shirt.metalness = skin.outfitStyle === 'armor' ? 0.68 : 0.05;
  rig.materials.shirt.roughness = skin.outfitStyle === 'armor' ? 0.32 : 0.78;

  // Rebuild hair
  while (rig.hairGroup.children.length > 0) {
    rig.hairGroup.remove(rig.hairGroup.children[0]);
  }
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.13, 0.5), rig.materials.hair);
  topCap.position.set(0, 0.46, 0);
  rig.hairGroup.add(topCap);

  if (skin.hairStyle === 'short') {
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.28, 0.12), rig.materials.hair);
    back.position.set(0, 0.31, 0.2);
    rig.hairGroup.add(back);
  } else if (skin.hairStyle === 'long') {
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.15), rig.materials.hair);
    back.position.set(0, 0.15, 0.21);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.22), rig.materials.hair);
    sideL.position.set(-0.24, 0.22, 0.04);
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.22), rig.materials.hair);
    sideR.position.set(0.24, 0.22, 0.04);
    rig.hairGroup.add(back, sideL, sideR);
  } else if (skin.hairStyle === 'mohawk') {
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.52), rig.materials.hair);
    crest.position.set(0, 0.56, 0);
    rig.hairGroup.add(crest);
  }

  // Rebuild outfit accents (hoodie hood/pocket, armor pauldrons/plate)
  while (rig.outfitGroup.children.length > 1) {
    rig.outfitGroup.remove(rig.outfitGroup.children[1]);
  }
  const torsoScaleX = skin.gender === 'female' ? 0.88 : 1.0;
  rig.outfitGroup.children[0].scale.set(torsoScaleX, 1, 1);

  if (skin.outfitStyle === 'hoodie') {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.16), rig.materials.shirt);
    hood.position.set(0, 0.34, 0.15);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.05), rig.materials.shirt);
    pocket.position.set(0, -0.18, -0.15);
    rig.outfitGroup.add(hood, pocket);
  } else if (skin.outfitStyle === 'armor') {
    const plateMat = new THREE.MeshStandardMaterial({ color: 0xb8c4d0, metalness: 0.8, roughness: 0.25 });
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.54 * torsoScaleX, 0.42, 0.34), plateMat);
    chestPlate.position.set(0, 0.1, 0);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.52 * torsoScaleX, 0.1, 0.31), new THREE.MeshStandardMaterial({ color: 0x4b3320, roughness: 0.7 }));
    belt.position.set(0, -0.22, 0);
    rig.outfitGroup.add(chestPlate, belt);
  }
}

export function animateCharacterRig(rig: CharacterRig, anim: AnimationState, dt: number) {
  const damp = (cur: number, target: number, lambda: number) =>
    THREE.MathUtils.damp(cur, target, lambda, dt);

  // Idle breathing & occasional look around
  const breath = Math.sin(anim.time * 2.2) * 0.015;
  const idleLookYaw = anim.speedNorm < 0.08 && !anim.sitting ? Math.sin(anim.time * 0.7) * 0.24 : 0;

  let bodyY = 0.75 + breath;
  let bodyPitch = 0;
  let legL = 0;
  let legR = 0;
  let armL = rig.offhandHolder.children.length > 0 ? 0.22 : 0;
  let armR = rig.mainHandHolder.children.length > 0 ? 0.22 : 0;
  let armLRoll = 0.11;
  let armRRoll = -0.11;

  if (anim.sitting) {
    // Smooth sitting pose: lower body, bend legs forward
    bodyY = 0.38;
    bodyPitch = 0.06;
    legL = 1.38;
    legR = 1.38;
    armL = 0.35;
    armR = 0.35;
  } else if (anim.swimming) {
    // Swimming paddle strokes
    bodyY = 0.68;
    bodyPitch = -0.35;
    const stroke = anim.time * 6.5;
    armL = Math.sin(stroke) * 1.1 + 0.6;
    armR = Math.sin(stroke + Math.PI) * 1.1 + 0.6;
    legL = Math.sin(stroke + Math.PI) * 0.6;
    legR = Math.sin(stroke) * 0.6;
  } else if (anim.inAir) {
    // Jump pose: tuck on takeoff, extend in air
    const jumpFactor = THREE.MathUtils.clamp(anim.verticalVel * 0.12, -0.6, 0.8);
    legL = 0.45 - jumpFactor * 0.35;
    legR = -0.35 + jumpFactor * 0.35;
    armL = 0.55;
    armR = -0.35;
  } else if (anim.speedNorm > 0.05) {
    // Walk or Sprint gait synced to distance traveled
    const amp = anim.sprinting ? 0.92 : 0.62;
    const swing = Math.sin(anim.walkPhase) * amp;
    legL = swing;
    legR = -swing;
    armL = -swing * 0.85;
    armR = swing * 0.85;
    bodyY = 0.75 + Math.abs(Math.sin(anim.walkPhase)) * (anim.sprinting ? 0.08 : 0.045);
    bodyPitch = anim.sprinting ? -0.2 : anim.crouching ? -0.38 : 0;
  } else if (anim.crouching) {
    bodyY = 0.58;
    bodyPitch = -0.36;
    legL = 0.35;
    legR = -0.15;
  }

  // Right arm mining/placing swing
  if (anim.rightSwing > 0) {
    const s = Math.sin(anim.rightSwing * Math.PI * 2);
    armR += 0.9 + s * 0.9;
    armRRoll = -0.25;
  }

  // Left arm eating/drinking/offhand raise
  if (anim.leftSwing > 0) {
    const s = Math.sin(anim.leftSwing * Math.PI);
    armL = 1.25 + Math.sin(anim.time * 16) * 0.14 * s;
    armLRoll = -0.32;
  }

  rig.bodyPivot.position.y = damp(rig.bodyPivot.position.y, bodyY, 14);
  rig.bodyPivot.rotation.x = damp(rig.bodyPivot.rotation.x, bodyPitch, 14);
  rig.head.rotation.y = damp(rig.head.rotation.y, idleLookYaw, 6);

  // Squash & stretch on landing
  const sq = 1 - anim.landSquash * 0.18;
  const st = 1 + anim.landSquash * 0.14;
  rig.root.scale.set(st, sq, st);

  rig.leftLegPivot.rotation.x = damp(rig.leftLegPivot.rotation.x, legL, 16);
  rig.rightLegPivot.rotation.x = damp(rig.rightLegPivot.rotation.x, legR, 16);
  rig.leftArmPivot.rotation.x = damp(rig.leftArmPivot.rotation.x, armL, 18);
  rig.rightArmPivot.rotation.x = damp(rig.rightArmPivot.rotation.x, armR, 18);
  rig.leftArmPivot.rotation.z = damp(rig.leftArmPivot.rotation.z, armLRoll, 14);
  rig.rightArmPivot.rotation.z = damp(rig.rightArmPivot.rotation.z, armRRoll, 14);
}
