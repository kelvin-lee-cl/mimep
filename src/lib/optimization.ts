import type { MiMEPInputs, OptimizedDesign, SimulationBundle } from "@/types/MiMEP";

/** Rule-based param tweaks when checks fail (client-side heuristic). */
export function optimizeInputs(inputs: MiMEPInputs, sim: SimulationBundle): OptimizedDesign {
  const changes: OptimizedDesign["changes"] = [];
  let next = { ...inputs };

  if (!sim.fea.passed) {
    const nh = next.heightMm * 1.08;
    changes.push({
      field: "heightMm",
      from: next.heightMm,
      to: nh,
      reason: "Increase section depth to reduce deflection (rule-based).",
    });
    next = { ...next, heightMm: nh };
  }

  if (sim.fea.maxStressMpa > 200 && next.material === "aluminum") {
    changes.push({
      field: "material",
      from: next.material,
      to: "steel",
      reason: "Stress margin; suggest steel for this span.",
    });
    next = { ...next, material: "steel" };
  }

  return { inputs: next, changes };
}
