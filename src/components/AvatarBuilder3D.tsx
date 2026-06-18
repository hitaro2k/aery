"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Rotate3D, Save, SlidersHorizontal } from "lucide-react";
import type { AvatarOption } from "@/components/SelfieScreen";

type AvatarBuilder3DProps = {
  onComplete: (avatar: AvatarOption) => void;
};

type BodyProfile = {
  waist: number;
  arms: number;
  legs: number;
};

type ModelReport = {
  meshes: number;
  skinnedMeshes: number;
  bones: number;
  morphTargets: number;
};

const modelUrl = "/models/Aery.vrm";

const defaultProfile: BodyProfile = {
  waist: 100,
  arms: 100,
  legs: 100,
};

const controls: Array<{
  key: keyof BodyProfile;
  label: string;
  min: number;
  max: number;
}> = [
  { key: "waist", label: "Талия", min: 90, max: 110 },
  { key: "arms", label: "Толщина рук", min: 92, max: 112 },
  { key: "legs", label: "Ноги", min: 88, max: 115 },
];

const boneNames = [
  "J_Bip_C_Hips",
  "J_Bip_C_Spine",
  "J_Bip_C_Chest",
  "J_Bip_C_UpperChest",
  "J_Bip_C_Neck",
  "J_Bip_C_Head",
  "J_Bip_L_Shoulder",
  "J_Bip_R_Shoulder",
  "J_Bip_L_UpperArm",
  "J_Bip_R_UpperArm",
  "J_Bip_L_LowerArm",
  "J_Bip_R_LowerArm",
  "J_Bip_L_UpperLeg",
  "J_Bip_R_UpperLeg",
  "J_Bip_L_LowerLeg",
  "J_Bip_R_LowerLeg",
] as const;

type BoneName = (typeof boneNames)[number];

type BoneSnapshot = {
  position: THREE.Vector3;
  scale: THREE.Vector3;
  rotation: THREE.Euler;
};

function factor(value: number) {
  return value / 100;
}

export function AvatarBuilder3D({ onComplete }: AvatarBuilder3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const avatarRef = useRef<THREE.Group | null>(null);
  const bonesRef = useRef<Partial<Record<BoneName, THREE.Object3D>>>({});
  const baseBonesRef = useRef<Partial<Record<BoneName, BoneSnapshot>>>({});
  const pointerRef = useRef({ active: false, x: 0, rotation: 0 });

  const [profile, setProfile] = useState<BodyProfile>(defaultProfile);
  const [report, setReport] = useState<ModelReport | null>(null);
  const [status, setStatus] = useState("Загружаем Aery VRM...");
  const [turntable, setTurntable] = useState(true);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const canvasHost = host;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#050505");
    scene.fog = new THREE.Fog("#050505", 4, 9);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
    camera.position.set(0, 1.35, 4.7);
    camera.lookAt(0, 1.25, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    rendererRef.current = renderer;
    canvasHost.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight("#ffffff", "#181818", 2.4));

    const keyLight = new THREE.DirectionalLight("#ffffff", 4.2);
    keyLight.position.set(3.4, 4.8, 3.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight("#a7ddff", 2.1);
    rimLight.position.set(-3.5, 2.8, -3.2);
    scene.add(rimLight);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(2.2, 96),
      new THREE.MeshStandardMaterial({ color: "#101010", roughness: 0.88 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const loader = new GLTFLoader();
    loader.load(
      modelUrl,
      (gltf) => {
        const avatar = gltf.scene;
        avatarRef.current = avatar;

        let meshes = 0;
        let skinnedMeshes = 0;
        let bones = 0;
        let morphTargets = 0;

        avatar.traverse((object) => {
          if (object instanceof THREE.Bone) bones += 1;

          if (object instanceof THREE.Mesh) {
            meshes += 1;
            object.castShadow = true;
            object.receiveShadow = true;
            if (object instanceof THREE.SkinnedMesh) skinnedMeshes += 1;
            morphTargets += object.morphTargetInfluences?.length ?? 0;

            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach((material) => {
              material.side = THREE.DoubleSide;
              material.needsUpdate = true;
            });
          }
        });

        const box = new THREE.Box3().setFromObject(avatar);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        avatar.position.sub(center);
        avatar.position.y += size.y / 2;
        avatar.rotation.y = Math.PI;
        scene.add(avatar);

        const cameraDistance = Math.max(3.9, size.y * 2.45);
        camera.position.set(0, size.y * 0.55, cameraDistance);
        camera.lookAt(0, size.y * 0.52, 0);
        floor.position.y = 0;

        const nextBones: Partial<Record<BoneName, THREE.Object3D>> = {};
        const nextBase: Partial<Record<BoneName, BoneSnapshot>> = {};

        boneNames.forEach((name) => {
          const bone = avatar.getObjectByName(name);
          if (!bone) return;
          nextBones[name] = bone;
          nextBase[name] = {
            position: bone.position.clone(),
            scale: bone.scale.clone(),
            rotation: bone.rotation.clone(),
          };
        });

        bonesRef.current = nextBones;
        baseBonesRef.current = nextBase;

        setReport({ meshes, skinnedMeshes, bones, morphTargets });
        setStatus("VRM подключен.");
      },
      undefined,
      () => {
        setStatus("Не удалось открыть Aery.vrm.");
      },
    );

    let frameId = 0;

    function resize() {
      const width = canvasHost.clientWidth;
      const height = canvasHost.clientHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    function animate() {
      frameId = requestAnimationFrame(animate);
      if (avatarRef.current && turntable && !pointerRef.current.active) {
        avatarRef.current.rotation.y += 0.003;
      }
      renderer.render(scene, camera);
    }

    resize();
    animate();
    window.addEventListener("resize", resize);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
      renderer.dispose();
      if (renderer.domElement.parentNode === canvasHost) {
        canvasHost.removeChild(renderer.domElement);
      }
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const material = object.material;
          if (Array.isArray(material)) {
            material.forEach((entry) => entry.dispose());
          } else {
            material.dispose();
          }
        }
      });
    };
  }, [turntable]);

  useEffect(() => {
    const avatar = avatarRef.current;
    if (!avatar) return;

    avatar.scale.set(1, 1, 1);

    boneNames.forEach((name) => {
      const bone = bonesRef.current[name];
      const base = baseBonesRef.current[name];
      if (!bone || !base) return;
      bone.position.copy(base.position);
      bone.scale.copy(base.scale);
      bone.rotation.copy(base.rotation);
    });

    const spine = bonesRef.current.J_Bip_C_Spine;

    if (spine) spine.scale.set(factor(profile.waist), 1, factor(profile.waist));

    [
      bonesRef.current.J_Bip_L_UpperArm,
      bonesRef.current.J_Bip_R_UpperArm,
      bonesRef.current.J_Bip_L_LowerArm,
      bonesRef.current.J_Bip_R_LowerArm,
    ].forEach((bone) => {
      if (!bone) return;
      const armScale = 1 + (factor(profile.arms) - 1) * 0.55;
      bone.scale.set(1, armScale, armScale);
    });

    [
      bonesRef.current.J_Bip_L_UpperLeg,
      bonesRef.current.J_Bip_R_UpperLeg,
      bonesRef.current.J_Bip_L_LowerLeg,
      bonesRef.current.J_Bip_R_LowerLeg,
    ].forEach((bone) => {
      if (!bone) return;
      bone.scale.set(factor(profile.legs), 1, factor(profile.legs));
    });
  }, [profile]);

  function updateProfile(key: keyof BodyProfile, value: number) {
    setProfile((current) => ({ ...current, [key]: value }));
  }

  function saveAvatar() {
    const renderer = rendererRef.current;
    if (!renderer) return;

    onComplete({
      name: "Aery VRM",
      src: renderer.domElement.toDataURL("image/png"),
      profile: {
        ...profile,
        meshes: report?.meshes ?? 0,
        skinnedMeshes: report?.skinnedMeshes ?? 0,
        bones: report?.bones ?? 0,
        morphTargets: report?.morphTargets ?? 0,
      },
    });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className="relative h-[470px] overflow-hidden rounded-[34px] border border-white/12 bg-black shadow-[0_24px_90px_rgba(0,0,0,0.48)]"
        onPointerDown={(event) => {
          pointerRef.current = {
            active: true,
            x: event.clientX,
            rotation: avatarRef.current?.rotation.y ?? 0,
          };
          setTurntable(false);
        }}
        onPointerMove={(event) => {
          if (!pointerRef.current.active || !avatarRef.current) return;
          const delta = event.clientX - pointerRef.current.x;
          avatarRef.current.rotation.y = pointerRef.current.rotation + delta * 0.01;
        }}
        onPointerUp={() => {
          pointerRef.current.active = false;
        }}
        onPointerLeave={() => {
          pointerRef.current.active = false;
        }}
      >
        <div ref={hostRef} className="absolute inset-0" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_14%,rgba(255,255,255,0.17),transparent_34%),linear-gradient(180deg,transparent,rgba(0,0,0,0.32))]" />
        <div className="absolute left-4 top-4 rounded-full border border-white/10 bg-black/44 px-3 py-2 text-xs font-semibold text-white/78 backdrop-blur-xl">
          Aery VRM
        </div>
        <button
          onClick={() => setTurntable((value) => !value)}
          className="absolute right-4 top-4 flex size-10 items-center justify-center rounded-full border border-white/10 bg-black/44 text-white/78 backdrop-blur-xl transition hover:bg-white hover:text-black"
          aria-label="Повернуть модель"
        >
          <Rotate3D size={18} />
        </button>
      </div>

      <div className="mt-4 rounded-[28px] border border-white/10 bg-white/[0.055] p-4 backdrop-blur-xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-white/36">Body test</p>
            <h2 className="text-xl font-semibold">Настройка костей</h2>
          </div>
          <SlidersHorizontal size={21} className="text-white/56" />
        </div>

        <div className="space-y-4">
          {controls.map((control) => (
            <label key={control.key} className="block">
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="font-semibold text-white/78">{control.label}</span>
                <span className="text-white/46">{profile[control.key]}%</span>
              </div>
              <input
                type="range"
                min={control.min}
                max={control.max}
                value={profile[control.key]}
                onChange={(event) => updateProfile(control.key, Number(event.target.value))}
                className="h-2 w-full accent-white"
              />
            </label>
          ))}
        </div>

        {report && report.bones === 0 ? (
          <p className="mt-4 text-xs leading-5 text-white/42">{status}</p>
        ) : null}
      </div>

      <button
        onClick={saveAvatar}
        className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-[24px] bg-white text-sm font-bold text-black transition active:scale-[0.985]"
      >
        <Save size={18} />
        <span>Сохранить avatar preview</span>
      </button>
    </div>
  );
}
