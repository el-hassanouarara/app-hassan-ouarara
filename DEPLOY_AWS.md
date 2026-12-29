# Deploying Crown Turf Derby on Amazon Web Services (AWS)

This application is a static React + TypeScript + Vite single-page application (`npm run build` outputs the complete bundle into `dist/`).

---

## Option 1: AWS Amplify Hosting (Recommended)

1. Push this repository to GitHub, GitLab, Bitbucket, or AWS CodeCommit.
2. Open the **AWS Amplify** console and choose **Create new app**.
3. Connect your repository and branch. Amplify automatically detects `/amplify.yml`:
   - Install command: `if [ -f package-lock.json ]; then npm ci; else npm install; fi`
   - Build command: `npm run build`
   - Output directory: `dist`
4. Under **Hosting > Rewrites and redirects**, add an SPA fallback rule so direct refreshes resolve cleanly:
   - Source address: `</^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp)$)([^.]+$)/>`
   - Target address: `/index.html`
   - Type: `200 (Rewrite)`
5. Deploy. Your app will be live on `https://<branch>.<app-id>.amplifyapp.com` (and supports custom domains with free SSL).

### Deploy without Git (Manual Zip Upload)
1. Run locally:
   ```bash
   npm install
   npm run build
   ```
2. Zip the contents of `dist/` and upload directly in **AWS Amplify > Deploy without Git**.

---

## Option 2: Amazon S3 + Amazon CloudFront

1. Build the production bundle:
   ```bash
   npm install
   npm run build
   ```
2. Sync `dist/` to your S3 bucket:
   ```bash
   aws s3 sync dist/ s3://YOUR_BUCKET_NAME --delete
   ```
3. Configure **CloudFront** with your S3 bucket as origin (using Origin Access Control):
   - Default root object: `index.html`
   - Custom error responses: map HTTP `403` and `404` to `/index.html` with response code `200`.
4. Invalidate cache after updates:
   ```bash
   aws cloudfront create-invalidation --distribution-id YOUR_DIST_ID --paths "/*"
   ```
