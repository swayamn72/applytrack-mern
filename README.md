# ApplyTrack

A full-stack **MERN** app for tracking job and internship applications.

## The problem

When you're applying to dozens of companies, the details end up scattered across spreadsheets, email threads and browser tabs. It's easy to forget where you applied, which role it was, and when you said you'd follow up. ApplyTrack keeps each application in one place: its status in the pipeline, the key dates and your notes. It also shows how your search is going overall.

## Features

- **Accounts:** register, log in and log out with JWT auth. Each user sees only their own data.
- **Application CRUD:** add, view, edit and delete applications (company, role, status, location, job URL, applied date, follow-up date, notes).
- **Pipeline status:** Wishlist → Applied → Interviewing → Offer / Rejected. You can change the status straight from the table.
- **Dashboard stats:**
  - a count for each status
  - the overall **response rate** (the share of submitted applications that got any reply)
  - **follow-ups due in the next 7 days**
- **Search, filter and sort:** search company, role or location (debounced); filter by status; sort by last updated, applied date or company. Results are paginated.
- **Validation on both sides:**
  - Instant client-side checks.
  - Job links must use HTTP or HTTPS. Follow-ups can fall on the application date or later.
  - The server re-validates everything, so it never trusts the client.
  - Server errors come back per field and show under the matching input.
- **Error handling:** every API error uses one JSON shape. The UI has loading, empty and error states, plus a retry button. If the session expires, the user is logged out automatically.

## Screenshots

| Login | Dashboard |
|---|---|
| ![Login](docs/screenshots/01-login.png) | ![Dashboard](docs/screenshots/02-dashboard.png) |

| Filtered by status | Form validation | Edit |
|---|---|---|
| ![Filtered](docs/screenshots/03-filtered.png) | ![Validation](docs/screenshots/04-validation.png) | ![Edit](docs/screenshots/05-edit.png) |

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | React 19, React Router 7, Axios, validator.js, Vite |
| Backend | Node.js 22, Express 5, express-validator, JSON Web Tokens, bcryptjs, helmet, cors |
| Database | MongoDB 7 with Mongoose |
| Testing | Node's built-in test runner + Supertest + mongodb-memory-server (API); Vitest + React Testing Library (UI) |
| Tooling | oxlint, Docker Compose (local MongoDB) |

## Architecture

```
applytrack-mern/
├── docker-compose.yml          # local MongoDB
├── server/                     # Express REST API
│   ├── src/
│   │   ├── server.js           # entry: connect to DB, then listen
│   │   ├── app.js              # express app: middleware + routes (no listen, so tests can import it)
│   │   ├── config/             # env loading, DB connection
│   │   ├── models/             # Mongoose schemas: User, Application
│   │   ├── validators/         # express-validator rules per route
│   │   ├── middleware/         # auth (JWT), validate, notFound + central errorHandler
│   │   ├── controllers/        # request handlers / business logic
│   │   ├── routes/             # URL → validators → controller
│   │   └── utils/              # ApiError, asyncHandler
│   └── tests/                  # API integration tests (in-memory MongoDB)
└── client/                     # React SPA (Vite)
    └── src/
        ├── api/                # axios instance + one function per endpoint
        ├── context/            # AuthContext (user, login, logout, session restore)
        ├── components/         # Layout, ProtectedRoute, ApplicationForm, ApplicationTable, StatsPanel, …
        ├── pages/              # AuthPage, DashboardPage, New/EditApplicationPage, NotFoundPage
        ├── utils/              # constants, client-side validation, date formatting
        └── test/               # Vitest + RTL tests
```

**How a request flows:** React page → `api/*.js` (axios adds `Authorization: Bearer <jwt>`) → Express route → `requireAuth` → validator chain → `validate` → controller → Mongoose → MongoDB. Any thrown error goes to `errorHandler`, which always replies with `{ "error": { "message", "details?" } }`.

**Data model**

- `User`: `name`, `email` (unique, lowercased), `password` (bcrypt hash, never returned).
- `Application`: `user` (ref, indexed), `company`, `role`, `status` (enum), `location`, `jobUrl`, `appliedDate`, `followUpDate`, `notes`, plus timestamps.
  - There's a compound index on `{ user, updatedAt }` for the default list query.

### API

All `/api/applications` routes need a `Bearer` token.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | `{ name, email, password }` → `{ user, token }` |
| POST | `/api/auth/login` | `{ email, password }` → `{ user, token }` |
| GET | `/api/auth/me` | Current user |
| GET | `/api/applications` | Query: `status`, `search`, `sort` (`updated`\|`applied`\|`company`), `page`, `limit` (≤100) → `{ items, total, page, pages }` |
| POST | `/api/applications` | Create (`company`, `role` required) |
| GET | `/api/applications/stats` | `{ total, byStatus, responseRate, upcomingFollowUps }` |
| GET | `/api/applications/:id` | Get one |
| PATCH | `/api/applications/:id` | Partial update; send `""` for a date to clear it |
| DELETE | `/api/applications/:id` | Delete → `204` |

Status codes used:

- `400` for validation errors, malformed ids or malformed JSON
- `401` when not authenticated
- `404` when not found, **or when the record belongs to another user** (so the API doesn't reveal that it exists)
- `409` for a duplicate email
- `500` for unexpected errors (details are logged on the server, never sent to the client)

## Setup & installation

Development and testing require npm and a compatible Node.js version. This project was tested on Node.js 22.20.0. Run MongoDB through Docker, a local installation or Atlas.

```bash
git clone https://github.com/swayamn72/applytrack-mern.git
cd applytrack-mern

# 1. Start MongoDB (or point MONGO_URI at your own instance / Atlas)
docker compose up -d

# 2. Backend
cd server
cp .env.example .env        # then set JWT_SECRET to a long random string
npm install

# 3. Frontend
cd ../client
npm install
```

## Running the app

In two terminals:

```bash
# Terminal 1 – API on http://localhost:5000
cd server && npm run dev

# Terminal 2 – React app on http://localhost:5173
cd client && npm run dev
```

Open http://localhost:5173, create an account, and add your first application. In development, Vite proxies `/api` to the Express server, so no CORS setup is needed.

Production build of the client: `cd client && npm run build` (output in `client/dist`).

## Testing

Run these commands from the repository root.

```bash
npm --prefix server test     # 31 API integration tests
npm --prefix client test     # 22 UI/unit tests
npm --prefix client run lint
npm --prefix client run build
```

**API tests** (`server/tests/`) run against a throwaway **in-memory MongoDB**, so they never touch your real data. They cover:

- registration, login and `/me`, including password hashing, duplicate emails and identical 401 errors for a wrong password vs. an unknown email
- full CRUD, rejected edits, HTTP and HTTPS job links, field errors, malformed and unknown ids
- **ownership isolation**: user B can't read, update or delete user A's data
- filtering, regex-safe search, pagination and sorting
- response rates and the five earliest follow-ups, including both ends of the date range
- unknown routes and malformed JSON

**Client tests** (`client/src/test/`) cover:

- the validation helpers, including the [job URL cases](tests/fixtures/job-urls.json) shared with the API suite
- `DashboardPage` handling search results that arrive out of order and edits that empty a filtered page
- `ApplicationForm`: blocks an empty submit, trims values, shows field errors from the server, pre-fills when editing

The app was also run end to end against a real MongoDB 7 instance:

- registered a user and seeded 6 applications through the API with curl
- checked the stats and filter responses
- drove the running UI in a headless browser to check login, the dashboard, filtering, form validation and editing (this is where the screenshots come from)

### Bugs found and fixed during development

1. **The test database wouldn't connect under Jest.** Every test failed with `Missing required sub-document 'driver' in the client metadata document`.
   - Pinning the in-memory MongoDB binary to 7.0 didn't help.
   - The exact same connection code worked as a plain Node script.
   - The cause is most likely an incompatibility between Jest's sandboxed module environment and the current MongoDB driver. I didn't track down the exact mechanism.
   - Fix: I moved the tests to Node's built-in `node:test` runner, where they pass. It also removed a dependency.
2. **Pagination returned `page: "2"` (a string).**
   - In Express 5, `req.query` is a read-only getter, so express-validator's `.toInt()` couldn't write the converted value back.
   - Fix: the controller now reads `matchedData(req)`, which returns the sanitized values. A pagination test covers this.
3. **Duplicate, vague validation messages.** Leaving out `role` returned both "Invalid value" and "Role is required".
   - Fix: the type check now has its own message and `.bail()`, and the `validate` middleware reports only the first error per field. A regression test pins the exact response.

### Design decisions

- **Search input is escaped** before it goes into a `RegExp`, so a search like `(labs` is treated as plain text and can't be used for regex injection. A test covers this.
- **404, not 403, for other users' records.** The API doesn't confirm that someone else's record exists.
- **Same 401 message for a wrong password and an unknown email**, so nobody can use the login form to check which emails have accounts.
- **`app.js` is separate from `server.js`**, so tests can import the Express app without opening a port or a real database connection.
- **Only whitelisted fields are copied from the request body**, so a client can't reassign `user` or other internal fields.

## Known limitations

- The JWT is stored in `localStorage`. That's simple, but an XSS bug could expose it. An httpOnly cookie with CSRF protection would be safer in production.
- There's no refresh token. The session lasts `JWT_EXPIRES_IN` (7 days), then the user has to log in again.
- The login and register endpoints have no rate limiting.
- Search uses a case-insensitive regex, which is fine for one user's data but doesn't use an index. A MongoDB text index would scale better.
- Deleting an application uses the browser's `confirm()` dialog, and there's no undo.
- There are no end-to-end browser tests (such as Playwright). UI behaviour is covered by component tests and manual testing.
- The app isn't deployed. It runs locally by following the steps above.

## AI development experience (Code0)

I used Code0 in VS Code to trace dashboard requests and review the API and tests. The [development log](docs/code0-review.md) explains how Code0 helped, what I checked independently and which changes I kept.

| Activity | Result |
|---|---|
| [Dashboard search](docs/code0-review.md#dashboard-search) | A slow response can no longer replace results for a newer query. |
| [Pagination](docs/code0-review.md#pagination) | The dashboard returns to the last available page when an edit removes the final match. |
| [Partial updates](docs/code0-review.md#partial-updates) | The API checks date order even when only one date changes. |
| [Follow-up reminders](docs/code0-review.md#follow-up-reminders) | Tests cover ownership, eligible statuses, time boundaries and the five-reminder limit. |
| [Job links](docs/code0-review.md#job-links) | The form and API use the same URL rules and test cases. |

## License

MIT
