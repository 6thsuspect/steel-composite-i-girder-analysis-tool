# Steel Composite I-Girder Stress Analysis & Shrinkage Calculator

[![Deploy to GitHub Pages](https://github.com/6thsuspect/steel-composite-i-girder-analysis-tool/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/6thsuspect/steel-composite-i-girder-analysis-tool/actions/workflows/deploy-pages.yml)

A professional web-based structural engineering application for calculating and
visualising stresses in steel composite I-girders subjected to bending moments,
axial force and differential shrinkage of the concrete deck slab.

**Developed by Arvind Singh Rawat** — Bridge & Structural Design Engineer
(RCC, PSC, steel structures and composite bridge engineering).

## Live deployment

Published via **GitHub Pages** (built and deployed automatically by the
`Deploy to GitHub Pages` GitHub Actions workflow on every push to `main`):

**https://6thsuspect.github.io/steel-composite-i-girder-analysis-tool/**

The site is fully static — the Rust/WASM engine is compiled in CI and runs
entirely in your browser; no server is involved in any calculation.

## Highlights

- **Rust calculation engine compiled to WebAssembly** — all structural
  calculations run in the browser; no backend server is required.
- **Interactive SVG sectional diagram** — zoom (pointer-centred), pan, fit,
  reset, fullscreen, click-to-probe any point, hover stress tooltips.
- **Differential shrinkage analysis** with explicit equilibrium and strain
  compatibility on the transformed section.
- **Calculation report** with equations, substituted values and units;
  export to **PDF**, **Excel** or **Print**.
- Light/dark themes, resizable/collapsible panels, real-time validation.

## Project files (JSON)

Use **Export JSON / Import JSON** in the header (or Settings → Project File)
to save and reload the complete project — all inputs, display settings,
active tab and panel layout — as a single portable `.json` file. Import
validates the file and merges it over defaults, keeping Ec and the modular
ratio coherent.

## Tabs

1. **Composite Girder Stress Analysis** — geometry, materials, loads;
   interactive section diagram; fibre stresses; stress-distribution chart;
   vertical stress slider; numerical result window.
2. **Concrete Shrinkage Analysis** — dedicated shrinkage module with
   microstrain/decimal strain input and degree of restraint; equivalent
   force/moment derivation; axial/bending/combined components per fibre.
3. **Section Properties** — steel-only vs transformed composite properties.
4. **Calculation Report** — full engineering report with PDF/Excel/print.
5. **Settings** — theme, colour scale, figure defaults, conventions.

## Calculation method

Elastic transformed-section analysis.

- Modular ratio `n = Es / Ec`; concrete area and inertia divided by `n`;
  concrete stress `σc = σ_transformed / n`.
- Bending stress `σ = M·(ȳNA − y) / I` (steel) and `/ (n·I)` (concrete),
  with sagging moment positive (top in compression).
- **Shrinkage:** full composite action from a stress-free reference state.
  `P = Ec·εcs·Ac`, `M = P·(yc,tr − ȳNA)`, `εcs = shrinkage(microstrain)×10⁻⁶×r`
  where `r` is the degree of restraint. Steel shrinkage stress =
  `−P/Atr − M(y−ȳNA)/Itr`; concrete stress from strain compatibility
  `σc = (σs + Es·εcs)/n`. Equilibrium (`ΣF = 0`, `ΣM = 0`) and interface
  compatibility are explicitly satisfied — verified by tests on every build.
  Creep is not modelled explicitly; linear-elastic materials throughout.
- **Sign convention:** tension `+`, compression `−`, sagging moment `+`,
  axial tension `+`. Coordinates: `x = 0` at the web centreline,
  `y = 0` at the bottom of the bottom flange, `y` upward.
- Internal units: mm, N, MPa. Loads entered in kN / kN·m; stresses in MPa.

Concrete grades M20–M50 use IS 456 `Ec = 5000·√fck` MPa; `Ec` and `n` can be
edited manually (custom grade).

## Tech stack

| Component | Technology |
|---|---|
| Calculation engine | Rust → WebAssembly (zero-dependency, custom JSON ABI) |
| Frontend | TypeScript, React 18, Vite 6 |
| Styling | Tailwind CSS 3 (light/dark) |
| Diagrams | SVG (section, stress distribution) + Recharts |
| State | Zustand |
| Export | jsPDF, SheetJS (xlsx) |
| Tests | Rust unit tests + Vitest (engine hand-checks + UI smoke tests) |

## Project structure

```
engine/            Rust WASM calculation engine
  src/lib.rs       WASM ABI (alloc / analyze / result_ptr ...)
  src/model.rs     input model, modular ratio, grade moduli
  src/validation.rs
  src/steel_section.rs, concrete_section.rs, composite_section.rs
  src/section_properties.rs, bending_stress.rs
  src/shrinkage_analysis.rs, stress_distribution.rs
  tests/verification.rs   independent hand-calculation checks
src/
  engine/wasm.ts   WASM loader
  store/useStore.ts  Zustand store
  components/      InputPanel, CompositeDiagram, ResultPanel,
                   ShrinkageAnalysis, SectionPropertiesTab,
                   CalculationReport, Settings, ...
  tests/           Vitest suites
public/engine.wasm built artifact (npm run build:wasm)
scripts/build-wasm.mjs
```

## Getting started

Prerequisites: Node.js 18+ and a Rust toolchain with the
`wasm32-unknown-unknown` target (only needed to rebuild the engine).

```bash
npm install
npm run build:wasm     # compile Rust → public/engine.wasm
npm run dev            # dev server on http://localhost:5173
npm test               # Vitest (engine + UI)
npm run test:rust      # Rust unit tests
npm run build          # production build (dist/)
```

A prebuilt `public/engine.wasm` is committed, so the app runs without Rust;
rebuild it with `npm run build:wasm` after changing the engine.

## Verification

The engine is checked against independent hand calculations:

- Default hand-check case (`n = 10`, no haunch, `Beff = 2000`, `Tc = 150`,
  `M = 1000 kN·m`, `εcs = 300 µε`): `As = 25,500 mm²`, `ȳNA = 832.5 mm`,
  shrinkage `P = 1800 kN`, `M = 517.5 kN·m` — all reproduced to machine
  precision by both the Rust tests and the Vitest suite.

## Licence

MIT
