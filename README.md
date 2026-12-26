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
