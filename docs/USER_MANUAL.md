# MiMEP — User manual

This guide explains how to run the MiMEP web app locally, enter design parameters, read results, download outputs, and use the QR handover area.

---

## 1. What this app does

MiMEP is a **browser-based scaffold** for a design pipeline:

1. You enter geometry and material-related inputs.
2. The app builds a **3D mesh** (currently a simple parametric box; intended to be replaced with OpenCascade.js or similar).
3. It runs **stand-in** structural and fluid checks (placeholders for real FEA/CFD).
4. It may suggest **rule-based** parameter changes if the structural check fails.
5. You can **preview** the mesh, **download STL**, and **download a PDF technical summary**.

All of this runs **in your browser** by default (no server required for the demo pipeline). Heavy solvers can be added later via WebAssembly or optional cloud workers.

---

## 2. Getting started

### 2.1 Prerequisites

- **Node.js** 18 or newer (LTS recommended)
- **npm** (comes with Node)

### 2.2 Install and run

1. Open a terminal in the project folder (`MiMEP`).
2. Install dependencies (first time only):

   ```bash
   npm install
   ```

3. Start the development server:

   ```bash
   npm run dev
   ```

4. Open **http://localhost:3000** in your browser.

### 2.3 Production build (optional)

```bash
npm run build
npm start
```

Then open **http://localhost:3000** again.

---

## 3. Main screen overview

| Area | Purpose |
|------|--------|
| **Inputs** | Form for project name, section size, length, wall thickness, material, and deflection limit. |
| **3D preview** | Rotating Three.js view of the generated mesh (after you run the pipeline). |
| **Results** | Appears after a successful run: FEA and CFD summary numbers, plus any suggested changes. |
| **QR handover** | Generates a QR code linking to a URL under `public/manuals` (for install/O&M PDFs). |

---

## 4. Inputs (form fields)

Fill in the fields and click **Run pipeline**.

| Field | Meaning |
|-------|--------|
| **Project name** | Used in the default STL filename and PDF title. Required. |
| **Width (mm)** | Nominal cross-section width. |
| **Height (mm)** | Nominal cross-section height. |
| **Length (mm)** | Run length along the member. |
| **Wall thickness (mm)** | Reserved for future detailed geometry; included in the data model. |
| **Material** | Steel, aluminum, or composite — affects the simple structural estimate. |
| **Deflection limit (span / n)** | Target slenderness-style limit (e.g. **250** means deflection should be less than span/250). Used by the pass/fail check. |

**Reset** restores the built-in demo defaults.

While the pipeline runs, **Run pipeline** shows **Computing…** and is disabled.

---

## 5. After you run the pipeline

### 5.1 3D preview

- The preview shows the **tessellated mesh** from the current geometry builder.
- The model rotates slowly so you can see it from different angles.

### 5.2 Downloads

These buttons appear **only after** a successful run:

- **Download STL** — Saves an ASCII STL file named `{Project name}.stl`. You can open it in CAD or mesh tools.
- **Download PDF report** — Saves a short technical summary (inputs, stand-in FEA/CFD numbers, optimization suggestions).

### 5.3 Results panel

- **FEA (stand-in)** — Max stress, deflection, and **PASS** or **REVIEW**. These come from a **simplified beam-style estimate**, not a full finite-element model.
- **CFD (stand-in)** — Placeholder velocity and pressure-drop style numbers for documentation flow.
- **Suggested changes** — If the structural check fails (or other rules fire), the app lists automatic suggestions (e.g. increase height or change material). The mesh and results shown use the **optimized** inputs when suggestions were applied.

---

## 6. QR handover

- The **QR code** encodes a full URL: your site origin plus a path under **`public/manuals`** (default example: `/manuals/sample-install.pdf`).
- Put real PDFs in **`public/manuals/`** on your machine, then adjust the path in the component or props if you add them later.
- **Mock scanner input** lets you paste a URL or path and open it as a link — useful for testing without a physical scanner.

If the linked file does not exist, the browser will show a 404 until you add the PDF.

---

## 7. Important limitations (current version)

- **Geometry** is a **box mesh**, not a full MiMEP parametric model.
- **FEA and CFD** are **not** real solvers yet; do not use outputs for code compliance without replacing `simulation.ts` with validated analysis.
- **IFC / glTF** exporters are not wired in the UI yet; STL and PDF are the main exports.

---

## 8. Where to extend the app (for developers)

| File / folder | Typical next step |
|---------------|-------------------|
| `src/lib/geometry.ts` | OpenCascade.js or Replicad B-Rep and meshing |
| `src/lib/meshing.ts` | Gmsh.js or finer OCCT mesh |
| `src/lib/simulation.ts` | FEAScript, WASM FEA, or API to a cloud solver |
| `src/lib/export.ts` | glTF, IFC, richer PDF layouts |
| `public/manuals/` | Install and O&M PDFs for QR links |

---

## 9. Troubleshooting

| Issue | What to try |
|-------|-------------|
| Blank 3D area | Run the pipeline once; check the browser console for WebGL errors. |
| Pipeline error message | Note the red text under the form; ensure numbers are positive where required. |
| QR link 404 | Add the PDF to `public/manuals/` or change the path to match your file name. |
| Port already in use | Run `npx next dev -p 3001` or stop the other process using port 3000. |

---

## 10. In-app copy of this manual

Open **http://localhost:3000/manual** while the app is running for the same guide inside the browser (linked from the home page).
