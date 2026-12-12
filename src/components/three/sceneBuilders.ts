import * as THREE from 'three';
import {
  createContactShadowTexture,
  createDarkMarbleTextures,
  createPerfumeLabelTexture,
  createSerumLabelTexture,
  createTravertineTextures,
} from './textures';
import {
  causticFragmentShader,
  causticVertexShader,
  particleFragmentShader,
  particleVertexShader,
} from './shaders';

/**
 * Builds a procedural luxury studio softbox scene for crisp PMREM reflections
 * on crystal glass, champagne gold, and brushed rose gold (zero external HDRs).
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#140F11');

  const addPanel = (
    w: number,
    h: number,
    color: string,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number] = [0, 0, 0]
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.lookAt(...lookAt);
    envScene.add(mesh);
  };

  // Tall warm champagne key softbox strip (creates classic luxury bottle highlight)
  addPanel(3.4, 9.5, '#FFF1DC', 4.2, [6.5, 3.2, 4.5]);
  // Crisp cool-ivory opposite fill strip
  addPanel(2.6, 8.5, '#F0F4FF', 2.8, [-6.8, 2.8, 3.5]);
  // Overhead diffused beauty dish
  addPanel(8.0, 8.0, '#FFEBD2', 2.6, [0, 8.5, 0.5]);
  // Back-left rose-gold rim strip
  addPanel(2.0, 7.5, '#F2B8A0', 4.0, [-4.2, 2.5, -5.8]);
  // Back-right champagne rim strip
  addPanel(2.2, 7.5, '#F5CE98', 3.6, [4.6, 2.2, -5.2]);
  // Subtle warm horizon band for continuous metallic wrap
  addPanel(14.0, 2.2, '#8A6240', 1.4, [0, -2.0, -7.0]);

  const rt = pmrem.fromScene(envScene, 0.035);

  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
    }
  });
  pmrem.dispose();

  return rt.texture;
}

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + width - r, y);
  s.quadraticCurveTo(x + width, y, x + width, y + r);
  s.lineTo(x + width, y + height - r);
  s.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  s.lineTo(x + r, y + height);
  s.quadraticCurveTo(x, y + height, x, y + height - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

export interface SharedMaterials {
  champagneGold: THREE.MeshStandardMaterial;
  roseGold: THREE.MeshStandardMaterial;
  obsidianMetal: THREE.MeshStandardMaterial;
  darkMarble: THREE.MeshStandardMaterial;
  travertine: THREE.MeshStandardMaterial;
  contactShadowTex: THREE.CanvasTexture;
}

export function createSharedMaterials(): SharedMaterials {
  const darkTex = createDarkMarbleTextures(512);
  const travTex = createTravertineTextures(512);

  const champagneGold = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#E8C08E'),
    metalness: 0.94,
    roughness: 0.19,
    envMapIntensity: 1.45,
  });

  const roseGold = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#D39C84'),
    metalness: 0.92,
    roughness: 0.22,
    envMapIntensity: 1.35,
  });

  const obsidianMetal = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#191315'),
    metalness: 0.65,
    roughness: 0.28,
    envMapIntensity: 1.1,
  });

  const darkMarble = new THREE.MeshStandardMaterial({
    map: darkTex.map,
    bumpMap: darkTex.bumpMap,
    bumpScale: 0.008,
    roughnessMap: darkTex.roughnessMap,
    roughness: 0.55,
    metalness: 0.08,
    envMapIntensity: 0.95,
  });

  const travertine = new THREE.MeshStandardMaterial({
    map: travTex.map,
    bumpMap: travTex.bumpMap,
    bumpScale: 0.012,
    roughnessMap: travTex.roughnessMap,
    roughness: 0.72,
    metalness: 0.04,
    envMapIntensity: 0.65,
  });

  return {
    champagneGold,
    roseGold,
    obsidianMetal,
    darkMarble,
    travertine,
    contactShadowTex: createContactShadowTexture(),
  };
}

/**
 * Builds a chamfered cylindrical stone pedestal with recessed brass inlay rings.
 * Bottom sits strictly at local y = 0, top surface strictly at local y = height.
 */
export function buildPedestal(
  radius: number,
  height: number,
  stoneMat: THREE.Material,
  trimMat: THREE.Material,
  shadowTex: THREE.Texture
): THREE.Group {
  const group = new THREE.Group();
  const bevel = 0.028;

  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius, height - bevel),
    new THREE.Vector2(radius - bevel, height),
    new THREE.Vector2(0, height),
  ];
  const bodyGeo = new THREE.LatheGeometry(pts, 64);
  const body = new THREE.Mesh(bodyGeo, stoneMat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Upper & lower champagne-gold inlay collars
  const topRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius - bevel * 0.45, 0.011, 16, 72),
    trimMat
  );
  topRing.rotation.x = Math.PI / 2;
  topRing.position.y = height - bevel * 0.55;
  group.add(topRing);

  const midRing = new THREE.Mesh(
    new THREE.CylinderGeometry(radius + 0.004, radius + 0.004, 0.018, 64, 1, true),
    trimMat
  );
  midRing.position.y = Math.min(0.11, height * 0.22);
  group.add(midRing);

  // Soft contact shadow directly on the stage floor
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2.55, radius * 2.55),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.002;
  group.add(shadow);

  return group;
}

/**
 * Hero Centerpiece: MAHORA L'OR faceted crystal perfume flacon.
 * Bottom of the heavy glass base rests strictly at local y = 0.
 */
export function buildPerfumeFlacon(mats: SharedMaterials): {
  group: THREE.Group;
  causticMat: THREE.ShaderMaterial;
  liquidMat: THREE.MeshPhysicalMaterial;
} {
  const group = new THREE.Group();
  group.name = 'product_perfume';
  group.userData.productKey = 'perfume';

  const bodyW = 0.96;
  const bodyH = 1.06;
  const bodyD = 0.46;
  const bevelSize = 0.055;
  const bevelThickness = 0.055;

  // Outer heavy crystal glass shell
  const outerShape = createRoundedRectShape(bodyW, bodyH, 0.14);
  const outerGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: bodyD,
    bevelEnabled: true,
    bevelSegments: 8,
    steps: 1,
    bevelSize,
    bevelThickness,
    curveSegments: 20,
  });
  outerGeo.center();
  const totalOuterH = bodyH + bevelSize * 2;
  const totalOuterD = bodyD + bevelThickness * 2;

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#FFF8EE'),
    transmission: 0.92,
    opacity: 1,
    transparent: true,
    roughness: 0.04,
    metalness: 0.0,
    ior: 1.52,
    thickness: 1.15,
    attenuationColor: new THREE.Color('#F2D4A7'),
    attenuationDistance: 1.8,
    envMapIntensity: 1.65,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
  });

  const outerMesh = new THREE.Mesh(outerGeo, glassMat);
  outerMesh.position.y = totalOuterH / 2;
  outerMesh.castShadow = true;
  outerMesh.receiveShadow = true;
  group.add(outerMesh);

  // Inner luminous amber-gold elixir (inset cleanly with thick luxury glass base)
  const liqW = bodyW - 0.14;
  const liqH = bodyH - 0.24;
  const liqD = bodyD - 0.1;
  const liqShape = createRoundedRectShape(liqW, liqH, 0.09);
  const liqGeo = new THREE.ExtrudeGeometry(liqShape, {
    depth: liqD,
    bevelEnabled: true,
    bevelSegments: 5,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025,
    curveSegments: 16,
  });
  liqGeo.center();

  const liquidMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#D8923E'),
    emissive: new THREE.Color('#8A4A10'),
    emissiveIntensity: 0.34,
    roughness: 0.08,
    metalness: 0.05,
    transmission: 0.0,
    transparent: true,
    opacity: 0.88,
    clearcoat: 0.9,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.2,
  });

  const liqMesh = new THREE.Mesh(liqGeo, liquidMat);
  liqMesh.position.y = 0.18 + (liqH + 0.05) / 2;
  group.add(liqMesh);

  // Delicate internal dip tube
  const tubeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, totalOuterH - 0.02, 0),
    new THREE.Vector3(0.02, totalOuterH * 0.55, 0),
    new THREE.Vector3(0.11, 0.22, 0.02),
  ]);
  const tubeMesh = new THREE.Mesh(
    new THREE.TubeGeometry(tubeCurve, 18, 0.014, 8, false),
    new THREE.MeshStandardMaterial({
      color: '#F5E7D0',
      transparent: true,
      opacity: 0.55,
      roughness: 0.15,
    })
  );
  group.add(tubeMesh);

  // Thin beveled champagne-gold plaque backing + crisp engraved label on front face
  const plaqueZ = totalOuterD / 2 + 0.004;
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.68, 0.012),
    mats.champagneGold
  );
  frame.position.set(0, totalOuterH * 0.5, plaqueZ);
  group.add(frame);

  const labelTex = createPerfumeLabelTexture();
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.52, 0.64),
    new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.42,
      metalness: 0.12,
      envMapIntensity: 0.6,
    })
  );
  label.position.set(0, totalOuterH * 0.5, plaqueZ + 0.007);
  group.add(label);

  // Stepped brushed-gold atomizer neck & collar
  const neckY = totalOuterH - 0.01;
  const collarPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0.24, 0.05),
    new THREE.Vector2(0.19, 0.065),
    new THREE.Vector2(0.19, 0.14),
    new THREE.Vector2(0.155, 0.155),
    new THREE.Vector2(0.155, 0.2),
    new THREE.Vector2(0, 0.2),
  ];
  const collar = new THREE.Mesh(new THREE.LatheGeometry(collarPts, 48), mats.champagneGold);
  collar.position.y = neckY;
  collar.castShadow = true;
  group.add(collar);

  // Sculpted fluted champagne-gold couture cap with obsidian cabochon crown
  const capY = neckY + 0.19;
  const capH = 0.39;
  const capR = 0.27;
  const capCore = new THREE.Mesh(
    new THREE.CylinderGeometry(capR * 0.96, capR, capH, 32),
    mats.champagneGold
  );
  capCore.position.y = capY + capH / 2;
  capCore.castShadow = true;
  group.add(capCore);

  // 20 vertical architectural flutes around the cap
  const fluteCount = 20;
  const fluteGeo = new THREE.CylinderGeometry(0.022, 0.022, capH - 0.04, 10);
  const flutes = new THREE.InstancedMesh(fluteGeo, mats.champagneGold, fluteCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < fluteCount; i++) {
    const a = (i / fluteCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * (capR * 0.96), capY + capH / 2, Math.sin(a) * (capR * 0.96));
    dummy.rotation.set(0, -a, 0);
    dummy.updateMatrix();
    flutes.setMatrixAt(i, dummy.matrix);
  }
  flutes.instanceMatrix.needsUpdate = true;
  group.add(flutes);

  // Top & bottom cap bezel rings
  const capRimBot = new THREE.Mesh(new THREE.TorusGeometry(capR + 0.008, 0.016, 12, 48), mats.champagneGold);
  capRimBot.rotation.x = Math.PI / 2;
  capRimBot.position.y = capY + 0.016;
  group.add(capRimBot);

  const capRimTop = new THREE.Mesh(new THREE.TorusGeometry(capR * 0.95, 0.016, 12, 48), mats.champagneGold);
  capRimTop.rotation.x = Math.PI / 2;
  capRimTop.position.y = capY + capH - 0.01;
  group.add(capRimTop);

  // Obsidian inlaid top medallion with tiny gold star stud
  const medallion = new THREE.Mesh(
    new THREE.CylinderGeometry(capR * 0.78, capR * 0.82, 0.028, 36),
    mats.obsidianMetal
  );
  medallion.position.y = capY + capH + 0.006;
  group.add(medallion);

  const stud = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), mats.champagneGold);
  stud.scale.set(1, 0.45, 1);
  stud.position.y = capY + capH + 0.028;
  group.add(stud);

  // Animated refractive golden caustic light disc resting on the pedestal
  const causticMat = new THREE.ShaderMaterial({
    vertexShader: causticVertexShader,
    fragmentShader: causticFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#F2C27B') },
      uOpacity: { value: 0.42 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const causticDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 1.48), causticMat);
  causticDisc.rotation.x = -Math.PI / 2;
  causticDisc.position.set(-0.08, 0.004, 0.06);
  group.add(causticDisc);

  // Contact shadow under flacon base
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 0.85),
    new THREE.MeshBasicMaterial({
      map: mats.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.002;
  group.add(contact);

  group.traverse((child) => {
    child.userData.productKey = 'perfume';
  });

  return { group, causticMat, liquidMat };
}

/**
 * Right-front Hero: NOIR GOLD smoked-amber dropper serum bottle.
 * Bottom rests strictly at local y = 0.
 */
export function buildSerumBottle(mats: SharedMaterials): {
  group: THREE.Group;
  droplet: THREE.Mesh;
} {
  const group = new THREE.Group();
  group.name = 'product_serum';
  group.userData.productKey = 'serum';

  // Graceful rounded-shoulder bottle profile
  const bottlePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.285, 0),
    new THREE.Vector2(0.31, 0.03),
    new THREE.Vector2(0.31, 0.72),
    new THREE.Vector2(0.295, 0.81),
    new THREE.Vector2(0.24, 0.89),
    new THREE.Vector2(0.165, 0.94),
    new THREE.Vector2(0.155, 1.03),
    new THREE.Vector2(0, 1.03),
  ];

  const bottleMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#6A3B1E'),
    transmission: 0.62,
    transparent: true,
    opacity: 1,
    roughness: 0.16,
    metalness: 0.02,
    ior: 1.49,
    thickness: 0.65,
    attenuationColor: new THREE.Color('#7B4119'),
    attenuationDistance: 0.9,
    envMapIntensity: 1.4,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
  });

  const bottle = new THREE.Mesh(new THREE.LatheGeometry(bottlePts, 56), bottleMat);
  bottle.castShadow = true;
  bottle.receiveShadow = true;
  group.add(bottle);

  // Inner glowing golden serum
  const serum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.255, 0.255, 0.56, 40),
    new THREE.MeshStandardMaterial({
      color: '#DFA048',
      emissive: '#9B5A12',
      emissiveIntensity: 0.42,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.88,
    })
  );
  serum.position.y = 0.08 + 0.28;
  group.add(serum);

  // Internal glass pipette
  const pipette = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.018, 0.72, 16),
    new THREE.MeshStandardMaterial({
      color: '#FFF4E2',
      transparent: true,
      opacity: 0.62,
      roughness: 0.1,
    })
  );
  pipette.position.y = 0.62;
  group.add(pipette);

  // Suspended luminous golden droplet at the pipette tip
  const droplet = new THREE.Mesh(
    new THREE.SphereGeometry(0.032, 16, 16),
    new THREE.MeshStandardMaterial({
      color: '#FFD07A',
      emissive: '#E09A34',
      emissiveIntensity: 0.85,
      roughness: 0.08,
      metalness: 0.2,
    })
  );
  droplet.scale.set(0.85, 1.35, 0.85);
  droplet.position.y = 0.23;
  group.add(droplet);

  // Curved wrap-around obsidian & gold label
  const labelTex = createSerumLabelTexture();
  const labelArc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.314, 0.314, 0.44, 48, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
    new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.38,
      metalness: 0.22,
      envMapIntensity: 0.75,
    })
  );
  labelArc.position.y = 0.39;
  group.add(labelArc);

  // Knurled champagne-gold dropper collar
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.19, 0.16, 48),
    mats.champagneGold
  );
  collar.position.y = 1.04;
  collar.castShadow = true;
  group.add(collar);

  const ridgeCount = 28;
  const ridgeGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6);
  const ridges = new THREE.InstancedMesh(ridgeGeo, mats.champagneGold, ridgeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < ridgeCount; i++) {
    const a = (i / ridgeCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 0.188, 1.04, Math.sin(a) * 0.188);
    dummy.updateMatrix();
    ridges.setMatrixAt(i, dummy.matrix);
  }
  ridges.instanceMatrix.needsUpdate = true;
  group.add(ridges);

  // Smooth matte-obsidian silicone dropper bulb
  const bulbPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.135, 0),
    new THREE.Vector2(0.14, 0.1),
    new THREE.Vector2(0.125, 0.22),
    new THREE.Vector2(0.088, 0.3),
    new THREE.Vector2(0.035, 0.335),
    new THREE.Vector2(0, 0.34),
  ];
  const bulb = new THREE.Mesh(
    new THREE.LatheGeometry(bulbPts, 36),
    new THREE.MeshStandardMaterial({
      color: '#1A1315',
      roughness: 0.62,
      metalness: 0.08,
      envMapIntensity: 0.55,
    })
  );
  bulb.position.y = 1.12;
  bulb.castShadow = true;
  group.add(bulb);

  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.84),
    new THREE.MeshBasicMaterial({
      map: mats.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.002;
  group.add(contact);

  group.traverse((child) => {
    child.userData.productKey = 'serum';
  });

  return { group, droplet };
}

/**
 * Left-front Hero: VELVET RUBY couture lipstick with angled velvet bullet & resting cap.
 * All parts rest strictly flush on local y = 0.
 */
export function buildLipstick(mats: SharedMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'product_lipstick';
  group.userData.productKey = 'lipstick';

  // ── Open lipstick tube ──
  const tube = new THREE.Group();
  tube.position.set(-0.14, 0, 0.06);

  // Lower fluted champagne-gold barrel
  const baseH = 0.44;
  const baseR = 0.165;
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(baseR, baseR * 1.02, baseH, 36),
    mats.champagneGold
  );
  base.position.y = baseH / 2;
  base.castShadow = true;
  tube.add(base);

  // Fine vertical ribs on lower barrel
  const ribCount = 16;
  const ribGeo = new THREE.CylinderGeometry(0.014, 0.014, baseH - 0.05, 8);
  const ribs = new THREE.InstancedMesh(ribGeo, mats.champagneGold, ribCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < ribCount; i++) {
    const a = (i / ribCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * (baseR - 0.002), baseH / 2, Math.sin(a) * (baseR - 0.002));
    dummy.updateMatrix();
    ribs.setMatrixAt(i, dummy.matrix);
  }
  ribs.instanceMatrix.needsUpdate = true;
  tube.add(ribs);

  // Obsidian engraved waist ring
  const waist = new THREE.Mesh(
    new THREE.CylinderGeometry(0.172, 0.172, 0.075, 40),
    mats.obsidianMetal
  );
  waist.position.y = baseH + 0.0375;
  tube.add(waist);

  // Inner rose-gold sleeve
  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.132, 0.138, 0.28, 36),
    mats.roseGold
  );
  sleeve.position.y = baseH + 0.075 + 0.14;
  sleeve.castShadow = true;
  tube.add(sleeve);

  // Sculpted diagonally-sliced velvet ruby lipstick bullet
  const bulletGeo = new THREE.CylinderGeometry(0.112, 0.118, 0.42, 40, 20);
  const pos = bulletGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    // Diagonal slant plane tilted toward +Z (camera) so the velvet cut faces the viewer
    const slantY = 0.09 - z * 0.92;
    if (y > slantY) {
      y = slantY;
    }
    // Slight concave teardrop luxury curve on the top face
    if (Math.abs(y - slantY) < 0.002) {
      const r2 = (x * x + z * z) / (0.115 * 0.115);
      y += Math.max(0, 1 - r2) * 0.012;
    }
    pos.setY(i, y);
  }
  bulletGeo.computeVertexNormals();

  const bulletMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#7C0D26'),
    roughness: 0.42,
    metalness: 0.02,
    sheen: 0.9,
    sheenRoughness: 0.36,
    sheenColor: new THREE.Color('#FF8FA3'),
    clearcoat: 0.18,
    clearcoatRoughness: 0.45,
    envMapIntensity: 0.85,
  });

  const bullet = new THREE.Mesh(bulletGeo, bulletMat);
  bullet.position.y = baseH + 0.075 + 0.28 + 0.16;
  bullet.rotation.y = 0.35;
  bullet.castShadow = true;
  tube.add(bullet);

  group.add(tube);

  // ── Matching fluted gold cap standing beside the tube ──
  const capGroup = new THREE.Group();
  capGroup.position.set(0.24, 0, -0.06);
  capGroup.rotation.y = -0.4;

  const capH = 0.58;
  const capBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.172, 0.172, capH, 36),
    mats.champagneGold
  );
  capBody.position.y = capH / 2;
  capBody.castShadow = true;
  capGroup.add(capBody);

  const capRibs = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.014, 0.014, capH - 0.06, 8),
    mats.champagneGold,
    ribCount
  );
  for (let i = 0; i < ribCount; i++) {
    const a = (i / ribCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 0.17, capH / 2, Math.sin(a) * 0.17);
    dummy.updateMatrix();
    capRibs.setMatrixAt(i, dummy.matrix);
  }
  capRibs.instanceMatrix.needsUpdate = true;
  capGroup.add(capRibs);

  const capCrown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.155, 0.024, 32),
    mats.obsidianMetal
  );
  capCrown.position.y = capH + 0.008;
  capGroup.add(capCrown);

  group.add(capGroup);

  // Two delicate luminous pearls resting flush on the pedestal beside the lipstick
  const pearlMat = new THREE.MeshPhysicalMaterial({
    color: '#F6ECE0',
    roughness: 0.16,
    metalness: 0.08,
    iridescence: 0.65,
    iridescenceIOR: 1.32,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.25,
  });
  const pearl1 = new THREE.Mesh(new THREE.SphereGeometry(0.068, 24, 24), pearlMat);
  pearl1.position.set(0.09, 0.068, 0.28);
  pearl1.castShadow = true;
  group.add(pearl1);

  const pearl2 = new THREE.Mesh(new THREE.SphereGeometry(0.048, 20, 20), pearlMat);
  pearl2.position.set(0.22, 0.048, 0.23);
  pearl2.castShadow = true;
  group.add(pearl2);

  // Contact shadows
  const s1 = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.56),
    new THREE.MeshBasicMaterial({
      map: mats.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  s1.rotation.x = -Math.PI / 2;
  s1.position.set(-0.14, 0.002, 0.06);
  group.add(s1);

  const s2 = s1.clone();
  s2.position.set(0.24, 0.002, -0.06);
  group.add(s2);

  group.traverse((child) => {
    child.userData.productKey = 'lipstick';
  });

  return group;
}

/**
 * Architectural ribbed smoked-glass screen & twin champagne-gold halo rings
 * framing the boutique display stage.
 */
export function buildAtelierBackdrop(mats: SharedMaterials): {
  group: THREE.Group;
  haloOuter: THREE.Mesh;
  haloInner: THREE.Mesh;
} {
  const group = new THREE.Group();

  // Curved arc of slender smoked-bronze ribbed glass columns
  const count = 29;
  const arcRadius = 2.85;
  const colH = 3.7;
  const colGeo = new THREE.CylinderGeometry(0.055, 0.055, colH, 14);
  const colMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#2A1F1E'),
    roughness: 0.22,
    metalness: 0.18,
    transparent: true,
    opacity: 0.42,
    clearcoat: 0.7,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.0,
  });

  const screen = new THREE.InstancedMesh(colGeo, colMat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const angle = Math.PI * 0.22 + t * Math.PI * 0.56; // symmetric arc behind -Z
    const x = Math.cos(angle) * arcRadius;
    const z = -Math.sin(angle) * arcRadius + 0.05;
    // Slight architectural arch taper in height at the edges
    const archScale = 0.78 + 0.22 * Math.sin(t * Math.PI);
    dummy.position.set(x, (colH * archScale) / 2, z);
    dummy.scale.set(1, archScale, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    screen.setMatrixAt(i, dummy.matrix);
  }
  screen.instanceMatrix.needsUpdate = true;
  group.add(screen);

  // Twin slender champagne-gold celestial halo rings
  const haloOuter = new THREE.Mesh(
    new THREE.TorusGeometry(2.05, 0.014, 16, 120),
    mats.champagneGold
  );
  haloOuter.position.set(0, 1.58, -1.35);
  haloOuter.rotation.set(0.08, 0.12, 0);
  group.add(haloOuter);

  const haloInner = new THREE.Mesh(
    new THREE.TorusGeometry(1.56, 0.01, 16, 100),
    mats.roseGold
  );
  haloInner.position.set(0.08, 1.52, -1.12);
  haloInner.rotation.set(-0.1, -0.18, 0.25);
  group.add(haloInner);

  return { group, haloOuter, haloInner };
}

/**
 * 3D floating golden bokeh dust particles using custom GLSL shader.
 */
export function buildGoldenParticles(count = 240): {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
} {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);
  const tints = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const r = 1.0 + Math.random() * 4.4;
    const theta = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = Math.random() * 4.2;
    positions[i * 3 + 2] = Math.sin(theta) * r - 0.3;

    scales[i] = 0.65 + Math.random() * 2.1;
    phases[i] = Math.random();
    speeds[i] = 0.45 + Math.random() * 0.95;
    tints[i] = Math.random();
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
  geo.setAttribute('aTint', new THREE.BufferAttribute(tints, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: particleVertexShader,
    fragmentShader: particleFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uColorA: { value: new THREE.Color('#E5B887') },
      uColorB: { value: new THREE.Color('#F2C1AF') },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  return { points, material };
}
