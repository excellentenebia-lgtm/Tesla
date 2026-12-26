# Tesla Experience

A responsive electric-mobility showcase inspired by Tesla's product presentation, with a Node.js backend for account registration, sign-in, contact messages and monthly ride requests.

## Included

- Product showcase with vehicle feature panels.
- Charging directory concept. The featured USA city cards are discovery shortcuts, not verified individual station listings or live availability. Use Tesla's official charging map for current locations and status.
- Monthly ride subscription request flow with three quote-based plans.
- Contact form addressed to **teslacompany@gmail.com**. Messages are stored in SQLite; configure an email provider separately for automatic email delivery.
- Sign up, sign in and sign out.
- Password hashing with bcrypt and persistent SQLite user/session storage.
- Responsive dark interface with red, white and black styling.

## Run locally

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env
```

Set a long random `SESSION_SECRET` in `.env`, then run:

```bash
npm start
```

Open http://localhost:3000.

The SQLite database and sessions are created in `data/` automatically. Keep this directory on a persistent disk in production. Do not commit `.env` or the database.

## Deployment

This is a **Node.js application**, not a static GitHub Pages site. GitHub stores the source code; GitHub Pages cannot run the Express server or persist user credentials. Deploy the repository to a Node-capable host such as Render, Railway or a VPS.

For Render:
1. Create a new Web Service and connect this repository.
2. Build command: `npm install`
3. Start command: `npm start`
4. Add environment variables: `NODE_ENV=production`, `SESSION_SECRET` (long random value), `DB_PATH=/var/data/tesla.db`, and `SESSION_DIR=/var/data`.
5. Attach a persistent disk mounted at `/var/data`.

Use HTTPS in production. Configure database backups. For multi-instance deployments, use a shared production session store instead of a local SQLite session file.

## Important product notes

- Ride plans intentionally say **Request a quote** rather than displaying invented prices. Vehicle availability, monthly pricing, mileage, insurance and deposit terms must be confirmed by the operator.
- Charging point cards are clearly marked as sample directory entries. Replace them with verified locations and live status before presenting them as operational stations.
- Contact form submissions are saved in the database. The displayed contact email is `teslacompany@gmail.com`; automatic outbound email needs a configured mail service.
- This is an independent demo concept and is not affiliated with or endorsed by Tesla, Inc.


## Added platform features

- Interactive vehicle build configurator with finish, wheel and interior selections (visual concept; no live manufacturer configuration/pricing feed).
- Vehicle comparison, order enquiry, test-drive request and service request forms.
- Customer dashboard with order/request status, saved vehicles, referral code and notification centre.
- Finance payment estimator and trade-in planning estimate. Both are illustrative tools, not lending or valuation offers.
- Admin dashboard for customer enquiries and request status management.
- Admin sign-in uses server-side environment variables: `ADMIN_USERNAME` and `ADMIN_PASSWORD`. Never commit the real password to GitHub.
- Light/dark appearance toggle and a starter English/French/Spanish interface selector.
- Official Tesla Investor Relations and support links; no fictional share prices, user counts or withdrawal feeds.

### Admin deployment setup

Set these environment variables in your Node hosting provider:
- `ADMIN_USERNAME=Exskcom`
- `ADMIN_PASSWORD` = the admin password supplied by the site owner (enter it privately in the host dashboard; do not put it in GitHub).
- Keep `SESSION_SECRET` unique and private.

The admin login is available from the sign-in modal using **Administrator sign in**. The admin dashboard is protected by a server-side session. This repository does not contain the admin password.

Before any real-world launch, replace the demo brand/content with authorized Tesla assets and approved business processes, configure transactional email, production database backups, verified vehicle data, live charging feeds, payments and legal/privacy requirements. This independent concept is not affiliated with Tesla, Inc.


### Investor interest requests and admin email alerts

- Visitors can submit an investor-interest request from the Investor Relations section. Requests are saved in SQLite and appear in the protected admin dashboard, where their status can be updated.
- This is an expression-of-interest contact form only. It does not issue or sell securities, take payments, promise returns or represent an official Tesla investment offer. The site operator must have the legal authority and approved disclosures for any real investment activity.
- Ride subscriptions, vehicle enquiries, test drives, service requests, contact messages and investor-interest requests are stored in the database. Admin email alerts are sent when SMTP is configured.
- Configure `ADMIN_CONTACT_EMAIL=teslacompany@gmail.com`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM` in the hosting provider. Keep SMTP credentials private and never commit them to GitHub.
- If SMTP is not configured or delivery fails, the request remains saved and the website tells the visitor that the email alert could not be confirmed.
