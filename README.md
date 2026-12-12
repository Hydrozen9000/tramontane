# Tramontane

Cadran hybride pour montre Amazfit Balance 2 (Zepp OS), compatible avec les montres Amazfit rondes 480 × 480 dotées d'un baromètre, pensé pour les kitesurfeurs et windsurfeurs de Méditerranée : vent en nœuds avec sa direction, pression atmosphérique réelle mesurée au poignet, boussole, et les infos du quotidien.

![Aperçu du cadran](docs/apercu.png)

## Ce qu'affiche le cadran

- Aiguilles Dauphine, trotteuse dorée, et heure numérique avec les secondes
- Fond bleu nuit soleillé, date dans un guichet à 3 h
- Météo du moment : icône et température
- Pression atmosphérique en hPa, ramenée au niveau de la mer, avec la tendance sur 3 heures : flèche dorée (hausse ou baisse d'au moins 1 hPa), orange (baisse de 3 hPa ou plus), rouge (baisse de 6 hPa ou plus, coup de vent probable)
- Vent en nœuds et direction (flèche vers où souffle le vent, secteur d'origine N, NE, E, SE, S, SO, O, NO)
- Marée, juste sous le vent : coefficient de la prochaine pleine mer et flèche dorée montante ou descendante
- Sous la date, le prochain événement solaire : l'heure du lever tant que le soleil n'est pas levé (et après le coucher), l'heure du coucher dans la journée
- En français si la montre est en français, en anglais sinon (jours, « kn », « W »)
- Boussole à 9 h : un appui ouvre l'appli Boussole de la montre
- Raccourcis : un appui sur la météo ou le vent ouvre les prévisions météo, sur le cœur la fréquence cardiaque, sur la batterie l'état de la batterie, sur les pas l'activité du jour
- En bas : pouls, batterie, pas
- Écran toujours allumé sobre, en gris sur fond noir, pour la batterie

![Écran toujours allumé](docs/ecran-toujours-allume.png)

## Mode spot (appli compagnon « Tramontane Spots »)

L'appli Tramontane Spots, installée sur la montre, permet de choisir un spot de kite parmi votre liste (les flèches ‹ et › en haut de l'appli). La liste se règle dans l'appli Zepp du téléphone (réglages de l'appli Tramontane Spots) : on tape le nom de la plage ou de la ville, l'appli trouve ses coordonnées (jusqu'à 10 spots), et on indique si le spot est en Méditerranée. Le cadran affiche alors les données du spot, en doré le nom du spot au-dessus du vent :

- vent moyen et rafales en nœuds (« 20/33 nd ») et direction, pris dans la prévision Open-Meteo du spot
- icône météo et température du spot
- pression du spot au niveau de la mer, avec la tendance sur 3 heures de la prévision
- heure du prochain lever ou coucher du soleil au spot
- sens de la marée au spot (modèle marin Open-Meteo) ; le coefficient n'est pas affiché pour un spot en Méditerranée

L'appli remet ces données à jour toutes les 30 minutes, même fermée, tant que le téléphone est à portée et connecté. Si elles ont plus de 3 heures, le cadran revient aux données de la montre. Le choix « Ma position », après le dernier spot, désactive le mode spot. Les spots proposés au départ sont dans `appli-spots/utils/defauts.js`.

## Régler l'altitude

La montre mesure la pression là où elle se trouve. Pour la comparer aux cartes météo (1013 hPa, anticyclone, dépression), le cadran la ramène au niveau de la mer à partir de l'altitude du lieu. Il faut donc la régler une fois :

1. Appuyez sur la pression, en haut au centre du cadran.
2. Réglez l'altitude au mètre près avec les boutons −100, −10, −1, +1, +10, +100.
3. Appuyez sur OK.

Deux altitudes sont mémorisées : MAISON et MER. Le bouton doré indique celle qui est utilisée. Avant une session en bord de mer, choisissez MER (0 m par défaut), puis revenez à MAISON en rentrant.

Les altitudes sont enregistrées dans un fichier de la montre et restent après un redémarrage. Vous la trouverez sur Géoportail (clic droit sur votre domicile, « Adresse / coordonnées du lieu »). Par défaut elle vaut 0 m : la pression affichée est alors la pression mesurée, sans correction.

![Réglage de l'altitude](docs/reglage-altitude.png)

## Bon à savoir

- **Vent** : Zepp ne fournit aux cadrans que la force du vent sur l'échelle de Beaufort (0 à 12), issue de la prévision météo de l'endroit où se trouve le téléphone. Le cadran affiche la vitesse moyenne de chaque classe en nœuds : c'est une estimation, sans les rafales. Pour décider d'une session, gardez vos balises et vos prévisions habituelles.
- **Direction du vent** : 8 secteurs de 45°.
- **Coefficient de marée** : calculé dans la montre, sans internet, comme celui du SHOM (Service hydrographique et océanographique de la Marine) : à Brest, sur les seules ondes semi-diurnes, pour la prochaine pleine mer. Il s'appuie sur les constantes harmoniques publiques du marégraphe de Brest (base TICON-3). Comparé aux coefficients publiés pour octobre 2026 à mars 2027, il donne la même valeur à 1 ou 2 près (3 au plus). Le coefficient vaut pour toute la côte de Dunkerque à Saint-Jean-de-Luz ; en Méditerranée il n'a pas de sens pratique.
- **Flèche de marée** : sens de la marée à Brest. Il est à peu près valable (à une heure près) de la Bretagne sud au Pays basque, mais pas en Manche, où la marée est décalée de plusieurs heures. Ce n'est pas un annuaire des marées : pour la sécurité, consultez les horaires officiels du port.
- **Pression** : lue dans le fichier du baromètre de la montre. Cette méthode n'est pas officielle chez Zepp. Si elle ne fonctionne pas sur votre montre, un tiret s'affiche.
- **Boussole** : le raccourci vers l'appli Boussole n'est pas officiel non plus. S'il ne répond pas, le reste du cadran fonctionne normalement.
- **Tendance sur 3 heures** : le cadran note la pression toutes les demi-heures quand il est affiché. Juste après l'installation, la flèche n'apparaît qu'au bout de 3 heures. Une montée en altitude fait aussi baisser la pression et peut déclencher l'alerte : elle n'est fiable que si vous restez au même endroit.
- Une montée en altitude fait baisser la pression affichée sans que la météo change : la valeur n'est juste qu'à l'altitude réglée.

## Installation (mode développeur)

1. Dans l'appli Zepp : Profil > Paramètres > À propos, appuyez 7 fois sur le logo Zepp pour activer le mode développeur.
2. Sur un PC Windows : double-cliquez sur `tools/installer-windows.bat`. Il installe Node.js 22 portable et l'outil Zepp, ouvre la connexion à votre compte Zepp, puis affiche un QR code.
3. Dans l'appli Zepp : Périphérique > Mode développeur > +, scannez le QR code, puis Installer.
4. Pour le mode spot : double-cliquez sur `tools/installer-appli-spots.bat`, scannez le QR code de la même façon, puis ouvrez l'appli Tramontane Spots sur la montre et choisissez un spot.

Avec Node.js 22 déjà installé, ailleurs que sous Windows :

```
npm install -g @zeppos/zeus-cli
zeus login
zeus preview -t "Amazfit Balance 2" --js2bin false
```

## Structure

- `watchface/index.js` : le code du cadran (API Zepp OS 1.0)
- `appli-spots/` : l'appli compagnon Tramontane Spots (API Zepp OS 3.0) ; les spots d'exemple sont dans `appli-spots/utils/defauts.js`, l'écran de réglages du téléphone dans `appli-spots/setting/`
- `assets/common/` : images (chiffres, aiguilles, icônes, fonds)
- `tools/gen.py` et `tools/styles.py` : génèrent toutes les images (Python, Pillow, cairocffi)
- `tools/preview.py` : génère les aperçus

## Licence

MIT. © Hydrozen9000 2026. Vous pouvez réutiliser et modifier ce cadran, à condition de garder la mention du copyright et de la licence.

---

**English summary.** Tramontane is a hybrid watch face for the Amazfit Balance 2 (Zepp OS), made for Mediterranean kitesurfers: wind in knots with direction, sea-level pressure from the watch barometer (set your altitude by tapping the pressure), compass shortcut, weather, heart rate, battery and steps. Wind speed is estimated from the Beaufort level provided by Zepp. MIT licensed.
