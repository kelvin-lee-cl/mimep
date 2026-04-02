"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { MeshBuffers } from "@/types/MiMEP";

export type ThreeDPreviewProps = {
  mesh: MeshBuffers | null;
  className?: string;
};

export function ThreeDPreview({ mesh, className }: ThreeDPreviewProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f1115);

    const camera = new THREE.PerspectiveCamera(50, mount.clientWidth / mount.clientHeight, 0.01, 500);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.appendChild(renderer.domElement);

    const light = new THREE.DirectionalLight(0xffffff, 1.1);
    light.position.set(3, 8, 5);
    scene.add(light);
    scene.add(new THREE.AmbientLight(0x404860, 0.65));

    let meshObj: THREE.Mesh | null = null;
    let orbit: OrbitControls | null = null;
    let axes: THREE.AxesHelper | null = null;
    let cleanupObjectRotate: (() => void) | undefined;

    const geom = new THREE.BufferGeometry();
    if (mesh) {
      geom.setAttribute("position", new THREE.BufferAttribute(mesh.positions, 3));
      geom.setIndex(Array.from(mesh.indices));
      if (mesh.normals) {
        geom.setAttribute("normal", new THREE.BufferAttribute(mesh.normals, 3));
      } else {
        geom.computeVertexNormals();
      }
      geom.computeBoundingBox();

      const mat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        metalness: 0.25,
        roughness: 0.45,
        flatShading: true,
      });
      meshObj = new THREE.Mesh(geom, mat);
      const bb = geom.boundingBox!;
      meshObj.position.y = -bb.min.y;
      scene.add(meshObj);

      const worldBox = new THREE.Box3().setFromObject(meshObj);
      const target = new THREE.Vector3();
      worldBox.getCenter(target);
      const size = new THREE.Vector3();
      worldBox.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z, 0.01);

      const axisLen = Math.min(Math.max(maxDim * 0.45, 0.12), maxDim * 1.2);
      axes = new THREE.AxesHelper(axisLen);
      axes.position.set(0, 0, 0);
      scene.add(axes);

      const gridSize = Math.max(maxDim * 2.8, 1.5);
      const grid = new THREE.GridHelper(gridSize, Math.min(40, Math.ceil(gridSize * 6)), 0x334155, 0x1e293b);
      grid.rotation.x = 0;
      scene.add(grid);

      const dist = maxDim * 2.4;
      camera.position.set(target.x + dist * 0.85, target.y + dist * 0.45, target.z + dist * 0.85);
      camera.near = Math.max(0.001, dist / 400);
      camera.far = dist * 80;
      camera.updateProjectionMatrix();

      orbit = new OrbitControls(camera, renderer.domElement);
      orbit.target.copy(target);
      orbit.enableDamping = true;
      orbit.dampingFactor = 0.08;
      orbit.minDistance = maxDim * 0.2;
      orbit.maxDistance = maxDim * 25;
      orbit.update();

      const dom = renderer.domElement;
      const ROT = 0.005;
      let rotatingObject = false;
      let lastX = 0;
      let lastY = 0;

      const endObjectRotate = (e?: PointerEvent) => {
        if (!rotatingObject) return;
        rotatingObject = false;
        if (orbit) orbit.enabled = true;
        document.removeEventListener("pointermove", onPointerMoveDoc);
        document.removeEventListener("pointerup", onPointerUpDoc);
        document.removeEventListener("pointercancel", onPointerUpDoc);
        if (e) {
          try {
            dom.releasePointerCapture(e.pointerId);
          } catch {
            /* not capturing */
          }
        }
      };

      const onPointerMoveDoc = (e: PointerEvent) => {
        if (!rotatingObject || !meshObj) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        meshObj.rotation.y += dx * ROT;
        meshObj.rotation.x += dy * ROT;
        e.preventDefault();
      };

      const onPointerUpDoc = (e: PointerEvent) => {
        endObjectRotate(e);
      };

      const onPointerDown = (e: PointerEvent) => {
        if (e.button !== 0 || !meshObj || !orbit) return;
        if (!e.shiftKey) return;
        e.preventDefault();
        e.stopPropagation();
        rotatingObject = true;
        orbit.enabled = false;
        lastX = e.clientX;
        lastY = e.clientY;
        dom.setPointerCapture(e.pointerId);
        document.addEventListener("pointermove", onPointerMoveDoc);
        document.addEventListener("pointerup", onPointerUpDoc);
        document.addEventListener("pointercancel", onPointerUpDoc);
      };

      dom.addEventListener("pointerdown", onPointerDown, true);
      cleanupObjectRotate = () => {
        dom.removeEventListener("pointerdown", onPointerDown, true);
        endObjectRotate();
      };
    } else {
      camera.position.set(2.2, 1.6, 2.2);
      camera.lookAt(0, 0, 0);
      const grid = new THREE.GridHelper(4, 16, 0x334155, 0x1e293b);
      scene.add(grid);
      orbit = new OrbitControls(camera, renderer.domElement);
      orbit.target.set(0, 0, 0);
      orbit.enableDamping = true;
      orbit.dampingFactor = 0.08;
      orbit.minDistance = 0.4;
      orbit.maxDistance = 40;
      orbit.update();
    }

    let raf = 0;
    const tick = () => {
      orbit?.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    tick();

    const ro = new ResizeObserver(() => {
      if (!mount) return;
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(mount);

    return () => {
      cleanupObjectRotate?.();
      cancelAnimationFrame(raf);
      ro.disconnect();
      orbit?.dispose();
      geom.dispose();
      if (axes) axes.dispose();
      if (meshObj) (meshObj.material as THREE.Material).dispose();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, [mesh]);

  return (
    <div className="preview-wrap">
      <div ref={mountRef} className={className ?? "preview-canvas"} />
      <p className="preview-hint muted small">
        Drag to orbit · scroll to zoom · right-drag to pan · Shift+drag to rotate model · RGB = world X Y Z at origin
      </p>
    </div>
  );
}
