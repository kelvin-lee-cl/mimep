"use client";

import { useForm } from "react-hook-form";
import type { MiMEPInputs } from "@/types/MiMEP";
import { defaultWwtpInputs } from "@/lib/wwtpCfd";

const defaults: MiMEPInputs = {
  projectName: "Demo run",
  widthMm: 400,
  heightMm: 200,
  lengthMm: 3000,
  wallThicknessMm: 3,
  material: "steel",
  deflectionLimit: 250,
  wwtp: defaultWwtpInputs(),
};

export type InputFormProps = {
  onSubmit: (data: MiMEPInputs) => void;
  loading?: boolean;
};

export function InputForm({ onSubmit, loading }: InputFormProps) {
  const { register, handleSubmit, reset, watch } = useForm<MiMEPInputs>({ defaultValues: defaults });
  const wwtpOn = watch("wwtp.enabled");

  return (
    <form className="stack" onSubmit={handleSubmit(onSubmit)}>
      <label>
        Project name
        <input {...register("projectName", { required: true })} />
      </label>
      <div className="grid2">
        <label>
          Width (mm)
          <input type="number" step="1" {...register("widthMm", { valueAsNumber: true, min: 1 })} />
        </label>
        <label>
          Height (mm)
          <input type="number" step="1" {...register("heightMm", { valueAsNumber: true, min: 1 })} />
        </label>
        <label>
          Length (mm)
          <input type="number" step="1" {...register("lengthMm", { valueAsNumber: true, min: 1 })} />
        </label>
        <label>
          Wall thickness (mm)
          <input type="number" step="0.1" {...register("wallThicknessMm", { valueAsNumber: true, min: 0.1 })} />
        </label>
      </div>
      <label>
        Material
        <select {...register("material")}>
          <option value="steel">Steel</option>
          <option value="aluminum">Aluminum</option>
          <option value="composite">Composite</option>
        </select>
      </label>
      <label>
        Deflection limit (span / n)
        <input type="number" step="1" {...register("deflectionLimit", { valueAsNumber: true, min: 50 })} />
      </label>

      <fieldset className="wwtp-fieldset">
        <legend className="wwtp-legend">WWTP channel — settling &amp; aeration (CFD scoping)</legend>
        <label className="row check-row">
          <input type="checkbox" {...register("wwtp.enabled")} />
          <span>Enable particle settling + aeration piping estimates (OpenFOAM / OpenHFDIB-DEM backend)</span>
        </label>
        {wwtpOn && (
          <div className="grid2 wwtp-grid">
            <label>
              Floc diameter (µm)
              <input type="number" step="1" {...register("wwtp.particleDiameterUm", { valueAsNumber: true, min: 1 })} />
            </label>
            <label>
              Solids density ρp (kg/m³)
              <input type="number" step="1" {...register("wwtp.particleDensityKgM3", { valueAsNumber: true, min: 1000 })} />
            </label>
            <label>
              Solids volume fraction φ (—)
              <input
                type="number"
                step="0.001"
                {...register("wwtp.solidsVolumeFraction", { valueAsNumber: true, min: 0, max: 0.4 })}
              />
            </label>
            <label>
              Fluid density ρf (kg/m³)
              <input type="number" step="0.1" {...register("wwtp.fluidDensityKgM3", { valueAsNumber: true, min: 900 })} />
            </label>
            <label>
              Fluid viscosity μ (Pa·s)
              <input
                type="number"
                step="0.0001"
                {...register("wwtp.fluidDynamicViscosityPaS", { valueAsNumber: true, min: 1e-4 })}
              />
            </label>
            <label>
              Design superficial gas jg (m/s)
              <input
                type="number"
                step="0.001"
                {...register("wwtp.designSuperficialGasMs", { valueAsNumber: true, min: 0.001 })}
              />
            </label>
          </div>
        )}
      </fieldset>

      <div className="row">
        <button type="submit" disabled={loading}>
          {loading ? "Computing…" : "Run pipeline"}
        </button>
        <button type="button" className="ghost" onClick={() => reset(defaults)}>
          Reset
        </button>
      </div>
    </form>
  );
}
