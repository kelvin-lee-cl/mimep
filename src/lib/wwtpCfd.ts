import type {
  AerationPipingRecommendation,
  MiMEPInputs,
  OpenFoamWwtpNotes,
  OpenHfdibDemNotes,
  ParticleSettlingResult,
  WwtpChannelCfdResult,
  WwtpProcessInputs,
} from "@/types/MiMEP";

const G = 9.81;

function schillerNaumannCd(rep: number): number {
  if (rep < 1e-6) return 1e6;
  if (rep < 1000) return (24 / rep) * (1 + 0.15 * Math.pow(rep, 0.687));
  return 0.44;
}

/** Iterative terminal velocity for sphere in Newton + transition (valid Rep ≲ 2e5). */
function terminalSettlingVelocity(dpm: number, rhop: number, rhof: number, mu: number): { vs: number; rep: number; regime: ParticleSettlingResult["regime"] } {
  const deltaRho = Math.abs(rhop - rhof);
  let vs = (deltaRho * G * dpm * dpm) / (18 * mu);
  let rep = (rhof * vs * dpm) / mu;

  for (let i = 0; i < 8; i++) {
    const cd = schillerNaumannCd(Math.max(rep, 1e-6));
    vs = Math.sqrt((4 / 3) * (deltaRho / rhof) * G * dpm / cd);
    rep = (rhof * vs * dpm) / mu;
  }

  let regime: ParticleSettlingResult["regime"] = "transition";
  if (rep < 1) regime = "stokes";
  else if (rep > 500) regime = "newtonian";

  return { vs, rep, regime };
}

/** Richardson–Zaki exponent n(Rep): ~4.65 (Stokes) → ~2.4 (turbulent cluster settling). */
function richardsonZakiN(rep: number): number {
  const r = Math.min(Math.max(rep, 0.01), 2000);
  if (r < 0.25) return 4.65;
  if (r > 500) return 2.39;
  return 4.65 - 0.9 * Math.log10(r + 0.3);
}

function hinderedVelocity(vs: number, phi: number, n: number): number {
  const ph = Math.min(Math.max(phi, 0), 0.45);
  return vs * Math.pow(1 - ph, n);
}

/** Rough bubble-induced mixing velocity scale from superficial gas velocity (order-of-magnitude for scoping). */
function bubbleInducedVelocityScale(jg: number, hM: number): number {
  if (jg <= 0) return 0;
  return 0.35 * Math.sqrt(jg * G * hM);
}

export function defaultWwtpInputs(): WwtpProcessInputs {
  return {
    enabled: true,
    particleDiameterUm: 80,
    particleDensityKgM3: 1055,
    solidsVolumeFraction: 0.018,
    fluidDensityKgM3: 998.2,
    fluidDynamicViscosityPaS: 0.001002,
    designSuperficialGasMs: 0.012,
  };
}

export function runWwtpChannelCfd(inputs: MiMEPInputs): WwtpChannelCfdResult {
  const w = { ...defaultWwtpInputs(), ...(inputs.wwtp ?? {}) };
  const dp = w.particleDiameterUm * 1e-6;
  const rhop = w.particleDensityKgM3;
  const rhof = w.fluidDensityKgM3;
  const mu = w.fluidDynamicViscosityPaS;
  const phi = w.solidsVolumeFraction;

  const { vs, rep, regime } = terminalSettlingVelocity(dp, rhop, rhof, mu);
  const n = richardsonZakiN(rep);
  const vsH = hinderedVelocity(vs, phi, n);

  const settling: ParticleSettlingResult = {
    terminalVelocityMs: vs,
    hinderedSettlingVelocityMs: vsH,
    particleReynolds: rep,
    regime,
    richardsonZakiExponent: n,
    correlationNotes: [
      "Terminal slip from drag-balance with Schiller–Naumann CD(Rep); dilute limit.",
      `Hindered settling: Us ≈ Ut·(1−φ)^n with n≈${n.toFixed(2)} at Rep≈${rep.toFixed(2)}.`,
      "Use OpenFOAM field data (e.g. drift flux / slip) to replace these correlations for design sign-off.",
    ],
  };

  const W = inputs.widthMm * 0.001;
  const H = inputs.heightMm * 0.001;
  const L = inputs.lengthMm * 0.001;
  const crossA = Math.max(W * H, 1e-9);
  const jg = Math.max(w.designSuperficialGasMs, 1e-6);

  const qVol = jg * crossA;
  const estimatedAirFlowStpM3h = qVol * 3600;

  const maxSpacing = Math.min(0.48, Math.max(0.28, W * 0.85));
  const lateralCount = Math.max(2, Math.ceil(L / maxSpacing) + 1);
  const lateralSpacingM = L / Math.max(lateralCount - 1, 1);

  const uMix = bubbleInducedVelocityScale(jg, H);
  const mixingVelocityRatio = vsH > 1e-9 ? uMix / vsH : 0;

  const qPerLateral = qVol / lateralCount;
  const vAirLateral = 10;
  const vAirHeader = 14;
  const dLateral = 1000 * Math.sqrt((4 * qPerLateral) / (Math.PI * vAirLateral));
  const dHeader = 1000 * Math.sqrt((4 * qVol) / (Math.PI * vAirHeader));

  const aeration: AerationPipingRecommendation = {
    arrangementSummary:
      "Fine-bubble perforated laterals across channel width, fed from a dry-air header along one long wall; diffusers on floor or short stand-offs—align with structural openings from MiMEP geometry.",
    lateralCount,
    lateralSpacingM: Number(lateralSpacingM.toFixed(3)),
    perforatedLateralPitchAcrossWidthM: Number((W / Math.max(Math.floor(W / 0.12), 3)).toFixed(3)),
    headerNominalDiameterMm: Math.round(Math.max(dHeader * 1.15, 40)),
    lateralNominalDiameterMm: Math.round(Math.max(dLateral * 1.2, 25)),
    estimatedAirFlowStpM3h: Number(estimatedAirFlowStpM3h.toFixed(1)),
    superficialGasVelocityMs: jg,
    mixingVelocityRatio: Number(mixingVelocityRatio.toFixed(2)),
    mixingRationale: [
      `Superficial gas jg = ${jg.toFixed(4)} m/s over A = ${crossA.toFixed(3)} m² → Q ≈ ${estimatedAirFlowStpM3h.toFixed(0)} m³/h (in-situ; correct to STP/blower curve).`,
      `Order-of-magnitude mixing scale u′ ~ ${uMix.toFixed(4)} m/s vs hindered settling Us = ${vsH.toFixed(5)} m/s → ratio ≈ ${mixingVelocityRatio.toFixed(2)} (target > ~1.2–2 for suspension; tune with OpenFOAM multiphase fields).`,
      "Orifice spacing and pipe ID are first-pass; pressure drop and uniform jg require a resolved OpenFOAM mesh with diffuser boundary / porous jump.",
    ],
  };

  const openFoam: OpenFoamWwtpNotes = {
    summary:
      "OpenFOAM provides Euler–Euler gas–liquid–solid (or DPM) closures for WWTP aeration channels: resolve mean slip, gas hold-up, and shear-dependent aggregation vs settling.",
    suggestedSolvers: [
      "multiphaseEulerFoam / twoPhaseEulerFoam — continuous gas + liquid + dispersed solids with drag and lift models.",
      "bubbleColumnTutorial-style setups extended to closed channel with top headspace or free-surface BC.",
      "reactingFoam / species transport if O₂ transfer and BOD coupling are required downstream.",
    ],
    caseSetupBullets: [
      "Hex-dominant mesh (SnappyHexMesh) of channel volume; prism layers at walls; ~10–20 cells across bubble penetration depth near floor.",
      "Inlet: patch or cellZone source for sparse air with documented jg; outlet / degassing boundary consistent with channel hydraulics.",
      "Turbulence: k–ω SST or LES for large channels; verify grid independence on gas hold-up and velocity RMS.",
      "Compare modeled slip and solids concentration profiles to hindered-settling and drift-flux closures.",
    ],
    referenceUrl: "https://www.openfoam.com/",
  };

  const openHfdibDem: OpenHfdibDemNotes = {
    summary:
      "OpenHFDIB-DEM couples HFDIB (immersed boundaries for complex diffuser / scraper geometry) with DEM for flocs and aggregates, when Lagrangian or resolved particle shapes matter beyond continuum drift-flux models.",
    applicationBullets: [
      "STL-based diffuser headers, brackets, and guiding walls without body-fitted remesh.",
      "Non-spherical flocs / agglomerates with contact mechanics feeding back onto local shear and collision-controlled growth/breakage.",
      "Adaptive refinement around moving solid–fluid interfaces for DEM particles in suspension.",
      "Use after/beside OpenFOAM continuum runs to justify local dead zones, diffuser shielding, and particle–structure interaction.",
    ],
    referenceUrl: "https://github.com/techMathGroup/openHFDIB-DEM",
  };

  const hydraulicU = Math.max(0.15, Math.sqrt(Math.max(jg, 1e-6) * 2));

  const notes = [
    "This panel is browser-side scoping only: replace correlations with converged OpenFOAM (+ optional OpenHFDIB-DEM) studies for regulatory or detailed design.",
    `Channel ${(inputs.widthMm / 1000).toFixed(2)} × ${(inputs.heightMm / 1000).toFixed(2)} × ${(inputs.lengthMm / 1000).toFixed(2)} m; particle d = ${w.particleDiameterUm} µm, ρp = ${rhop} kg/m³, φ = ${phi}.`,
  ];

  return {
    settling,
    aeration,
    openFoam,
    openHfdibDem,
    channelBulkVelocityMs: Number(hydraulicU.toFixed(4)),
    notes,
  };
}
