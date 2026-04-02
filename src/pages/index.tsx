import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useState } from "react";
import { InputForm } from "@/components/InputForm";
import { QRHandover } from "@/components/QRHandover";
import { downloadPipelinePdf, downloadText, meshToStlAscii } from "@/lib/export";
import { buildParametricGeometry } from "@/lib/geometry";
import { refineMesh } from "@/lib/meshing";
import { optimizeInputs } from "@/lib/optimization";
import { runSimulations } from "@/lib/simulation";
import type { MiMEPInputs, PipelineResult } from "@/types/MiMEP";

const ThreeDPreview = dynamic(() => import("@/components/ThreeDPreview").then((m) => m.ThreeDPreview), {
  ssr: false,
});

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PipelineResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runPipeline = useCallback(async (inputs: MiMEPInputs) => {
    setLoading(true);
    setError(null);
    try {
      const geometry = await buildParametricGeometry(inputs);
      const mesh = await refineMesh(geometry);
      const simulation = await runSimulations(inputs);
      const optimized = optimizeInputs(inputs, simulation);
      setResult({ inputs: optimized.inputs, geometry: { ...geometry, mesh }, simulation, optimized });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Pipeline failed");
    } finally {
      setLoading(false);
    }
  }, []);

  return (
    <main className="page">
      <header className="hero">
        <div className="hero-top">
          <h1>MiMEP</h1>
          <Link href="/manual" className="manual-link">
            User manual
          </Link>
        </div>
        <p className="muted">
          Guided input → mesh preview → FEA scoping → WWTP settling &amp; aeration (correlations; validate in{" "}
          <a href="https://www.openfoam.com/" target="_blank" rel="noopener noreferrer">
            OpenFOAM
          </a>{" "}
          /{" "}
          <a href="https://github.com/techMathGroup/openHFDIB-DEM" target="_blank" rel="noopener noreferrer">
            OpenHFDIB-DEM
          </a>
          ) → STL / PDF.
        </p>
      </header>

      <section className="layout">
        <div className="card stack">
          <h2>Inputs</h2>
          <InputForm onSubmit={runPipeline} loading={loading} />
          {error && <p className="error">{error}</p>}
        </div>

        <div className="card stack">
          <h2>3D preview</h2>
          <ThreeDPreview mesh={result?.geometry.mesh ?? null} />
          {result && (
            <div className="row wrap">
              <button
                type="button"
                onClick={() => downloadText(`${result.inputs.projectName}.stl`, meshToStlAscii(result.geometry.mesh), "model/stl")}
              >
                Download STL
              </button>
              <button type="button" onClick={() => downloadPipelinePdf(result)}>
                Download PDF report
              </button>
            </div>
          )}
        </div>
      </section>

      {result && (
        <section className="card stack results">
          <h2>Results</h2>
          <div className="grid2">
            <div>
              <h3>FEA (stand-in)</h3>
              <ul className="muted small">
                <li>Max stress: {result.simulation.fea.maxStressMpa.toFixed(2)} MPa</li>
                <li>Deflection: {result.simulation.fea.maxDeflectionMm.toFixed(3)} mm</li>
                <li>Status: {result.simulation.fea.passed ? "PASS" : "REVIEW"}</li>
              </ul>
            </div>
            <div>
              <h3>CFD (stand-in)</h3>
              <ul className="muted small">
                <li>Vmax: {result.simulation.cfd.maxVelocityMs} m/s</li>
                <li>Δp: {result.simulation.cfd.pressureDropPa.toFixed(1)} Pa</li>
              </ul>
            </div>
          </div>

          {result.simulation.wwtpChannel && (
            <div className="wwtp-results">
              <h3>WWTP channel — settling &amp; aeration</h3>
              <p className="muted small">
                Browser-side correlations for scoping;{" "}
                <strong>OpenFOAM</strong> should resolve gas–liquid–solids slip, hold-up, and shear;{" "}
                <strong>OpenHFDIB-DEM</strong> for diffuser geometry and floc-scale DEM when continuum models are
                insufficient.
              </p>

              <div className="grid2 wwtp-two-col">
                <div className="wwtp-card">
                  <h4>Particle settling</h4>
                  <ul className="muted small">
                    <li>
                      Terminal slip Ut:{" "}
                      <strong>{(result.simulation.wwtpChannel.settling.terminalVelocityMs * 1000).toFixed(3)} mm/s</strong>
                    </li>
                    <li>
                      Hindered Us (φ):{" "}
                      <strong>{(result.simulation.wwtpChannel.settling.hinderedSettlingVelocityMs * 1000).toFixed(3)} mm/s</strong>
                    </li>
                    <li>Rep: {result.simulation.wwtpChannel.settling.particleReynolds.toFixed(2)} — regime: {result.simulation.wwtpChannel.settling.regime}</li>
                    <li>Richardson–Zaki n ≈ {result.simulation.wwtpChannel.settling.richardsonZakiExponent.toFixed(2)}</li>
                  </ul>
                </div>
                <div className="wwtp-card">
                  <h4>Aeration piping (first pass)</h4>
                  <ul className="muted small">
                    <li>jg: {result.simulation.wwtpChannel.aeration.superficialGasVelocityMs.toFixed(4)} m/s</li>
                    <li>Air load ≈ {result.simulation.wwtpChannel.aeration.estimatedAirFlowStpM3h.toFixed(0)} m³/h (in-situ estimate)</li>
                    <li>
                      Laterals: {result.simulation.wwtpChannel.aeration.lateralCount} @ ~
                      {result.simulation.wwtpChannel.aeration.lateralSpacingM.toFixed(2)} m along channel
                    </li>
                    <li>Header ID ≈ {result.simulation.wwtpChannel.aeration.headerNominalDiameterMm} mm</li>
                    <li>Lateral ID ≈ {result.simulation.wwtpChannel.aeration.lateralNominalDiameterMm} mm</li>
                    <li>
                      Mixing ratio u′/Us:{" "}
                      <strong>{result.simulation.wwtpChannel.aeration.mixingVelocityRatio.toFixed(2)}</strong> (target &gt; ~1.5–2 for suspension)
                    </li>
                  </ul>
                </div>
              </div>

              <p className="small muted">{result.simulation.wwtpChannel.aeration.arrangementSummary}</p>

              <div className="wwtp-backends">
                <div>
                  <h4>
                    <a href={result.simulation.wwtpChannel.openFoam.referenceUrl} target="_blank" rel="noopener noreferrer">
                      OpenFOAM
                    </a>
                  </h4>
                  <p className="small muted">{result.simulation.wwtpChannel.openFoam.summary}</p>
                  <ul className="small muted">
                    {result.simulation.wwtpChannel.openFoam.suggestedSolvers.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4>
                    <a href={result.simulation.wwtpChannel.openHfdibDem.referenceUrl} target="_blank" rel="noopener noreferrer">
                      OpenHFDIB-DEM
                    </a>
                  </h4>
                  <p className="small muted">{result.simulation.wwtpChannel.openHfdibDem.summary}</p>
                  <ul className="small muted">
                    {result.simulation.wwtpChannel.openHfdibDem.applicationBullets.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {result.optimized.changes.length > 0 && (
            <div>
              <h3>Suggested changes</h3>
              <ul className="small">
                {result.optimized.changes.map((c, i) => (
                  <li key={i}>
                    <strong>{String(c.field)}</strong>: {String(c.from)} → {String(c.to)} — {c.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <section className="card">
        <QRHandover />
      </section>
    </main>
  );
}
