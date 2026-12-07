# 🎵 JMLC Horn Calculator - Acoustic Horn Calculator

An interactive web application for designing and visualizing exponential and hyperbolic acoustic horn profiles.

**Based on J.M. Le Cléac'h's original calculator (1998)**

## ✨ Features

### 🎛️ Configurator
- Adjust acoustic parameters using numeric fields
- Parameters:
  - Length units: millimeters or inches
  - Speed of sound (320–360 m/s)
  - Cutoff frequency (20–20,000 Hz)
  - Round throat: diameter; rectangular throat: width and height (0.01–500 mm)
  - Horn type: Hypex | Exponential | Hyperbolic
  - Throat half-angle: automatic or custom from 0° to 20°
  - Optional mounting flange: outer diameter for a round throat, outer width and height for a rectangular throat, and thickness
  - Mouth shape: round, square, rectangular, or Iwata-inspired, selected using icons
  - Rectangle: independent horizontal and vertical expansions (25–300%)
  - Iwata: height-to-width ratio (20–200%, 60% by default)
  - Displayed 2D section and exported section: independently adjustable angles from 0° to 90°
  - Fold angle (45° to 360°, measured from the initial tangent)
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

## 🚀 Quick Start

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

The unit selector converts lengths, areas, and text/CSV exports; calculations remain internally in millimeters. The speed of sound remains expressed in m/s. The 3D view's wall thickness adds an outer surface along the mesh normals and closes the edges at the throat and mouth. The calculated inner profile, 2D dimensions, directivity, and exports remain unchanged. The flange retains its dimensions. This representation is approximate at corners and folds; it does not detect material intersections or validate flange connections or manufacturing.

The optional flange contains the beginning of the profile: the entered throat dimensions apply to its driver-side face, and the horn continues from the end of its thickness without overlap. The junction is at X = 0 and the flange is on the left. The JMLC curve and its angle remain continuous at the junction; the requested fold angle is measured from this junction. The overall length includes the flange; depending on geometry and fold, the mouth dimensions may vary slightly. Its outer contour must surround the profile throughout its thickness. The throat is flat when the flange is enabled; without a flange, the original calculation remains unchanged. Section exports and reports retain the complete inner profile, including the portion passing through the flange, but not its outer contour. The geometry between the axes remains approximate, especially in directional mode; areas, angles, dimensions, and mounting must be checked before manufacturing.

STEP is an exception to section exports: it contains the complete wall volume and, if enabled, the flange, fused into a single verified CAD solid. The flange's own diameter and thickness remain unchanged. The button is enabled when a valid profile and a strictly positive wall thickness are available. STEP is always in millimeters and uses the geometry at the start of export, regardless of the section and number of points selected for XY exports. It uses the 3D view's discretization: round profiles are constructed by revolution, other shapes are faceted. Intersecting or unclosed geometry, or geometry producing multiple solids, is rejected with an explicit message. In Onshape or other CAD software, importing the STEP produces a base part, not the calculator's parametric history. These checks do not constitute acoustic or manufacturing validation. The optional STEP test in `test.html` checks volumes, reimport, and preservation of the inner passage.

If the hole pattern is incompatible with the throat or flange, the viewer warns that the flange is previewed without holes. STEP export is disabled until the pattern is corrected; section exports remain available because they exclude the flange.

For a round flange, optional mounting holes are available for B&C DE250 drivers (2 M6 holes on a 76 mm circle or 3 M6 holes on a 57 mm circle), JBL 2446 / EV DH1A (4 1/4-20 holes on a 101.6 mm circle), and EV N/DYM-1MT (4 1/4-20 holes on an 88.9 mm circle). Sources are the [B&C DE250](https://bcspeakers.com/en/products/hf-driver/1-0/8/de250.pdf), [JBL 2446](https://www.soundservice.gr/jblfiles/woofer-drivers-components/jbl_2446.pdf), [EV DH1A](https://products.electrovoice.com/binary/DH1A%20Engineering%20Data%20Sheet.pdf), and [EV N/DYM-1MT](https://products.electrovoice.com/binary/NDYM-1MT%20Engineering%20Data%20Sheet.pdf) datasheets. These dimensions do not guarantee compatibility with every driver of the same diameter: compare them with its datasheet or measure them. The holes are smooth through-holes, without threads; their default diameters (6.6 mm for M6, 7 mm for 1/4″) can be changed to suit the screws and printing process. The 0–90° rotation applies to holes in round flanges, not their outline. They appear in the 3D view and STEP; the 2D view shows their projection as blue dashed lines, even if the section plane does not pass through the holes. 2D section exports do not contain the flange. A hole extending past the edge or touching the maximum throat envelope is rejected; this conservative check may reject some possible placements on non-round throats. Also check the remaining material thickness and driver support before manufacturing.

For a round flange, “Custom” defines the bolt-circle diameter, 1 to 100 evenly spaced holes, and their diameter. For a rectangular or square flange, choose 2 or 4 holes “On the axes” or “In the corners”. On the axes, four holes are placed left/right at ±X and top/bottom at ±Y; with two holes, choose the horizontal or vertical pair. In the corners, four holes are placed at coordinates (±X, ±Y); with two holes, choose one of the two diagonals. Offsets are measured from the center, not from the edges. The diameter is shared; there is no rotation. Offsets and diameter follow the selected unit. The horizontal and vertical throat envelope over the full flange thickness is used to reject holes that touch it; overlaps and contact with edges are also rejected.

For a round horn with a roll, wall overlaps are fused in the section before revolution. If material covers the sampled inner profile, export is rejected and the detected portions are indicated by red dashed lines in the 2D and 3D views; they disappear when parameters change. This check uses the mesh and numerical tolerances: it does not guarantee the analytical geometry or manufacturability. Non-round shapes do not use this fusion or detection.

Faceted shapes retain their edges during fusion: automatic cleanup of coplanar faces can invalidate some flange connections. These STEP files can be large (over 100 MB) and slow to import or edit; they are not smooth parametric surfaces.

After generation, click “Download prepared STEP”. The explicit link avoids relying on an automatic download after a long CAD operation. Changing the parameters or thickness invalidates the prepared file; if generation is in progress, its result is discarded with a warning. Regenerate it before downloading. The STEP interface tests in `tests/step-export.test.cjs` run with `node --test`, without loading the CAD engine.

For a rectangular throat of width W and height H, two distinct JMLC profiles are calculated with the common throat area `S₀ = W × H`, respective half-dimensions `W/2` and `H/2`, and factors `F_H = 4H/W` and `F_V = 4W/H`. In custom-angle mode, factor T is recalculated separately for each axis. The profiles are progressively connected according to their fold progression; their corresponding Z distances may differ. The numerical calculation can briefly reverse the angle: synchronization uses its cumulative maximum with a small distance term (0.0001 rad) to avoid repeated points. The axes and interpolated geometry are a theoretical extension, **not a validated 3D acoustic simulation**.

For a rectangular throat and mouth, the “Transition model” selector defaults to **experimental directional profiles**; the previous interpolation of the two axes remains available. Directional profiles apply the same reference law to planes spaced 5° apart, as well as the plane passing through the throat corner; other directions are interpolated. The profiles are connected according to their fold progression, and expansions remain geometric transformations. The directional reference is an assumption derived from the spreadsheet, not a 3D solution it provides: better numerical agreement with it does not demonstrate acoustic validity or the absence of intersections. The local comparison chart `export\validation-rotation-jmlc.html` reproduces the case studied at 800 Hz and describes its limitations.

For a round throat, the reference is the circular JMLC calculation. The square mouth is now progressively connected to this round throat; unlike the old square mode, the throat area is therefore circular. Rectangle percentages independently multiply the half-dimensions of the reference profiles at their equivalent section. Its height-to-width ratio field adjusts vertical expansion while keeping the horizontal expansion unchanged; a ratio requiring vertical expansion outside 25–300% is rejected. For Iwata, the contour gradually evolves toward a rounded superellipse with an axial offset of the sides. This is a parametric construction inspired by images, **not a reproduction or an authentic Iwata formula**.

The Iwata ratio is height divided by width at the equivalent section before the roll. For a round throat, this is defined by the maximum radius of the reference profile; for a rectangular throat, it is the section where the product of the half-dimensions of the two connected profiles is greatest. Changing the ratio preserves the area **projected perpendicular to the axis**, equal respectively to πr² or π·half-width·half-height of the reference profiles at that section. The curved edge is not planar: this projected area does not necessarily represent the physical opening. The 3D view is meshed and remains approximate; none of these shapes is validated for manufacturing.

The 2D viewer and export area each have an independent slider to select their section from 0° (horizontal) to 90° (vertical), in 1° steps. The viewer retains horizontal, vertical, and 45° diagonal shortcuts. The displayed section determines the 2D profile and its dimensions; the export section determines the XY coordinates and dimensions in exported files and reports. For a round throat and mouth, the sections are identical by symmetry. Section exports do not contain the complete 3D surface; only STEP exports the entire solid. Z, S, h, and angle are reference calculation values, interpolated according to the selected model: they do not describe the actual wavefronts of the transformed surface. Text exports identify them as such, and CSV uses `reference` column names. The three principal sections, the custom displayed section, and the exported section are checked for intersections; these checks do not guarantee the absence of defects elsewhere on the surface.

The directivity maps assume a uniformly excited planar aperture in an infinite baffle, in the far field: a circular aperture for a round mouth and an ideal rectangular aperture for other shapes. The dimensions used are those of the equivalent section described above. This model does not account for rounded corners or curved edges and does not necessarily represent the physical mouth. The horizontal and vertical planes may differ; the diagonal plane is a section at 45° between them. The maps show levels relative to the axis between −90° and +90°, with 15° graduations; values below −40 dB are visually clipped. Frequency is logarithmic, from the cutoff frequency to 20 kHz. The model simulates neither the room, reflections, nor the actual acoustic geometry; it does not predict absolute gain or actual acoustic reinforcement.

The throat angle is the half-angle between the axis and a wall. In automatic mode, it is calculated as in the spreadsheet. In custom mode, factor T is recalculated and the selected expansion type is no longer enforced; the resulting factor can exceed 1. The profile starts at the specified throat radius, with a tangent at the chosen angle. At 0°, the initial radius is infinite (plane wavefront). This adaptation is a theoretical extension, not validated acoustically or for manufacturing.
In custom mode or with a roll, coordinates in the table, report, and text/CSV exports are displayed to nine decimal places to preserve small segments, including in inches.

## 📐 Mathematical Equations

### Wavefront Area (Exponential-Hyperbolic Equation)

```
S(z) = S₀ × [cosh(mz/2000) + T×sinh(mz/2000)]²
```

Where:
- **S₀** = throat area (mm²)
- **m** = 4π·f_co/c (flare coefficient)
- **T** = horn type factor
  - Hypex: 0.707
  - Exponential: 1.0
  - Hyperbolic: 0
- **z** = axial distance from the throat (mm)
- **cosh/sinh** = hyperbolic functions

In custom-angle mode, with `h₀ = throat diameter / 2` and `α` the half-angle:

```
T = 2000 × sin(α) / (m × h₀)
```

This relation sets `dh/dz` at the throat to `sin(α)`, with `z` and `h` in mm. Coordinates are then integrated at the calculation step size from this tangent.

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

- **Original author**: J.M. Le Cléac'h, 1998
- **Subject**: Design of exponential-hyperbolic acoustic horns
- **Application**: Extreme low-frequency loudspeakers (20–500 Hz)

## 📝 License

Application created from the 1998 JMLC calculator.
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
