import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

// Deterministic 2D hash & smooth value noise for sculpted matte-basalt terrain
function hash2(ix, iz, seed) {
  const n = Math.sin(ix * 127.1 + iz * 311.7 + seed * 74.7) * 43758.5453123
  return n - Math.floor(n)
}

function smoothNoise(x, z, seed) {
  const ix = Math.floor(x)
  const iz = Math.floor(z)
  const fx = x - ix
  const fz = z - iz
  const ux = fx * fx * (3 - 2 * fx)
  const uz = fz * fz * (3 - 2 * fz)

  const a = hash2(ix, iz, seed)
  const b = hash2(ix + 1, iz, seed)
  const c = hash2(ix, iz + 1, seed)
  const d = hash2(ix + 1, iz + 1, seed)

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz
}

function sampleTerrainHeight(x, z, seed, amp, startPos, endPos) {
  // Multi-octave ridge-emphasized topography
  const n1 = smoothNoise(x * 0.24 + 3.1, z * 0.24 - 1.7, seed)
  const n2 = smoothNoise(x * 0.52 - 2.3, z * 0.52 + 4.4, seed + 13)
  const n3 = smoothNoise(x * 1.08 + 7.2, z * 1.08 - 5.1, seed + 31)

  const ridge1 = 1 - Math.abs(n1 * 2 - 1)
  const ridge2 = 1 - Math.abs(n2 * 2 - 1)
  let h = (ridge1 * 0.62 + ridge2 * 0.28 + n3 * 0.1) * amp * 1.85 - 0.55

  // Subtle architectural terracing (blended softly so basalt reads sculpted, not blocky)
  const terraceSteps = 6.5
  const terraced = Math.round(h * terraceSteps) / terraceSteps
  h = h * 0.82 + terraced * 0.18

  // Gently cradle the start and end pin landings so pins sit cleanly on basalt plateaus
  const dStart = Math.hypot(x - startPos[0], z - startPos[1])
  const dEnd = Math.hypot(x - endPos[0], z - endPos[1])
  if (dStart < 1.6) {
    const t = Math.max(0, 1 - dStart / 1.6)
    h = h * (1 - t * 0.45) + 0.15 * (t * 0.45)
  }
  if (dEnd < 1.6) {
    const t = Math.max(0, 1 - dEnd / 1.6)
    h = h * (1 - t * 0.45) + 0.25 * (t * 0.45)
  }

  // Softly taper edges toward the dark obsidian horizon
  const edgeX = Math.max(0, (Math.abs(x) - 8.5) / 4.5)
  const edgeZ = Math.max(0, (Math.abs(z) - 5.2) / 3.5)
  const falloff = Math.min(1, edgeX * edgeX + edgeZ * edgeZ)
  h -= falloff * 0.85

  return h
}

// Extract clean Marching-Squares elevation contour segments directly on the terrain grid
function buildContourPositions(cols, rows, width, depth, heights, levels) {
  const positions = []
  const dx = width / cols
  const dz = depth / rows
  const halfW = width / 2
  const halfD = depth / 2

  const edgeInterp = (p1x, p1z, v1, p2x, p2z, v2, level) => {
    const denom = v2 - v1
    const t = Math.abs(denom) < 1e-5 ? 0.5 : (level - v1) / denom
    return [p1x + (p2x - p1x) * t, p1z + (p2z - p1z) * t]
  }

  for (let l = 0; l < levels.length; l++) {
    const level = levels[l]
    for (let r = 0; r < rows; r++) {
      const z0 = -halfD + r * dz
      const z1 = z0 + dz
      for (let c = 0; c < cols; c++) {
        const x0 = -halfW + c * dx
        const x1 = x0 + dx

        const h00 = heights[r * (cols + 1) + c]
        const h10 = heights[r * (cols + 1) + (c + 1)]
        const h11 = heights[(r + 1) * (cols + 1) + (c + 1)]
        const h01 = heights[(r + 1) * (cols + 1) + c]

        const pts = []
        if ((h00 < level) !== (h10 < level)) pts.push(edgeInterp(x0, z0, h00, x1, z0, h10, level))
        if ((h10 < level) !== (h11 < level)) pts.push(edgeInterp(x1, z0, h10, x1, z1, h11, level))
        if ((h11 < level) !== (h01 < level)) pts.push(edgeInterp(x1, z1, h11, x0, z1, h01, level))
        if ((h01 < level) !== (h00 < level)) pts.push(edgeInterp(x0, z1, h01, x0, z0, h00, level))

        if (pts.length >= 2) {
          positions.push(
            pts[0][0],
            level + 0.022,
            pts[0][1],
            pts[1][0],
            level + 0.022,
            pts[1][1]
          )
          if (pts.length === 4) {
            positions.push(
              pts[2][0],
              level + 0.022,
              pts[2][1],
              pts[3][0],
              level + 0.022,
              pts[3][1]
            )
          }
        }
      }
    }
  }

  return new Float32Array(positions)
}

function StaticTopographicFallback({ heroRoute, accentHex }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#0C0C0B]" aria-hidden="true">
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full opacity-95"
      >
        <defs>
          <radialGradient id="basaltLight" cx="68%" cy="46%" r="58%">
            <stop offset="0%" stopColor="#26231E" stopOpacity="0.65" />
            <stop offset="55%" stopColor="#141311" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#0C0C0B" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="routeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={accentHex} stopOpacity="0.65" />
            <stop offset="50%" stopColor={accentHex} stopOpacity="1" />
            <stop offset="100%" stopColor={accentHex} stopOpacity="0.85" />
          </linearGradient>
        </defs>
        <rect width="1440" height="900" fill="#0C0C0B" />
        <rect width="1440" height="900" fill="url(#basaltLight)" />
        {/* Sculpted topographic contour rings */}
        <g fill="none" stroke="rgba(245,241,232,0.11)" strokeWidth="1">
          <path d="M-80 680 C 240 600, 420 510, 680 540 C 940 570, 1140 430, 1520 470" />
          <path d="M-60 620 C 260 540, 450 430, 720 470 C 980 510, 1180 350, 1520 390" />
          <path d="M-40 560 C 280 470, 490 360, 760 400 C 1020 440, 1210 280, 1520 315" />
          <path d="M120 760 C 420 670, 620 590, 880 625 C 1110 655, 1270 520, 1520 550" />
          <path d="M520 320 C 720 220, 980 190, 1210 260 C 1340 300, 1410 380, 1340 460 C 1250 560, 990 540, 780 490 C 600 445, 410 375, 520 320 Z" />
          <path d="M620 330 C 780 255, 970 235, 1150 290 C 1245 320, 1290 380, 1230 435 C 1150 500, 960 485, 800 445 C 675 415, 540 370, 620 330 Z" />
          <path d="M720 340 C 840 290, 975 280, 1085 320 C 1150 345, 1170 385, 1125 420 C 1065 460, 935 450, 830 420 C 745 395, 665 365, 720 340 Z" />
        </g>
        {/* Brushed champagne route curve */}
        <path
          d="M 655 565 C 790 420, 960 350, 1175 335"
          fill="none"
          stroke="url(#routeGrad)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="655" cy="565" r="5" fill={accentHex} />
        <circle cx="655" cy="565" r="11" fill="none" stroke={accentHex} strokeOpacity="0.4" />
        <circle cx="1175" cy="335" r="5" fill={accentHex} />
        <circle cx="1175" cy="335" r="11" fill="none" stroke={accentHex} strokeOpacity="0.4" />
      </svg>

      {/* Static pin badges for reduced-motion / no-WebGL */}
      <div
        className="hidden sm:flex items-center gap-2 absolute left-[45%] top-[61%] -translate-x-1/2 -translate-y-full pb-2.5"
        style={{ color: '#F5F1E8' }}
      >
        <div className="rounded-[4px] bg-[#0C0C0B]/90 border border-[#F5F1E8]/20 px-2.5 py-1 backdrop-blur-sm">
          <p className="font-mono-tabular text-[12px] font-semibold tracking-[0.12em]">
            {heroRoute.originCode}
          </p>
        </div>
      </div>
      <div
        className="hidden sm:flex items-center gap-2 absolute left-[81%] top-[36%] -translate-x-1/2 -translate-y-full pb-2.5"
        style={{ color: '#F5F1E8' }}
      >
        <div className="rounded-[4px] bg-[#0C0C0B]/90 border border-[#F5F1E8]/20 px-2.5 py-1 backdrop-blur-sm">
          <p className="font-mono-tabular text-[12px] font-semibold tracking-[0.12em]">
            {heroRoute.destinationCode}
          </p>
        </div>
      </div>
    </div>
  )
}

export default function TerrainCanvas3D({ heroRoute, accentHex = '#C8A97E' }) {
  const hostRef = useRef(null)
  const canvasRef = useRef(null)
  const originPinRef = useRef(null)
  const destPinRef = useRef(null)
  const prefersReduced = useReducedMotion()
  const [webglReady, setWebglReady] = useState(false)
  const [webglFailed, setWebglFailed] = useState(false)

  useEffect(() => {
    if (prefersReduced) return undefined
    const host = hostRef.current
    const canvas = canvasRef.current
    if (!host || !canvas) return undefined

    let disposed = false
    let rafId = 0
    let renderer = null
    let scene = null
    let cleanupListeners = () => {}

    const init = async () => {
      try {
        const THREE = await import('three')
        if (disposed) return

        renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
        })
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
        renderer.setClearColor(0x0c0c0b, 1)
        renderer.toneMapping = THREE.ACESFilmicToneMapping
        renderer.toneMappingExposure = 1.12

        scene = new THREE.Scene()
        scene.background = new THREE.Color(0x0c0c0b)
        scene.fog = new THREE.FogExp2(0x0c0c0b, 0.064)

        const width = host.clientWidth || window.innerWidth
        const height = host.clientHeight || window.innerHeight
        const isNarrow = width < 768

        const camera = new THREE.PerspectiveCamera(isNarrow ? 44 : 36, width / height, 0.1, 60)
        // Position camera so the dramatic basalt ridge & champagne route frame cleanly on the right/center-right
        const baseCamPos = isNarrow
          ? new THREE.Vector3(-0.6, 5.2, 11.4)
          : new THREE.Vector3(-2.4, 4.4, 9.6)
        const baseLookAt = isNarrow
          ? new THREE.Vector3(0.4, 0.15, -0.4)
          : new THREE.Vector3(0.95, 0.18, -0.35)
        camera.position.copy(baseCamPos)
        camera.lookAt(baseLookAt)
        renderer.setSize(width, height, false)

        // Sculptural Architectural Lighting (Raking warm champagne key + subtle rim fill)
        const hemiLight = new THREE.HemisphereLight(0xe2d2b8, 0x090908, 0.5)
        scene.add(hemiLight)

        const keyLight = new THREE.DirectionalLight(0xf8e9d2, 2.85)
        keyLight.position.set(-7.5, 9.5, 5.5)
        scene.add(keyLight)

        const rimLight = new THREE.DirectionalLight(0xa89f90, 1.05)
        rimLight.position.set(8.5, 4.4, -6.5)
        scene.add(rimLight)

        // Procedural Matte-Basalt Relief Mesh
        const terrainW = 24
        const terrainD = 16
        const segX = isNarrow ? 76 : 112
        const segZ = isNarrow ? 52 : 76
        const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ)
        terrainGeo.rotateX(-Math.PI / 2)

        const posAttr = terrainGeo.attributes.position
        const heights = new Float32Array((segX + 1) * (segZ + 1))
        const colors = new Float32Array(posAttr.count * 3)

        const cValley = new THREE.Color('#0B0B0A')
        const cMid = new THREE.Color('#1A1916')
        const cCrest = new THREE.Color('#2E2A24')
        const cTemp = new THREE.Color()

        for (let i = 0; i < posAttr.count; i++) {
          const vx = posAttr.getX(i)
          const vz = posAttr.getZ(i)
          const vy = sampleTerrainHeight(
            vx,
            vz,
            heroRoute.terrainSeed,
            heroRoute.terrainAmp,
            heroRoute.startPos,
            heroRoute.endPos
          )
          posAttr.setY(i, vy)
          heights[i] = vy

          const normH = Math.min(1, Math.max(0, (vy + 0.9) / 2.6))
          if (normH < 0.55) {
            cTemp.copy(cValley).lerp(cMid, normH / 0.55)
          } else {
            cTemp.copy(cMid).lerp(cCrest, (normH - 0.55) / 0.45)
          }
          colors[i * 3] = cTemp.r
          colors[i * 3 + 1] = cTemp.g
          colors[i * 3 + 2] = cTemp.b
        }

        terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
        terrainGeo.computeVertexNormals()

        const terrainMat = new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.88,
          metalness: 0.16,
        })
        const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat)
        scene.add(terrainMesh)

        // Architectural Engraved Contour Lines (Marching Squares on the real heightfield)
        const levels = [-0.5, -0.22, 0.06, 0.34, 0.62, 0.9, 1.18, 1.46, 1.74]
        const contourCoords = buildContourPositions(
          segX,
          segZ,
          terrainW,
          terrainD,
          heights,
          levels
        )
        const contourGeo = new THREE.BufferGeometry()
        contourGeo.setAttribute('position', new THREE.BufferAttribute(contourCoords, 3))
        const contourMat = new THREE.LineBasicMaterial({
          color: 0xf5f1e8,
          transparent: true,
          opacity: 0.19,
        })
        const contourLines = new THREE.LineSegments(contourGeo, contourMat)
        scene.add(contourLines)

        // Accent color for brushed champagne route line & architectural pins
        const accentColor = new THREE.Color(accentHex)

        // Start & End points anchored cleanly to the basalt surface
        const sx = heroRoute.startPos[0]
        const sz = heroRoute.startPos[1]
        const sy = sampleTerrainHeight(
          sx,
          sz,
          heroRoute.terrainSeed,
          heroRoute.terrainAmp,
          heroRoute.startPos,
          heroRoute.endPos
        )
        const ex = heroRoute.endPos[0]
        const ez = heroRoute.endPos[1]
        const ey = sampleTerrainHeight(
          ex,
          ez,
          heroRoute.terrainSeed,
          heroRoute.terrainAmp,
          heroRoute.startPos,
          heroRoute.endPos
        )

        // Sample intermediate points along the corridor so the arc gracefully clears every ridge
        const curvePoints = []
        const groundPoints = []
        const arcSamples = 20
        for (let i = 0; i <= arcSamples; i++) {
          const t = i / arcSamples
          const px = sx + (ex - sx) * t
          const pz = sz + (ez - sz) * t + Math.sin(t * Math.PI) * -0.75
          const groundY = sampleTerrainHeight(
            px,
            pz,
            heroRoute.terrainSeed,
            heroRoute.terrainAmp,
            heroRoute.startPos,
            heroRoute.endPos
          )
          const lift = Math.sin(t * Math.PI) * 1.12 + 0.08
          curvePoints.push(new THREE.Vector3(px, groundY + lift, pz))
          groundPoints.push(new THREE.Vector3(px, groundY + 0.04, pz))
        }

        const routeCurve = new THREE.CatmullRomCurve3(curvePoints)
        const routeTubeGeo = new THREE.TubeGeometry(routeCurve, 96, 0.034, 10, false)
        const routeTubeMat = new THREE.MeshStandardMaterial({
          color: accentColor,
          emissive: accentColor,
          emissiveIntensity: 0.34,
          roughness: 0.25,
          metalness: 0.8,
        })
        const routeTube = new THREE.Mesh(routeTubeGeo, routeTubeMat)
        scene.add(routeTube)

        // Subtle shadow projection trace on the basalt surface
        const shadowCurve = new THREE.CatmullRomCurve3(groundPoints)
        const shadowGeo = new THREE.BufferGeometry().setFromPoints(shadowCurve.getPoints(72))
        const shadowMat = new THREE.LineBasicMaterial({
          color: accentColor,
          transparent: true,
          opacity: 0.28,
        })
        const shadowLine = new THREE.Line(shadowGeo, shadowMat)
        scene.add(shadowLine)

        // Minimal Architectural Pin Stems & Base Rings
        const pinMat = new THREE.MeshStandardMaterial({
          color: accentColor,
          emissive: accentColor,
          emissiveIntensity: 0.35,
          roughness: 0.24,
          metalness: 0.8,
        })
        const ringGeo = new THREE.RingGeometry(0.11, 0.16, 32)
        ringGeo.rotateX(-Math.PI / 2)
        const ringMat = new THREE.MeshBasicMaterial({
          color: accentColor,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
        })
        const stemGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.72, 10)
        const headGeo = new THREE.SphereGeometry(0.068, 16, 16)

        const createPin = (px, py, pz) => {
          const group = new THREE.Group()
          group.position.set(px, py + 0.04, pz)
          const ring = new THREE.Mesh(ringGeo, ringMat)
          const stem = new THREE.Mesh(stemGeo, pinMat)
          stem.position.y = 0.36
          const head = new THREE.Mesh(headGeo, pinMat)
          head.position.y = 0.74
          group.add(ring, stem, head)
          scene.add(group)
          return new THREE.Vector3(px, py + 0.88, pz)
        }

        const originWorldAnchor = createPin(sx, sy, sz)
        const destWorldAnchor = createPin(ex, ey, ez)

        // Gliding brushed-champagne transit bead along the elevated corridor
        const beaconGeo = new THREE.SphereGeometry(0.075, 16, 16)
        const beaconMat = new THREE.MeshStandardMaterial({
          color: 0xf5f1e8,
          emissive: accentColor,
          emissiveIntensity: 0.7,
          roughness: 0.2,
          metalness: 0.5,
        })
        const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat)
        scene.add(beaconMesh)

        // Pointer parallax & visibility state
        const targetPointer = { x: 0, y: 0 }
        const smoothPointer = { x: 0, y: 0 }
        let isVisible = true
        let isTabVisible = !document.hidden

        const onPointerMove = (e) => {
          const rect = host.getBoundingClientRect()
          if (!rect.width || !rect.height) return
          targetPointer.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2
          targetPointer.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2
        }

        const onPointerLeave = () => {
          targetPointer.x = 0
          targetPointer.y = 0
        }

        const onResize = () => {
          if (!host || !renderer) return
          const w = host.clientWidth || window.innerWidth
          const h = host.clientHeight || window.innerHeight
          const narrowNow = w < 768
          camera.fov = narrowNow ? 44 : 36
          camera.aspect = w / h
          camera.updateProjectionMatrix()
          renderer.setSize(w, h, false)
        }

        const onVisibilityChange = () => {
          isTabVisible = !document.hidden
        }

        const observer = new IntersectionObserver(
          (entries) => {
            isVisible = entries[0]?.isIntersecting ?? true
          },
          { threshold: 0.02 }
        )
        observer.observe(host)

        window.addEventListener('pointermove', onPointerMove, { passive: true })
        host.addEventListener('pointerleave', onPointerLeave)
        window.addEventListener('resize', onResize, { passive: true })
        document.addEventListener('visibilitychange', onVisibilityChange)

        cleanupListeners = () => {
          observer.disconnect()
          window.removeEventListener('pointermove', onPointerMove)
          host.removeEventListener('pointerleave', onPointerLeave)
          window.removeEventListener('resize', onResize)
          document.removeEventListener('visibilitychange', onVisibilityChange)
          terrainGeo.dispose()
          terrainMat.dispose()
          contourGeo.dispose()
          contourMat.dispose()
          routeTubeGeo.dispose()
          routeTubeMat.dispose()
          shadowGeo.dispose()
          shadowMat.dispose()
          ringGeo.dispose()
          ringMat.dispose()
          stemGeo.dispose()
          headGeo.dispose()
          pinMat.dispose()
          beaconGeo.dispose()
          beaconMat.dispose()
        }

        const projVec = new THREE.Vector3()
        const updateHtmlPin = (el, worldVec) => {
          if (!el) return
          projVec.copy(worldVec).project(camera)
          if (projVec.z > 1) {
            el.style.opacity = '0'
            return
          }
          const w = host.clientWidth || 1
          const h = host.clientHeight || 1
          const xPx = Math.min(w - 92, Math.max(92, (projVec.x * 0.5 + 0.5) * w))
          const yPx = Math.min(h - 90, Math.max(76, (-projVec.y * 0.5 + 0.5) * h))
          el.style.opacity = '1'
          el.style.transform = `translate3d(${xPx.toFixed(1)}px, ${yPx.toFixed(1)}px, 0) translate(-50%, -100%)`
        }

        let startTime = null
        let firstFrameSent = false

        const animate = (now) => {
          if (disposed) return
          rafId = requestAnimationFrame(animate)
          if (!isVisible || !isTabVisible) return

          if (startTime === null) startTime = now
          const elapsed = Math.max(0, (now - startTime) * 0.001)

          // Smooth damped cursor parallax + subtle orbital drift
          smoothPointer.x += (targetPointer.x - smoothPointer.x) * 0.045
          smoothPointer.y += (targetPointer.y - smoothPointer.y) * 0.045

          const driftX = Math.sin(elapsed * 0.24) * 0.18
          const driftY = Math.cos(elapsed * 0.19) * 0.09
          camera.position.x = baseCamPos.x + smoothPointer.x * 0.68 + driftX
          camera.position.y = baseCamPos.y - smoothPointer.y * 0.34 + driftY
          camera.position.z = baseCamPos.z + smoothPointer.y * 0.22
          camera.lookAt(baseLookAt)

          // Glide champagne transit bead safely in [0.001, 0.999] along route curve
          const progress = Math.min(0.999, Math.max(0.001, ((elapsed * 0.12) % 1 + 1) % 1))
          routeCurve.getPointAt(progress, beaconMesh.position)

          renderer.render(scene, camera)

          updateHtmlPin(originPinRef.current, originWorldAnchor)
          updateHtmlPin(destPinRef.current, destWorldAnchor)

          if (!firstFrameSent) {
            firstFrameSent = true
            setWebglReady(true)
          }
        }

        rafId = requestAnimationFrame(animate)
      } catch {
        if (!disposed) setWebglFailed(true)
      }
    }

    init()

    return () => {
      disposed = true
      if (rafId) cancelAnimationFrame(rafId)
      cleanupListeners()
      if (renderer) {
        renderer.dispose()
      }
    }
  }, [
    prefersReduced,
    accentHex,
    heroRoute.terrainSeed,
    heroRoute.terrainAmp,
    heroRoute.startPos,
    heroRoute.endPos,
  ])

  const useFallback = prefersReduced || webglFailed

  return (
    <div ref={hostRef} className="absolute inset-0 overflow-hidden bg-[#0C0C0B]">
      {/* Fallback visible immediately & permanently on reduced-motion / no-WebGL */}
      {(useFallback || !webglReady) && (
        <StaticTopographicFallback heroRoute={heroRoute} accentHex={accentHex} />
      )}

      {/* Interactive WebGL Basalt Terrain Canvas */}
      {!useFallback && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={`absolute inset-0 w-full h-full block transition-opacity duration-700 ${
            webglReady ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* Projected Minimal Architectural HTML Pins over 3D Terrain */}
      {!useFallback && webglReady && (
        <div className="pointer-events-none absolute inset-0 z-10 hidden sm:block" aria-hidden="true">
          <div
            ref={originPinRef}
            className="absolute top-0 left-0 pb-2 transition-opacity duration-300"
            style={{ opacity: 0 }}
          >
            <div className="rounded-[4px] bg-[#0C0C0B]/88 border border-[#F5F1E8]/20 px-2.5 py-1.5 backdrop-blur-md">
              <div className="flex items-center gap-1.5">
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: accentHex }}
                />
                <span className="font-mono-tabular text-[12px] font-semibold tracking-[0.12em] text-[#F5F1E8] whitespace-nowrap">
                  {heroRoute.originCode}
                </span>
              </div>
              <p className="font-mono-tabular text-[11px] text-[#B4AEA2] whitespace-nowrap mt-0.5">
                {heroRoute.originLabel}
              </p>
            </div>
          </div>

          <div
            ref={destPinRef}
            className="absolute top-0 left-0 pb-2 transition-opacity duration-300"
            style={{ opacity: 0 }}
          >
            <div className="rounded-[4px] bg-[#0C0C0B]/88 border border-[#F5F1E8]/22 px-2.5 py-1.5 backdrop-blur-md">
              <div className="flex items-center gap-1.5">
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: accentHex }}
                />
                <span className="font-mono-tabular text-[12px] font-semibold tracking-[0.12em] text-[#F5F1E8] whitespace-nowrap">
                  {heroRoute.destinationCode}
                </span>
              </div>
              <p className="font-mono-tabular text-[11px] text-[#B4AEA2] whitespace-nowrap mt-0.5">
                {heroRoute.destinationLabel}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Quiet Left & Bottom Vignette Scrims so editorial typography reads crisply over the terrain */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0C0C0B]/92 via-[#0C0C0B]/58 to-[#0C0C0B]/15"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#0C0C0B] via-[#0C0C0B]/65 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#0C0C0B]/80 to-transparent"
      />
    </div>
  )
}
