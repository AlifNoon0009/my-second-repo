# C.U.S.T Lost and Found Management System

A self-contained web application that helps Capital University of Science & Technology (C.U.S.T) Student Affairs manage recovered belongings. Staff can post items, review digital claim submissions, and track verification history, while students search, filter, and claim their possessions online.

## Features

- **Secure staff workspace** – login-required console for posting, editing, and deleting found items.
- **Item catalog** – responsive grid with category, status, keyword, and date filters.
- **Privacy-aware images** – staff can choose blurred previews for sensitive items; clear images remain available for in-person verification.
- **Digital claim workflow** – students submit claims with supporting statements and optional proof imagery.
- **Status management** – lifecycle tracking for `available`, `claimed (pending)`, `returned`, and `archived` items.
- **Audit & notifications** – automatic logging of staff actions plus a notification queue for claim updates.

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v18 or newer (includes npm).

No external npm packages are required; the server relies on Node.js core modules and stores data in `data/db.json`.

### Installation

```bash
npm install
```

> The project has zero external dependencies. Running `npm install` simply prepares the lock file if you plan to deploy the site.

### Running the application

```bash
npm start
```

The HTTP server starts on [http://localhost:3000](http://localhost:3000). The public web client is served from the same origin, so you can interact with the API immediately.

### Default staff credentials

| Email | Password |
| --- | --- |
| `admin@cust.edu.pk` | `ChangeMe123!` |

The first login writes an audit entry. Update the password by adding a new staff user in `data/db.json` (hashing uses PBKDF2 with SHA-512; use the `hashPassword` helper inside `src/password.js`).

### Project structure

```
.
├── data/
│   └── db.json            # JSON datastore for users, items, claims, logs
├── public/
│   ├── app.js             # Front-end logic (API calls, UI rendering, blur generation)
│   ├── index.html         # Single-page UI
│   └── styles.css         # Modern responsive styling
└── src/
    ├── db.js              # Tiny JSON persistence helpers
    ├── password.js        # PBKDF2 hashing utilities
    └── server.js          # HTTP API and static asset server
```

## API Overview

The server exposes JSON endpoints under `/api/*`.

| Method & Path | Description |
| --- | --- |
| `POST /api/auth/login` | Authenticates staff and returns a session token. |
| `POST /api/auth/logout` | Revokes the active session token. |
| `GET /api/items` | Lists items; supports `category`, `status`, `q`, `fromDate`, `toDate` query params. |
| `POST /api/items` | Creates a found item (staff only). |
| `PUT /api/items/:id` | Updates an existing item (staff only). |
| `DELETE /api/items/:id` | Removes an item (staff only). |
| `POST /api/items/:id/claims` | Submits a claim for a specific item. |
| `GET /api/claims` | Lists all claims for staff review. |
| `PATCH /api/claims/:id` | Updates claim status (`pending`, `approved`, `rejected`, `returned`). |
| `GET /api/audit-logs` | Retrieves recent staff activity. |
| `GET /api/notifications` | Lists queued notification messages. |

All write operations (except claims) require an `Authorization: Bearer <token>` header.

## Data persistence

The application stores everything in `data/db.json`. The file is updated on each API call, so ensure the Node.js process has write permissions. Periodically back up this file to avoid data loss.

## Accessibility & usability

- High-contrast palette with scalable typography.
- Keyboard-accessible dialogs for login and claims.
- Responsive layout that adapts to mobile and desktop screens.

## Future enhancements

- Email integration by processing the `notifications` queue with an SMTP worker.
- Role-based staff management via additional user creation endpoints.
- Automated backups and archival policies for long-term records.

## License

ISC License. Modify and deploy within C.U.S.T per institutional policies.
