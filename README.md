# 🎵 JMLC Horn Calculator - Acoustic Horn Calculator

An interactive web application for designing and visualizing exponential and hyperbolic acoustic horn profiles.

**Based on J.M. Le Cléac'h's corrected calculator (2007)**

## What's New

- The reference calculation now follows the corrected 2007 spreadsheet. Its native driver angle replaces the former custom throat half-angle; review existing parameter sets.
- An optional physical compression-driver exit adjustment adds sourced presets and a custom angle, with automatic geometric compensation. It is not acoustic optimization.
- An experimental controlled transition is available for noncircular shapes; it does not guarantee a globally C2 surface or improved acoustic performance.
- STEP bore validation, exports, and documentation have been updated for the new geometry.

## ✨ Features

### 🎛️ Configurator
- Adjust acoustic parameters using numeric fields
- Parameters:
  - Length units: millimeters or inches
  - Speed of sound (320–360 m/s)
  - Cutoff frequency (20–20,000 Hz)
  - Round throat: diameter; rectangular throat: width and height (0.01–500 mm)
  - Horn type: Hypex | Exponential | Hyperbolic
  - Native 2007 driver angle: 0° to 40°, default 2°; controls the initial wavefront, not the wall tangent or T
  - Optional mounting flange: outer diameter for a round throat, outer width and height for a rectangular throat, and thickness
  - Mouth shape: round, square, rectangular, or Iwata-inspired, selected using icons
  - Rectangle: independent horizontal and vertical expansions (25–300%)
  - Iwata: height-to-width ratio (20–200%, 60% by default)
  - Displayed 2D section and exported section: independently adjustable angles from 0° to 90°
  - Fold angle (45° to 360°, measured from the 2007 zero-angle reference, or from the flange-horn junction)
  - Optional rolled-edge closure
  - Reference length calculated automatically from frequency to determine the calculation step

### 📊 Multi-Tab Viewer
On large screens, the viewer has a wider column and remains visible while the configurator is scrolled. Calculated parameters are hidden by default: click the small arrow next to the heading to display them. Its contents can be scrolled independently. On mobile devices, the two panels remain stacked.

The “Help: how to use the generator” button opens a four-step guide. Arrows point to the relevant controls; the guide can be closed at any time.

1. **Graph**: Y and wavefront area versus Z
2. **2D profile view and creation**: Symmetrical profile with X and Y dimensions, the throat size at the driver connection (for a rectangular throat, the size in the displayed section), outer wall outline in orange, and XY section and CSV exports. When a flange is enabled, its rear, driver-side view shows the throat and holes. The outline represents a section through the 3D mesh, is approximate, and does not guarantee STEP validity; the dimensions and section exports remain those of the original profile.
3. **3D object view and creation**: Horn rotatable with the mouse or keyboard, with mouse-wheel zoom and adjustable outer wall thickness (0 by default)
4. **Data**: Complete table with search for calculated points
5. **Directivity**: Idealized horizontal, vertical, and 45° diagonal maps from the cutoff frequency to 20 kHz, normalized to 0 dB on axis.

### 💾 Multiple Export Formats
- **Text (.txt)**: Readable format with all details
- **CSV (.csv)**: For spreadsheet processing
- **DXF (.dxf)**: For CNC lathes/CAD
- **SVG (.svg)**: Vector drawing
- **STEP (.step)**: 3D solid with outer wall and fused flange, using the button in the 3D view after entering a positive thickness
- **Print**: Generate a PDF report

### 🎵 Background Music
- Under the language button, a looping play/pause control plays *Emerge and Unfold*, ideal music for simulating horns. Playback only starts when the button is pressed.
- A volume slider adjusts playback from 0% (silent) to 100%, without starting playback.

## 🚀 Quick Start

### Support the Project

The bilingual **Buy me a tea · PayPal** button in the header opens the owner's PayPal.Me link in a new tab. Contributions are optional and have no preset amount or subscription. CAD is suggested; the amount and currency are selected on PayPal. The application does not collect payment details or load a payment SDK. Styles and translations use versioned URLs so this control updates correctly after publication.

Run `node --test tests\donation.test.cjs` to check the destination, isolated new tab, and French/English language switching.

### Windows Executable

Run `dist\JMLC-Calculator.exe`: it opens the application in the default browser without installing development tools or requiring an Internet connection. A modern browser and Windows with .NET Framework 4 are required. The executable extracts its files to a temporary folder on each launch; they must remain available while the application is in use and can later be removed using Windows temporary-file cleanup.

The executable is unsigned: Windows or the browser may display a security warning. Some email services block `.exe` files, even inside a ZIP archive.

To rebuild the executable after changing the sources, run `powershell -ExecutionPolicy Bypass -File windows\build.ps1` on Windows with the .NET Framework 4 compiler installed. Chart.js 3.9.1 is included locally under the MIT license in `js\vendor`.

STEP export uses Replicad 1.2.1 (MIT) and its OpenCascade 1.2.1 engine (LGPL-2.1), included locally and loaded only on the first export. The engine and encoded WASM binary total approximately 31 MB. No profile is sent to a remote service. Licenses and source references are included in `js\vendor\cad.NOTICES.txt`. To regenerate these files with Node/npm, run `npm install`, then `npm run vendor:cad`. The loader is adapted as a classic script with asynchronous WASM instantiation so it also works from `file://`.

### Installation
1. Clone or download the repository
2. Open `index.html` in your browser (Chrome, Firefox, Edge, Safari)
3. No external dependencies or server required!

### Usage
1. Choose Français or English, then adjust the parameters: the profile is recalculated automatically
2. Explore the viewer tabs (the 2D profile is displayed by default)
3. Export the data in your preferred format

At high frequencies, a smaller throat may be necessary: some parameter combinations do not allow the profile to be calculated. The automatic length estimate is an extrapolation from the spreadsheet and has not been validated over the entire range.
The initial and reset values are 340 Hz and a 50.8 mm (2 inch) throat.
A warning appears when the diameter exceeds the mathematical limit for calculating the initial angle. The absence of a warning does not guarantee the acoustic validity of the profile.

The calculation extends the profile beyond the reference length if necessary, until the chosen angle is reached for the first time. The last point is interpolated. The step size is adapted and the calculation is limited to 50,000 segments; an error is displayed if the angle cannot be reached. The profile and fold must still be validated before manufacturing.

The “Close the fold with a roll” option closes the rounded end onto the point half a turn before the end. A Bézier curve is tangent to both profile segments; its size is calculated automatically and adjusted if necessary to avoid intersections. If the half-turn does not exist or none of the attempted connections avoids the profile and axis, a warning is displayed and the profile remains open. The roll is a theoretical geometric construction, discretized into 256 segments rather than an exact circle; it does not constitute machining validation. Closure is disabled for a rectangular throat: the two connections do not yet form a common closed surface.

The roll's XY coordinates follow the profile in text and CSV exports. The CSV's Z, S, h, and angle columns are empty for these points because they do not correspond to the acoustic law. The 3D view, overall dimensions, and DXF/SVG exports also include the roll.

The number of exported points can be adjusted with a slider or numeric field, between 20 and the maximum available (or the maximum if fewer than 20 are available), for one half of the profile, including the roll. By default, all points are exported. For a reduced number, points are selected according to the shape to limit simplification while preserving the endpoints and roll junctions. This setting applies to text, CSV, DXF, SVG, and report exports; the view and calculation are unchanged. DXF/SVG exports also include the symmetrical profile. A warning indicates intersections detected in the simplified profile; when using few points, always check the drawing before manufacturing.

Strong horizontal/vertical compression can make a noncircular profile intersect itself, especially with a large fold angle. Such configurations are rejected before displaying results or enabling exports, and checked again when preparing STEP. Validation samples every selectable 0–90° section, additional 7.5° sections and rectangular-throat corner directions, including the roll when present. The limit depends on the complete horn geometry, not a universal minimum expansion percentage: reduce compression or the fold angle. These sampled center-surface checks do not certify the continuous 3D surface, outer-wall thickness or manufacturability.

For noncircular horns with wall thickness, the preview also checks the outer mesh in sections 7.5° apart. If a sampled wall section crosses itself, a warning appears and STEP export is disabled; the profile and 2D section exports remain available. Mesh faces involved in detected crossings are highlighted in red in the 3D view, with a translucent overlay visible even through the horn. Highlights are cleared when the geometry is rebuilt or cleared. Reduce the thickness, compression, or fold. These markers identify sampled conflicts, not every possible defect; this sampled check does not guarantee that the complete wall is intersection-free or suitable for manufacturing.

The unit selector converts lengths, areas, and text/CSV exports; calculations remain internally in millimeters. The speed of sound remains expressed in m/s. The 3D view's wall thickness adds an outer surface along the mesh normals and closes the edges at the throat and mouth. The calculated inner profile, 2D dimensions, directivity, and exports remain unchanged. The flange retains its dimensions. This representation is approximate at corners and folds; it does not detect material intersections or validate flange connections or manufacturing.

The optional flange contains the beginning of the profile: the entered throat dimensions apply to its driver-side face, and the horn continues from the end of its thickness without overlap. The junction is at X = 0 and the flange is on the left. The JMLC curve and its angle remain continuous at the junction; the requested fold angle is measured from this junction. The overall length includes the flange; depending on geometry and fold, the mouth dimensions may vary slightly. Its outer contour must surround the profile throughout its thickness. The geometric throat lies in a plane, with or without a flange; this does not imply a plane acoustic wavefront. Section exports and reports retain the complete inner profile, including the portion passing through the flange, but not its outer contour. The geometry between the axes remains approximate, especially in directional mode; areas, angles, dimensions, and mounting must be checked before manufacturing.

STEP is an exception to section exports: it contains the complete wall volume and, if enabled, the flange, fused into a single verified CAD solid. The flange's own diameter and thickness remain unchanged. The button is enabled when a valid profile and a strictly positive wall thickness are available. STEP is always in millimeters and uses the geometry at the start of export, regardless of the section and number of points selected for XY exports. It uses the 3D view's discretization: round profiles are constructed by revolution, other shapes are faceted. Intersecting or unclosed geometry, or geometry producing multiple solids, is rejected with an explicit message. In Onshape or other CAD software, importing the STEP produces a base part, not the calculator's parametric history. These checks do not constitute acoustic or manufacturing validation. The optional STEP test in `test.html` checks volumes, reimport, and preservation of the inner passage.

For each drilled hole, STEP checks the material before cutting and verifies that the complete bore is empty afterward. The difference between the before/after whole-solid volumes uses a relative tolerance of 1e-6 at the whole-solid scale, rather than at the much smaller hole-volume scale.

If the hole pattern is incompatible with the throat or flange, the viewer warns that the flange is previewed without holes. STEP export is disabled until the pattern is corrected; section exports remain available because they exclude the flange.

For a round flange, optional mounting holes are available for B&C DE250 drivers (2 M6 holes on a 76 mm circle or 3 M6 holes on a 57 mm circle), JBL 2446 / EV DH1A (4 1/4-20 holes on a 101.6 mm circle), and EV N/DYM-1MT (4 1/4-20 holes on an 88.9 mm circle). Sources are the [B&C DE250](https://bcspeakers.com/en/products/hf-driver/1-0/8/de250.pdf), [JBL 2446](https://www.soundservice.gr/jblfiles/woofer-drivers-components/jbl_2446.pdf), [EV DH1A](https://products.electrovoice.com/binary/DH1A%20Engineering%20Data%20Sheet.pdf), and [EV N/DYM-1MT](https://products.electrovoice.com/binary/NDYM-1MT%20Engineering%20Data%20Sheet.pdf) datasheets. These dimensions do not guarantee compatibility with every driver of the same diameter: compare them with its datasheet or measure them. The holes are smooth through-holes, without threads; their default diameters (6.6 mm for M6, 7 mm for 1/4″) can be changed to suit the screws and printing process. The 0–90° rotation applies to holes in round flanges, not their outline. They appear in the 3D view and STEP; the 2D view shows their projection as blue dashed lines, even if the section plane does not pass through the holes. 2D section exports do not contain the flange. A hole extending past the edge or touching the maximum throat envelope is rejected; this conservative check may reject some possible placements on non-round throats. Also check the remaining material thickness and driver support before manufacturing.

For a round flange, “Custom” defines the bolt-circle diameter, 1 to 100 evenly spaced holes, and their diameter. For a rectangular or square flange, choose 2 or 4 holes “On the axes” or “In the corners”. On the axes, four holes are placed left/right at ±X and top/bottom at ±Y; with two holes, choose the horizontal or vertical pair. In the corners, four holes are placed at coordinates (±X, ±Y); with two holes, choose one of the two diagonals. Offsets are measured from the center, not from the edges. The diameter is shared; there is no rotation. Offsets and diameter follow the selected unit. The horizontal and vertical throat envelope over the full flange thickness is used to reject holes that touch it; overlaps and contact with edges are also rejected.

For a round horn with a roll, wall overlaps are fused in the section before revolution. If material covers the sampled inner profile, export is rejected and the detected portions are indicated by red dashed lines in the 2D and 3D views; they disappear when parameters change. This check uses the mesh and numerical tolerances: it does not guarantee the analytical geometry or manufacturability. Non-round shapes do not use this fusion or detection.

Faceted shapes retain their edges during fusion: automatic cleanup of coplanar faces can invalidate some flange connections. These STEP files can be large (over 100 MB) and slow to import or edit; they are not smooth parametric surfaces.

After generation, click “Download prepared STEP”. The explicit link avoids relying on an automatic download after a long CAD operation. Changing the parameters or thickness invalidates the prepared file; if generation is in progress, its result is discarded with a warning. Regenerate it before downloading. The STEP interface tests in `tests/step-export.test.cjs` run with `node --test`, without loading the CAD engine.

For a rectangular throat of width W and height H, two distinct reference profiles use the common planar throat area `W × H`, respective half-dimensions `W/2` and `H/2`, and factors `F_H = 4H/W` and `F_V = 4W/H`. The 2007 recurrence is adapted by replacing `2πr` with `2Fr` and scaling the initial cap area by F. This is a homothetic per-direction construction, not the exact surface area of a rectangular acoustic wavefront. The same driver angle and unchanged T apply to both axes. The profiles are progressively connected according to their fold progression; their corresponding Z distances may differ. Synchronization uses the cumulative maximum angle with a small distance term (0.0001 rad) to avoid repeated points. The axes and interpolated geometry are a theoretical extension, **not a validated 3D acoustic simulation**.

For a rectangular throat and mouth, the “Transition model” selector defaults to **experimental directional profiles**; the previous interpolation of the two axes remains available. Directional profiles apply the same reference law to planes spaced 5° apart, as well as the plane passing through the throat corner; other directions are interpolated. Both connection models anchor the first segment of each reference profile to preserve its native throat tangent, then connect the remaining fold progression. Expansions remain geometric transformations. The directional reference is an assumption derived from the spreadsheet, not a 3D solution it provides: better numerical agreement with it does not demonstrate acoustic validity or the absence of intersections. The historical comparison chart `export\validation-rotation-jmlc.html` predates the 2007 migration and is not a validation of the current engine.

For a round throat, the reference is the circular JMLC calculation. The square mouth is now progressively connected to this round throat; unlike the old square mode, the throat area is therefore circular. Rectangle percentages independently multiply the half-dimensions of the reference profiles at their equivalent section. Its height-to-width ratio field adjusts vertical expansion while keeping the horizontal expansion unchanged; a ratio requiring vertical expansion outside 25–300% is rejected. For Iwata, the contour gradually evolves toward a rounded superellipse with an axial offset of the sides. This is a parametric construction inspired by images, **not a reproduction or an authentic Iwata formula**.

#### Optional controlled transition

“Noncircular construction” offers **Controlled C2 transition (experimental)** whenever the throat or mouth is noncircular. The current model remains the default and is retained for comparison. The controlled variant uses the circular reference, or the paired reference axes for a rectangular throat; it does not use the experimental directional interpolation.

The deformation parameter is `q(t) = 10t³ − 15t⁴ + 6t⁵`, where t is the normalized reference radius (geometric mean of the two radii for a rectangular throat). At the widest reference section, q reaches 1 and remains there along the rollback: the contour no longer morphs back toward the throat shape. First and second derivatives of q vanish at both transition endpoints. This describes the deformation law, **not a guarantee that the whole meshed surface is C2**, especially at rectangular corners.

Projected area and height/width ratio interpolate logarithmically between throat-shape and target-shape factors applied to each reference section. The initial area factor is π for a round throat and 4 for a rectangular throat; the final factor is π for round/Iwata-inspired mouths, 4 for square mouths, and `4 × horizontal expansion × vertical expansion` for rectangular mouths (expansions as fractions). Half-dimensions are normalized by the interpolated contour's area coefficient. Throat dimensions and equivalent-aperture dimensions match the existing two-axis/geometric construction. The Iwata-inspired axial sweep is removed; rectangular-throat reference axes may still have different X coordinates. Subsequent reference radii continue evolving, so neither physical section area nor every dimension is frozen on the rollback.

This variant controls geometric assumptions; it is **not an acoustically optimized horn, a true Iwata model, or a 3D wavefront solution**. It does not guarantee less peak curvature, constant directivity, or better air coupling. The quintic law can concentrate deformation in the middle of the transition. Intersections remain possible and must be checked. It currently keeps the rollback open: roll closure is disabled explicitly; switch back to the current round-throat model to use it. 2D sections, 3D meshes, text/report exports and STEP all use the selected variant; S, h and angle remain reference metadata. Ideal directivity plots can remain identical because the equivalent-aperture dimensions are retained; they cannot rank the acoustic performance of the variants.

The Iwata ratio is height divided by width at the equivalent section before the roll. For a round throat, this is defined by the maximum radius of the reference profile; for a rectangular throat, it is the section where the product of the half-dimensions of the two connected profiles is greatest. Changing the ratio preserves the area **projected perpendicular to the axis**, equal respectively to πr² or π·half-width·half-height of the reference profiles at that section. The curved edge is not planar: this projected area does not necessarily represent the physical opening. The 3D view is meshed and remains approximate; none of these shapes is validated for manufacturing.

The 2D viewer and export area each have an independent slider to select their section from 0° (horizontal) to 90° (vertical), in 1° steps. The viewer retains horizontal, vertical, and 45° diagonal shortcuts. The displayed section determines the 2D profile and its dimensions; the export section determines the XY coordinates and dimensions in exported files and reports. For a round throat and mouth, the sections are identical by symmetry. Section exports do not contain the complete 3D surface; only STEP exports the entire solid. Z, S, h, and angle are reference calculation values, interpolated according to the selected model: they do not describe the actual wavefronts of the transformed surface. Text exports identify them as such, and CSV uses `reference` column names. The three principal sections, the custom displayed section, and the exported section are checked for intersections; these checks do not guarantee the absence of defects elsewhere on the surface.

The directivity maps assume a uniformly excited planar aperture in an infinite baffle, in the far field: a circular aperture for a round mouth and an ideal rectangular aperture for other shapes. The dimensions used are those of the equivalent section described above. This model does not account for rounded corners or curved edges and does not necessarily represent the physical mouth. The horizontal and vertical planes may differ; the diagonal plane is a section at 45° between them. The maps show levels relative to the axis between −90° and +90°, with 15° graduations; values below −40 dB are visually clipped. Frequency is logarithmic, increasing from the cutoff frequency on the left to 20 kHz on the right. The model simulates neither the room, reflections, nor the actual acoustic geometry; it does not predict absolute gain or actual acoustic reinforcement.

The Directivity section also includes horizontal and vertical semicircular polar plots using the same ideal-aperture model. Each overlays eight logarithmically spaced frequencies from cutoff to 20 kHz, or one curve when cutoff is already 20 kHz. Forward (0°) is at the top, with −90° on the left and +90° on the right; the radial scale runs from −24 dB at the center to 0 dB at the edge, with lower levels visually clipped. The small horn illustration uses the corresponding section of the designed geometry, including the roll when present. It fits within 150 × 88 canvas pixels entirely below the semicircle, with uniform scaling to preserve proportions and a compact layout above the legend. It is illustrative and does not turn the aperture estimate into an acoustic simulation of that profile.

The driver angle is the native 2007 spreadsheet input (full angle, halved in its spherical-cap formula), default 2°. The UI restricts it to 0–40°. At 0°, the initial wavefront is plane; no infinite radius is evaluated. Changing this input does not force the initial wall tangent and does not change T. The calculated first-segment tangent is reported separately. This intentionally replaces the historical custom half-angle control: old parameter sets must be reviewed, not reused with the former angle interpretation.
Coordinates in the table, report, and text/CSV exports use nine decimal places when the driver angle is specified or a roll is present, preserving small segments, including in inches.

#### Physical compression-driver exit

A separate **Physical compression driver exit** selector offers 30 sourced driver entries and manual input. It defaults to **No compensation**, leaving the native calculation unchanged. A side-view SVG distinguishes wall-to-axis half-angle θ from full included angle 2θ. This is not the native 2007 wavefront-angle input.

The catalog uses numeric facts from the publicly indexed excerpts of the [AVSForum discussion](https://www.avsforum.com/threads/compression-driver-exit-seos-horn-flare-angle-question.3318474/), supplemented by the [FaitalPro HF10AK](https://faitalpro.com/en/products/HF_Drivers/product_details/index.php?id=502010110), [HF108R](https://faitalpro.com/en/products/HF_Drivers/product_details/index.php?id=502010175), and [Radian 850PB manufacturer sheet](https://www.toutlehautparleur.com/media/catalog/product/datasheet/radian/850PB.pdf). The complete AVSForum page was not accessible during implementation; forum facts are not manufacturer verification. Angle provenance is retained in metadata and reports; the UI simply warns that values may be incorrect and must be checked against manufacturer specifications. In particular, FaitalPro's 21°/31° convention remains unspecified; it is **not automatically divided by two**. Unknown conventions must be selected explicitly before calculation. The forum's `10+°` and inconsistent `12°60′` entries have no automatic numeric value. Published values and manual overrides remain distinguishable.

Selecting a catalog model also fills its default round-throat diameter, converted to the current length unit (HF10AK: 25.4 mm / 1 inch). All 30 entries have diameter defaults. Later edits, unit/language changes, **Custom**, and **No compensation** do not reapply the default. Throat shape, rectangular throat dimensions and crossover settings are not changed. Metric specifications take precedence over rounded inch labels: for example, [B&C DE920TN](https://old.bcspeakers.com/en/products/hf-driver/archive/de920tn) specifies 36 mm, [BMS 4555](https://bmsspeakers.com/product/1-5-high-frequency-compression-driver/) 38 mm, and the [JBL 2450 sheet](https://adn.harmanpro.com/product_documents/documents/7606_1574031416/2450_original.pdf) 49 mm. Other diameter references include [Beyma SMC-65Nd](https://www.beyma.com/en/products/c/compression-driver/1SMC65ND8R/driver-smc-65nd-8-oh/), [Celestion CDX1-1745](https://celestion.com/product/CDX1-1745/) and [Radian 950](https://radianaudio.com/products/950pb-4-dia-2-exit-compression-driver). These are editable defaults, not dimensional inspection of a specific driver.

Enabling this feature compensates the beginning of the horn itself, starting at the driver plane, including inside the flange when present. It preserves the throat diameter and imposes entry slope tan(θ), with zero entry curvature. Half-angle is restricted to 0–85°. **There is no axial-length input, no hidden fixed-length neck and no added adapter part.** A monotone parametric quintic Bézier replaces the initial reference region and rejoins an unchanged native JMLC point, matching its outgoing segment slope and a local finite-difference estimate of d²y/dx².

The join is selected automatically by a numerical search minimizing the integrated squared change in d²y/dx² relative to the reference profile. Bézier handles are limited by the available axial/radial space to prevent narrowing. The search uses a coarse native-point grid followed by local refinement, and 64 cosine-spaced quadrature intervals per candidate; the output uses 128 cosine-spaced segments. These are numerical resolutions, not physical length settings. The compensated region can be substantial when the requested angle differs greatly from the reference. If no admissible compensation exists, calculation fails explicitly; there is no silent return to the native profile. This is a geometric fitting criterion, **not acoustic optimization**, and it does not guarantee a globally optimal fit or analytical C2 continuity of the discretized manufacturing geometry.

Each downstream JMLC reference profile retains **both its X coordinates and radii**, without translation; T and the native initial-wavefront input are unchanged. Section pairings can change for rectangular throats. Both axes receive the same wall half-angle; a diagonal rectangular section does not generally have that same tangent. Directional reference profiles receive the same automatic compensation, and their compensation boundaries are synchronized during pairing. Text/CSV/report exports identify reference metadata and compensation. Export simplification retains the boundary and its neighboring samples; the 3D mesh adds dedicated prefix sampling and boundary neighbors to avoid destabilizing wall normals. The obsolete `driverExit.length` field, if present in older inputs, is ignored and not retained in normalized settings.

Known limitation: STEP export of a compensated rectangular throat with a drilled flange can fail its CAD checks. Such exports are rejected; a successful preview does not validate the STEP solid.

Z, S, h and the fold angle remain **unadapted 2007 reference quantities**, interpolated through the compensated region; they do not represent its actual acoustic wavefront or path length. With a flange, the fold setting retains its pre-compensation reference and is no longer a measurement from the modified physical flange junction. The ideal directivity maps cannot validate this compensation. Confirm the driver geometry, check intersections and STEP, and use acoustic simulation or measurements before claiming improved coupling.

## 📐 Mathematical Equations

### Wavefront Area (Exponential-Hyperbolic Equation)

```
S(z) = S₀ × [cosh(mz/2000) + T×sinh(mz/2000)]²
```

Where:
- **S₀** = initial curved wavefront area (mm²), distinct from the planar throat opening
- **m** = 4π·f_co/c (flare coefficient)
- **T** = horn type factor
  - Hypex: 0.707
  - Exponential: 1.0
  - Hyperbolic: 0
- **z** = curvilinear construction distance from the throat (mm), not Cartesian X
- **cosh/sinh** = hyperbolic functions

For the circular 2007 reference, with `r₀ = throat diameter / 2` and `β` the full driver angle:

```
R₀ = r₀ / sin(β/2)               (infinite at β = 0)
capHeight = r₀ × tan(β/4)
S₀ = π × (r₀² + capHeight²)
```

The geometric profile starts at `(0, r₀)` without a flange. T remains the selected expansion factor. Unlike the 1998 construction, the equivalent radius h below is not used as the wavefront's curvilinear half-length throughout the profile.

### Profile Half-Width

```
h(z) = √(4·S(z)/F) / 2
```

Where **F** is the calculation reference factor: π for a round throat; for a rectangular throat, `F_H = 4H/W` and `F_V = 4W/H`. Transformed 3D sections are not derived from this relation alone.

### Cartesian Coordinates

```
x(z) = Σ [Δz × cos(θ(z))]
y(z) = Σ [Δz × sin(θ(z))]
```

Where **θ(z)** is the profile angle at each segment.

The 2007 recurrence initializes `e₀ = θ₀ = 0`, `e₁ = h₁ - h₀`, and `e₂ = h₂ - h₁ - e₁`. Here h is the equivalent radius of the wavefront, not the profile coordinate y. From the third step:

```
Cᵢ = Sᵢ - (2√Sᵢ₋₁ - √Sᵢ₋₂)²
rᵢ = 3yᵢ₋₁ - 3yᵢ₋₂ + yᵢ₋₃
eᵢ = Cᵢ / (2πrᵢ)
θᵢ = θᵢ₋₁ + eᵢ/Δz
xᵢ = xᵢ₋₁ + Δz cos(θᵢ)
yᵢ = yᵢ₋₁ + Δz sin(θᵢ)
```

The recurrence is extended beyond the workbook's stored rows when needed to reach the selected fold angle; the final segment is interpolated to that angle. Invalid numerical values or an axis crossing are rejected explicitly. `tests/model-2007.test.cjs` compares stored coordinates from the published [2007 workbook](https://www.petoindominique.fr/gratuit/pavillon_JMLC.zip), and checks the supported throat/mouth combinations. These checks are numerical and geometric, not acoustic validation.

## 📁 Project Structure

```
JMLC calculator/
├── index.html              # Main file
├── audio/
│   └── emerge-and-unfold.mp3  # Background music
├── css/
│   └── style.css          # CSS styles
├── js/
│   ├── calculator.js      # Calculation engine
│   ├── profile3d.js       # Interactive 3D visualization
│   ├── ui.js              # Interface handling
│   └── export.js          # Export functions
├── data/                  # Imported data folder
├── export/                # Exported files folder
└── README.md              # This documentation
```

## 🔧 Technical Details

### Technologies
- **HTML5**: Structure
- **CSS3**: Modern styling with Flexbox/Grid
- **JavaScript (Vanilla)**: Application logic
- **Chart.js**: Locally included charts

### Supported Browsers
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

### Performance
- Calculates ~4,000 points in < 100 ms
- Responsive on desktop, tablet, and mobile
- No page reload required

## 📊 Exported Data

### Text/CSV Format
Exported columns:
- **x (mm)**: Horizontal profile coordinate
- **y (mm)**: Vertical profile coordinate
- **z (mm)**: Axial distance from the throat
- **S (mm²)**: Wavefront area
- **h (mm)**: Profile half-width
- **angle (rad)**: Inclination angle

### DXF Format
Structure:
- Upper polyline (Profile)
- Symmetrical lower polyline (Profile_Mirror)
- Compatible with AutoCAD, Fusion 360, LibreCAD, etc.

## 🎓 Example Parameters

### Low-Frequency Application (Example: 50 Hz)
```
Speed of sound: 344 m/s
Cutoff frequency: 50 Hz
Throat diameter: 300 mm
Type: Exponential (T=1)
Shape: Round (F=π)
Length: ~4000 mm
```

### Mid-Frequency Application (200 Hz)
```
Speed of sound: 344 m/s
Cutoff frequency: 200 Hz
Throat diameter: 100 mm
Type: Hypex (T=0.707)
Shape: Square (F=4)
Length: ~1000 mm
```

## 🐛 Troubleshooting

### Q: The calculation does not finish
**A:** The parameters may generate too many iterations. Reduce the maximum length or increase the cutoff frequency.

### Q: The charts are not displayed
**A:** Check that the local Chart.js file in `js\vendor` is present, then refresh the page.

### Q: How do I use the data with a CNC lathe?
**A:** Export to DXF or SVG, then import into your CAD/CNC software. The X,Y coordinates define the profile.

## 📖 References

- **Original author**: J.M. Le Cléac'h, corrected spreadsheet 2007
- **Subject**: Design of exponential-hyperbolic acoustic horns
- **Application**: Extreme low-frequency loudspeakers (20–500 Hz)

## 📝 License

Application originally created from the 1998 JMLC calculator; geometric calculation migrated to the 2007 spreadsheet.
For personal and educational use.

## 🤝 Contributing

To improve this application:
1. Test with different parameters
2. Report bugs or feature requests
3. Share your horn designs!

## 📧 Support

For questions or problems:
- Check the documentation above
- Check the browser console (F12) for errors
- Test with the default parameters

---

**Enjoy designing your acoustic horns! 🎵**

Last updated: 2024
