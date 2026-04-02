import * as THREE from "three";
import type { GeometryBuildResult, MiMEPInputs, MeshBuffers } from "@/types/MiMEP";

/**
 * Parametric MiMEP shell: placeholder box mesh (width × height × length along X/Y/Z).
 * Uses Three.js BoxGeometry for correct winding and normals (visible in WebGL with back-face culling).
 * Replace with OpenCascade.js (opencascade.js / replicad) for real OCCT B-Rep → tessellation.
 */
export async function buildParametricGeometry(inputs: MiMEPInputs): Promise<GeometryBuildResult> {
  const { widthMm, heightMm, lengthMm } = inputs;
  const w = widthMm / 1000;
  const h = heightMm / 1000;
  const l = lengthMm / 1000;

  const mesh = boxMesh(w, h, l);
  return { mesh, shapeHandle: undefined };
}

function boxMesh(width: number, height: number, length: number): MeshBuffers {
  const g = new THREE.BoxGeometry(width, height, length);
  const pos = g.attributes.position;
  const idx = g.index;
  const norm = g.attributes.normal;

  const positions = new Float32Array(pos.array);
  const normals = new Float32Array(norm.array);

  if (!idx) {
    g.dispose();
    throw new Error("BoxGeometry unexpectedly non-indexed");
  }

  const indexArray = idx.array;
  const indices =
    indexArray instanceof Uint32Array
      ? new Uint32Array(indexArray)
      : indexArray instanceof Uint16Array
        ? new Uint16Array(indexArray)
        : new Uint16Array(indexArray);

  g.dispose();
  return { positions, indices, normals };
}
