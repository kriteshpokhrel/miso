import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { SpeciesId } from '../shared/species.js';
import type { PetAppearance } from './pet-model.js';
import type { AttachMesh } from './pet-sculpt.js';

type Point = [number, number, number];

const seasons = [
  { motif: 'snowflake', wool: '#407f9e', trim: '#dcf8ff', center: '#7cc9ec', petals: 6 },
  { motif: 'blossom', wool: '#598e72', trim: '#ff99b5', center: '#ffdb70', petals: 5 },
  { motif: 'sun', wool: '#169d9b', trim: '#ffd755', center: '#ff9843', petals: 8 },
  { motif: 'leaf', wool: '#964556', trim: '#f07836', center: '#ffc557', petals: 3 },
] as const;

export function seasonFor(date: Date) {
  return seasons[Math.floor(((date.getMonth() + 1) % 12) / 3)]!;
}

// Use the model's resource registries, including for pieces hidden after a draft edit.
export function createWardrobe(species: SpeciesId, head: THREE.Object3D, skull: THREE.Object3D,
  body: THREE.Object3D, cottage: { house: THREE.Object3D; doorColor: THREE.Color },
  spacing: number, eyeZ: number, eyeSize: number,
  mesh: AttachMesh, paint: (color: string, roughness?: number) => THREE.MeshPhysicalMaterial) {
  const jelly = species === 'octopus';
  function group(parent: THREE.Object3D, name: string) {
    const part = new THREE.Group();
    part.name = name;
    parent.add(part);
    return part;
  }
  function oval(parent: THREE.Object3D, material: THREE.Material, at: Point, size: Point) {
    const part = mesh(new THREE.SphereGeometry(1, 16, 10), material, parent);
    part.position.set(...at);
    part.scale.set(...size);
    return part;
  }
  function loop(parent: THREE.Object3D, material: THREE.Material, radius: number, thickness: number) {
    const part = mesh(new THREE.TorusGeometry(radius, thickness, 8, 36), material, parent);
    part.rotation.x = Math.PI / 2;
    return part;
  }
  function cord(parent: THREE.Object3D, material: THREE.Material, points: Point[], width: number) {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    mesh(new THREE.TubeGeometry(path, 16, width, 8), material, parent);
  }

  function sew() {
    const felt = paint('#3a887e');
    const wool = paint('#cf5266');
    const trim = paint('#ffedca');
    const brass = paint('#ffba48', 0.35);
    const frame = paint('#543451', 0.36);
    const hat = group(head, 'hat');
    hat.rotation.z = -0.12;
    oval(hat, felt, [0.016, 0.055, 0], [0.355, 0.139, 0.298]);
    oval(hat, brass, [0.03, 0.192, 0], [0.052, 0.042, 0.05]);
    loop(hat, wool, 0.282, 0.043).scale.y = 0.86;

    const glasses = group(head, 'glasses');
    const radius = 0.284 * eyeSize;
    const depth = eyeZ + 0.129;
    for (const side of [-1, 1]) {
      const rim = mesh(new THREE.TorusGeometry(radius, 0.026, 8, 40), frame, glasses);
      rim.position.set(side * spacing, 0.018, depth);
      rim.rotation.y = side * 0.35;
      rim.scale.y = 1.09;
      const hinge = side * (spacing + radius * 0.94);
      oval(glasses, brass, [hinge, 0.04, depth - radius * 0.34], [0.041, 0.041, 0.04]);
      cord(glasses, frame, [[hinge, 0.04, depth - radius * 0.34],
        [side * 0.78, 0.07, 0.4], [side * 0.77, 0.1, 0.02]], 0.023);
    }
    const bridge = spacing - radius * 0.94;
    cord(glasses, frame, [[-bridge, 0.028, depth + radius * 0.34],
      [0, 0.071, depth + 0.12], [bridge, 0.028, depth + radius * 0.34]], 0.026);

    const scarf = group(head, 'scarf');
    loop(scarf, wool, 0.62, 0.119).scale.y = 0.88;
    oval(scarf, wool, [-0.31, -0.145, 0.55], [0.112, 0.219, 0.075]).rotation.z = -0.32;
    oval(scarf, trim, [-0.352, -0.275, 0.55], [0.105, 0.037, 0.078]).rotation.z = -0.32;
    oval(scarf, wool, [-0.26, 0, 0.545], [0.14, 0.129, 0.121]);

    const pack = group(body.parent!, 'backpack');
    const canvas = paint('#9b562e');
    const pocket = paint('#df9351');
    mesh(new RoundedBoxGeometry(0.96, 0.74, 0.37, 2, 0.14), canvas, pack);
    mesh(new RoundedBoxGeometry(0.84, 0.36, 0.17, 2, 0.08), pocket, pack).position.set(0, -0.09, -0.19);
    oval(pack, brass, [0, 0.013, -0.28], [0.057, 0.057, 0.021]);
    for (const side of [-1, 1]) {
      const pouch = mesh(new RoundedBoxGeometry(0.262, 0.46, 0.35, 2, 0.09), pocket, pack);
      pouch.position.set(side * 0.525, -0.066, 0.054);
      oval(pack, brass, [side * 0.65, 0.042, 0.05], [0.02, 0.044, 0.044]);
      cord(pack, canvas, [[side * 0.36, 0.25, 0], [side * 0.31, 0.406, 0],
        [side * 0.21, 0.25, 0]], 0.04);
    }

    const band = group(head, 'seasonal-headband');
    loop(band, felt, 0.683, 0.061).scale.y = 0.729;
    const decorations = group(cottage.house, 'seasonal-home');
    const originalDoor = cottage.doorColor.clone();
    const petal = paint('#ffffff');
    const center = paint('#ffffff');
    const badges = [band, decorations, decorations].map((parent, index) => {
      const badge = group(parent, 'seasonal-pin');
      if (!index) badge.position.set(-0.34, 0.014, 0.46);
      else {
        badge.position.set(index === 1 ? -0.614 : 0.614, 2.102, 0.475);
        badge.scale.setScalar(1.22);
      }
      const petals = Array.from({ length: 8 }, () => oval(badge, petal, [0, 0, 0], [0.055, 0.074, 0.034]));
      const button = oval(badge, center, [0, 0, 0.027], [0.064, 0.064, 0.043]);
      return { badge, petals, button };
    });
    let previous: typeof seasons[number] | undefined;
    function dress(settings: PetAppearance) {
      hat.visible = !!settings.hat;
      glasses.visible = !!settings.glasses;
      scarf.visible = !!settings.scarf;
      pack.visible = !!settings.backpack;
      band.visible = decorations.visible = !!settings.seasonal;
      const season = settings.seasonal ? seasonFor(new Date()) : undefined;
      if (season === previous) return;
      previous = season;
      felt.color.set(season?.wool ?? '#3a887e');
      wool.color.set(season?.trim ?? '#cf5266');
      cottage.doorColor.set(season?.wool ?? originalDoor);
      if (!season) return;
      petal.color.set(season.trim);
      center.color.set(season.center);
      for (const { badge, petals, button } of badges) {
        badge.name = `seasonal-${season.motif}`;
        const leaf = season.motif === 'leaf';
        button.position.y = leaf ? -0.056 : 0;
        petals.forEach((piece, i) => {
          piece.visible = i < season.petals;
          const angle = leaf ? (i - 1) * 0.9 : i * Math.PI * 2 / season.petals;
          piece.rotation.z = angle;
          piece.position.set(-Math.sin(angle) * 0.087, Math.cos(angle) * 0.087 + button.position.y, 0);
          piece.scale.set(season.motif === 'snowflake' ? 0.022 : season.motif === 'sun' ? 0.03 : 0.055,
            leaf ? 0.112 : 0.074, 0.034);
        });
      }
    }
    function pose(walk: number) {
      const { x, y, z } = skull.scale;
      hat.position.set(0, y - 0.03, 0.038);
      band.position.y = y * 0.682;
      band.scale.set(x / 0.84, 1, z / 0.59);
      scarf.position.y = -y * (jelly ? 0.656 : 0.813);
      scarf.scale.set(x / 0.84, jelly ? y : 1, z / 0.59);
      // Rotate the satchel from the upright spine onto the back during travel.
      const angle = jelly ? 0 : walk * Math.PI / 2;
      pack.rotation.x = angle;
      pack.position.copy(body.position);
      pack.position.y += jelly ? -0.16 : Math.sin(angle) * (body.scale.y + 0.105) + 0.04;
      pack.position.z -= Math.cos(angle) * (body.scale.z + 0.075);
      pack.scale.set(body.scale.x * (jelly ? 1.66 : 1.88), jelly ? y : 0.92, 1);
    }
    return { dress, pose };
  }

  let pieces: ReturnType<typeof sew> | undefined;
  return {
    dress(settings: PetAppearance) {
      if (settings.hat || settings.scarf || settings.glasses || settings.backpack || settings.seasonal) pieces ??= sew();
      pieces?.dress(settings);
    },
    pose(walk: number) { pieces?.pose(walk); },
  };
}
