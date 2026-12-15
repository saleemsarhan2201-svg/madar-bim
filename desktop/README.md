# Madar BIM for Windows

The Windows installer packages the `client/` application with Electron. The model editor and its local assets open without a network connection. Cloud sharing, account features and remote AI require a connection to the hosted service and may be unavailable in the desktop window.

## Build

From the repository root on Windows, run `npm ci`, `npm run build`, `npm run check`, then `npm run desktop:build`. The installer appears under `desktop-release/`. GitHub Actions builds and retains the installer as the `madar-bim-windows-installer` artifact.

Projects saved only in browser storage remain in that browser. Download the model JSON from the website and import it into the desktop application to move your work. Keep independent backups of important engineering projects.

The installer is currently unsigned. Windows SmartScreen may display a publisher warning until a code-signing certificate is configured. Engineering outputs still require independent validation before fabrication or construction.
