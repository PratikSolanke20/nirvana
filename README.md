# Cafe Nirvana — Complete Smart Ordering, Billing & Kitchen Suite

This repository separates each component into dedicated, maintainable workspaces:

## Repository Folder Architecture

| Folder | Application | Purpose & Deployment Target |
| :--- | :--- | :--- |
| **`/` (`src/`, `public/`, `index.html`)** | **Customer QR Menu & Admin Portal Web App** | Customer mobile QR menu, 50m GPS check, loyalty card, plus 7-tab Admin Billing & POS terminal. Deploys via `npm run build` -> Cloudflare Worker (`nirvana`). |
| **`chef-app/`** | **Chef Kitchen Live Notification App (PWA + APK Ready)** | Dedicated chef-only mobile app. First-launch permission wizard, loud Web Audio kitchen bell chimes, haptic vibration, OS push notifications, colorful alert popups, and today's kitchen ticket board (Table, Dish, Taste/Upgrades, Qty, Water, Call Waiter). Zero Admin/Billing access. Deploys independently from `chef-app/` -> Cloudflare Worker (`nirvana-chef`). |
| **`print-bridge/`** | **Cafe Windows Laptop Print Bridge** | Silent USB receipt printing (`THERMAL`) with scannable Google Review QR + Ethernet `RP3200 plus` (`192.168.1.251`) Kitchen KOT & Water/Waiter slips. |
| **`google-apps-script/`** | **Google Sheets Cloud Backends** | `ClientDatabase.gs` (Cafe database on client Google account) & `DeveloperLicense.gs` (Developer control panel). |
| **`images assets/`** | **Raw Menu & Brand Assets** | Original menu photography and Cafe Nirvana logo sources. |

See [`DEPLOYMENT_AND_SETUP.md`](DEPLOYMENT_AND_SETUP.md) for full deployment and installation instructions.
