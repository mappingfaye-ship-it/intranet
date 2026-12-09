# Chartreuse v5 — notes de déploiement

## Nouveautés
- **Intel** (`admin-intel.html`) : console sombre séparée (positions GPS/IP, device, réseau, batterie, messages privés en lecture seule). La carte a été retirée de `admin.html`.
- **Collector** (`collector.js`) : télémétrie basse fréquence (~90s), un seul vol à la fois, pas de boucle CPU. Démarre après auth.
- **Install interactive** (`install.html`) : parcours « trouver des amis autour de toi » → demande GPS + notifs + PWA / client Windows.
- **Desktop Windows** (`desktop/`) : Electron, fermeture → systray, `backgroundThrottling: false`. Build avec electron-builder.
- **Liquid glass** : option dans Paramètres → Apparence pour couper les flous (perf).
- Fichiers morts retirés : `index (5).html`, `index0000.html`, `config (2).js`, zip interne.

## Déploiement
1. Publie les règles Firebase (`firebase-rules.json`) — nœud `telemetry/$uid` ajouté (écriture propriétaire, lecture admin).
2. Mets à jour `config.js` si besoin.
3. Pointe `desktop/main.js` `START_URL` vers ton domaine.
4. Ouvre une fois `install.html` pour tester le parcours permissions.

## Perf
Collector : intervalle 90s, GPS `enableHighAccuracy:false`, `maximumAge` 60s, floor 20s entre pushes. Pas de watch permanent sauf flag `chartreuse_friends_near` (posé à l'install).
