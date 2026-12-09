# Cafe Nirvana — Full Deployment & Cafe Setup Guide

## 1. Portal Links (Once Deployed on Cloudflare Pages)
Replace `<your-app>.pages.dev` with your live Cloudflare Pages domain (or custom domain):
- **Admin Portal**: `https://<your-app>.pages.dev/admin`
  - **Login ID**: `9356300657`
  - **Password**: `neeraj@cafe`
- **Customer QR Ordering Portal**: `https://<your-app>.pages.dev/?t=<secureTableToken>`
  - Generate & download each table's tamper-proof QR sticker (PNG / JPG / PDF) from **Admin Portal -> Tables & QR Codes**.
  - Plain `?table=5` URLs are intentionally disabled so customers cannot switch table numbers by editing the URL.

---

## 2. Client's Google Sheet Database (Zero Cost, Dedicated Per Cafe)
Running each cafe on the **client's own Google account** keeps their daily orders, bills, expenses, loyalty stamps, and products isolated within their own Google Apps Script quota:
1. Sign into the **Client's Google Account** and create a new Google Sheet named `Cafe_Nirvana_Database`.
2. Open **Extensions -> Apps Script**.
3. Copy the entire contents of [`google-apps-script/ClientDatabase.gs`](google-apps-script/ClientDatabase.gs) into `Code.gs` and save (**Ctrl + S**).
4. **Important to generate the tabs immediately**:
   - In Apps Script, select **`setupSheets`** in the top function dropdown and click **Run** (accept permissions once), **OR** refresh the `Cafe_Nirvana_Database` Google Sheet tab — all 6 styled tabs (`Orders`, `Products`, `Tables`, `Expenses`, `Loyalty`, `ServiceRequests`) will appear automatically!
5. Click **Deploy -> New deployment -> Web app**:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
6. Copy the Web App `/exec` URL (`CLIENT_APPS_SCRIPT_URL`). When the app first syncs with this URL, it automatically seeds all 88 menu items and 20 tables into `Products` and `Tables`.

---

## 3. Developer License Control Sheet (Your Google Account)
Host this on **your own (Pratik Solanke's) Google Account** with built-in **3-State Control (`active`, `warning`, `suspended`)** and custom messages:
1. Sign into **Your Google Account** and create a Google Sheet named `Nirvana_Developer_Licenses`.
2. Open **Extensions -> Apps Script**, paste [`google-apps-script/DeveloperLicense.gs`](google-apps-script/DeveloperLicense.gs), and save (**Ctrl + S**).
3. Select **`setupLicenseSheet`** in the Apps Script top dropdown and click **Run** (or refresh your Google Sheet) — it automatically builds the **`Licenses`** tab with styled headers, Row 2 for `CAFE_NIRVANA_MH25`, a dropdown for `active` / `warning` / `suspended`, and columns for `activeMessage`, `warningMessage`, and `suspendedMessage` (zero manual typing needed!).
4. Click **Deploy -> New deployment -> Web app** (`Execute as: Me`, `Who has access: Anyone`).
5. Copy the Web App `/exec` URL (`LICENSE_APPS_SCRIPT_URL`).
6. **To switch states anytime**:
   - Open your `Licenses` tab -> pick **`active`**, **`warning`**, or **`suspended`** in column C (`status`), and edit the corresponding custom message in columns D, E, or F!

---

## 4. Upload to GitHub & Deploy on Cloudflare Pages
1. Initialize and push this folder (`E:\works\Anti gravity Project\Nirvana`) to GitHub:
   ```powershell
   git init
   git add .
   git commit -m "Cafe Nirvana Smart Ordering & Billing System"
   git branch -M main
   git remote add origin https://github.com/<your-username>/cafe-nirvana.git
   git push -u origin main
   ```
2. Open **Cloudflare Dashboard -> Workers & Pages -> Create -> Pages -> Connect to Git** and choose `cafe-nirvana`.
3. Build settings:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Add **Environment Variables** in Cloudflare Pages (**Settings -> Environment Variables**):
   - `VITE_CLIENT_APPS_SCRIPT_URL` = *(Client Sheet `/exec` URL from Step 2)*
   - `VITE_LICENSE_APPS_SCRIPT_URL` = *(Developer License `/exec` URL from Step 3)*
   - `VITE_CLIENT_ID` = `CAFE_NIRVANA_MH25`
5. Click **Save and Deploy**. (`public/_redirects` handles `/admin` and `/?t=...` automatically.)
   *(Tip: You can also update both Google Apps Script URLs anytime inside Admin Portal -> Settings gear icon without rebuilding!)*

---

## 5. Cafe Windows Laptop & Silent Thermal Printing Setup
To eliminate the Windows "Select Printer" dialog and print silently to both printers:
- **Billing Counter Printer**: USB Thermal Printer (`THERMAL Receipt Printer`, shared as `THERMAL`).
- **Kitchen Printer**: Ethernet `RP3200 plus` at IP `192.168.1.251` (connected to the same Airtel cafe router).

### Setup on the Cafe Billing Laptop:
1. Ensure **Node.js** is installed on the cafe laptop.
2. Double-click [`print-bridge/start-print-bridge.bat`](print-bridge/start-print-bridge.bat).
   - Keep this lightweight window minimized while the cafe is open (or place a shortcut to `start-print-bridge.bat` in `Win + R` -> `shell:startup` so it launches automatically when the laptop turns on).
   - It uses the **Win32 Raw Printer API** (`winspool.drv`) directly against `THERMAL Receipt Printer` / share `THERMAL` — **no Select Printer popup and no SMB permission errors**.
3. Open **Admin Portal -> Settings gear icon** and click **Test USB Print** to verify the receipt + crisp **Google Review QR** prints immediately.
4. From then on:
   - Orders placed via Table QR (after 50m GPS check) or Counter POS -> auto-print Kitchen KOT (`Table No.`, `Dish`, `Qty`) on `RP3200 plus` (`192.168.1.251`).
   - Water / Call Waiter -> auto-print service slip (`WATER REQUEST` / `CALL WAITER` + `Table No.`) on `RP3200 plus`.
   - Billing -> Click **Print Bill** -> pick `Cash` / `UPI` / `Zomato` / `Swiggy` / `Uber Eats` -> **instant silent thermal print on `THERMAL`**!

---

## 6. Chef Kitchen Mobile App (`chef-app/`) Setup & Deployment
The Chef app is isolated in [`chef-app/`](chef-app/) so the chef has **zero access** to Admin, Billing, Expenses, or Reports.

### A. Deploy on Cloudflare Workers / Pages (Separate Worker `nirvana-chef`)
1. In **Cloudflare Dashboard -> Workers & Pages -> Create**, connect the same `PratikSolanke20/nirvana` GitHub repository.
2. Name the project **`nirvana-chef`** (matches `chef-app/wrangler.jsonc`).
3. Set **Root directory (Path)** to `chef-app`, **Build command** to `npm run build`, and **Deploy command / Output directory** to `npx wrangler deploy` / `dist`.
4. Deploy -> You get a dedicated chef link such as `https://nirvana-chef.<your-subdomain>.workers.dev`.

### B. Install on Chef's Android Mobile Phone

**Option 1 — Direct APK File (Send via WhatsApp):**
1. Send [`chef-app/release/Cafe-Nirvana-Chef.apk`](chef-app/release/Cafe-Nirvana-Chef.apk) (~3.97 MB) to the chef's phone on WhatsApp.
2. Tap the APK on WhatsApp -> tap **Install** (allow "Install unknown apps" from WhatsApp once if prompted).
3. Open **Cafe Nirvana Chef** -> tap **"Allow All & Activate Chef Bell"** to grant native Android notifications & bell sound!

**Option 2 — Chrome PWA Install (from Cloudflare link):**
1. Open Chrome on the chef's Android phone and visit the deployed Chef App link (`https://nirvana-chef.<your-subdomain>.workers.dev`).
2. Tap **"Allow All & Activate Chef Bell"** on the first-launch permission screen (grants Notifications, Audio Bell, Vibration, and Screen Wake Lock).
3. Tap Chrome menu (`⋮`) -> **Add to Home screen -> Install** so it launches full-screen like a native app on the chef's phone!
   *(Keep mobile media/notification volume up and battery optimization set to "Unrestricted" on the chef's phone.)*
