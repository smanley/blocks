import * as THREE from 'three'

// One instanced draw for every stone and fragment. Each instance maps the
// unit box to its four profile corners, preserving the true wedge outlines.
export function masonry(capacity) {
  const geometry = new THREE.BoxGeometry()
  const lower = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
  const upper = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
  const tone = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1)
  geometry.setAttribute('lower', lower)
  geometry.setAttribute('upper', upper)
  geometry.setAttribute('tone', tone)
  const material = new THREE.ShaderMaterial({
    uniforms: { pixel: { value: 1 } },
    vertexShader: `
      attribute vec4 lower;
      attribute vec4 upper;
      attribute float tone;
      varying float shade;
      varying vec2 coord;
      varying vec3 point;
      void main() {
        vec4 row = position.y < 0. ? lower : upper;
        vec2 xy = position.x < 0. ? row.xy : row.zw;
        vec4 p = instanceMatrix * vec4(xy, position.z, 1.);
        point = p.xyz;
        coord = uv;
        shade = tone;
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: `
      uniform float pixel;
      varying float shade;
      varying vec2 coord;
      varying vec3 point;
      void main() {
        vec3 n = normalize(cross(dFdx(point), dFdy(point)));
        vec2 dist = min(coord, 1. - coord) / (fwidth(coord)*pixel);
        float edge = min(dist.x,dist.y);
        float line = 1. - smoothstep(0.1,1.0,edge);
        float halo = exp(-edge*0.41);
        float strength = abs(shade);
        float light = clamp(0.65 + dot(n,vec3(-0.34,0.58,0.18)),0.15,1.35);
        vec3 fill = vec3(0.012,0.060,0.095) + vec3(0.014,0.112,0.12)*light*strength;
        vec3 ink = shade < 0. ? vec3(0.37,0.68,1.1) : vec3(0.19,1.,0.90) * shade;
        if (shade < 0.) fill *= vec3(1.3,0.78,1.32);
        fill += vec3(0.,0.024,0.038) * point.y * 0.08;
        gl_FragColor = vec4(fill + ink*(line*0.86 + halo*0.19), 1.);
      }`,
  })
  const mesh = new THREE.InstancedMesh(geometry, material, capacity)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const transform = new THREE.Matrix4(),
    size = new THREE.Vector3(1, 1, 1)
  const position = new THREE.Vector3(),
    rotation = new THREE.Quaternion()
  const previous = []
  function update(stones, ratio) {
    material.uniforms.pixel.value = ratio
    let i = 0,
      changed = false
    for (const { shape, body } of stones.values()) {
      if (previous[i] !== shape) {
        changed = true
        previous[i] = shape
        const [a, b, c, d] = shape.profile
        lower.setXYZW(i, ...a, ...b)
        upper.setXYZW(i, ...d, ...c)
        const value =
          shape.kind === 'stone'
            ? 0.84 + 0.08 * Math.sin(21 * shape.x + shape.y)
            : shape.kind === 'chip'
              ? 0.72
              : 1.12
        // The sign selects blue granite without another instance attribute.
        tone.setX(i, shape.kind === 'granite' ? -value : value)
      }
      body.translation(position)
      body.rotation(rotation)
      size.z = shape.depth
      mesh.setMatrixAt(i++, transform.compose(position, rotation, size))
    }
    mesh.count = i
    mesh.instanceMatrix.needsUpdate = true
    if (changed) lower.needsUpdate = upper.needsUpdate = tone.needsUpdate = true
  }
  return { mesh, update }
}
