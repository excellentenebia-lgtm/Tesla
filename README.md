# Edix Limited

A responsive corporate website with a private admin dashboard. Visitors can submit an enquiry using their name, phone number, enquiry type and message. Submissions are stored in SQLite and shown in the admin dashboard. No public email address or outbound email notification is used.

## Features
- Edix Limited corporate landing page.
- Business, technology and partnership enquiry categories.
- Private admin sign-in and message inbox.
- SQLite storage, rate-limited forms, password hashing and secure sessions.

## Run locally
Requires Node.js 20 or newer.

\`\`\`bash
npm install
cp .env.example .env
npm start
\`\`\`

Set a long random \`SESSION_SECRET\`, \`ADMIN_USERNAME\` and \`ADMIN_PASSWORD\` in \`.env\`.

## Deployment
Deploy this Node.js application to a Node.js host such as Render. GitHub Pages cannot run the Express backend. Attach a persistent disk mounted at \`/var/data\` and set \`NODE_ENV=production\`, \`SESSION_SECRET\`, \`ADMIN_USERNAME\`, \`ADMIN_PASSWORD\`, \`DB_PATH=/var/data/edix.db\` and \`SESSION_DIR=/var/data\`.

## Admin inbox
Choose **Admin** on the website and sign in with the credentials configured in the hosting environment. Website messages are saved in SQLite and displayed in the dashboard.
