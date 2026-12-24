import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { PetMotion } from '../shared/contracts.js';
import type { SpeciesId } from '../shared/species.js';
import type { AttachMesh } from './pet-sculpt.js';

type Point = [number, number, number];

export function createToys(root: THREE.Group, character: THREE.Group, species: SpeciesId,
  mesh: AttachMesh, paint: (color: string, roughness?: number) => THREE.MeshPhysicalMaterial) {
  const cream = paint('#ffedca');
  const honey = paint('#ffbb56');
  const rose = paint('#ed7888');
  const teal = paint('#4e9e96');
  const mint = paint('#94dac0');
  const plum = paint('#563957');
  const lilac = paint('#a98cd8');
  const group = (parent: THREE.Object3D, name: string, at: Point) => {
    const part = new THREE.Group();
    part.name = name;
    part.position.set(...at);
    parent.add(part);
    return part;
  };
  const box = (parent: THREE.Object3D, surface: THREE.Material, at: Point, size: Point, radius: number) => {
    const part = mesh(new RoundedBoxGeometry(...size, 2, radius), surface, parent);
    part.position.set(...at);
    return part;
  };
  const bead = (parent: THREE.Object3D, surface: THREE.Material, at: Point, size: Point) => {
    const part = mesh(new THREE.SphereGeometry(1, 14, 10), surface, parent);
    part.position.set(...at);
    part.scale.set(...size);
    return part;
  };
  const mold = (parent: THREE.Object3D, shape: THREE.Shape, surface: THREE.Material, z: number, depth: number, bevel: number) => {
    const part = mesh(new THREE.ExtrudeGeometry(shape, {
      depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 12,
    }), surface, parent);
    part.position.z = z;
    return part;
  };
  const heart = new THREE.Shape();
  heart.moveTo(0, -0.13);
  heart.bezierCurveTo(-0.32, 0.08, -0.1, 0.23, 0, 0.1);
  heart.bezierCurveTo(0.1, 0.23, 0.32, 0.08, 0, -0.13);

  const laptop = group(character, 'laptop', [0, 0.2, species === 'cat' ? 0.82 : 0.88]);
  if (species !== 'cat') laptop.scale.setScalar(0.88);
  box(laptop, teal, [0, 0, 0], [1.16, 0.09, 0.62], 0.045);
  box(laptop, plum, [0, 0.05, -0.06], [0.86, 0.018, 0.29], 0.009);
  const lid = group(laptop, 'lid', [0, 0.03, 0.27]);
  lid.rotation.x = 0.16;
  box(lid, mint, [0, 0.32, 0], [1.1, 0.66, 0.1], 0.05);
  const sticker = mold(lid, heart, cream, 0.052, 0.01, 0.006);
  sticker.position.y = 0.32;
  sticker.scale.setScalar(0.74);
  bead(lid, rose, [0.39, 0.51, 0.05], [0.048, 0.048, 0.014]);
  bead(lid, honey, [0.29, 0.52, 0.05], [0.03, 0.03, 0.014]);

  const bowl = group(character, 'food', [0, 0.13, 1.05]);
  const profile = [[0, -0.1], [0.25, -0.1], [0.3, -0.075], [0.37, 0.07], [0.34, 0.09], [0.3, 0.025], [0, 0.025]];
  mesh(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 28), rose, bowl);
  const rim = mesh(new THREE.TorusGeometry(0.36, 0.035, 8, 28), cream, bowl);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.075;
  const snack = species === 'panda' ? mint : species === 'octopus' ? rose : honey;
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    bead(bowl, snack, [0.18 * Math.sin(a), 0.08, 0.18 * Math.cos(a)], [0.095, 0.065, 0.086]);
  }
  bead(bowl, snack, [0, 0.12, 0], [0.12, 0.07, 0.12]);
  const ball = bead(character, species === 'dog' ? mint : rose, [0.8, 0.17, 0.78], [0.17, 0.17, 0.17]);
  ball.name = 'ball';
  for (const side of [-1, 1]) {
    const stripe = mesh(new THREE.TorusGeometry(0.93, 0.085, 6, 24), cream, ball);
    stripe.rotation.y = 1.2;
    stripe.position.set(0.36 * side, 0, 0.14 * side);
  }

  const house = group(root, 'home', [1.65, 0, 0]);
  const arch = (radius: number, spring: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(-radius, 0);
    shape.lineTo(-radius, spring);
    shape.absarc(0, spring, radius, Math.PI, 0, true);
    shape.lineTo(radius, 0);
    shape.closePath();
    return shape;
  };
  box(house, teal, [0, 0.09, 0], [2.08, 0.18, 1.08], 0.09);
  mold(house, arch(0.9, 1.38), cream, -0.52, 0.76, 0.07).position.y = 0.12;
  const roof = new THREE.Shape();
  roof.moveTo(-1.08, 1.63);
  roof.bezierCurveTo(-0.82, 2.88, 0.82, 2.88, 1.08, 1.63);
  roof.quadraticCurveTo(0.98, 1.5, 0.8, 1.7);
  roof.quadraticCurveTo(0, 2.57, -0.8, 1.7);
  roof.quadraticCurveTo(-0.98, 1.5, -1.08, 1.63);
  mold(house, roof, teal, -0.59, 0.95, 0.08);
  box(house, rose, [0.76, 2.24, -0.12], [0.31, 0.71, 0.38], 0.055);
  box(house, cream, [0.76, 2.59, -0.12], [0.4, 0.13, 0.47], 0.05);
  const light = paint('#ffc15e');
  light.emissive.set('#ff9e37');
  mold(house, heart, light, 0.45, 0.04, 0.018).position.y = 2.29;
  mold(house, arch(0.64, 0.88), plum, 0.32, 0.045, 0.025).position.y = 0.14;
  box(house, honey, [0, 0.115, 0.58], [1.4, 0.13, 0.42], 0.06);
  const hinge = group(house, 'cottage-door', [0.61, 0.16, 0.41]);
  mold(hinge, arch(0.6, 0.86), lilac, 0, 0.065, 0.025).position.x = -0.61;
  bead(hinge, honey, [-1.04, 0.62, 0.12], [0.085, 0.085, 0.08]);
  bead(hinge, light, [-0.61, 0.98, 0.09], [0.24, 0.24, 0.04]);
  for (const angle of [0, Math.PI / 2]) box(hinge, cream, [-0.61, 0.98, 0.14], [0.51, 0.045, 0.04], 0.02).rotation.z = angle;
  for (const side of [-1, 1]) {
    bead(house, mint, [0.85 * side, 0.39, 0.42], [0.13, 0.26, 0.1]).rotation.z = -side * 0.42;
    bead(house, teal, [0.77 * side, 0.31, 0.5], [0.11, 0.19, 0.09]).rotation.z = side * 0.43;
    bead(house, rose, [0.81 * side, 0.5, 0.55], [0.095, 0.095, 0.075]);
  }
  const goodbye = mold(house, heart, rose, 0.6, 0.03, 0.012);
  goodbye.name = 'goodbye';

  function poseHome(movement: PetMotion, reduced: boolean): void {
    const entering = movement.state === 'home-entering';
    const leaving = movement.state === 'home-leaving';
    const home = movement.state.startsWith('home-');
    const p = THREE.MathUtils.clamp(movement.progress, 0, 1);
    const smooth = THREE.MathUtils.smoothstep;
    const step = entering ? smooth(p, 0.66, 0.94) : 0;
    house.visible = home;
    character.visible = !leaving && !(entering && p >= 0.94);
    character.position.set(home ? -1.2 + (entering ? Math.min(1, p / 0.55) * 2.85 : 0) : 0,
      home ? 0.12 + step * 0.1 : 0, home ? 1.42 - step * 1.22 : 0);
    character.scale.setScalar(1 - step * 0.62);
    if (!home) return;
    house.position.x = 1.65 + (leaving ? p ** 2 * 3 : entering ? 0 : (1 - p) ** 2 * 2.7);
    const open = entering ? smooth(p, 0.04, 0.3) * (1 - smooth(p, 0.87, 1)) : 0;
    hinge.rotation.y = reduced ? 0 : open * 1.88;
    light.emissiveIntensity = 0.28 + (leaving ? 1 : entering ? smooth(p, 0.85, 1) : 0);
    goodbye.visible = leaving && !reduced;
    goodbye.position.set(-1.08 - p * 0.63, 1.98 + p * 0.7, 0.6);
    goodbye.scale.setScalar(1 - smooth(p, 0.32, 0.85));
  }
  return { laptop, bowl, ball, house, doorColor: lilac.color, poseHome };
}
