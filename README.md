# 🎵 JMLC Horn Calculator - Calculatrice de horn acoustique

Application web interactive pour concevoir et visualiser des profils de horns acoustiques exponentiels/hyperboliques.

**Basée sur la calculatrice originale de J.M. Le Cléac'h (1998)**

## ✨ Fonctionnalités

### 🎛️ Configurateur
- Ajustement des paramètres acoustiques avec des champs numériques
- Paramètres :
  - Unités de longueur : millimètres ou pouces
  - Vitesse du son (320-360 m/s)
  - Fréquence de coupure (20-20 000 Hz)
  - Diamètre de la gorge (0,01-500 mm)
  - Type de horn : Hypex | Exponentielle | Hyperbolique
  - Demi-angle de gorge : automatique ou personnalisé de 0° à 20°
  - Forme de la bouche : ronde, carrée, rectangulaire à gorge ronde ou inspirée Iwata
  - Rectangle : expansions horizontale et verticale indépendantes (25 à 300 %)
  - Iwata : ratio hauteur/largeur (20 à 200 %, 60 % par défaut)
  - Pour les deux nouvelles formes : coupe 2D et export XY horizontal ou vertical
  - Angle de repli (90° à 360°, mesuré depuis la tangente initiale)
  - Fermeture facultative du repli en rouleau
  - Longueur de référence (0,01-20 000 mm, auto-calculée ou manuelle)

### 📊 Visualiseur Multi-Onglets
1. **Graphique** : Évolution de Y et surface wavefront en fonction de Z
2. **Profil 2D** : Profil symétrique avec cotes hors tout selon X et Y (sans épaisseur de paroi)
3. **Vue 3D** : Surface du horn, orientable à la souris ou au clavier, avec zoom à la molette
4. **Données** : Tableau complet avec recherche des points calculés
5. **Directivité** : Cartes horizontale, verticale et diagonale à 45° idéalisées, de la fréquence de coupure à 20 kHz, normalisées à 0 dB sur l'axe.

### 💾 Export Multiples
- **Texte (.txt)** : Format lisible avec tous les détails
- **CSV (.csv)** : Pour traitement tableur
- **DXF (.dxf)** : Pour tour CNC/CAO
- **SVG (.svg)** : Dessin vectoriel
- **Impression** : Génération de rapport PDF

## 🚀 Démarrage Rapide

### Exécutable Windows

Lancez `dist\JMLC-Calculator.exe` : il ouvre l'application dans le navigateur par défaut, sans installation d'outils de développement ni connexion Internet. Un navigateur moderne et Windows avec .NET Framework 4 sont nécessaires. L'exécutable extrait ses fichiers dans un dossier temporaire à chaque lancement ; ils doivent rester disponibles pendant l'utilisation et pourront être supprimés par le nettoyage des fichiers temporaires de Windows.

L'exécutable n'est pas signé : Windows ou le navigateur peut afficher un avertissement de sécurité. Certains services de courriel bloquent les fichiers `.exe`, même dans une archive ZIP.

Pour reconstruire l'exécutable après modification des sources, exécutez `powershell -ExecutionPolicy Bypass -File windows\build.ps1` sur Windows avec le compilateur .NET Framework 4 installé. Chart.js 3.9.1 est inclus localement sous licence MIT dans `js\vendor`.

### Installation
1. Clonez ou téléchargez le répertoire
2. Ouvrez `index.html` dans votre navigateur (Chrome, Firefox, Edge, Safari)
3. Aucune dépendance externe ni serveur requis !

### Utilisation
1. Choisissez Français ou English, puis ajustez les paramètres : le profil est recalculé automatiquement
2. Explorez les onglets de visualisation (le profil 2D est affiché par défaut)
3. Exportez les données au format de votre choix

À haute fréquence, une gorge plus petite peut être nécessaire : certaines combinaisons de paramètres ne permettent pas de calculer le profil. L'estimation automatique de longueur est une extrapolation du tableur et n'a pas été validée sur toute la plage.
Les valeurs initiales et celles de réinitialisation sont 340 Hz et 50,8 mm (2 pouces) pour la gorge.
Un avertissement apparaît lorsque le diamètre dépasse la limite mathématique du calcul de l'angle initial. Son absence ne garantit pas la validité acoustique du profil.

Le calcul prolonge le profil au-delà de la longueur de référence si nécessaire, jusqu'au premier passage à l'angle choisi. Le dernier point est interpolé. Le pas est adapté et le calcul est limité à 50 000 segments ; une erreur est affichée si l'angle ne peut pas être atteint. Le profil et le repli restent à valider avant fabrication.

L'option « Fermer le repli en rouleau » ferme le bout arrondi sur le point situé un demi-tour avant l'extrémité. Une courbe de Bézier est tangente aux deux segments du profil ; sa taille est calculée automatiquement et ajustée si nécessaire pour éviter les croisements. Si le demi-tour n'existe pas ou si aucun raccord essayé n'évite le profil et l'axe, un avertissement est affiché et le profil reste ouvert. Le rouleau est une construction géométrique théorique, discrétisée en 256 segments et non un cercle exact ; il ne constitue pas une validation pour l'usinage.

Les coordonnées XY du rouleau figurent à la suite du profil dans les exports texte et CSV. Les colonnes Z, S, h et angle du CSV sont vides pour ces points, car ils ne correspondent pas à la loi acoustique. La vue 3D, les dimensions hors tout et les exports DXF/SVG comprennent aussi le rouleau.

Le nombre de points exportés est réglable avec un curseur ou un champ numérique, entre 20 et le maximum disponible (ou le maximum s'il y en a moins de 20), pour une moitié du profil, rouleau compris. Par défaut, tous les points sont exportés. Pour un nombre réduit, les points sont choisis selon la forme pour limiter la simplification, en conservant les extrémités et les jonctions du rouleau. Ce réglage s'applique aux exports texte, CSV, DXF, SVG et au rapport ; la vue et le calcul ne sont pas modifiés. Les exports DXF/SVG comprennent également le profil symétrique. Un avertissement signale les croisements détectés dans le profil simplifié ; avec peu de points, vérifiez toujours le tracé avant fabrication.

Le sélecteur d'unités convertit les longueurs, les surfaces et les exports texte/CSV ; les calculs restent internes en millimètres. La vitesse du son reste exprimée en m/s. La vue 3D est une surface théorique simplifiée, sans épaisseur de paroi ni validation de fabrication.

Les nouvelles formes partent d'un profil rond JMLC de référence et d'une gorge ronde. La transition progressive est définie par le rayon du profil, de la gorge jusqu'à son rayon maximal avant le rouleau. Pour le rectangle, les deux pourcentages multiplient indépendamment ce rayon maximal : 100 % correspond au rayon du profil rond de référence ; la section passe progressivement du cercle au rectangle. Pour l'Iwata, le contour passe progressivement du cercle à une superellipse arrondie, avec un décalage axial des côtés pour évoquer les bords courbés. C'est une construction paramétrique inspirée des images, **pas une reproduction ni une formule Iwata authentique**.

Le ratio Iwata est la hauteur divisée par la largeur de la section correspondant au rayon maximal du profil rond de référence, avant rouleau. Modifier ce ratio conserve la surface de cette section **projetée perpendiculairement à l'axe**, égale à la surface du cercle de référence de rayon maximal. Le bord incurvé n'est pas plan ; cette surface projetée ne représente pas nécessairement l'ouverture physique. La vue 3D est maillée et reste approximative. La forme, le repli et le raccord de rouleau transformés peuvent se croiser ; ils ne sont validés ni acoustiquement ni pour fabrication.

La coupe choisie détermine le profil 2D, ses dimensions et les coordonnées XY exportées. La coupe opposée peut être sélectionnée séparément ; aucun export ne contient la surface 3D complète. Les valeurs Z, S, h et angle restent celles du modèle rond JMLC de référence : elles ne décrivent pas les fronts d'onde réels de la géométrie transformée. Les exports texte les signalent et le CSV utilise des noms de colonnes `reference`. Pour les nouvelles formes, les deux coupes principales sont vérifiées pour les croisements et un avertissement est affiché si nécessaire. Les exports simplifiés sont aussi vérifiés sur la coupe sélectionnée. Ces vérifications ne garantissent pas l'absence de défauts ailleurs dans la surface.

Les cartes de directivité supposent une ouverture plane uniformément excitée dans un écran infini, en champ lointain : ouverture circulaire pour un horn rond, carrée pour un horn carré, et rectangulaire idéale pour les nouvelles formes. Les dimensions équivalentes des nouvelles formes sont celles de la section au rayon maximal du profil rond de référence, avant rouleau. Ce rectangle idéal ne modélise ni les coins arrondis ni les bords courbés ; il ne représente pas nécessairement la bouche physique. Les plans horizontal et vertical sont identiques pour les formes ronde et carrée ; ils peuvent différer pour les nouvelles formes. Le plan diagonal est une coupe à 45° entre les deux. Les cartes montrent les niveaux relatifs à l'axe entre −90° et +90°, avec des graduations de 15° ; les valeurs inférieures à −40 dB sont écrêtées visuellement. La fréquence est logarithmique, de la fréquence de coupure à 20 kHz (une seule fréquence à 20 kHz). Le modèle ne simule ni la chambre, ni les réflexions, ni la géométrie acoustique réelle du profil ou du rouleau ; il ne prédit pas le gain absolu ou le renforcement acoustique réel.

L'angle de gorge est le demi-angle entre l'axe et une paroi. En mode automatique, il est calculé comme dans le tableur. En mode personnalisé, le facteur T est recalculé et le type d'expansion sélectionné n'est plus imposé ; le facteur obtenu peut dépasser 1. Le profil commence au rayon de gorge indiqué, avec une tangente à l'angle choisi. À 0°, le rayon initial est infini (front plan). Cette adaptation est une extension théorique, non validée acoustiquement ni pour la fabrication.
En mode personnalisé ou avec rouleau, les coordonnées du tableau, du rapport et des exports texte/CSV sont affichées avec neuf décimales pour conserver les petits segments, y compris en pouces.

## 📐 Équations Mathématiques

### Surface du Wavefront (Équation Exponentielle-Hyperbolique)

```
S(z) = S₀ × [cosh(mz/2000) + T×sinh(mz/2000)]²
```

Où:
- **S₀** = surface de gorge (mm²)
- **m** = 4π·f_co/c (coefficient de flare)
- **T** = facteur type horn
  - Hypex: 0.707
  - Exponentielle: 1.0
  - Hyperbolique: 0
- **z** = distance axiale depuis la gorge (mm)
- **cosh/sinh** = fonctions hyperboliques

En mode angle personnalisé, avec `h₀ = d_gorge / 2` et `α` le demi-angle :

```
T = 2000 × sin(α) / (m × h₀)
```

Cette relation impose `dh/dz` à la gorge égal à `sin(α)`, avec `z` et `h` en mm. Les coordonnées sont ensuite intégrées au pas de calcul à partir de cette tangente.

### Demi-Largeur du Profil

```
h(z) = √(4·S(z)/F) / 2
```

Où:
- **F** = facteur forme bouche
  - Ronde: π
  - Carrée: 4

### Coordonnées Cartésiennes

```
x(z) = Σ [Δz × cos(θ(z))]
y(z) = Σ [Δz × sin(θ(z))]
```

Où **θ(z)** est l'angle du profil à chaque segment.

## 📁 Structure du Projet

```
JMLC calculator/
├── index.html              # Fichier principal
├── css/
│   └── style.css          # Styles CSS
├── js/
│   ├── calculator.js      # Moteur de calcul
│   ├── profile3d.js       # Visualisation 3D interactive
│   ├── ui.js              # Gestion interface
│   └── export.js          # Fonctions d'export
├── data/                  # Dossier pour données importées
├── export/                # Dossier pour fichiers exportés
└── README.md              # Cette documentation
```

## 🔧 Détails Techniques

### Technologies
- **HTML5** : Structure
- **CSS3** : Styles modernes avec Flexbox/Grid
- **JavaScript (Vanilla)** : Zéro dépendance
- **Chart.js** : Graphiques (CDN)

### Navigateurs Supportés
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

### Performance
- Calcul de ~4000 points en < 100ms
- Responsive sur desktop, tablette, mobile
- Pas de rechargement nécessaire

## 📊 Données Exportées

### Format Texte/CSV
Colonnes exportées :
- **x (mm)** : Coordonnée horizontale du profil
- **y (mm)** : Coordonnée verticale du profil
- **z (mm)** : Distance axiale depuis la gorge
- **S (mm²)** : Surface du wavefront
- **h (mm)** : Demi-largeur du profil
- **angle (rad)** : Angle d'inclinaison

### Format DXF
Structure :
- Polyline supérieure (Profile)
- Polyline inférieure symétrique (Profile_Mirror)
- Compatible avec AutoCAD, Fusion 360, LibreCAD, etc.

## 🎓 Paramètres Types

### Application Basse Fréquence (Exemple: 50 Hz)
```
Vitesse du son: 344 m/s
Fréquence de coupure: 50 Hz
Diamètre gorge: 300 mm
Type: Exponentielle (T=1)
Forme: Ronde (F=π)
Longueur: ~4000 mm
```

### Application Fréquence Moyenne (200 Hz)
```
Vitesse du son: 344 m/s
Fréquence de coupure: 200 Hz
Diamètre gorge: 100 mm
Type: Hypex (T=0.707)
Forme: Carrée (F=4)
Longueur: ~1000 mm
```

## 🐛 Dépannage

### Q: Le calcul ne se termine pas
**A:** Les paramètres générent peut-être trop d'itérations. Réduisez la longueur maximale ou augmentez la fréquence de coupure.

### Q: Les graphiques ne s'affichent pas
**A:** Assurez-vous d'avoir une connexion Internet (Chart.js est chargé via CDN). Rafraîchissez la page.

### Q: Comment utiliser les données avec un tour CNC?
**A:** Exportez au format DXF ou SVG, puis importez dans votre logiciel CAO/CNC. Les coordonnées X,Y définissent le profil.

## 📖 Références

- **Auteur original** : J.M. Le Cléac'h, 1998
- **Sujet** : Conception de horns acoustiques exponentiels hyperboliques
- **Application** : Haut-parleurs d'extrême bas-bas-fréquence (20-500 Hz)

## 📝 Licence

Application créée à partir de la calculatrice JMLC de 1998.
À usage personnel et éducatif.

## 🤝 Contribution

Pour améliorer cette application :
1. Testez avec différents paramètres
2. Rapportez les bugs ou demandes de fonctionnalités
3. Partagez vos conceptions de horns !

## 📧 Support

Pour toute question ou problème :
- Vérifiez la documentation ci-dessus
- Consultez la console navigateur (F12) pour les erreurs
- Testez avec les paramètres par défaut

---

**Profitez du calcul de vos horns acoustiques ! 🎵**

Dernière mise à jour : 2024
