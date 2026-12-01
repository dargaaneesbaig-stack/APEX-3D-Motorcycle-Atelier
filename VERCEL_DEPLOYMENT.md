# 🚀 How to Deploy the 3D Motorcycle App to Vercel

All required Vercel configuration files have already been created for you:
- `vercel.json` (Optimized routing, headers, and clean URLs)
- `package.json` (Static project metadata)
- `.gitignore` (Clean deployment rules)
- `deploy_vercel.py` (Automated REST API deployer)

Here are the **3 easiest ways** to deploy this app to Vercel:

---

### Option 1: Via GitHub (Recommended & Easiest)

1. Go to [github.com/new](https://github.com/new) and create a new repository called `3d-motorcycle-app`.
2. Upload the files from `c:\Users\ARSHI ANNI\Desktop\3d motorcycle` into the repository:
   - Click **"uploading an existing file"**
   - Drag and drop the files (`index.html`, `style.css`, `app.js`, `favicon.svg`, `vercel.json`, `package.json`, and the `libs/` folder).
   - Click **Commit changes**.
3. Go to [vercel.com/new](https://vercel.com/new):
   - Sign in with your GitHub account.
   - Click **Import** next to `3d-motorcycle-app`.
   - Leave the default settings (Framework: *Other*) and click **Deploy**.
4. Vercel will build and assign you a live production URL (e.g., `https://apex-3d-motorcycle-atelier.vercel.app`) in under 30 seconds!

---

### Option 2: Direct API Deploy using `deploy_vercel.py`

If you have a Vercel account and want to deploy directly from your desktop:

1. Get a Vercel token from [vercel.com/account/tokens](https://vercel.com/account/tokens) (Click *Create Token*).
2. Open a PowerShell terminal in this folder and run:
   ```powershell
   python deploy_vercel.py
   ```
3. Paste your token when prompted.
4. The script will automatically bundle, upload, and deploy the application, printing your live production URL directly in the console!

---

### Option 3: Via Vercel CLI (If Node.js is installed)

If you install [Node.js](https://nodejs.org/):
1. Open PowerShell in this folder.
2. Run:
   ```powershell
   npx vercel --prod
   ```
3. Follow the one-time interactive login in your browser, and your app will be deployed immediately.
