# JMLC Horn Calculator - Guide d'Utilisation Avancée

## 🎯 Objectifs

Cette application permet de :
1. **Concevoir** des profils de cornes acoustiques optimisés
2. **Visualiser** le comportement de la corne en fonction des paramètres
3. **Exporter** les coordonnées pour fabrication (tour CNC, imprimante 3D, etc.)

## 🔬 Théorie Acoustique

### Principes Fondamentaux

Une corne acoustique est un transducteur acousto-mécanique qui :
- **Couple** l'impédance acoustique d'une source (haut-parleur) au milieu (air)
- **Augmente** l'efficacité de rayonnement aux basses fréquences
- **Prolonge** artificiellement la longueur de wavelength à fréquence de coupure

### Fréquence de Coupure

La fréquence de coupure (f_co) est la fréquence la plus basse avec un rayonnement efficace :

```
f_co = c × k / (2π × R)
```

Où:
- **c** = vitesse du son (m/s)
- **k** = nombre d'onde
- **R** = rayon acoustique effectif

### Type de Cornes

#### 1. **Exponentielle** (T = 1)
- Expansion : S(z) = S₀ × e^(mz)
- Avantages : Réponse lisse, facile à fabriquer
- Inconvénients : Peut être longue pour basses fréquences

#### 2. **Hypex** (T ≈ 0.707)
- Expansion : S(z) ∝ z^(√2)
- Avantages : Plus compacte que exponentielle
- Inconvénients : Réponse moins uniforme

#### 3. **Hyperbolique** (T variable)
- Expansion : S(z) = S₀ × (1 + αz)²
- Avantages : Très compacte
- Inconvénients : Conception plus complexe

## 📊 Exemple d'Utilisation Pas à Pas

### Cas 1 : Concevoir une Corne pour 50 Hz

**Objectif** : Un woofer efficace pour événement musical

**Paramètres** :
```
Vitesse son:      344 m/s (21°C)
Fréquence:        50 Hz
Diamètre gorge:   300 mm
Type corne:       Exponentielle (T=1)
Forme bouche:     Ronde (F=π)
Longueur max:     4089 mm (AUTO)
```

**Résultats attendus** :
- Surface gorge : ~70,686 mm²
- Coefficient flare : ~1.827
- Rayonnement efficace : Large bande 50-5000 Hz

**Fabrication** :
1. Exporter en DXF
2. Importer dans CAO
3. Usiner ou imprimer la section transversale
4. Usiner les deux moitiés avec tour à bois
5. Assembler et tester

---

### Cas 2 : Corne Compacte pour 100 Hz

**Objectif** : Installation limitée en place

**Paramètres** :
```
Vitesse son:      344 m/s
Fréquence:        100 Hz
Diamètre gorge:   150 mm (réduit)
Type corne:       Hypex (T=0.707)
Forme bouche:     Ronde
Longueur max:     1000 mm (réduite)
```

**Avantages** :
- Longueur ÷ 2 par rapport à 50 Hz
- Plus facile à intégrer dans mobilier
- Fréquence de coupure + haute mais efficace

---

## 🛠️ Guide d'Interprétation des Résultats

### Tableau des Paramètres Calculés

| Paramètre | Signification | Unité | Plage Typique |
|-----------|---------------|-------|--------------|
| Surface gorge | Section d'entrée | mm² | 1,000 - 100,000 |
| Coeff. Flare (m) | Taux d'expansion | - | 0.1 - 10 |
| Rayon courbure | Géométrie wavefront | mm | 100 - 10,000 |
| Longueur totale | Profondeur complète | mm | 500 - 5,000 |
| Largeur max | Demi-ouverture max | mm | 50 - 1,000 |
| Surface max | Sortie bouche | mm² | 10,000 - 1,000,000 |

### Interprétation du Graphique Y vs Z

- **Courbe croissante** = Expansion de la corne
- **Pente abrupte** = Rapide dilatation (grave)
- **Pente douce** = Expansion progressive (meilleur rendement)

### Profil 2D

- **Zone remplie** = Intérieur usable
- **Profil symétrique** = Corne ronde complète
- **Points sur courbe** = Sections d'usinage

## 🖨️ Formats d'Export

### 📄 Texte (.txt)
Meilleur pour :
- Documentation
- Archivage
- Lecture directe

```
x (mm)    y (mm)    z (mm)    S (mm²)   h (mm)
-8.23     149.70    0.00      70686     150
-7.21     149.81    1.02      70792     150.11
...
```

### 📊 CSV (.csv)
Meilleur pour :
- Import dans Excel/Calc
- Traitement statistique
- Création de graphiques personnalisés

### 📐 DXF (.dxf)
Meilleur pour :
- Importation CAO
- Tour CNC
- Fusion 360, AutoCAD, LibreCAD
- **Coordonnées en mm 1:1**

### 🎨 SVG (.svg)
Meilleur pour :
- Dessin vectoriel
- Visualisation web
- Édition dans Inkscape

## 🔄 Workflow Recommandé

### Pour Tour CNC

```
1. Calculer la corne
   ↓
2. Exporter en DXF
   ↓
3. Ouvrir dans CAO (Fusion 360, etc.)
   ↓
4. Préparer les chemins d'usinage
   ↓
5. Générer le code CNC (G-code)
   ↓
6. Usiner les 2 demi-cornes
   ↓
7. Assembler et tester
```

### Pour Imprimante 3D

```
1. Exporter en DXF ou SVG
   ↓
2. Importer dans Fusion 360
   ↓
3. Créer un solide 3D (extrusion/révolution)
   ↓
4. Découper en sections imprimables
   ↓
5. Générer STL/GCODE
   ↓
6. Imprimer et assembler
```

### Pour Fabrication Manuelle

```
1. Calculer la corne
   ↓
2. Exporter en Texte (tous les points X,Y)
   ↓
3. Imprimer le profil 2D
   ↓
4. Découper le patron en carton/bois
   ↓
5. Utiliser le patron pour usinage
```

## 🎯 Paramètres Conseillés par Application

### Cinéma/Événementiel (Grave Profond)
```
f_co: 20-40 Hz
D_gorge: 400-500 mm
Type: Exponentielle
Longueur: 5000+ mm
```

### Studio Professionnel (Contrôle)
```
f_co: 50 Hz
D_gorge: 250-300 mm
Type: Hypex
Longueur: 3000-4000 mm
```

### Portable/Compact (Grave Modéré)
```
f_co: 80-100 Hz
D_gorge: 100-150 mm
Type: Hyperbolique
Longueur: 1000-1500 mm
```

### Véhicule (Ultra Compact)
```
f_co: 150-200 Hz
D_gorge: 80-100 mm
Type: Hypex
Longueur: 500-800 mm
```

## ⚠️ Points d'Attention

### Limites Physiques

1. **Longueur réaliste** : Ne dépasse pas l'espace disponible
2. **Diamètre coil** : Doit correspondre au pilote du HP
3. **Épaisseur matériau** : > 5mm pour rigidité
4. **Joints hermétiques** : Critique pour efficacité

### Limitations Numériques

- Calcula jusqu'à ~4000 points (longueur ÷ 1.02 mm)
- Fréquence min 20 Hz (limitation physique)
- Fréquence de coupure : 20 à 20 000 Hz. Certaines combinaisons, notamment avec une grande gorge à haute fréquence, ne permettent pas de calculer le profil.
- La longueur automatique est extrapolée du tableur et n'est pas validée sur toute la plage de fréquence.
- Pas de perte/amortissement modélisé

### Validation

Toujours tester le profil calculé :
1. Vérifier les dimensions physiquement
2. Mesurer l'impédance en studio
3. Comparer réponse fréquentielle attendue/réelle
4. Ajuster si nécessaire

## 📚 Ressources Externes

### Littérature
- "Horn Loudspeaker Design" - Wikipedia
- Papers acoustiques JMLC (si disponibles)

### Logiciels Complémentaires
- **Fusion 360** : CAO pour profil 3D
- **FreeCAD** : CAO open-source
- **Inkscape** : Édition SVG
- **WinSpeakerz** : Modélisation acoustique

### Communautés
- DIY Audio
- AudioXpress forums
- Manufacturers' specifications

---

**Bonne conception ! 🎵**
