import * as THREE from 'three'

// One instanced draw for every stone and fragment. Each instance maps the
// unit box to its four profile corners, preserving the true wedge outlines.
export function masonry(capacity) {
  const geometry = new THREE.BoxGeometry()
  const lower = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
  const upper = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
  const tone = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2)
  geometry.setAttribute('lower', lower)
  geometry.setAttribute('upper', upper)
  geometry.setAttribute('tone', tone)
  const material = new THREE.ShaderMaterial({
    uniforms: { pixel: { value: 1 } },
    vertexShader: `
      attribute vec4 lower;
      attribute vec4 upper;
      attribute vec2 tone;
      varying float shade;
      varying vec3 ink;
      varying vec2 coord;
      varying vec3 point;
      void main() {
        vec4 row = position.y < 0. ? lower : upper;
        vec2 xy = position.x < 0. ? row.xy : row.zw;
        vec4 p = instanceMatrix * vec4(xy, position.z, 1.);
        point = p.xyz;
        coord = uv;
        shade = abs(tone.x);
        ink = vec3(0.19,1.,0.90) * shade;
        if (tone.y > 2.) ink = vec3(0.35,1.,0.67) * shade;
        if (tone.y < -2.) ink = vec3(0.69,0.55,1.15) * shade;
        if (tone.x < 0.) ink = vec3(0.37,0.68,1.1);
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: `
      uniform float pixel;
      varying float shade;
      varying vec3 ink;
      varying vec2 coord;
      varying vec3 point;
      void main() {
        vec3 n = normalize(cross(dFdx(point), dFdy(point)));
        vec2 dist = min(coord, 1. - coord) / (fwidth(coord)*pixel);
        float edge = min(dist.x,dist.y);
        float line = 1. - smoothstep(0.1,1.0,edge);
        float halo = exp(-edge*0.41);
        float light = clamp(0.65 + dot(n,vec3(-0.34,0.58,0.18)),0.15,1.35);
        vec3 fill = vec3(0.012,0.060,0.095) + vec3(0.014,0.112,0.12)*light*shade;
        fill *= vec3(0.85) + 0.20 * ink;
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
  function upload(attribute, count) {
    attribute.clearUpdateRanges()
    attribute.addUpdateRange(0, count * attribute.itemSize)
    attribute.needsUpdate = true
  }
  function update(stones) {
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
        // Keep the original depth so even flying fragments retain their tier's tint.
        tone.setXY(i, shape.kind === 'granite' ? -value : value, shape.z)
      }
      body.translation(position)
      body.rotation(rotation)
      size.z = shape.depth
      mesh.setMatrixAt(i++, transform.compose(position, rotation, size))
    }
    mesh.count = i
    upload(mesh.instanceMatrix, i)
    if (changed) {
      upload(lower, i)
      upload(upper, i)
      upload(tone, i)
    }
    previous.length = i
  }
  function setPixelRatio(ratio) {
    material.uniforms.pixel.value = ratio
  }
  return { mesh, update, setPixelRatio }
}
