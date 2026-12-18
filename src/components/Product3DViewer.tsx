import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, ContactShadows, Grid } from '@react-three/drei';
import * as THREE from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { ThreeMFLoader } from 'three/examples/jsm/loaders/3MFLoader.js';
import { Box, Eye, Layers, RotateCcw, Sparkles } from 'lucide-react';
import { COLOR_HEX_MAP } from '../lib/api';

type CameraView = 'iso' | 'front' | 'top' | 'side';

class WebGLErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

interface Product3DViewerProps {
  modelUrl?: string;
  modelFile?: File | null;
  modelFormat?: string;
  proceduralPreset?: string;
  colorName?: string;
  materialName?: string;
  fallbackImage?: string;
  productName?: string;
  heightClass?: string;
}

function normalizeAndCenterObject(obj: THREE.Object3D, targetSize = 2.4) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scale = targetSize / maxDim;
  obj.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
  obj.scale.setScalar(scale);
}

function materialProperties(materialName: string, colorHex: string, wireframe: boolean) {
  const isResin = materialName === 'Resin';
  const isTpu = materialName === 'TPU';
  return {
    color: colorHex,
    roughness: isResin ? 0.16 : isTpu ? 0.62 : 0.42,
    metalness: isResin ? 0.18 : 0.08,
    wireframe,
  };
}

const LoadedModelMesh: React.FC<{
  url?: string;
  file?: File | null;
  format?: string;
  colorHex: string;
  materialName: string;
  wireframe: boolean;
  onStatus: (status: 'loading' | 'ready' | 'unsupported') => void;
}> = ({ url, file, format, colorHex, materialName, wireframe, onStatus }) => {
  const [groupObj, setGroupObj] = useState<THREE.Object3D | null>(null);
  const spinRef = useRef<THREE.Group>(null);

  useEffect(() => {
    let active = true;
    const ext = (file ? (file.name.split('.').pop() ?? '') : format || url?.split('.').pop() || '').toLowerCase();

    if (!file && (!url || ext === 'procedural')) {
      setGroupObj(null);
      onStatus('ready');
      return;
    }

    if (!['stl', 'obj', '3mf'].includes(ext)) {
      setGroupObj(null);
      onStatus('unsupported');
      return;
    }

    onStatus('loading');
    const matProps = materialProperties(materialName, colorHex, wireframe);
    const stdMat = new THREE.MeshStandardMaterial(matProps);

    const buildFromBuffer = (buffer: ArrayBuffer) => {
      if (!active) return;
      try {
        let root: THREE.Object3D;
        if (ext === 'stl') {
          const geom = new STLLoader().parse(buffer);
          geom.computeVertexNormals();
          const mesh = new THREE.Mesh(geom, stdMat);
          mesh.rotation.x = -Math.PI / 2;
          root = new THREE.Group();
          root.add(mesh);
        } else if (ext === 'obj') {
          const text = new TextDecoder().decode(buffer);
          root = new OBJLoader().parse(text);
          root.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              (child as THREE.Mesh).material = stdMat;
            }
          });
        } else {
          root = new ThreeMFLoader().parse(buffer);
          root.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              (child as THREE.Mesh).material = stdMat;
            }
          });
        }
        normalizeAndCenterObject(root, 2.3);
        setGroupObj(root);
        onStatus('ready');
      } catch {
        setGroupObj(null);
        onStatus('unsupported');
      }
    };

    if (file) {
      file.arrayBuffer().then(buildFromBuffer).catch(() => active && onStatus('unsupported'));
    } else if (url) {
      fetch(url)
        .then((r) => {
          if (!r.ok) throw new Error('404');
          return r.arrayBuffer();
        })
        .then(buildFromBuffer)
        .catch(() => active && onStatus('unsupported'));
    }

    return () => {
      active = false;
    };
  }, [url, file, format]);

  useEffect(() => {
    if (!groupObj) return;
    const mat = new THREE.MeshStandardMaterial(materialProperties(materialName, colorHex, wireframe));
    groupObj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        (child as THREE.Mesh).material = mat;
      }
    });
  }, [groupObj, colorHex, materialName, wireframe]);

  useFrame((_state, delta) => {
    if (spinRef.current) {
      spinRef.current.rotation.y += delta * 0.22;
    }
  });

  if (!groupObj) return null;
  return (
    <group ref={spinRef}>
      <primitive object={groupObj} />
    </group>
  );
};

const ProceduralStudioModel: React.FC<{
  preset: string;
  colorHex: string;
  materialName: string;
  wireframe: boolean;
}> = ({ preset, colorHex, materialName, wireframe }) => {
  const ref = useRef<THREE.Group>(null);
  const matProps = useMemo(() => materialProperties(materialName, colorHex, wireframe), [materialName, colorHex, wireframe]);

  useFrame((_state, delta) => {
    if (ref.current) {
      ref.current.rotation.y += delta * 0.25;
    }
  });

  const accentMat = { color: '#FF7138', roughness: 0.3, metalness: 0.25, wireframe };

  return (
    <group ref={ref}>
      {preset === 'architecture' && (
        <group position={[0, -0.35, 0]}>
          <mesh position={[0, 0, 0]} castShadow>
            <boxGeometry args={[2.3, 0.22, 1.8]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[-0.35, 0.45, -0.15]} castShadow>
            <boxGeometry args={[1.35, 0.7, 1.2]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0.35, 0.92, 0.12]} castShadow>
            <boxGeometry args={[1.65, 0.22, 1.35]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0.62, 0.38, 0.52]} castShadow>
            <boxGeometry args={[0.55, 0.52, 0.35]} />
            <meshStandardMaterial {...accentMat} />
          </mesh>
        </group>
      )}

      {preset === 'desk-totem' && (
        <group position={[0, -0.25, 0]}>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[2.4, 0.24, 1.25]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[-0.65, 0.55, 0]}>
            <cylinderGeometry args={[0.34, 0.34, 0.95, 24]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0.25, 0.32, 0]}>
            <boxGeometry args={[0.85, 0.45, 0.9]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0.88, 0.15, 0]}>
            <torusGeometry args={[0.25, 0.06, 16, 32]} />
            <meshStandardMaterial {...accentMat} />
          </mesh>
        </group>
      )}

      {preset === 'stand' && (
        <group position={[0, -0.5, 0]}>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.85, 0.95, 0.16, 32]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0, 0.95, -0.1]} rotation={[0.14, 0, 0]}>
            <boxGeometry args={[0.22, 1.75, 0.18]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0, 1.78, 0.15]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.36, 0.36, 0.65, 24]} />
            <meshStandardMaterial {...accentMat} />
          </mesh>
        </group>
      )}

      {preset === 'dock' && (
        <group>
          <mesh position={[0, -0.55, 0]}>
            <boxGeometry args={[1.45, 0.22, 1.35]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0, 0.1, -0.1]} rotation={[-0.45, 0, 0]}>
            <boxGeometry args={[1.0, 1.45, 0.22]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0, 0.2, 0.04]} rotation={[-0.45, 0, 0]}>
            <torusGeometry args={[0.32, 0.05, 16, 36]} />
            <meshStandardMaterial {...accentMat} />
          </mesh>
        </group>
      )}

      {preset === 'ring' && (
        <group>
          <mesh rotation={[Math.PI / 3, 0.2, 0]}>
            <torusKnotGeometry args={[0.72, 0.18, 128, 24, 3, 5]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0, -0.95, 0]}>
            <coneGeometry args={[0.55, 1.1, 32]} />
            <meshStandardMaterial {...accentMat} />
          </mesh>
        </group>
      )}

      {preset === 'duct' && (
        <group rotation={[0.3, 0.5, 0]}>
          <mesh>
            <cylinderGeometry args={[0.72, 1.1, 1.7, 36, 1, true]} />
            <meshStandardMaterial {...matProps} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0.85, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.74, 0.08, 16, 36]} />
            <meshStandardMaterial {...accentMat} />
          </mesh>
        </group>
      )}

      {preset === 'wrist-rest' && (
        <group rotation={[0.25, 0, 0]}>
          <mesh>
            <boxGeometry args={[2.6, 0.26, 0.82]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0.92, 0.14, 0]}>
            <boxGeometry args={[0.28, 0.06, 0.28]} />
            <meshStandardMaterial {...accentMat} />
          </mesh>
        </group>
      )}

      {preset === 'polyhedron' && (
        <group>
          <mesh>
            <icosahedronGeometry args={[1.05, 1]} />
            <meshStandardMaterial {...matProps} wireframe />
          </mesh>
          <mesh>
            <dodecahedronGeometry args={[0.62, 0]} />
            <meshStandardMaterial {...accentMat} />
          </mesh>
        </group>
      )}

      {!['architecture', 'desk-totem', 'stand', 'dock', 'ring', 'duct', 'wrist-rest', 'polyhedron'].includes(preset) && (
        <mesh>
          <torusKnotGeometry args={[0.78, 0.24, 140, 24]} />
          <meshStandardMaterial {...matProps} />
        </mesh>
      )}
    </group>
  );
};

const CameraRig: React.FC<{ view: CameraView; resetSignal: number }> = ({ view, resetSignal }) => {
  const { camera } = useThree();
  useEffect(() => {
    const positions: Record<CameraView, [number, number, number]> = {
      iso: [3.4, 2.4, 3.6],
      front: [0, 0.4, 4.6],
      top: [0.01, 4.8, 0.01],
      side: [4.6, 0.5, 0],
    };
    const [x, y, z] = positions[view];
    camera.position.set(x, y, z);
    camera.lookAt(0, 0, 0);
  }, [view, resetSignal, camera]);
  return null;
};

export const Product3DViewer: React.FC<Product3DViewerProps> = ({
  modelUrl,
  modelFile,
  modelFormat,
  proceduralPreset = 'torus',
  colorName = 'Black',
  materialName = 'PLA',
  fallbackImage,
  productName = '3D Model',
  heightClass = 'h-[400px] sm:h-[460px]',
}) => {
  const [view, setView] = useState<CameraView>('iso');
  const [resetSignal, setResetSignal] = useState(0);
  const [wireframe, setWireframe] = useState(false);
  const [showPhoto, setShowPhoto] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unsupported'>('ready');

  const colorHex = COLOR_HEX_MAP[colorName] || '#E9E3D9';
  const hasExternalFile = Boolean(modelFile || (modelUrl && modelFormat !== 'procedural'));

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-white/10 bg-[#14161B] ${heightClass}`}>
      {/* Studio HUD Overlay */}
      <div className="pointer-events-none absolute left-4 top-4 z-10 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#101114]/80 px-3 py-1 font-mono text-[11px] text-[#E9E3D9] backdrop-blur">
          <Box className="h-3.5 w-3.5 text-[#FF7138]" />
          {hasExternalFile ? `${(modelFile?.name.split('.').pop() || modelFormat || '3D').toUpperCase()} MESH` : 'INTERACTIVE 3D'}
        </span>
        <span className="rounded-full border border-white/10 bg-[#101114]/80 px-2.5 py-1 font-mono text-[11px] text-[#A4A5AD] backdrop-blur">
          {materialName} · {colorName}
        </span>
      </div>

      {/* Camera Presets & Controls */}
      <div className="absolute right-4 top-4 z-10 flex flex-wrap items-center gap-1.5">
        {(['iso', 'front', 'top', 'side'] as CameraView[]).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => {
              setShowPhoto(false);
              setView(v);
            }}
            className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition ${
              view === v && !showPhoto
                ? 'border-[#FF7138] bg-[#FF7138]/20 text-[#FF7138]'
                : 'border-white/10 bg-[#101114]/80 text-[#A4A5AD] hover:text-[#F6F5F2]'
            }`}
          >
            {v}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setWireframe((w) => !w)}
          className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] uppercase transition ${
            wireframe
              ? 'border-[#FF7138] bg-[#FF7138]/20 text-[#FF7138]'
              : 'border-white/10 bg-[#101114]/80 text-[#A4A5AD] hover:text-[#F6F5F2]'
          }`}
          title="Toggle Wireframe Mesh"
        >
          <Layers className="inline h-3.5 w-3.5" />
        </button>
        {fallbackImage && (
          <button
            type="button"
            onClick={() => setShowPhoto((s) => !s)}
            className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] uppercase transition ${
              showPhoto
                ? 'border-[#FF7138] bg-[#FF7138]/20 text-[#FF7138]'
                : 'border-white/10 bg-[#101114]/80 text-[#A4A5AD] hover:text-[#F6F5F2]'
            }`}
            title="Toggle Studio Render"
          >
            <Eye className="inline h-3.5 w-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setShowPhoto(false);
            setView('iso');
            setResetSignal((n) => n + 1);
          }}
          className="rounded-lg border border-white/10 bg-[#101114]/80 p-1.5 text-[#A4A5AD] hover:text-[#F6F5F2]"
          title="Reset Camera"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Loading State */}
      {status === 'loading' && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#14161B]/85 backdrop-blur-sm">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-[#FF7138] border-t-transparent" />
          <p className="mt-3 font-mono text-xs text-[#A4A5AD]">Parsing 3D Geometry...</p>
        </div>
      )}

      {/* Fallback for STEP / STP or Photo Mode */}
      {showPhoto && fallbackImage ? (
        <img src={fallbackImage} alt={productName} className="h-full w-full object-cover" />
      ) : status === 'unsupported' ? (
        <div className="flex h-full flex-col items-center justify-center p-6 text-center">
          <div className="rounded-2xl border border-[#FF7138]/30 bg-[#FF7138]/10 p-4 text-[#FF7138]">
            <Sparkles className="h-8 w-8" />
          </div>
          <h4 className="mt-4 font-display text-lg font-semibold text-[#F6F5F2]">
            CAD Geometry Attached ({(modelFile?.name.split('.').pop() || modelFormat || 'CAD').toUpperCase()})
          </h4>
          <p className="mt-2 max-w-md text-sm text-[#A4A5AD]">
            {modelFile ? `"${modelFile.name}"` : 'This engineering CAD file'} is queued for direct studio inspection. Parametric STEP/STP assemblies are validated server-side by our engineers prior to quotation.
          </p>
          {fallbackImage && (
            <img src={fallbackImage} alt={productName} className="mt-4 h-36 rounded-xl border border-white/10 object-cover" />
          )}
        </div>
      ) : (
        <WebGLErrorBoundary
          fallback={
            <div className="flex h-full flex-col items-center justify-center p-6 text-center">
              {fallbackImage ? (
                <img src={fallbackImage} alt={productName} className="h-full w-full object-cover" />
              ) : (
                <p className="text-xs text-[#A4A5AD]">3D preview unavailable in this browser context.</p>
              )}
            </div>
          }
        >
          <Canvas shadows camera={{ position: [3.4, 2.4, 3.6], fov: 40 }} dpr={[1, 2]}>
            <color attach="background" args={['#14161B']} />
            <ambientLight intensity={0.65} />
            <directionalLight position={[5, 8, 5]} intensity={1.9} color="#FFF8F0" castShadow />
            <directionalLight position={[-5, 4, -4]} intensity={0.85} color="#FF7138" />
            <pointLight position={[0, -3, 3]} intensity={0.5} color="#E9E3D9" />
            <CameraRig view={view} resetSignal={resetSignal} />

            <Suspense fallback={null}>
              {hasExternalFile ? (
                <LoadedModelMesh
                  url={modelUrl}
                  file={modelFile}
                  format={modelFormat}
                  colorHex={colorHex}
                  materialName={materialName}
                  wireframe={wireframe}
                  onStatus={setStatus}
                />
              ) : (
                <ProceduralStudioModel
                  preset={proceduralPreset}
                  colorHex={colorHex}
                  materialName={materialName}
                  wireframe={wireframe}
                />
              )}
            </Suspense>

            <Grid
              position={[0, -1.35, 0]}
              args={[10, 10]}
              cellSize={0.5}
              cellThickness={0.5}
              cellColor="#262933"
              sectionSize={2}
              sectionThickness={1}
              sectionColor="#363A47"
              fadeDistance={10}
            />
            <ContactShadows position={[0, -1.34, 0]} opacity={0.45} scale={8} blur={2.4} />
            <OrbitControls makeDefault enableDamping dampingFactor={0.07} minDistance={1.8} maxDistance={8.5} />
          </Canvas>
        </WebGLErrorBoundary>
      )}

      {/* Bottom Interaction Hint */}
      {!showPhoto && status !== 'unsupported' && (
        <div className="pointer-events-none absolute bottom-3 left-4 right-4 flex items-center justify-between font-mono text-[10px] text-[#A4A5AD]/80">
          <span>DRAG TO ORBIT · SCROLL TO ZOOM · RIGHT-CLICK TO PAN</span>
          <span>PRINTORA WEBGL STUDIO</span>
        </div>
      )}
    </div>
  );
};
