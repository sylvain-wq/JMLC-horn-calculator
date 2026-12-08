# 🚀 QUICKSTART - JMLC Horn Calculator

## 5 Minutes pour Commencer

### Étape 1️⃣ : Ouvrir l'Application

```
1. Accédez au dossier: C:\Outils AI\JMLC calculator
2. Double-cliquez sur: index.html
3. L'application s'ouvre dans votre navigateur
```

**✅ Prêt !** Vous voyez l'interface avec le formulaire à gauche et l'espace de visualisation à droite.

---

### Étape 2️⃣ : Ajuster les Paramètres

La plupart des paramètres sont pré-configurés pour **50 Hz** (grave profond).

**Pour tester rapidement** :
- Gardez tous les paramètres par défaut
- Cliquez directement sur **"📊 Calculer"**

**Pour personnaliser** :
- 🎚️ **Vitesse du son** : Entrez la valeur (341-346 m/s selon température)
- 🎚️ **Fréquence de coupure** : Entrez une valeur entre 20 et 20 000 Hz
- 🎚️ **Diamètre gorge** : Plus grand = plus efficace mais plus volumineux
- 📋 **Type de corne** : 
  - **Exponentielle** (défaut) : Réponse lisse
  - **Hypex** : Plus compact
  - **Hyperbolique** : Ultra-compact
- 📋 **Forme bouche** : Ronde (meilleur) ou Carrée (facile à faire)

**Comparer les constructions non circulaires** : choisissez une gorge ou une sortie non circulaire, puis utilisez **Construction non circulaire**. Le **Modèle actuel (référence)** reste le défaut. La **Transition contrôlée C2 (expérimental)** interpole l'aire projetée et les proportions, stabilise la déformation sur le repli et retire le décalage axial ajouté du mode inspiré Iwata. Elle conserve le repli ouvert ; revenez au modèle actuel à gorge ronde pour fermer le rouleau. Comparez les coupes et la vue 3D : aucun gain acoustique n'est démontré.

**Adapter la sortie d'une chambre de compression** : sous l'angle natif 2007, choisissez un des 30 modèles ou **Sur mesure**. Le petit schéma distingue le demi-angle θ de l'angle total 2θ. Confirmez la convention lorsqu'elle est inconnue, notamment pour les deux FaitalPro ; les indications `10+°` et `12°60′` exigent une valeur numérique vérifiée. Les valeurs peuvent être erronées : validez-les avec les spécifications du fabricant.

Choisir un modèle remplit le diamètre de gorge ronde dans l'unité courante : par exemple, HF10AK → 25,4 mm / 1". Il reste modifiable ensuite, sans être réimposé lors des autres réglages. **Sur mesure** et **Sans compensation** conservent le diamètre courant. La forme de gorge et les dimensions d'une gorge rectangulaire ne changent pas.

Le début du horn est automatiquement compensé pour prolonger l'angle du moteur dès le plan de fixation, au diamètre de gorge choisi. **Aucune longueur axiale à régler et aucune pièce d'adaptation ajoutée.** La compensation rejoint le profil JMLC conservé en place, sans translation ni changement de T ; l'angle natif 2007 reste indépendant. Son étendue dépend de la géométrie et peut être importante si les angles diffèrent beaucoup. Le critère de lissage est géométrique, pas une optimisation acoustique. Si la compensation est impossible, réduisez l'angle ou modifiez les paramètres du horn. Pour une gorge rectangulaire, l'angle demandé concerne les deux axes, pas nécessairement la diagonale. Z, S, h et repli restent des références 2007, pas de nouvelles grandeurs acoustiques. Choisissez **Sans compensation** pour retrouver le calcul natif avec le diamètre courant. Aucun gain acoustique n'est démontré.

---

### Étape 3️⃣ : Calculer

```
Cliquez: 📊 CALCULER
⏳ Attente: ~1 seconde
✅ Résultats s'affichent!
```

**Vous voyez** :
1. **Graphique** : Évolution du profil Y et de la surface S
2. **Paramètres calculés** : Surface gorge, rayon de courbure, etc.
3. **Tableau des données** : Tous les 4000 points (cherchable)

---

### Étape 4️⃣ : Explorer les Visualisations

#### 📊 Onglet "Graphique" (Défaut)
- Courbe bleue = Profil Y (hauteur)
- Courbe verte = Surface wavefront
- Montre l'évolution complète de la corne

#### 2️⃣ Onglet "Profil 2D"
- Dessins les **deux moitiés** de la corne (haut/bas symétrique)
- Visualisation du profil à usiner
- Utile pour vérifier les dimensions

#### 3️⃣ Onglet "Données"
- Tableau complet avec tous les points
- Cherchez avec la barre de recherche
- Scroll pour voir tous les 4000 points

---

### Étape 5️⃣ : Exporter

#### 💾 Pour Tour CNC / CAO
```
Cliquez: 💾 EXPORTER XY (DXF)
✅ Fichier téléchargé: corne_acoustique_[date].dxf
📱 Ouvrez dans: AutoCAD, Fusion 360, LibreCAD
```

#### 📋 Pour Excel / Calc
```
Cliquez: 📋 EXPORTER CSV
✅ Fichier téléchargé: corne_acoustique_[date].csv
📊 Ouvrez dans: Excel, LibreOffice Calc, Google Sheets
```

#### 📄 Format Texte Simple
```
Cliquez: 💾 EXPORTER XY (Texte)
✅ Fichier téléchargé: corne_acoustique_[date].txt
📝 Format lisible avec tous les détails
```

---

## 🎯 Exemples Rapides

### Exemple 1 : Grave Profond (Cinéma)
```
Fréquence de coupure: 50 Hz (défaut)
Diamètre gorge: 300 mm (défaut)
Type: Exponentielle (défaut)
👉 Cliquez: Calculer
✅ Profil de ~4m pour grave profond
```

### Exemple 2 : Compact (Installation)
```
Fréquence de coupure: 100 Hz
Diamètre gorge: 150 mm
Type: Hypex
👉 Cliquez: Calculer
✅ Profil de ~2m plus compact
```

### Exemple 3 : Ultra Compact (Auto)
```
Fréquence de coupure: 150 Hz
Diamètre gorge: 100 mm
Type: Hyperbolique
👉 Cliquez: Calculer
✅ Profil de ~1m pour véhicule
```

---

## ❓ Questions Rapides

**Q: Comment modifier la longueur?**
A: 
- La longueur se calcule automatiquement
- Vous pouvez la modifier manuellement dans le champ "Longueur max"
- Plus court = fréquence de coupure plus haute

**Q: Quel format pour mon tour CNC?**
A: 
- **DXF** : Universel, importable dans tous les logiciels CAO
- **SVG** : Pour Inkscape ou navigateurs
- **Texte/CSV** : Format brut x,y pour code custom

**Q: Comment faire un profil 3D?**
A:
1. Exporter en DXF ou SVG
2. Ouvrir dans Fusion 360
3. Extrusion/Révolution pour créer le solide 3D
4. Découper en sections imprimables si besoin

**Q: La longueur est trop grande, comment raccourcir?**
A:
- Réduisez le champ "Longueur max" de 10-15%
- Augmentez la "Fréquence de coupure" un peu
- Utilisez "Hypex" au lieu d "Exponentielle"

**Q: Les données sont-elles précises par rapport à Excel?**
A: 
- ✅ Oui ! Testez avec test.html
- Écart < 0.01% avec le fichier original Excel
- Équations mathématiques identiques

---

## 📚 Documentation Complète

| Fichier | Contenu |
|---------|---------|
| **README.md** | Vue générale, features, installation |
| **DOCUMENTATION_TECHNIQUE.md** | Architecture, code, performance |
| **data/GUIDE_UTILISATION.md** | Paramètres, cas d'usage, interprétation |
| **data/CONFIG.md** | Presets, configurations, tables |
| **test.html** | Tests automatiques pour validation |

---

## 🛠️ Dépannage Rapide

| Problème | Solution |
|----------|----------|
| Navigateur demande téléchargement | Autorisez les téléchargements (normal) |
| Graphique vide | Rafraîchissez (Ctrl+R), vérifiez Internet |
| Boutons export grisés | Calculez d'abord avec "📊 Calculer" |
| Résultats bizarres | Vérifiez les paramètres plausibles |
| Besoin de tableau complet | Allez à l'onglet "Données" |

---

## ⚡ Raccourcis Clavier

```
Ctrl + R    : Rafraîchir la page
F12         : Ouvrir console (debug)
Ctrl + D    : Favori (accès rapide)
```

---

## 💡 Conseils Pro

✅ **Toujours vérifier** la compatibilité des paramètres et le profil calculé
✅ **Tester d'abord** avec paramètres par défaut (50 Hz)
✅ **Exporter en DXF** pour tour CNC / machines
✅ **Exporter en CSV** pour analyse statistique
✅ **Prendre note** des paramètres utilisés (pour reproduction)
✅ **Valider** le profil 2D avant fabrication

---

## 🎓 Prochaines Étapes

1. ✅ Générer le profil de base (cette page)
2. 📐 **Ajuster** les paramètres selon vos besoins
3. 📊 **Exporter** en format usinage (DXF)
4. 🖥️ **Importer** dans CAO (Fusion 360, etc.)
5. 🔧 **Préparer** fichier CNC/usinage
6. 🪵 **Usiner** les deux demi-cornes
7. 🔩 **Assembler** et tester

---

## 📞 Support

**Problème ?**
1. Consultez DOCUMENTATION_TECHNIQUE.md (section Dépannage)
2. Ouvrez test.html pour valider l'installation
3. Vérifiez la console navigateur (F12 → Console)
4. Testez avec les paramètres par défaut

**Besoin de plus de détails ?**
- **Vue générale** → README.md
- **Guide complet** → data/GUIDE_UTILISATION.md
- **Paramètres** → data/CONFIG.md
- **Code/technique** → DOCUMENTATION_TECHNIQUE.md

---

**🎉 C'est tout ! Vous êtes prêt à concevoir vos cornes acoustiques !**

Bonne fabrication ! 🎵

---

**Dernière mise à jour** : 2024
**Version** : 1.0.0
**Base** : Calculatrice JMLC 2007 corrigée. L'angle moteur règle le front d'onde initial, sans imposer la tangente de la paroi ni modifier T.
