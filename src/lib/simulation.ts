import type { MiMEPInputs, SimulationBundle } from "@/types/MiMEP";
import { runWwtpChannelCfd } from "@/lib/wwtpCfd";

/**
 * Lightweight stand-ins for FEAScript FEA and OpenFOAM.js / server CFD.
 * Swap with WASM solvers or POST to a compute worker when available.
 */
export async function runSimulations(inputs: MiMEPInputs): Promise<SimulationBundle> {
  const span = inputs.lengthMm;
  const I = (inputs.widthMm * Math.pow(inputs.heightMm, 3)) / 12;
  const E =
    inputs.material === "steel"
      ? 200000
      : inputs.material === "aluminum"
        ? 70000
        : 45000;
  const w = 0.001 * inputs.widthMm * inputs.heightMm * 7850e-9 * 9.81 * (inputs.material === "aluminum" ? 0.35 : 1);

  const deflectionMm = (5 * w * Math.pow(span, 4)) / (384 * E * I) || 0.01;
  const stressMpa = (w * span * span * (inputs.heightMm / 2000)) / (8 * I) || 1;

  const fea = {
    maxStressMpa: stressMpa,
    maxDeflectionMm: deflectionMm,
    passed: deflectionMm < span / inputs.deflectionLimit,
    notes: ["Beam analogy; replace with volumetric FEA mesh from Gmsh/OCCT."],
  };

  const Lm = inputs.lengthMm / 1000;
  const wwtpChannel = inputs.wwtp?.enabled ? runWwtpChannelCfd(inputs) : undefined;

  const cfd = {
    maxVelocityMs: wwtpChannel?.channelBulkVelocityMs ?? 3.2,
    pressureDropPa: 12 * Lm,
    notes: [
      inputs.wwtp?.enabled
        ? "WWTP channel: bulk hydraulic + aeration load scaled; multiphase detail in wwtp panel (validate in OpenFOAM)."
        : "Enable WWTP inputs for settling velocity + aeration piping scoping.",
      "Wire remote OpenFOAM / OpenHFDIB-DEM batch jobs to replace placeholders.",
    ],
  };

  return { fea, cfd, wwtpChannel };
}
