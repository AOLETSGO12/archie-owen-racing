# Cloudflare Pages hosting

> **Since 2 Dec 2026 archieowenracing.com is meant to be served by GitHub Pages** (branch `gh-pages`, published
> with `./github-pages/publish.sh`), because the domain can't move to Cloudflare nameservers until the
> registrar transfer lock ends (~28 Dec 2026). GitHub Pages only serves static files, so the pages call this
> Cloudflare worker by absolute URL (`https://archie-owen-racing.pages.dev/.netlify/functions/...`) for live
> availability and form submissions, with CORS allowed for the site's origins. The Stripe webhook must point
> at `https://archie-owen-racing.pages.dev/.netlify/functions/stripe-webhook`. After every merge to `main`,
> run both the Cloudflare deploy below and `./github-pages/publish.sh`.

Since 20 Nov 2026 the site is hosted on Cloudflare Pages (project `archie-owen-racing`,
https://archie-owen-racing.pages.dev). The Netlify site is left in place, untouched, as a fallback.

- **Deploys:** these are direct uploads, so merging to `main` does **not** deploy by itself yet. After a merge, run
  `./cloudflare/build.sh && npx wrangler pages deploy --branch=main` from a checkout of `main` (needs
  `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`). For a preview, use `--branch=<name>`, which gives
  `https://<name>.archie-owen-racing.pages.dev`. To deploy on every merge, copy
  `cloudflare/github-actions-deploy.yml` to `.github/workflows/` and add those two repository secrets.
  That has to be done by someone whose GitHub login has the `workflow` scope.
- **What gets published:** `cloudflare/build.sh` copies only the public files (HTML, `images/`,
  `sold.json`) into `dist/`. `docs/`, `netlify/`, `README.md` and `package.json` are not served.
- **Functions:** `cloudflare/worker.js` (built to `dist/_worker.js`) serves the same URLs as the
  Netlify Functions, so nothing outside the site needs changing:
  - `GET /.netlify/functions/availability` returns `{ "sold": [...] }`
  - `POST /.netlify/functions/stripe-webhook` is the endpoint registered in Stripe
  - `POST /.netlify/functions/form` takes the website forms (partnership enquiry, checkout details with
    `?ajax=1`, sponsor logo upload up to 8 MB). Each submission is saved in KV as
    `form:<form-name>:<time>:<id>` (an uploaded logo at `<key>:file`) and, if the Zoho SMTP settings are set,
    emailed to the site inbox. The browser is then sent to `/thanks.html` on the site it came from.
  `_routes.json` limits the worker to `/.netlify/functions/*`; everything else is static.
- **Storage:** Workers KV namespace `archie-owen-racing-sponsorship` (binding `SPONSORSHIP`)
  replaces the Netlify Blobs store `sponsorship`. Keys `sold` and `emailed` were copied over
  on 20 Nov 2026. `sold.json` manual overrides work as before.
- **Settings (Cloudflare → Workers & Pages → archie-owen-racing → Settings → Variables and secrets):**
  `STRIPE_WEBHOOK_SECRET` (secret), `ZOHO_SMTP_USER`, `ZOHO_SMTP_PASS` (secret), optional `ZOHO_SMTP_HOST`.
  Email goes out through Zoho SMTP (port 465) using `cloudflare/smtp.js`, because nodemailer
  doesn't run on Workers. The email wording is shared in `netlify/functions/lib/welcome-content.mjs`.
- **Headers:** `cloudflare/_headers` (images cached for a year, `sold.json` no-cache).
- **Pretty URLs:** Cloudflare redirects `/terms.html` to `/terms` (308), like Netlify's pretty URLs.
- **Forms:** the forms post to the worker's `/.netlify/functions/form` (see above). The leftover
  `data-netlify` attributes do nothing; Netlify Forms are off.
