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
**Base** : Calculatrice JMLC 1998
