# JMLC Horn Calculator - Documentation Technique

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────┐
│          HTML Interface (index.html)             │
├─────────────────────────────────────────────────┤
│  ┌────────────────────────────────────────────┐ │
│  │  UI Layer (ui.js)                          │ │
│  │  - Form handling                           │ │
│  │  - Tab management                          │ │
│  │  - Chart.js integration                    │ │
│  └────────────────────────────────────────────┘ │
│               ↓                                   │
│  ┌────────────────────────────────────────────┐ │
│  │  Calculator Core (calculator.js)           │ │
│  │  - HornCalculator class                    │ │
│  │  - Mathematical algorithms                 │ │
│  │  - Data processing                         │ │
│  └────────────────────────────────────────────┘ │
│               ↓                                   │
│  ┌────────────────────────────────────────────┐ │
│  │  Export Engine (export.js)                 │ │
│  │  - Text/CSV export                         │ │
│  │  - DXF/SVG generation                      │ │
│  │  - File download                           │ │
│  └────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────┘
```

## 📦 Modules

### 1. calculator.js - Moteur de Calcul

**Classe** : `HornCalculator`

**Méthodes principales** :

```javascript
constructor(params)
// Initialise avec paramètres acoustiques

calculateInitialParams()
// Retourne: {S_throat, initialWavefrontArea, delta_z, m, R, theta_0, initialTangent, effectiveT, throatAngleDegrees}

calculateWavefrontArea(z, S_throat, m, T)
// Calcule S(z) = S₀ × [cosh(mz/2000) + T×sinh(mz/2000)]²

calculateHalfLength(S, F)
// Calcule h(z) = √(4S/F) / 2

calculate()
// Lance l'itération complète
// Retourne: {success, message, data, metadata}

exportAsText()
// Exporte au format texte lisible

exportAsCSV()
// Exporte au format CSV

getVisualizationData()
// Retourne données pour Chart.js

getProfilePoints()
// Retourne points (x,y) pour dessin 2D
```

**Complexité** :
- Itérations : O(n) où n ≈ 4000
- Calcul par point : O(1)
- Temps total : ~50ms (CPU moderne)

---

### 2. ui.js - Gestion Interface

**Fonctions principales** :

```javascript
calculateHorn()
// Récupère params → crée HornCalculator → affiche résultats

displayResults()
// Remplit tableaux et graphiques

updateChart()
// Crée/met à jour Chart.js avec 2 axes Y

drawProfile()
// Dessine le profil 2D en Canvas

resetForm()
// Réinitialise l'interface

updateDataTable()
// Remplit le tableau de données

Event Listeners:
- Sliders : met à jour valeur affichée
- Tabs : navigation entre onglets
- Search : filtre tableau données
```

**État Global** :
```javascript
hornData {
  calculator,    // Instance HornCalculator
  params,        // Paramètres d'entrée
  metadata,      // Résultats calculés
  points         // Array de points
}
```

---

### 3. export.js - Moteur d'Export

**Formats Implémentés** :

| Format | Fonction | Status |
|--------|----------|--------|
| Texte | `exportData('txt')` | ✅ Complet |
| CSV | `exportData('csv')` | ✅ Complet |
| DXF | `exportAsDXF()` | ✅ Complet |
| SVG | `exportAsSVG()` | ✅ Complet |
| Clipboard | `copyToClipboard()` | ✅ Complet |
| Impression | `printReport()` | ✅ Complet |

---

## 🧮 Algorithmes Clés

### Itération Principale (tableur 2007)

Le paramètre `throatAngleDegrees` est l'angle moteur complet du tableur (2° par défaut, plage UI 0–40°). Il définit la calotte initiale, pas la tangente de la paroi. T n'est pas recalculé. Le profil commence dans le plan de gorge, à son rayon exact.
Avec `r0 = d_throat/2`, la surface initiale vaut `F * (r0² + (r0*tan(angle/4))²)`. `S_throat` reste la surface plane de la gorge. Le rayon du front est `r0/sin(angle/2)` ; à 0°, `R = null` indique un front plan.

```javascript
// From the third step, after e0 = 0, e1 = h1-h0, e2 = h2-h1-e1:
const extraArea = S - (2 * Math.sqrt(previous.S) - Math.sqrt(earlier.S)) ** 2;
const localRadius = 3 * previous.y - 3 * earlier.y + thirdPrevious.y;
const peripheralLength = extraArea / (2 * F * localRadius);
const dtheta = peripheralLength / delta_z;
const angle = previous.angle + dtheta;
const x = previous.x + delta_z * Math.cos(angle);
const y = previous.y + delta_z * Math.sin(angle);
```

Pour le calcul circulaire, F = π : cette récurrence reproduit les valeurs enregistrées du fichier `pavillon_JMLC.xls` (2007), distribué sur https://www.petoindominique.fr/gratuit/pavillon_JMLC.zip. Le contrôle automatisé se trouve dans `tests/model-2007.test.cjs`.
Pour les gorges non circulaires, F est le facteur directionnel existant : l'utilisation de `2Fr` est une adaptation homothétique, pas une solution acoustique 3D du tableur. Les formes de bouche, l'interpolation entre axes et les profils directionnels conservent leurs avertissements expérimentaux.
Sans flange, le repli est mesuré depuis la référence angulaire nulle du tableur. Avec flange, il est mesuré depuis la tangente au raccord flange-horn. Le dernier segment est interpolé à l'angle demandé. Un rayon local non positif ou une valeur non finie provoque un échec explicite.

### Variante non circulaire contrôlée

`transitionVariant: 'controlled'` sélectionne `ControlledHornGeometry` ; `'current'` reste le défaut de l'interface. La référence JMLC 2007 n'est pas modifiée. Une gorge rectangulaire utilise les deux axes appariés, pas `DirectionalHornGeometry`.

La déformation suit `q(t) = 10t³ - 15t⁴ + 6t⁵` jusqu'au rayon de référence maximal, puis q reste à 1 sur le repli. Le rayon est la moyenne géométrique des deux demi-dimensions pour une gorge rectangulaire. L'aire projetée et le ratio hauteur/largeur sont interpolés logarithmiquement ; le coefficient d'aire du contour interpolé normalise les demi-dimensions. Les facteurs d'aire initiaux/finals et les limites sont décrits dans le README. Aucun décalage axial de type Iwata n'est ajouté. Les deux axes peuvent néanmoins avoir des coordonnées X différentes.

Les dérivées première et seconde de q s'annulent aux bornes : cela ne garantit pas une surface C2 aux coins ni une réduction de courbure maximale. Les exports utilisent la même géométrie que le maillage. La fermeture du rouleau est explicitement indisponible dans cette variante. Il s'agit d'une comparaison géométrique, sans optimisation ni validation acoustique.

### Compensation du départ pour la chambre de compression

`js/driver-exit.js` fournit `DriverExit.presets`, un catalogue sourcé de 30 modèles, et `DriverExit.resolve(input)`. Le réglage est `driverExit: { preset, value, convention }` : angle annoncé en degrés et convention `half` ou `included`. `null` ou `{ preset: 'none' }` désactive la compensation. Il n'existe plus de contrôle de longueur axiale, ni de longueur fixe cachée. L'ancien champ `length` est ignoré et retiré des réglages normalisés. Les conventions inconnues et valeurs non finies sont rejetées explicitement ; demi-angle autorisé 0–85°. Les valeurs de forum ne sont pas des spécifications constructeur confirmées. La convention des FaitalPro reste à confirmer ; les mentions ambiguës du catalogue ne sont pas converties automatiquement.

Chaque entrée contient aussi `diameter` en mm. L'interface applique ce diamètre au champ de gorge ronde uniquement lors de la sélection du modèle (`updateDriverExitSettings(true)`), avec conversion dans l'unité active. Les modifications manuelles ultérieures sont conservées ; les actualisations ordinaires et les choix manuel/désactivé n'imposent aucun diamètre. La forme de gorge et les dimensions rectangulaires restent inchangées. Le moteur de calcul utilise toujours les dimensions reçues, sans substitution cachée par le catalogue. La notice visible est limitée à une invitation à vérifier les valeurs avec les spécifications du fabricant ; la provenance détaillée des angles reste dans les métadonnées et les rapports.

`DriverExit.adapt(points, settings)` compense directement le début du horn par une Bézier quintique paramétrique. Pour un point natif candidat de jonction, L désigne sa distance axiale depuis la gorge, calculée et non prescrite. Les contrôles X relatifs sont `[0, a, 2a, L-2b, L-b, L]` ; les contrôles Y sont `[y0, y0+m0*a, y0+2*m0*a, yj-2*m1*b+1,25*k*b², yj-m1*b, yj]`. m0 est tan(θ), m1 la pente du segment natif suivant et k l'estimation locale de d²y/dx². Les bras a et b sont bornés par L/5 et par l'espace radial disponible, pour conserver des polygones X/Y ordonnés. Cela impose la tangente et une courbure nulle à l'entrée, puis la pente et l'estimation de dérivée seconde natives à la sortie.

La jonction est recherchée sur la branche native à X croissant en minimisant numériquement `∫(y''compensé-y''référence)² dx`. La recherche utilise une grille grossière d'environ 128 candidats puis un raffinement local autour du meilleur, avec quadrature trapézoïdale sur 64 intervalles à espacement cosinus. Le profil de sortie est discrétisé en 128 segments à espacement cosinus du paramètre. Ce sont des résolutions numériques, pas des longueurs physiques. L'optimum global et une continuité C2 analytique du profil discrétisé ne sont pas garantis. Le critère peut étendre la compensation sur une portion importante du profil ; ce n'est pas une optimisation acoustique. Un échec est explicite, sans retour silencieux au profil natif.

Le diamètre et le plan de fixation restent ceux de la gorge. Les coordonnées X et Y de chaque profil de référence en aval restent identiques, sans translation. Le calcul natif de T et du front d'onde n'est pas modifié. `metadata.driverExit` conserve réglages, provenance, contrôles X/Y, jonction de référence et score ; `metadata.initialTangent` reste native, `actualInitialTangent` mesure le premier segment compensé. `driverJoin` ancre la frontière de compensation dans les exports simplifiés et le maillage. `DualHornGeometry.matchingProgress` synchronise cette frontière dans les plans directionnels, dont les étendues axiales peuvent différer. Les deux axes rectangulaires reçoivent le même demi-angle ; la pente radiale diagonale peut différer et les appariements peuvent changer.

Z, S, h, longueur périphérique et angle du préfixe sont interpolés selon la progression axiale comme **références 2007**, pas recalculés acoustiquement. Le repli conserve sa référence avant compensation, y compris si une flange est présente. La compensation commence au plan du moteur, à l'intérieur de la flange lorsqu'elle est activée. La géométrie résultante, son épaisseur, ses exports et son couplage acoustique nécessitent validation ; aucune optimisation acoustique n'est revendiquée.

### Complexité Numérique

| Opération | Nombre | Coût |
|-----------|--------|------|
| Exp() | 8000 | 🔴 Élevé |
| Pow() | 4000 | 🟡 Moyen |
| Sin/Cos | 8000 | 🟡 Moyen |
| Sqrt() | 4000 | 🟡 Moyen |

**Temps total** : ~50-100ms (acceptable pour interaction temps réel)

---

## 📊 Structures de Données

### Point Calculé

```javascript
{
  index: number,        // jusqu'a la limite de calcul
  z: number,           // mm, distance curviligne de construction
  S: number,           // mm², surface wavefront
  h: number,           // mm, demi-largeur
  x: number,           // mm, coord X
  y: number,           // mm, coord Y
  angle: number,       // rad, angle d'inclinaison
  dtheta: number,      // rad, angle incrémental
  peripheralLength: number // mm, compensation peripherique 2007
}
```

### Métadonnées

```javascript
{
  model: 'JMLC2007',             // recurrence geometrique
  c: number,                    // m/s, vitesse son
  f_co: number,                 // Hz, fréquence coupure
  d_throat: number,             // mm, diamètre gorge
  T: number,                    // facteur type
  F: number,                    // facteur forme
  L_max: number,                // mm, longueur max
  S_throat: number,             // mm², surface gorge
  initialWavefrontArea: number, // mm², surface du front initial courbe
  throatAngleDegrees: number,   // degres, angle moteur complet
  initialTangent: number,       // rad, tangente du premier segment
  delta_z: number,              // mm, pas itération
  m: number,                    // coeff flare
  R: number | null,             // mm, rayon du front initial ; null a 0 degre
  theta_0: number,              // rad, angle initial
  pointCount: number,           // nombre points calculés
  maxLength: number,            // mm, longueur réelle
  maxX: number,                 // mm, profondeur max
  maxY: number,                 // mm, largeur max
  minY: number,                 // mm, largeur min
  maxSurface: number,           // mm², surface max
  minSurface: number,           // mm², surface min
  timestamp: string             // ISO date
}
```

---

## 🎨 Interface Utilisateur

### Layout Responsive

```
Desktop (> 1200px):
┌────────────────────────────────────────┐
│          HEADER                        │
├─────────────────────┬──────────────────┤
│                     │                  │
│  Configurateur      │  Visualiseur     │
│  (Formulaire)       │  (Graphiques)    │
│                     │                  │
└─────────────────────┴──────────────────┘

Tablet (768-1200px):
┌────────────────────┐
│      HEADER        │
├────────────────────┤
│  Configurateur     │
├────────────────────┤
│  Visualiseur       │
└────────────────────┘

Mobile (< 768px):
┌──────────────┐
│    HEADER    │
├──────────────┤
│ Formulaire   │
├──────────────┤
│ Résultats    │
└──────────────┘
```

### Onglets

- **Graphique** : Chart.js avec 2 axes Y
- **Profil 2D** : Canvas drawing
- **Données** : Tableau HTML avec scroll

---

## 🔄 Flux de Données

```
Utilisateur
    ↓
[Sliders/Input] → formulaire
    ↓
calculateHorn()
    ↓
new HornCalculator(params)
    ↓
calculator.calculate()
    ↓
Itération 4000 points
    ↓
{results, metadata}
    ↓
displayResults() → {chart, table, profile}
    ↓
Utilisateur voit résultats
    ↓
exportData(format)
    ↓
Fichier téléchargé
```

---

## ⚡ Performance

### Benchmarks

| Opération | Temps (ms) | CPU |
|-----------|-----------|-----|
| Calcul complet (4000 points) | 50-100 | 5-15% |
| Création Chart.js | 30-50 | 2-5% |
| Dessin Canvas 2D | 20-30 | 2-3% |
| Export CSV | 10-20 | 1-2% |
| **Total** | **110-200** | **10-25%** |

### Optimisations

✅ Itération itérative (pas de récursion)
✅ Réutilisation objets (pas de GC excessif)
✅ Chart.js destroys précédent avant création
✅ Canvas dessin seul lors d'onglet actif
✅ Export lazy (généré à la demande)

---

## 🐛 Dépannage

### Erreur : "Paramètres hors limites"

**Cause** : Valeur en dehors des plages acceptées
**Solution** : Vérifier min/max dans config.json

### Graphique ne s'affiche pas

**Cause** : Chart.js pas chargé (CDN)
**Solution** : Vérifier connexion Internet, rechargement

### Export vide

**Cause** : Pas de calcul avant export
**Solution** : Cliquer "Calculer" d'abord

### Ralentissement sur données

**Cause** : Tableau avec 4000 lignes
**Solution** : Utiliser recherche ou scroll virtualisé (future optimisation)

---

## 🔮 Améliorations Futures

- [ ] Virtualisation tableau (afficher 50 lignes, scroller ~4000)
- [ ] Export PDF natif
- [ ] Présets chargeable depuis config.json
- [ ] Import/Export configuration JSON
- [ ] Comparaison multiple cornes
- [ ] Dessin 3D WebGL
- [ ] Modélisation acoustique/réponse fréquentielle
- [ ] Multi-langue (EN, FR, DE, ES)
- [ ] PWA (offline mode)

---

## 📝 Conventions de Code

### Nommage

```javascript
// Variables
const speed_sound = 344;      // snake_case
const speedSound = 344;       // camelCase (préféré)

// Fonctions
function calculateHorn()      // camelCase
function exportAsText()       // verbe + sujet

// Classes
class HornCalculator          // PascalCase
```

### Commentaires

```javascript
/**
 * Calcule la surface du wavefront
 * @param {number} z - Distance axiale (mm)
 * @param {number} S_throat - Surface gorge (mm²)
 * @param {number} m - Coefficient flare
 * @param {number} T - Facteur type
 * @returns {number} Surface wavefront (mm²)
 */
```

---

## 🔐 Sécurité

✅ Pas de dépendances externes dangereuses
✅ Validation d'entrée stricte
✅ Pas de eval() ou code dynamique
✅ CORS-friendly (peut s'exécuter partout)
✅ Pas de stockage données sensibles

---

## 📊 Statistiques de Code

| Métrique | Valeur |
|----------|--------|
| Lignes HTML | ~300 |
| Lignes CSS | ~350 |
| Lignes JS (calculator.js) | ~250 |
| Lignes JS (ui.js) | ~400 |
| Lignes JS (export.js) | ~300 |
| **Total** | **~1600** |
| Taille minifiée (gzip) | ~15KB |

---

**Documentation Technique Complète**

Dernière mise à jour : 2024
Version : 1.0.0
