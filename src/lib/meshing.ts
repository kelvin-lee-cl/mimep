import type { GeometryBuildResult, MeshBuffers } from "@/types/MiMEP";

/**
 * Optional refinement / remeshing hook.
 * Integrate Gmsh.js or OCCT incremental mesh here; pass-through for now.
 */
export async function refineMesh(geometry: GeometryBuildResult): Promise<MeshBuffers> {
  return geometry.mesh;
}
