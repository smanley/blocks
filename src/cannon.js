import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { MUZZLE, PIVOT } from './physics.js'

// Bake each moving part into a depth-writing shell and a single set of lines.
function part(solids) {
  const group = new THREE.Group()
  const shells = [],
    wires = []
  for (const shape of solids) {
    wires.push(new THREE.EdgesGeometry(shape, 9))
    const shell = shape.index ? shape.toNonIndexed() : shape
    shell.deleteAttribute('uv')
    shells.push(shell)
  }
  group.add(
    new THREE.Mesh(
      mergeGeometries(shells),
      new THREE.MeshPhongMaterial({
        color: 0x412010,
        specular: 0x8f4920,
        shininess: 14,
        flatShading: true,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      })
    )
  )
  group.add(new THREE.LineSegments(mergeGeometries(wires), new THREE.LineBasicMaterial({ color: 0xffb351 })))
  return group
}

function tube(start, end, r1, r2 = r1) {
  return new THREE.CylinderGeometry(r1, r2, end - start, 16)
    .rotateX(Math.PI / 2)
    .translate(0, 0, -(start + end) / 2)
}

export function cannon() {
  const mount = new THREE.Group()
  mount.position.copy(PIVOT)
  const barrel = part([
    tube(-0.58, 0.52, 0.72, 0.74),
    tube(0.5, 3.78, 0.72, 0.48),
    tube(-0.62, -0.45, 0.77),
    tube(0.35, 0.53, 0.79),
    tube(1.92, 2.08, 0.68),
    tube(3.43, 3.57, 0.57),
    tube(3.55, 3.98, 0.51, 0.65),
    tube(3.96, MUZZLE, 0.69),
    tube(-0.86, -0.61, 0.42, 0.69),
    tube(-1.06, -0.86, 0.2),
  ])
  const carriage = [new THREE.BoxGeometry(2.6, 0.48, 3.7).translate(0, -1, 0.3)]
  for (const side of [-1, 1]) {
    carriage.push(new THREE.BoxGeometry(0.32, 1.3, 2.8).translate(side * 0.96, -0.4, 0.28))
    carriage.push(new THREE.BoxGeometry(0.4, 0.18, 2.9).translate(side * 0.96, 0.25, 0.28))
    for (const z of [-0.65, 0.95]) {
      carriage.push(new THREE.CylinderGeometry(0.095, 0.095, 0.1, 8).translate(side * 0.96, 0.39, z))
    }
    const wheel = []
    for (const x of [-0.16, 0.16]) {
      wheel.push(new THREE.TorusGeometry(1.42, 0.088, 4, 20).translate(0, 0, x))
    }
    wheel.push(new THREE.CylinderGeometry(0.37, 0.37, 0.68, 12).rotateX(Math.PI / 2))
    for (let i = 0; i < 12; i++) {
      wheel.push(new THREE.BoxGeometry(0.14, 1.1, 0.15).translate(0, 0.86, 0).rotateZ((i * Math.PI) / 6))
    }
    for (const piece of wheel) carriage.push(piece.rotateY(Math.PI / 2).translate(side * 1.55, -0.74, -0.58))
  }
  mount.add(barrel, part(carriage))
  return {
    mount,
    aim(direction, recoil) {
      mount.rotation.y = Math.atan2(-direction.x, -direction.z)
      barrel.rotation.x = Math.asin(direction.y)
      barrel.position.z = recoil
    },
  }
}
