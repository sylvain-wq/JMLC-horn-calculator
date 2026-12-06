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
// Retourne: {S_throat, delta_z, m, R, theta_0}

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

### Itération Principale

```javascript
for (let i = 0; i < 4000; i++) {
  // 1. Calculer surface wavefront
  const exponent = (m * z) / 2000;
  const cosh_val = (Math.exp(exponent) + Math.exp(-exponent)) / 2;
  const sinh_val = (Math.exp(exponent) - Math.exp(-exponent)) / 2;
  const S = S_throat * Math.pow(cosh_val + T * sinh_val, 2);
  
  // 2. Calculer demi-largeur
  const h = Math.sqrt(4 * S / F) / 2;
  
  // 3. Calculer angle incrémental
  const dtheta = delta_z / R;
  angle_sum += dtheta;
  
  // 4. Mettre à jour coordonnées cartésiennes
  x += delta_z * Math.cos(angle_sum);
  y += delta_z * Math.sin(angle_sum);
  
  // 5. Stocker le point
  results.push({z, S, h, x, y, angle: angle_sum});
  
  z += delta_z;
}
```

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
  index: number,        // 0-3999
  z: number,           // mm, distance axiale
  S: number,           // mm², surface wavefront
  h: number,           // mm, demi-largeur
  x: number,           // mm, coord X
  y: number,           // mm, coord Y
  angle: number,       // rad, angle d'inclinaison
  dtheta: number       // rad, angle incrémental
}
```

### Métadonnées

```javascript
{
  c: number,                    // m/s, vitesse son
  f_co: number,                 // Hz, fréquence coupure
  d_throat: number,             // mm, diamètre gorge
  T: number,                    // facteur type
  F: number,                    // facteur forme
  L_max: number,                // mm, longueur max
  S_throat: number,             // mm², surface gorge
  delta_z: number,              // mm, pas itération
  m: number,                    // coeff flare
  R: number,                    // mm, rayon courbure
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
