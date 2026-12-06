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
  - Gorge ronde : diamètre ; gorge rectangulaire : largeur et hauteur (0,01-500 mm)
  - Type de horn : Hypex | Exponentielle | Hyperbolique
  - Demi-angle de gorge : automatique ou personnalisé de 0° à 20°
  - Flange de montage facultative : diamètre extérieur pour une gorge ronde, largeur et hauteur extérieures pour une gorge rectangulaire, et épaisseur
  - Forme de la sortie : ronde, carrée, rectangulaire ou inspirée Iwata, sélectionnée par icônes
  - Rectangle : expansions horizontale et verticale indépendantes (25 à 300 %)
  - Iwata : ratio hauteur/largeur (20 à 200 %, 60 % par défaut)
  - Coupe affichée en 2D et coupe exportée : angles indépendants réglables de 0° à 90°
  - Angle de repli (45° à 360°, mesuré depuis la tangente initiale)
  - Fermeture facultative du repli en rouleau
  - Longueur de référence calculée automatiquement selon la fréquence pour déterminer le pas de calcul

### 📊 Visualiseur Multi-Onglets
Sur grand écran, le visualiseur dispose d'une colonne élargie et reste visible pendant le défilement du configurateur. Les paramètres calculés sont masqués par défaut : cliquez sur la petite flèche à côté du titre pour les afficher. Son contenu peut défiler séparément. Sur mobile, les deux panneaux restent empilés.

Le bouton « Aide : comment utiliser le générateur » ouvre un guide en quatre étapes. Les flèches indiquent les commandes concernées ; le guide peut être fermé à tout moment.

1. **Graphique** : Évolution de Y et surface wavefront en fonction de Z
2. **Vue et création de profil 2D** : Profil symétrique avec cotes selon X et Y, contour extérieur de paroi en orange et exports de coupe XY et CSV. Lorsqu'une flange est activée, sa vue arrière côté moteur montre la gorge et les trous. Le contour représente la coupe du maillage 3D, approximative et sans garantie de validité STEP ; les cotes et exports de coupe restent ceux du profil initial.
3. **Vue et création d’objet 3D** : Horn orientable à la souris ou au clavier, avec zoom à la molette et épaisseur de paroi extérieure réglable (0 par défaut)
4. **Données** : Tableau complet avec recherche des points calculés
5. **Directivité** : Cartes horizontale, verticale et diagonale à 45° idéalisées, de la fréquence de coupure à 20 kHz, normalisées à 0 dB sur l'axe.

### 💾 Export Multiples
- **Texte (.txt)** : Format lisible avec tous les détails
- **CSV (.csv)** : Pour traitement tableur
- **DXF (.dxf)** : Pour tour CNC/CAO
- **SVG (.svg)** : Dessin vectoriel
- **STEP (.step)** : Solide 3D avec paroi extérieure et flange fusionnée, depuis le bouton de la vue 3D après saisie d'une épaisseur positive
- **Impression** : Génération de rapport PDF

## 🚀 Démarrage Rapide

### Exécutable Windows

Lancez `dist\JMLC-Calculator.exe` : il ouvre l'application dans le navigateur par défaut, sans installation d'outils de développement ni connexion Internet. Un navigateur moderne et Windows avec .NET Framework 4 sont nécessaires. L'exécutable extrait ses fichiers dans un dossier temporaire à chaque lancement ; ils doivent rester disponibles pendant l'utilisation et pourront être supprimés par le nettoyage des fichiers temporaires de Windows.

L'exécutable n'est pas signé : Windows ou le navigateur peut afficher un avertissement de sécurité. Certains services de courriel bloquent les fichiers `.exe`, même dans une archive ZIP.

Pour reconstruire l'exécutable après modification des sources, exécutez `powershell -ExecutionPolicy Bypass -File windows\build.ps1` sur Windows avec le compilateur .NET Framework 4 installé. Chart.js 3.9.1 est inclus localement sous licence MIT dans `js\vendor`.

L'export STEP utilise Replicad 1.2.1 (MIT) et son moteur OpenCascade 1.2.1 (LGPL-2.1), inclus localement et chargés au premier export uniquement. Le moteur et le binaire WASM encodé représentent environ 31 Mo. Aucun profil n'est envoyé à un service distant. Les licences et références de sources sont incluses dans `js\vendor\cad.NOTICES.txt`. Pour régénérer ces fichiers avec Node/npm : `npm install`, puis `npm run vendor:cad`. Le chargeur est adapté en script classique avec instanciation WASM asynchrone pour fonctionner aussi depuis `file://`.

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

L'option « Fermer le repli en rouleau » ferme le bout arrondi sur le point situé un demi-tour avant l'extrémité. Une courbe de Bézier est tangente aux deux segments du profil ; sa taille est calculée automatiquement et ajustée si nécessaire pour éviter les croisements. Si le demi-tour n'existe pas ou si aucun raccord essayé n'évite le profil et l'axe, un avertissement est affiché et le profil reste ouvert. Le rouleau est une construction géométrique théorique, discrétisée en 256 segments et non un cercle exact ; il ne constitue pas une validation pour l'usinage. La fermeture est désactivée pour une gorge rectangulaire : les deux raccords ne constituent pas encore une surface fermée commune.

Les coordonnées XY du rouleau figurent à la suite du profil dans les exports texte et CSV. Les colonnes Z, S, h et angle du CSV sont vides pour ces points, car ils ne correspondent pas à la loi acoustique. La vue 3D, les dimensions hors tout et les exports DXF/SVG comprennent aussi le rouleau.

Le nombre de points exportés est réglable avec un curseur ou un champ numérique, entre 20 et le maximum disponible (ou le maximum s'il y en a moins de 20), pour une moitié du profil, rouleau compris. Par défaut, tous les points sont exportés. Pour un nombre réduit, les points sont choisis selon la forme pour limiter la simplification, en conservant les extrémités et les jonctions du rouleau. Ce réglage s'applique aux exports texte, CSV, DXF, SVG et au rapport ; la vue et le calcul ne sont pas modifiés. Les exports DXF/SVG comprennent également le profil symétrique. Un avertissement signale les croisements détectés dans le profil simplifié ; avec peu de points, vérifiez toujours le tracé avant fabrication.

Le sélecteur d'unités convertit les longueurs, les surfaces et les exports texte/CSV ; les calculs restent internes en millimètres. La vitesse du son reste exprimée en m/s. L'épaisseur de paroi de la vue 3D ajoute une surface extérieure suivant les normales du maillage et ferme les bords à la gorge et à la sortie. Le profil intérieur calculé, les cotes 2D, la directivité et les exports restent inchangés. La flange garde ses dimensions. Cette représentation est approximative aux coins et aux replis ; elle ne détecte pas les intersections de la matière ni ne valide les raccords de flange ou la fabrication.

La flange facultative contient le début du profil : les dimensions de gorge saisies s'appliquent à sa face côté transducteur, et le horn prend le relais à la fin de son épaisseur, sans superposition. Le raccord est à X = 0 et la flange se trouve à gauche. La courbe JMLC et son angle restent continus au raccord ; l'angle de repli demandé est mesuré depuis ce raccord. La longueur totale inclut la flange ; selon la géométrie et le repli, les dimensions de sortie peuvent varier légèrement. Son contour extérieur doit entourer le profil sur toute cette épaisseur. La gorge est plane lorsque la flange est activée ; sans flange, le calcul initial reste inchangé. Les exports de coupe et rapports conservent le profil intérieur complet, y compris la portion traversant la flange, mais pas son contour extérieur. La géométrie entre les axes reste une approximation, notamment en mode directionnel ; surfaces, angles, dimensions et fixations doivent être vérifiés avant fabrication.

Le STEP constitue une exception aux exports de coupe : il contient le volume complet de la paroi et, si activée, de la flange, fusionnés en un seul solide CAO vérifié. Le diamètre et l'épaisseur propres de la flange restent inchangés. Le bouton est activé lorsqu'un profil valide et une épaisseur de paroi strictement positive sont disponibles. Le STEP est toujours en millimètres et utilise la géométrie au lancement de l'export, indépendamment de la coupe et du nombre de points choisis pour les exports XY. Il reprend la discrétisation de la vue 3D : profils ronds construits par révolution, autres formes facettées. Une géométrie croisée, non fermée ou qui produit plusieurs solides est refusée avec un message explicite. Dans Onshape ou un autre logiciel CAO, importer le STEP donne une pièce de base, pas l'historique paramétrique du calculateur. Ces vérifications ne constituent pas une validation acoustique ou de fabrication. Le test STEP facultatif dans `test.html` vérifie les volumes, la réimportation et la conservation du passage intérieur.

Pour une flange ronde, un perçage facultatif est disponible pour les moteurs B&C DE250 (2 trous M6 sur cercle de 76 mm ou 3 trous M6 sur cercle de 57 mm), JBL 2446 / EV DH1A (4 trous 1/4-20 sur cercle de 101,6 mm) et EV N/DYM-1MT (4 trous 1/4-20 sur cercle de 88,9 mm). Les sources sont les fiches [B&C DE250](https://bcspeakers.com/en/products/hf-driver/1-0/8/de250.pdf), [JBL 2446](https://www.soundservice.gr/jblfiles/woofer-drivers-components/jbl_2446.pdf), [EV DH1A](https://products.electrovoice.com/binary/DH1A%20Engineering%20Data%20Sheet.pdf) et [EV N/DYM-1MT](https://products.electrovoice.com/binary/NDYM-1MT%20Engineering%20Data%20Sheet.pdf). Ces dimensions ne garantissent pas la compatibilité avec tous les moteurs du même diamètre : comparer avec leur fiche ou les mesurer. Les trous sont lisses et traversants, sans filetage ; leurs diamètres par défaut (6,6 mm pour M6, 7 mm pour 1/4″) sont modifiables selon les vis et le procédé d'impression. La rotation de 0 à 90° concerne les trous des flanges rondes, pas leur contour. Ils figurent dans la vue 3D et le STEP ; la vue 2D montre leur projection en pointillés bleus, même si le plan de coupe ne traverse pas les trous. Les exports de coupe 2D ne contiennent pas la flange. Un trou qui dépasserait du bord ou toucherait l'enveloppe maximale de la gorge est refusé ; ce contrôle conservateur peut rejeter certains placements possibles sur les gorges non rondes. Vérifiez aussi l'épaisseur de matière restante et le support du moteur avant fabrication.

Pour une flange ronde, « Sur mesure » définit le diamètre du cercle de perçage, de 1 à 100 trous régulièrement espacés et leur diamètre. Pour une flange rectangulaire ou carrée, « Sur mesure » place quatre trous sur les axes : deux à gauche et à droite à la distance X du centre, et deux en haut et en bas à la distance Y. Le diamètre est commun aux quatre trous ; il n'y a pas de rotation. Les deux décalages et le diamètre suivent l'unité sélectionnée. L'enveloppe horizontale et verticale de la gorge sur l'épaisseur de la flange sert à vérifier les trous sur leurs axes.

Pour un horn rond avec rouleau, les chevauchements de la paroi sont fusionnés dans la coupe avant révolution. Si la matière recouvre le profil intérieur échantillonné, l'export est refusé et les portions détectées sont indiquées en pointillé rouge dans les vues 2D et 3D ; elles disparaissent lorsque les paramètres changent. Cette vérification utilise le maillage et des tolérances numériques : elle ne garantit pas la géométrie analytique ni la fabrication. Les formes non rondes n'utilisent pas cette fusion ni cette détection.

Les formes facettées conservent leurs arêtes lors de la fusion : le nettoyage automatique des faces coplanaires peut invalider certains raccords de flange. Ces STEP peuvent être volumineux (plus de 100 Mo) et longs à importer ou à modifier ; ce ne sont pas des surfaces lisses paramétriques.

Après génération, cliquez sur « Télécharger le STEP préparé ». Le lien explicite évite de dépendre d'un téléchargement automatique après une longue opération CAO. Changer les paramètres ou l'épaisseur invalide le fichier préparé ; si la génération est en cours, son résultat est écarté avec un avertissement. Régénérez-le avant de télécharger. Les tests d'interface STEP dans `tests/step-export.test.cjs` se lancent avec `node --test`, sans charger le moteur CAO.

Pour une gorge rectangulaire de largeur W et de hauteur H, deux profils JMLC distincts sont calculés avec la surface de gorge commune `S₀ = W × H`, les demi-dimensions respectives `W/2` et `H/2`, et les facteurs `F_H = 4H/W` et `F_V = 4W/H`. En mode angle personnalisé, le facteur T est recalculé séparément pour chaque axe. Les profils sont raccordés progressivement selon leur progression de repli ; leurs distances Z correspondantes peuvent différer. Le calcul numérique peut brièvement inverser l'angle : la synchronisation utilise son maximum cumulé avec un petit terme de distance (0,0001 rad) pour éviter des points répétés. Les axes et la géométrie interpolée constituent une extension théorique, **pas une simulation acoustique 3D validée**.

Pour une gorge et une bouche rectangulaires, le sélecteur « Modèle de raccordement » utilise par défaut les **profils directionnels expérimentaux** ; l'interpolation précédente des deux axes reste disponible. Les profils directionnels appliquent la même loi de référence à des plans espacés de 5°, ainsi qu'au plan passant par le coin de la gorge ; les autres directions sont interpolées. Les profils sont raccordés selon leur progression de repli, et les expansions restent des transformations géométriques. La référence directionnelle est une hypothèse dérivée du tableur, pas une solution 3D qu'il fournit : un meilleur accord numérique avec elle ne démontre ni sa validité acoustique ni l'absence de croisements. Le graphique comparatif local `export\validation-rotation-jmlc.html` reproduit le cas étudié à 800 Hz et indique ses limites.

Pour une gorge ronde, la référence est le calcul JMLC circulaire. La bouche carrée est désormais raccordée progressivement à cette gorge ronde ; contrairement à l'ancien mode carré, la surface de gorge est donc circulaire. Les pourcentages du rectangle multiplient indépendamment les demi-dimensions des profils de référence à leur section équivalente. Son champ de ratio hauteur/largeur ajuste l'expansion verticale en conservant l'horizontale ; un ratio exigeant une expansion verticale hors de 25 à 300 % est refusé. Pour l'Iwata, le contour évolue progressivement vers une superellipse arrondie avec un décalage axial des côtés. C'est une construction paramétrique inspirée des images, **pas une reproduction ni une formule Iwata authentique**.

Le ratio Iwata est la hauteur divisée par la largeur de la section équivalente avant rouleau. Pour une gorge ronde, celle-ci est définie par le rayon maximal du profil de référence ; pour une gorge rectangulaire, c'est la section où le produit des demi-dimensions des deux profils raccordés est maximal. Modifier le ratio conserve la surface **projetée perpendiculairement à l'axe**, égale respectivement à πr² ou à π·demi-largeur·demi-hauteur des profils de référence à cette section. Le bord incurvé n'est pas plan : cette surface projetée ne représente pas nécessairement l'ouverture physique. La vue 3D est maillée et reste approximative ; aucune de ces formes n'est validée pour fabrication.

Le visualiseur 2D et la zone d'export disposent chacun d'un curseur indépendant pour choisir leur coupe de 0° (horizontal) à 90° (vertical), par pas de 1°. Le visualiseur conserve les raccourcis horizontal, vertical et diagonal à 45°. La coupe affichée détermine le profil 2D et ses dimensions ; la coupe d'export détermine les coordonnées XY et les dimensions des fichiers et rapports exportés. Pour une gorge et une sortie rondes, les coupes sont identiques par symétrie. Les exports de coupe ne contiennent pas la surface 3D complète ; seul le STEP exporte le solide entier. Z, S, h et angle sont des valeurs des calculs de référence, interpolées selon le modèle choisi : elles ne décrivent pas les fronts d'onde réels de la surface transformée. Les exports texte les signalent et le CSV utilise des noms de colonnes `reference`. Les trois coupes principales, la coupe affichée personnalisée et la coupe exportée sont vérifiées pour les croisements ; ces vérifications ne garantissent pas l'absence de défauts ailleurs dans la surface.

Les cartes de directivité supposent une ouverture plane uniformément excitée dans un écran infini, en champ lointain : ouverture circulaire pour une bouche ronde et rectangulaire idéale pour les autres formes. Les dimensions utilisées sont celles de la section équivalente décrite ci-dessus. Ce modèle ne tient pas compte des coins arrondis ni des bords courbés et ne représente pas nécessairement la bouche physique. Les plans horizontal et vertical peuvent différer ; le plan diagonal est une coupe à 45° entre les deux. Les cartes montrent les niveaux relatifs à l'axe entre −90° et +90°, avec des graduations de 15° ; les valeurs inférieures à −40 dB sont écrêtées visuellement. La fréquence est logarithmique, de la fréquence de coupure à 20 kHz. Le modèle ne simule ni la chambre, ni les réflexions, ni la géométrie acoustique réelle ; il ne prédit pas le gain absolu ou le renforcement acoustique réel.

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

Où **F** est le facteur de la référence de calcul : π pour une gorge ronde ; pour une gorge rectangulaire, `F_H = 4H/W` et `F_V = 4W/H`. Les sections 3D transformées ne sont pas déduites de cette relation seule.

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
