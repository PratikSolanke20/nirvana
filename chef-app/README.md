# Cafe Nirvana — Chef Kitchen Live App (`chef-app/`)

A dedicated, mobile-first PWA & Capacitor-ready Kitchen Alert App exclusively for the Cafe Nirvana chef.

## Key Capabilities
- **Zero Admin / Billing Exposure**: Displays only kitchen information (Table No., Dine-In / Takeaway, Dish Name, Taste / Topping / Upgrades, Quantity, Water & Call Waiter requests).
- **First-Launch Permission Wizard**: Requests Mobile Push Notifications, unlocks Web Audio Kitchen Bell chimes, verifies Vibration support, and activates Screen Wake Lock on a single tap.
- **Loud Kitchen Brass Bell + Vibration**: Synthesizes distinct bell patterns for **New Orders**, **Water Requests**, and **Call Waiter**, with optional repeat reminder chime until acknowledged.
- **High-Contrast Alert Popups & OS Notifications**: Displays actionable dark notification cards (`✓ MARK PREPARED` / `✓ MARK DONE` / `✕ DISMISS`) synced with today's kitchen dashboard.

## Local Development & Build
```powershell
npm install
npm run build
```

## Deploy Separately on Cloudflare Workers / Pages
Set **Root directory** in Cloudflare to `chef-app`, build command `npm run build`, and output directory `dist` (uses `chef-app/wrangler.jsonc` -> Worker name `nirvana-chef`).

## Optional Native Android APK (Capacitor)
If you want a standalone `.apk` file later:
```powershell
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npm run build
npx cap sync
npx cap open android
```
