import { Canvas, useFrame } from "@react-three/fiber";
import {
  useGLTF,
  Float,
  ContactShadows,
  Environment,
  Lightformer
} from "@react-three/drei";

import { useMemo, useRef, Component } from "react";
import type { ReactNode } from "react";
import { Box3, Vector3, MathUtils } from "three";
import type { Group } from "three";

type ModelProps = {
  url: string;
  size: number;
  position: [number, number, number];
  rotation: [number, number, number];
  speed?: number;
};

function RealObject({
  url,
  size,
  position,
  rotation,
  speed = 1
}: ModelProps) {
  const { scene } = useGLTF(url);

  const model = useMemo(() => {
    const object = scene.clone(true);

    object.updateMatrixWorld(true);

    const box = new Box3().setFromObject(object);
    const center = box.getCenter(new Vector3());
    const dimensions = box.getSize(new Vector3());

    const scale =
      size / Math.max(dimensions.x, dimensions.y, dimensions.z, 0.001);

    object.scale.multiplyScalar(scale);
    object.position.sub(center.multiplyScalar(scale));

    object.traverse(child => {
      if ("isMesh" in child && child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    return object;
  }, [scene, size]);

  return (
    <Float
      speed={speed}
      rotationIntensity={0.12}
      floatIntensity={0.45}
      floatingRange={[-0.12, 0.12]}
    >
      <group position={position} rotation={rotation}>
        <primitive object={model} />
      </group>
    </Float>
  );
}

function Composition() {
  const group = useRef<Group>(null);

  useFrame((state, delta) => {
    if (!group.current) return;

    group.current.rotation.y = MathUtils.damp(
      group.current.rotation.y,
      state.pointer.x * 0.23,
      3,
      delta
    );

    group.current.rotation.x = MathUtils.damp(
      group.current.rotation.x,
      -state.pointer.y * 0.12,
      3,
      delta
    );
  });

  return (
    <group ref={group}>

      <RealObject
        url="/models/chair.glb"
        size={3.1}
        position={[0.05, 0.05, 0]}
        rotation={[0.04, -0.5, -0.08]}
        speed={1.1}
      />

      <RealObject
        url="/models/sneaker.glb"
        size={1.65}
        position={[-1.65, -0.85, 1]}
        rotation={[0.15, -0.55, -0.25]}
        speed={1.45}
      />

      <RealObject
        url="/models/camera.glb"
        size={2.05}
        position={[1.65, 0.65, 0.25]}
        rotation={[0.03, 0.4, 0.15]}
        speed={0.95}
      />

    </group>
  );
}

function StudioLighting() {
  return (
    <>
      <ambientLight intensity={0.65} />

      <directionalLight
        position={[5, 7, 5]}
        intensity={2}
        color="#fff5e6"
      />

      <directionalLight
        position={[-4, 2, 1]}
        intensity={0.9}
        color="#dce7ff"
      />

      <Environment resolution={256}>
        <Lightformer
          form="rect"
          intensity={3}
          position={[0, 5, -3]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[8, 5, 1]}
          color="#ffffff"
        />

        <Lightformer
          form="rect"
          intensity={2}
          position={[-5, 2, 2]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[5, 8, 1]}
          color="#fff0d9"
        />

        <Lightformer
          form="rect"
          intensity={1.5}
          position={[5, 1, -2]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[4, 6, 1]}
          color="#e2eaff"
        />
      </Environment>
    </>
  );
}

class SceneBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="scene-fallback">
          3D preview unavailable.
        </div>
      );
    }

    return this.props.children;
  }
}

export default function SecondLifeScene() {
  return (
    <SceneBoundary>
      <Canvas
        dpr={[1, 1.5]}
        camera={{
          position: [0, 1.2, 9.5],
          fov: 42
        }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance"
        }}
        fallback={
          <div className="scene-fallback">
            3D is not supported on this device.
          </div>
        }
      >
        <StudioLighting />

        <Composition />

        <ContactShadows
          position={[0, -1.85, 0]}
          opacity={0.38}
          scale={9}
          blur={3.5}
          far={4}
          resolution={512}
          color="#514433"
        />
      </Canvas>
    </SceneBoundary>
  );
}
