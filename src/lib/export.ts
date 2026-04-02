import { jsPDF } from "jspdf";
import type { MeshBuffers, MiMEPInputs, OptimizedDesign, PipelineResult, SimulationBundle } from "@/types/MiMEP";

export function meshToStlAscii(mesh: MeshBuffers): string {
  let out = "solid mimep\n";
  const { positions, indices, normals } = mesh;
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i] * 3;
    const ib = indices[i + 1] * 3;
    const ic = indices[i + 2] * 3;
    const nx = normals ? (normals[ia] + normals[ib] + normals[ic]) / 3 : 0;
    const ny = normals ? (normals[ia + 1] + normals[ib + 1] + normals[ic + 1]) / 3 : 0;
    const nz = normals ? (normals[ia + 2] + normals[ib + 2] + normals[ic + 2]) / 3 : 1;
    out += `  facet normal ${nx} ${ny} ${nz}\n    outer loop\n`;
    for (const j of [ia, ib, ic]) {
      out += `      vertex ${positions[j]} ${positions[j + 1]} ${positions[j + 2]}\n`;
    }
    out += "    endloop\n  endfacet\n";
  }
  out += "endsolid mimep\n";
  return out;
}

export function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function buildTechnicalReportPdf(
  inputs: MiMEPInputs,
  sim: SimulationBundle,
  optimized: OptimizedDesign
): jsPDF {
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text("MiMEP — technical summary", 14, 18);
  doc.setFontSize(11);
  let y = 30;
  const lines = [
    `Project: ${inputs.projectName}`,
    `Section: ${inputs.widthMm} × ${inputs.heightMm} mm, length ${inputs.lengthMm} mm`,
    `Material: ${inputs.material}`,
    `FEA — max stress: ${sim.fea.maxStressMpa.toFixed(2)} MPa, deflection: ${sim.fea.maxDeflectionMm.toFixed(3)} mm`,
    `FEA check: ${sim.fea.passed ? "PASS" : "REVIEW"}`,
    `CFD — Vmax: ${sim.cfd.maxVelocityMs} m/s, Δp: ${sim.cfd.pressureDropPa.toFixed(1)} Pa`,
  ];
  lines.forEach((l) => {
    doc.text(l, 14, y);
    y += 7;
  });
  y += 4;
  doc.setFont("helvetica", "bold");
  doc.text("Optimization suggestions", 14, y);
  y += 7;
  doc.setFont("helvetica", "normal");
  if (optimized.changes.length === 0) {
    doc.text("No automatic changes.", 14, y);
  } else {
    optimized.changes.forEach((c) => {
      doc.text(`${String(c.field)}: ${c.from} → ${c.to} (${c.reason})`, 14, y);
      y += 7;
    });
  }

  const w = sim.wwtpChannel;
  if (w) {
    y += 10;
    if (y > 250) {
      doc.addPage();
      y = 20;
    }
    doc.setFont("helvetica", "bold");
    doc.text("WWTP channel CFD (scoping)", 14, y);
    y += 8;
    doc.setFont("helvetica", "normal");
    const ws = [
      `Settling Ut: ${(w.settling.terminalVelocityMs * 1000).toFixed(3)} mm/s; hindered Us: ${(w.settling.hinderedSettlingVelocityMs * 1000).toFixed(3)} mm/s; Rep ${w.settling.particleReynolds.toFixed(2)} (${w.settling.regime}).`,
      `Aeration: jg ${w.aeration.superficialGasVelocityMs.toFixed(4)} m/s; Q ~ ${w.aeration.estimatedAirFlowStpM3h.toFixed(0)} m3/h; laterals ${w.aeration.lateralCount}; header ${w.aeration.headerNominalDiameterMm} mm; lateral ${w.aeration.lateralNominalDiameterMm} mm; mixing ratio ${w.aeration.mixingVelocityRatio.toFixed(2)}.`,
      "Validate in OpenFOAM multiphase solvers; use OpenHFDIB-DEM for IB+E diffusers and resolved flocs where needed.",
    ];
    ws.forEach((line) => {
      const lines = doc.splitTextToSize(line, 180);
      doc.text(lines, 14, y);
      y += lines.length * 5 + 2;
    });
  }

  return doc;
}

export function downloadPipelinePdf(result: PipelineResult) {
  const doc = buildTechnicalReportPdf(result.inputs, result.simulation, result.optimized);
  doc.save(`${result.inputs.projectName || "mimep"}-report.pdf`);
}
