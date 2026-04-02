/** WWTP channel: fluid–particle inputs for settling + aeration scoping (validated via OpenFOAM / OpenHFDIB-DEM in production). */
export interface WwtpProcessInputs {
  enabled: boolean;
  /** Sauter-mean or design floc diameter, µm */
  particleDiameterUm: number;
  /** Solids density (floc / biomass aggregate), kg/m³ */
  particleDensityKgM3: number;
  /** In situ solids volume fraction (typ. 0.005–0.05 in aeration) */
  solidsVolumeFraction: number;
  fluidDensityKgM3: number;
  fluidDynamicViscosityPaS: number;
  /** Design superficial gas velocity over channel cross-section, m/s */
  designSuperficialGasMs: number;
}

/** MiMEP guided design inputs (extend per product line). */
export interface MiMEPInputs {
  projectName: string;
  /** Nominal duct / tray width in mm */
  widthMm: number;
  /** Nominal height in mm */
  heightMm: number;
  /** Run length in mm */
  lengthMm: number;
  /** Wall thickness in mm */
  wallThicknessMm: number;
  material: "steel" | "aluminum" | "composite";
  /** Target max deflection ratio span/deflection, e.g. 250 */
  deflectionLimit: number;
  wwtp?: WwtpProcessInputs;
}

export interface MeshBuffers {
  positions: Float32Array;
  indices: Uint32Array | Uint16Array;
  normals?: Float32Array;
}

export interface GeometryBuildResult {
  mesh: MeshBuffers;
  /** Optional OCCT / STEP metadata for downstream IFC */
  shapeHandle?: string;
}

export interface FEAResult {
  maxStressMpa: number;
  maxDeflectionMm: number;
  passed: boolean;
  notes: string[];
}

export interface CFDResult {
  maxVelocityMs: number;
  pressureDropPa: number;
  notes: string[];
}

/** Single-particle terminal velocity → hindered settling (desktop scoping; validate in OpenFOAM). */
export interface ParticleSettlingResult {
  /** Terminal slip velocity, infinite dilution, m/s */
  terminalVelocityMs: number;
  /** After Richardson–Zaki-type hindering */
  hinderedSettlingVelocityMs: number;
  particleReynolds: number;
  regime: "stokes" | "transition" | "newtonian";
  richardsonZakiExponent: number;
  correlationNotes: string[];
}

/** Suggested fine-bubble aeration layout from channel geometry + air loading (detail in OpenFOAM case). */
export interface AerationPipingRecommendation {
  arrangementSummary: string;
  lateralCount: number;
  lateralSpacingM: number;
  perforatedLateralPitchAcrossWidthM: number;
  headerNominalDiameterMm: number;
  lateralNominalDiameterMm: number;
  estimatedAirFlowStpM3h: number;
  superficialGasVelocityMs: number;
  /** Bubble-driven velocity scale / hindered settling velocity (target ≫ 1 for well-mixed suspension) */
  mixingVelocityRatio: number;
  mixingRationale: string[];
}

export interface OpenFoamWwtpNotes {
  summary: string;
  suggestedSolvers: string[];
  caseSetupBullets: string[];
  referenceUrl: string;
}

export interface OpenHfdibDemNotes {
  summary: string;
  applicationBullets: string[];
  referenceUrl: string;
}

/** WWTP channel CFD scope: settling, aeration, and HPC backend justification. */
export interface WwtpChannelCfdResult {
  settling: ParticleSettlingResult;
  aeration: AerationPipingRecommendation;
  openFoam: OpenFoamWwtpNotes;
  openHfdibDem: OpenHfdibDemNotes;
  /** Along-channel velocity scale (friction proxy, not multiphase) */
  channelBulkVelocityMs: number;
  notes: string[];
}

export interface SimulationBundle {
  fea: FEAResult;
  cfd: CFDResult;
  /** Present when `inputs.wwtp.enabled` */
  wwtpChannel?: WwtpChannelCfdResult;
}

export interface OptimizedDesign {
  inputs: MiMEPInputs;
  changes: { field: keyof MiMEPInputs; from: number | string; to: number | string; reason: string }[];
}

export interface PipelineResult {
  inputs: MiMEPInputs;
  geometry: GeometryBuildResult;
  simulation: SimulationBundle;
  optimized: OptimizedDesign;
}
