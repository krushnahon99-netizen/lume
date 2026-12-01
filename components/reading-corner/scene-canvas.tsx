'use client'

import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { Environment, Lightformer, OrbitControls, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'
import meta from '@/lib/scene-meta.json'

type OrbitControlsImpl = React.ComponentRef<typeof OrbitControls>

const MODEL_URL = '/models/cozy-reading-corner.glb'
const DRACO_URL = '/draco/'

type Vec3 = [number, number, number]

type SceneLight = {
  name: string
  type: 'SUN' | 'AREA' | 'POINT' | 'SPOT'
  pos: Vec3
  dir: Vec3
  color: Vec3
  energy: number
  size?: number
  size_y?: number
}

const lights = meta.lights as SceneLight[]
const isLamp = (l: SceneLight) => l.name.startsWith('LAMP')

const cameraStart = new THREE.Vector3(...(meta.camera.pos as Vec3))
const cameraDir = new THREE.Vector3(...(meta.camera.dir as Vec3)).normalize()
const orbitTarget = cameraStart
  .clone()
  .add(cameraDir.clone().multiplyScalar((cameraStart.y - 1.0) / -cameraDir.y))

RectAreaLightUniformsLib.init()

function RoomModel({ lampOn }: { lampOn: boolean }) {
  const { scene } = useGLTF(MODEL_URL, DRACO_URL)

  const emissiveMaterials = useMemo(() => {
    const found: THREE.MeshStandardMaterial[] = []
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      mesh.receiveShadow = true
      const mat = mesh.material as THREE.MeshStandardMaterial
      if (mat?.name?.startsWith('LIGHT') && !found.includes(mat)) {
        mat.userData.baseIntensity = mat.emissiveIntensity
        found.push(mat)
      }
      if (mat?.name?.startsWith('GLASS')) {
        mesh.castShadow = false
        mat.transparent = true
        mat.opacity = Math.min(mat.opacity, 0.25)
        mat.depthWrite = false
      }
    })
    return found
  }, [scene])

  useEffect(() => {
    for (const mat of emissiveMaterials) {
      mat.emissiveIntensity = lampOn ? (mat.userData.baseIntensity ?? 1) * 4 : 0
    }
  }, [emissiveMaterials, lampOn])

  return <primitive object={scene} />
}

function AreaLight({ light, scale }: { light: SceneLight; scale: number }) {
  const ref = useRef<THREE.RectAreaLight>(null)
  useEffect(() => {
    const target = new THREE.Vector3(...light.pos).add(new THREE.Vector3(...light.dir))
    ref.current?.lookAt(target)
  }, [light])
  const w = light.size ?? 1
  const h = light.size_y ?? w
  return (
    <rectAreaLight
      ref={ref}
      position={light.pos}
      width={w}
      height={h}
      color={new THREE.Color(...light.color)}
      intensity={(light.energy / (w * h)) * scale}
    />
  )
}

function SceneLights({ lampOn }: { lampOn: boolean }) {
  return (
    <>
      {lights.map((light) => {
        if (isLamp(light) && !lampOn) return null
        const color = new THREE.Color(...light.color)
        if (light.type === 'SUN') {
          const pos = new THREE.Vector3(...light.dir).multiplyScalar(-12)
          return (
            <directionalLight
              key={light.name}
              position={pos}
              color={color}
              intensity={light.energy * 2.2}
              castShadow
              shadow-mapSize={[2048, 2048]}
              shadow-bias={-0.0004}
              shadow-normalBias={0.02}
              shadow-camera-left={-7}
              shadow-camera-right={7}
              shadow-camera-top={7}
              shadow-camera-bottom={-7}
              shadow-camera-near={0.5}
              shadow-camera-far={30}
            />
          )
        }
        if (light.type === 'POINT') {
          return (
            <pointLight
              key={light.name}
              position={light.pos}
              color={color}
              intensity={light.energy * 0.35}
              distance={8}
              decay={2}
              castShadow
              shadow-mapSize={[1024, 1024]}
              shadow-bias={-0.001}
            />
          )
        }
        if (light.type === 'AREA') {
          return <AreaLight key={light.name} light={light} scale={isLamp(light) ? 0.12 : 0.05} />
        }
        return null
      })}
    </>
  )
}

function ResetCamera({ resetKey, controls }: { resetKey: number; controls: React.RefObject<OrbitControlsImpl | null> }) {
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    camera.position.copy(cameraStart)
    controls.current?.target.copy(orbitTarget)
    controls.current?.update()
  }, [resetKey, camera, controls])
  return null
}

export type SceneCanvasProps = {
  lampOn: boolean
  autoRotate: boolean
  resetKey: number
}

export default function SceneCanvas({ lampOn, autoRotate, resetKey }: SceneCanvasProps) {
  const controls = useRef<OrbitControlsImpl>(null)
  const [r, g, b] = meta.world.color as Vec3

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: cameraStart.toArray(), fov: 38, near: 0.05, far: 100 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      aria-label="Interactive 3D model of a cozy reading corner"
    >
      <color attach="background" args={[r * 0.12, g * 0.1, b * 0.1]} />
      <hemisphereLight args={['#dbe6f5', '#3a2a1c', lampOn ? 0.25 : 0.35]} />
      <SceneLights lampOn={lampOn} />
      <Suspense fallback={null}>
        <RoomModel lampOn={lampOn} />
        <Environment resolution={64} environmentIntensity={0.35}>
          <Lightformer form="rect" intensity={3} color="#c7dbff" position={[-4, 2, 0]} rotation-y={Math.PI / 2} scale={[3, 2, 1]} />
          <Lightformer form="rect" intensity={1.2} color="#ffd8a8" position={[2, 4, 3]} rotation-x={Math.PI / 2} scale={[4, 4, 1]} />
        </Environment>
      </Suspense>
      <OrbitControls
        ref={controls}
        makeDefault
        target={orbitTarget.toArray()}
        enableDamping
        dampingFactor={0.08}
        autoRotate={autoRotate}
        autoRotateSpeed={0.4}
        minDistance={2.2}
        maxDistance={10}
        minPolarAngle={0.35}
        maxPolarAngle={Math.PI / 2 - 0.05}
        minAzimuthAngle={-0.2}
        maxAzimuthAngle={1.45}
      />
      <ResetCamera resetKey={resetKey} controls={controls} />
    </Canvas>
  )
}

useGLTF.preload(MODEL_URL, DRACO_URL)
