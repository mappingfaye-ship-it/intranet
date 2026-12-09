# Chartreuse Desktop (Windows)

Client Electron : fermeture → systray (comme Discord), présence maintenue, URL de l'app web.

## Build

```bash
cd desktop
npm i
# met l'URL réelle de ton hébergement dans main.js (START_URL) ou :
set CHARTREUSE_URL=https://ton-domaine/app.html
npm run dist
```

Sortie : `dist/Chartreuse Setup.exe` + portable.

Place `icon.ico` (256) dans ce dossier pour l'icône native. Sans fichier, icône verte générée.

Lance avec `--tray` pour démarrer directement en barre des tâches.
