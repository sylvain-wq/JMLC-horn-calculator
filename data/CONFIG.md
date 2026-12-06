# Configuration & Paramètres Prédéfinis

Fichier de configuration et presets pour la Calculatrice JMLC Horn

## Presets Disponibles

### Preset 1 : Grave Profond (50 Hz)
**Idéal pour** : Cinéma, événementiel, studio professionnel

```json
{
  "name": "Grave Profond 50 Hz",
  "description": "Corne exponentielle optimisée pour graves profonds",
  "parameters": {
    "speed_sound": 344,
    "freq_cutoff": 50,
    "diameter_throat": 300,
    "horn_type": "1.0",
    "mouth_shape": "pi",
    "max_length": 4089
  },
  "notes": "Longueur ~4m, efficacité maximale"
}
```

### Preset 2 : Corne Compacte (100 Hz)
**Idéal pour** : Installation limitée, mobilier

```json
{
  "name": "Corne Compacte 100 Hz",
  "description": "Hypex compacte pour frequence médium-grave",
  "parameters": {
    "speed_sound": 344,
    "freq_cutoff": 100,
    "diameter_throat": 150,
    "horn_type": "0.707",
    "mouth_shape": "pi",
    "max_length": 2000
  },
  "notes": "Longueur ~2m, bonne efficacité compact"
}
```

### Preset 3 : Grave Véhicule (150 Hz)
**Idéal pour** : Auto, bateau, système portable

```json
{
  "name": "Grave Véhicule 150 Hz",
  "description": "Ultra-compacte hyperbolique",
  "parameters": {
    "speed_sound": 344,
    "freq_cutoff": 150,
    "diameter_throat": 100,
    "horn_type": "0.5",
    "mouth_shape": "pi",
    "max_length": 1000
  },
  "notes": "Longueur ~1m, très compact"
}
```

### Preset 4 : Grave Aigu (200 Hz)
**Idéal pour** : Haute fréquence, médium-grave

```json
{
  "name": "Grave Aigu 200 Hz",
  "description": "Petit format haute fréquence",
  "parameters": {
    "speed_sound": 344,
    "freq_cutoff": 200,
    "diameter_throat": 80,
    "horn_type": "1.0",
    "mouth_shape": "4",
    "max_length": 800
  },
  "notes": "Forme carrée, très compact"
}
```

## Tableau de Paramètres par Application

### Cinéma/Événementiel

| Paramètre | Valeur | Raison |
|-----------|--------|--------|
| Fréquence | 20-30 Hz | Grave extrême |
| Diamètre Gorge | 400-500 mm | Large section |
| Type Corne | Exponentielle | Réponse lisse |
| Longueur | 5000-7000 mm | Profondeur nécessaire |
| Forme Bouche | Ronde | Rayonnement 2π |

### Studio Professionnel

| Paramètre | Valeur | Raison |
|-----------|--------|--------|
| Fréquence | 40-60 Hz | Grave contrôlé |
| Diamètre Gorge | 250-300 mm | Adaptable |
| Type Corne | Hypex | Compact + efficace |
| Longueur | 3000-4000 mm | Réaliste |
| Forme Bouche | Ronde | Rayonnement optimal |

### Installation Résidentielle

| Paramètre | Valeur | Raison |
|-----------|--------|--------|
| Fréquence | 60-80 Hz | Enough bass |
| Diamètre Gorge | 150-200 mm | Coil standard |
| Type Corne | Hypex | Compact |
| Longueur | 1500-2500 mm | Meuble friendly |
| Forme Bouche | Carrée | Plus plat |

### Véhicule/Portable

| Paramètre | Valeur | Raison |
|-----------|--------|--------|
| Fréquence | 100-150 Hz | Grave modéré |
| Diamètre Gorge | 80-120 mm | Petit coil |
| Type Corne | Hyperbolique | Minimum length |
| Longueur | 800-1200 mm | Très compact |
| Forme Bouche | Carrée | Boîtier efficace |

## Vitesses du Son par Température

```
Température (°C) | Vitesse (m/s)
15               | 340
18               | 341
20               | 343
21               | 344
25               | 346
30               | 349
```

**À utiliser** : La température de votre atelier/salle

## Facteurs de Forme (F)

| Forme | Valeur | Avantages | Inconvénients |
|-------|--------|-----------|---------------|
| Ronde | π (3.14159) | Rayonnement optimal 2π | Plus difficile à usiner |
| Carrée | 4 | Facile à usiner | Rayonnement moins uniforme |
| Ovale | π × a/b | Compromis | Plus complexe |

## Facteurs de Type (T)

| Type | Valeur | Équation | Usage |
|------|--------|----------|-------|
| Hypex | 0.707 | ∝ z^(√2) | Compact |
| Exponentielle | 1.0 | ∝ e^z | Lisse, efficace |
| Hyperbolique | 0 | Exponential-hyperbolic limit | Ultra-compact |
| Hybride | 0.8 | Mixte | Équilibre |

## Coefficient Flare (m)

Calculé automatiquement : **m = 4π × f_co / c**

| Fréquence (Hz) | m (c=344 m/s) |
|----------------|---------------|
| 20             | 0.73 |
| 50             | 1.83 |
| 100            | 3.66 |
| 150            | 5.49 |
| 200            | 7.33 |

**Interprétation** : Plus m est grand, plus la corne est compacte

## Prévisions de Longueur

Estimation approximative basée sur la fréquence :

```
L ≈ 346 / (√2 × f_co) × 1000  (en mm, type Exponentielle)
```

| Fréquence | Longueur Exponentielle | Hypex (÷1.4) |
|-----------|----------------------|--------------|
| 20 Hz     | 12,200 mm            | 8,700 mm |
| 50 Hz     | 4,900 mm             | 3,500 mm |
| 100 Hz    | 2,450 mm             | 1,750 mm |
| 150 Hz    | 1,630 mm             | 1,160 mm |
| 200 Hz    | 1,220 mm             | 870 mm |

## Densité de Points Calculés

L'application génère ~4000 points avec :
- Pas d'itération = Longueur max / 4000
- Points plus serrés = meilleure précision

Pas d'itération par fréquence (Exponentielle) :

| Longueur | Pas (mm) | Nombre de points |
|----------|----------|------------------|
| 4000 mm  | 1.02 mm  | ~3922 |
| 2000 mm  | 0.50 mm  | ~4000 |
| 1000 mm  | 0.25 mm  | ~4000 |

## Notes d'Ingénierie

### Corrections de Température

Vitesse calculée à référence 344 m/s (21°C). Pour autre température :
```
c(T) = c(21°C) + 0.6 × (T - 21)
```

Exemple : À 15°C
```
c(15°C) = 344 + 0.6 × (15 - 21) = 340.4 m/s
```

### Ajustements de Diamètre

Diamètre de gorge dépend du haut-parleur :
- **Petit coil** (< 50mm) : 50-100 mm
- **Coil standard** (50-75mm) : 100-200 mm
- **Large coil** (> 75mm) : 200-500 mm

### Ajustements de Longueur

La longueur peut être réduite de 15-25% :
- Augmente la fréquence de coupure
- Réduit un peu l'efficacité
- Utile si espace limité

---

**Configuration complète pour déploiement flexible**

Dernière mise à jour : 2024
