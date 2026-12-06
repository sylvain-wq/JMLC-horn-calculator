let currentLanguage = 'fr';

function tr(fr, en) {
    return currentLanguage === 'en' ? en : fr;
}

const englishText = {
    'Calculatrice de horn acoustique JMLC': 'JMLC Acoustic Horn Calculator',
    'Conception et visualisation de profils de horns acoustiques exponentiels/hyperboliques': 'Design and visualize exponential and hyperbolic acoustic horn profiles',
    "Basé sur la calculatrice de J.M. Le Cléac'h (1998)": "Based on J.M. Le Cléac'h’s calculator (1998)",
    'Configurateur': 'Configuration',
    'Le profil se met à jour automatiquement lorsque vous modifiez les paramètres.': 'The profile updates automatically when parameters change.',
    'Unités de longueur': 'Length units',
    'Millimètres (mm)': 'Millimeters (mm)',
    'Pouces (in)': 'Inches (in)',
    'Vitesse du son (m/s)': 'Speed of sound (m/s)',
    'Fréquence de coupure (Hz)': 'Cutoff frequency (Hz)',
    'Diamètre de la gorge (': 'Throat diameter (',
    'Forme de la gorge': 'Throat shape',
    'Flange de montage': 'Mounting flange',
    'Ajouter une flange à la gorge': 'Add a flange to the throat',
    'Diamètre extérieur de la flange (': 'Outer flange diameter (',
    'Largeur extérieure de la flange (': 'Outer flange width (',
    'Hauteur extérieure de la flange (': 'Outer flange height (',
    'Épaisseur de la flange (': 'Flange thickness (',
    "La gorge commence côté transducteur ; la courbe JMLC traverse la flange et se poursuit dans le horn. Le raccord est à X = 0 et l'angle de repli est mesuré depuis ce raccord. Les exports conservent le profil intérieur complet sans le contour extérieur de la flange.": 'The throat begins on the driver side; the JMLC curve passes through the flange and continues into the horn. The junction is at X = 0 and the fold angle is measured from that junction. Exports retain the complete internal profile without the outer flange outline.',
    "⚠️ La flange n'est pas incluse dans les exports ; le profil intérieur complet est conservé.": '⚠️ The flange is not included in exports; the complete internal profile is retained.',
    'Rotation de la tangente depuis la gorge ou, si la flange est activée, depuis le raccord flange-horn.': 'Tangent rotation from the throat or, when the flange is enabled, from the flange-horn junction.',
    'Ronde': 'Round',
    'Carrée': 'Square',
    'Rectangulaire': 'Rectangular',
    'Inspirée Iwata': 'Iwata-inspired',
    'Largeur horizontale de la gorge (': 'Horizontal throat width (',
    'Hauteur verticale de la gorge (': 'Vertical throat height (',
    'La fermeture du rouleau n\'est pas disponible pour une gorge rectangulaire.': 'Closing the roll is not available for a rectangular throat.',
    'Type de horn': 'Horn type',
    'Exponentielle (T=1)': 'Exponential (T=1)',
    'Hyperbolique (T=0)': 'Hyperbolic (T=0)',
    "Le facteur T est calculé à partir de l'angle personnalisé.": 'T is calculated from the custom angle.',
    'Angle de départ à la gorge': 'Initial throat angle',
    'Automatique (tableur)': 'Automatic (spreadsheet)',
    'Personnalisé': 'Custom',
    "Demi-angle entre l'axe et la paroi (°)": 'Half-angle between axis and wall (°)',
    "En mode personnalisé, le facteur T et donc le type d'expansion sont ajustés.": 'In custom mode, T and the expansion type are adjusted.',
    'Forme de la sortie': 'Mouth shape',
    'Ronde (F=π)': 'Round (F=π)',
    'Carrée (F=4)': 'Square (F=4)',
    'Rectangulaire (gorge ronde)': 'Rectangular (round throat)',
    'Inspirée Iwata (gorge ronde)': 'Iwata-inspired (round throat)',
    'Expansion horizontale (%)': 'Horizontal expansion (%)',
    'Expansion verticale (%)': 'Vertical expansion (%)',
    'Pourcentage de la demi-largeur de chaque axe de référence à la section équivalente.': 'Percentage of each reference axis half-width at the equivalent section.',
    'Ratio de sortie hauteur / largeur (%)': 'Output height / width ratio (%)',
    "Modifier le ratio ajuste l'expansion verticale ; l'expansion horizontale reste fixe.": 'Changing the ratio adjusts vertical expansion while keeping horizontal expansion fixed.',
    'Hauteur / largeur à l’ouverture équivalente (%)': 'Equivalent aperture height / width (%)',
    'La surface projetée est conservée lorsque le ratio change.': 'The projected area is preserved when the ratio changes.',
    'Modèle de raccordement': 'Joining model',
    'Interpolation des deux axes': 'Two-axis interpolation',
    'Profils directionnels (expérimental)': 'Directional profiles (experimental)',
    "Le mode expérimental calcule plusieurs plans à partir de la loi de référence. Aucun des deux modèles n'est validé acoustiquement.": 'The experimental mode calculates several planes from the reference law. Neither model is acoustically validated.',
    'Coupe affichée en 2D': 'Displayed 2D section',
    'Horizontale': 'Horizontal',
    'Verticale': 'Vertical',
    'Diagonale à 45°': 'Diagonal at 45°',
    'Angle personnalisé': 'Custom angle',
    'Angle de coupe :': 'Section angle:',
    'Angle de coupe à exporter :': 'Export section angle:',
    '0° : horizontal ; 90° : vertical.': '0°: horizontal; 90°: vertical.',
    '0° : horizontal ; 90° : vertical. Indépendant de la vue 2D.': '0°: horizontal; 90°: vertical. Independent of the 2D view.',
    "Géométrie approximative non validée acoustiquement ni pour fabrication. Les valeurs S et h sont celles des calculs de référence ; les exports XY contiennent uniquement la coupe choisie pour l'export, pas un modèle 3D.": 'Approximate geometry, not acoustically validated or ready for manufacture. S and h come from the reference calculations; XY exports contain only the section selected for export, not a 3D model.',
    'Angle de repli :': 'Fold angle:',
    'Rotation de la tangente par rapport à son angle initial.': 'Tangent rotation relative to its initial angle.',
    'Fermer le repli en rouleau': 'Close the fold into a roll',
    'Non': 'No',
    'Oui': 'Yes',
    'Longueur de référence (': 'Reference length (',
    "Estimée selon la fréquence et utilisée pour le pas de calcul. Le profil peut la dépasser pour atteindre l'angle choisi.": 'Estimated from the frequency and used for the calculation step. The profile may exceed it to reach the selected angle.',
    'Réinitialiser': 'Reset',
    'Nombre de points à exporter': 'Number of points to export',
    'Pour une moitié du profil, rouleau compris. Moins de points simplifie la courbe : vérifiez le résultat avant usinage.': 'For one half of the profile, including the roll. Fewer points simplify the curve: check the result before machining.',
    'Exporter XY (Texte)': 'Export XY (Text)',
    'Exporter CSV': 'Export CSV',
    'Visualiseur': 'Viewer',
    'Graphique': 'Chart',
    'Profil 2D': '2D profile',
    'Vue 3D': '3D view',
    'Directivité': 'Directivity',
    'Estimation idéale en champ lointain, normalisée à 0 dB sur l’axe : ce n’est pas un gain acoustique absolu.\n                        Ouverture uniformément excitée, supposée plane et rayonnant dans un écran infini.\n                        Le profil, le rouleau, les réflexions et la chambre ne sont pas modélisés.': 'Ideal far-field estimate, normalized to 0 dB on axis; this is not absolute acoustic gain. The aperture is assumed flat and uniformly excited in an infinite baffle. The horn profile, roll, reflections, and driver are not modeled.',
    'L’ouverture équivalente utilise la section maximale des profils de référence avant le rouleau ; elle ne représente pas nécessairement la bouche réelle. Pour les bouches carrée, rectangulaire et inspirée Iwata, la directivité suppose une ouverture rectangulaire idéale aux dimensions équivalentes, sans modéliser les coins arrondis ni les bords courbés.': 'The equivalent aperture uses the maximum section of the reference profiles before the roll; it does not necessarily represent the actual mouth. For square, rectangular and Iwata-inspired mouths, directivity assumes an ideal rectangular aperture of the equivalent dimensions and does not model rounded corners or curved edges.',
    'Fréquence en échelle logarithmique ; angle de +90° à −90°, par paliers de 2,5 dB. Sous −17,5 dB, tout est regroupé dans la dernière couleur. Le dernier graphique fait tourner le plan de coupe de 10° par seconde sur 360°.': 'Logarithmic frequency scale; angle from +90° to −90°, in 2.5 dB steps. Below −17.5 dB, everything is grouped in the last colour. The last plot rotates the cut plane by 10° per second over 360°.',
    'Données': 'Data',
    'Glissez avec la souris pour tourner, utilisez la molette pour zoomer ou les flèches du clavier pour pivoter.': 'Drag to rotate, use the mouse wheel to zoom, or use the arrow keys to rotate.',
    'Surface du horn sans épaisseur de paroi ; flange théorique si activée. À valider avant fabrication.': 'Horn surface without wall thickness; theoretical flange if enabled. Validate before manufacturing.',
    'Réinitialiser la vue': 'Reset view',
    'Aucun profil valide': 'No valid profile',
    'Paramètres calculés': 'Calculated parameters'
};

const dynamicTranslations = [
    [/La vitesse du son doit être entre 320 et 360 m\/s/g, 'Speed of sound must be between 320 and 360 m/s'],
    [/La fréquence de coupure doit être entre 20 et 20 000 Hz/g, 'Cutoff frequency must be between 20 and 20,000 Hz'],
    [/Le diamètre de la gorge doit être entre/g, 'Throat diameter must be between'],
    [/Les dimensions de la gorge doivent être entre/g, 'Throat dimensions must be between'],
    [/Vérifiez les proportions de la bouche et leurs limites\./g, 'Check the mouth proportions and their limits.'],
    [/Ce ratio nécessite une expansion verticale hors des limites de 25 à 300 %\./g, 'This ratio requires vertical expansion outside the 25–300% limits.'],
    [/Axe vertical/g, 'Vertical axis'],
    [/Plan directionnel/g, 'Directional plane'],
    [/Le plan directionnel (.+) traverse l’axe\./g, 'Directional plane $1 crosses the axis.'],
    [/Progression directionnelle invalide\./g, 'Invalid directional progression.'],
    [/Impossible de raccorder les profils selon leur angle de repli\./g, 'Unable to join the profiles by their fold angle.'],
    [/La longueur de référence doit être entre/g, 'Reference length must be between'],
    [/Dimensions de flange invalides\./g, 'Invalid flange dimensions.'],
    [/La flange doit entourer la gorge et son profil sur toute son épaisseur\./g, 'The flange must surround the throat and its profile throughout its thickness.'],
    [/L’angle de repli doit être entre 45 et 360°/g, 'Fold angle must be between 45 and 360°'],
    [/Le demi-angle de gorge doit être entre 0 et 20°/g, 'Throat half-angle must be between 0 and 20°'],
    [/Cette combinaison de paramètres ne permet pas de calculer le profil\. Essayez de réduire le diamètre de gorge ou la fréquence\./g, 'These parameters cannot produce a profile. Try reducing the throat diameter or frequency.'],
    [/Le profil dépasse les limites numériques du calcul\. Réduisez la longueur ou modifiez les autres paramètres\./g, 'The profile exceeds numerical limits. Reduce the length or change the other parameters.'],
    [/L’angle demandé n’a pas été atteint dans la limite de calcul\. Modifiez les paramètres\./g, 'The requested angle was not reached within the calculation limit. Change the parameters.'],
    [/Choisissez un nombre de points valide et attendez la fin du calcul\./g, 'Choose a valid point count and wait for the calculation to finish.'],
    [/Aucun point disponible pour l’export\./g, 'No points available for export.'],
    [/Le nombre de points doit être entre (\d+) et (\d+)\./g, 'Point count must be between $1 and $2.'],
    [/Entrez un nombre entier entre (\d+) et (\d+)\./g, 'Enter a whole number between $1 and $2.'],
    [/(\d+) points générés/g, '$1 points generated'],
    [/points prêts à exporter/g, 'points ready to export'],
    [/Calcul réussi!/g, 'Calculation successful!'],
    [/Mise à jour du profil…/g, 'Updating profile…'],
    [/Erreur de calcul:/g, 'Calculation error:'],
    [/Erreur d'export/g, 'Export error'],
    [/Erreur de copie/g, 'Copy error'],
    [/Erreur:/g, 'Error:'],
    [/Aucune donnée à exporter : vérifiez les paramètres\./g, 'No data to export: check the parameters.'],
    [/Aucune donnée à exporter!/g, 'No data to export!'],
    [/Aucune donnée à copier!/g, 'No data to copy!'],
    [/Aucune donnée à imprimer!/g, 'No data to print!'],
    [/Fichier "([^"]+)" téléchargé avec succès!/g, 'File "$1" downloaded successfully!'],
    [/Fichier DXF exporté avec succès!/g, 'DXF file exported successfully!'],
    [/Fichier SVG exporté avec succès!/g, 'SVG file exported successfully!'],
    [/Données copiées dans le presse-papiers!/g, 'Data copied to the clipboard!'],
    [/Rapport préparé pour impression!/g, 'Report ready for printing!'],
    [/\bet\b/g, 'and']
];

function localizeMessage(message) {
    let text = message.replace(/corne(s)?/gi, match => match[0] === 'C' ? 'Horn' : 'horn');
    if (currentLanguage === 'en') {
        for (const [pattern, replacement] of dynamicTranslations) text = text.replace(pattern, replacement);
    }
    return text;
}

document.addEventListener('DOMContentLoaded', () => {
    const walker = document.createTreeWalker(document.querySelector('.container'), NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
        const node = walker.currentNode;
        const text = node.nodeValue.trim();
        if (englishText[text]) nodes.push({ node, text, original: node.nodeValue });
    }
    const toggle = document.getElementById('language_toggle');
    toggle.addEventListener('click', () => {
        currentLanguage = currentLanguage === 'fr' ? 'en' : 'fr';
        document.documentElement.lang = currentLanguage;
        document.title = tr('JMLC - Calculatrice de horn acoustique', 'JMLC - Acoustic Horn Calculator');
        toggle.textContent = tr('English', 'Français');
        for (const item of nodes) {
            item.node.nodeValue = currentLanguage === 'fr'
                ? item.original : item.original.replace(item.text, englishText[item.text]);
        }
        document.getElementById('search_data').placeholder = tr('Rechercher...', 'Search...');
        document.getElementById('export_point_slider').setAttribute('aria-label', tr('Régler le nombre de points à exporter', 'Adjust the number of points to export'));
        document.getElementById('profile3dCanvas').setAttribute('aria-label', tr('Vue 3D interactive du profil de horn', 'Interactive 3D horn profile'));
        refreshLanguage();
    });
});
