# anyBlog
 
A simple blogging platform. Write stories, publish them, and share a public profile that anyone can open, even without an account.
 
**Live site:** https://any-blog.vercel.app
 
## Features
 
- Sign up with email verification, then sign in with a password or an emailed one-time code
- Password reset by emailed code
- Write posts as drafts or publish them, with an optional cover image
- Edit and delete your own posts from your dashboard
- Public profiles: guests see published posts only, owners also see drafts and their controls
- Comments, replies and post reactions (database ready)
- Responsive layout for desktop and mobile
## Tech stack
 
| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, React Router, lucide-react |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL with Drizzle ORM |
| Auth | Opaque session tokens (SHA-256 hashed in the database), bcrypt for passwords |
| Email | Brevo transactional API |
 
## Project structure
 
```
anyblog/
├── frontend/                    # React app
│   ├── index.html
│   └── src/
│       ├── App.jsx              # routes and route guards
│       ├── api/                 # API helpers (base.js, users.js, posts.js)
│       ├── context/             # AuthContext
│       ├── Components/          # shared components (Header)
│       └── pages/               # Feed, PostDetail, Dashboard, Profile, WritePost, Auth
└── backend/
    ├── server.ts                # Express app entry
    └── src/
        ├── routes/              # route definitions
        ├── controllers/         # request handlers, services, session middleware
        ├── middlewares/         # error handler and others
        ├── models/schema.ts     # Drizzle schema
        ├── db/                  # database connection
        └── utils/               # mailer, appError, asyncHandler
```
 
## Getting started
 
### Prerequisites
 
- Node.js 20 or later
- A PostgreSQL database
- A [Brevo](https://www.brevo.com) account and API key for sending email
### 1. Clone and install
 
```bash
git clone https://github.com/md-foysal-alam/AnyBlog.git
cd AnyBlog
 
cd backend && npm install
cd ../frontend && npm install
```
 
### 2. Configure environment variables
 
Create `backend/.env`:
 
```env
PORT=5000
CLIENT_URL=http://localhost:5173
DATABASE_URL=postgres://user:password@localhost:5432/anyblog
 
APP_NAME=anyBlog
APP_URL=http://localhost:5173
 
BREVO_API_KEY=<your-brevo-api-key>
MAIL_SENDER_EMAIL=<verified-sender@example.com>
```
 
Create `frontend/.env`:
 
```env
VITE_API_URL=http://localhost:5000/anyblog
```
 
Use the database variable name that your `backend/src/db/db.ts` reads. `APP_URL` must be the public address of the frontend, without a trailing slash, because email links are built from it.
 
### 3. Set up the database
 
```bash
cd backend
npx drizzle-kit generate
npx drizzle-kit migrate
```
 
### 4. Run
 
```bash
# terminal 1
cd backend && npm run dev
 
# terminal 2
cd frontend && npm run dev
```
 
The app runs at `http://localhost:5173` and the API at `http://localhost:5000/anyblog`. Check the `scripts` section of each `package.json` if a command name differs.
 
## Routes
 
### Frontend
 
| Path | Access | Description |
| --- | --- | --- |
| `/` | Public | Feed |
| `/post/:id` | Public | Post page |
| `/users/:username` | Public | Public profile |
| `/u/:username`, `/dashboard/:username` | Public | Aliases of the profile |
| `/signup`, `/signin`, `/forgot-password` | Guests only | Authentication |
| `/verify-email`, `/verify/:token` | Public | Email verification |
| `/dashboard` | Signed in | Redirects to your own profile |
| `/profile` | Signed in | Edit your profile |
| `/write` | Signed in | Write a post |
 
### API
 
All endpoints are under `/anyblog`.
 
| Method and path | Auth | Description |
| --- | --- | --- |
| `GET /users/:username` | Optional | Public profile, stats and posts |
| `/posts` | Mixed | Post create, read, update, delete |
| `/upload` | Required | Image upload |
| `/profile` | Required | Update your own profile |
| Auth routes under `/` | Mixed | Sign up, sign in, OTP, password reset, email verification |
 
Authenticated requests send `Authorization: Bearer <session token>`.
 
`GET /users/:username` returns the profile, its stats and its posts. Guests and other users receive published posts only. The owner also receives drafts and `isOwner: true`. If the token is missing or invalid, the request is treated as a guest request.
 
## Database
 
Nine tables: `accounts`, `credentials`, `sessions`, `email_verifications`, `otp_codes`, `posts`, `media`, `comments` and `post_reactions`. Deleting an account cascades to everything it owns. Passwords, session tokens, verification tokens and OTP codes are stored only as hashes.
 
The schema lives in `backend/src/models/schema.ts`.
 
## Deployment
 
1. Back up the database, then run migrations with `npx drizzle-kit generate` and `npx drizzle-kit migrate`. Review the generated SQL first, and avoid `drizzle-kit push` on production.
2. Set the environment variables above on your host. Set `CLIENT_URL` to the exact frontend origin, because it is the CORS allow-list.
3. Build the frontend with `npm run build` and serve the output as a single-page app. Unknown paths must rewrite to `index.html`, or refreshing `/users/<username>` returns a 404.
## Security notes
 
- Public endpoints never return email or other private account fields.
- Only the `Authorization` header is read for sessions. Cookies are ignored.
- Usernames and emails are stored in lowercase and enforced by database constraints.
- User-supplied values in emails are HTML-escaped.
## Contributing
 
Issues and pull requests are welcome. For larger changes, open an issue first to discuss what you would like to change.
 
## License
 
Copyright 2026 Foysal Alam Rohan. Licensed under the [Apache License, Version 2.0](http://www.apache.org/licenses/LICENSE-2.0).
 
