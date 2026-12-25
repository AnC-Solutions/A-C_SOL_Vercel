# A&C Solutions — Vercel edition
Separate full project based on GitHub commit `1d879055ad833ea13eae49b0f229840538e3deb5` (original application 1.9.6). All original tracked files and assets were copied and verified against their Git blob hashes before modification. The original repo and working Render deployment have not been changed.

## Deploy a separate copy
1. Extract the ZIP, including hidden files, into a NEW private GitHub repository (for example, A-C-Solutions-Vercel). Do not upload over the original Render repository.
2. Open Vercel and import the new repository as a new project. If using the existing Vercel project instead, reconnect its Git repository to the NEW repo; the original Render repo must stay unchanged.
3. Root Directory: repository root (`./`). Framework preset: Other (the explicit `vercel.json` routes all requests to one Node function). Install command: `npm ci` or default. Leave Build and Output Directory unset/default; there is no frontend compilation. Use a supported Node.js version, such as 22.x or 24.x. The included Vercel build file explicitly bundles `public/**`.
4. Copy the same environment-variable names and existing appropriate values from your Render settings into Vercel Production and Preview environment variables. Do not paste actual credentials into GitHub. `.env.example` is a reference list only. At minimum, provide the existing `MONGODB_URI` and `JWT_SECRET` (32+ characters). Copy the Cloudinary and email provider variables for those features. `NODE_ENV=production` is normally supplied by Vercel. Vercel-managed deployment hostnames are included automatically when exposed; if using a custom domain, include it in the existing `CORS_ORIGINS` value. Review MongoDB network access for Vercel.
5. Deploy. Check `/`, `/api/health`, login, profile, attendance, leave, and an authenticated report export. Health tests the function startup rather than database connectivity; an authenticated endpoint verifies MongoDB.
6. Do not switch the public company domain until a Preview deployment has passed your tests.

## What changed
- `api/index.js`: dedicated Vercel request handler, no persistent listener on invocation and no background timers. MongoDB connects on demand with a reused, small connection pool. Failed connections yield a controlled 503, not a crashed process.
- The original Render entry point remains present for reference/local startup, but Vercel uses the explicit `api/index.js` function instead. It does not run destructive migrations, seed administrators or rotate administrator credentials during cold starts. The existing admin account remains in MongoDB.
- Upload parsing uses buffers instead of creating `private_uploads`. Photo uploads still use the original Cloudinary integration. Excel import reads directly from a buffer.
- New internship resumes and leave proofs use a separate private MongoDB collection. Existing documents keep their original path fields; new records hold an opaque Mongo reference. Downloads still use the existing authenticated admin endpoints. No new storage account or environment key is required.
- Vercel request bodies on the default plan are limited to 4.5 MB; individual files are limited to 4 MiB (employee self-profile photos retain the stricter 3 MiB limit). The UI displays the reduced upload limit. Very large report responses may require pagination/streaming separately.
- API routes, public website files, JWT/cookies, access checks and Mongo models have otherwise been retained. No actual secrets are included.

## Important limits when running BOTH websites
- Scheduled notifications, absent marking, auto-checkout and attendance-summary emails originally rely on 60-second intervals in the Render server. A Vercel Function cannot run those jobs continuously; keep the original Render service running as the scheduler for the shared MongoDB database (or use a separate always-on worker later). Do not schedule those same jobs twice.
- Existing legacy resumes, leave proofs and old profile pictures stored only on the Render filesystem are not accessible from Vercel. Existing Cloudinary pictures work. New Vercel private attachments are stored durably in MongoDB; the unchanged original Render code cannot open those new Mongo-backed attachment records. A later explicitly approved storage migration/compatibility update is necessary if attachment reading must be interchangeable across both sites. No legacy files are deleted or migrated.
- Sharing the MongoDB URI means both sites operate on the same live database. Treat Vercel Preview cautiously: actions in its portal may modify real records. Use a separate test database for destructive testing.
- The original code references client-login.html and client.html which are not present in the source repository; those two pre-existing pages were not invented in this compatibility edition.
- The current application uses in-process rate limiting; counters are per function instance on Vercel. A distributed limit should be used for stricter production enforcement if needed.
- Production deployment, real email, real Cloudinary and live MongoDB credentials have deliberately not been used in development. Confirm these integrations in your chosen preview.

## Local verification (no production credentials)
```sh
npm ci
npm run test:vercel
node --test tests/access-management.test.js tests/admin-credential-sync.test.js tests/admin-session-security.test.js tests/leave-attendance.test.js tests/mobile-alerts.test.js tests/notifications.test.js tests/staff-alerts.test.js
```

The existing full `npm test` suite needs a disposable MongoDB test instance; do not point it at production. For local web inspection with a private development MongoDB and environment variables, use `npm start`, which starts the original persistent local runner. For Vercel emulation use `npx vercel dev` in a new project (not the original Render repository).

### Verification result for this package
- All 71 unit and Vercel compatibility tests passed, including cold-start read-only filesystem simulation, website and assets, health, controlled database outage, file parsing, size validation, Excel buffers and mocked private attachment storage.
- Full database integration suite was attempted using two disposable MongoDB versions; the local execution environment prohibited the MongoDB process from starting. Therefore database-backed end-to-end tests remain unverified. No live services were contacted.
