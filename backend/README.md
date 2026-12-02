# Memora Backend

The Memora backend is a NestJS API for a time-capsule application. Users create capsules, add text entries and attachments, invite members, schedule when capsules close and open, and manage their accounts.

## Features

- Registration, login, refresh/logout, email verification, and password reset
- Personal and group capsules with schedule, manual close, cancel, and delete operations
- Text entries and image, video, audio, or document attachments
- Invitation links, member roles, and member removal
- Email templates for verification, password reset, invitations, joins, and opened capsules
- Rate limiting on authentication endpoints
- Swagger API documentation at `/api/docs`
- Admin user management

## Tech stack

- NestJS 11 and TypeScript
- Prisma 7 with PostgreSQL
- Passport JWT authentication and bcrypt password hashing
- Nodemailer
- Nest Schedule and Nest Throttler
- Swagger/OpenAPI
- Multer and local filesystem attachment storage
- Jest and Supertest

## Privacy rule

While a capsule is not `OPEN`, users can see only entries and attachments belonging to themselves. Other members' entries and attachments are hidden. Once the capsule is `OPEN`, members of the capsule can view its entries and attachments.

## Capsule lifecycle

Capsule statuses are defined exactly as follows:

| Status | Meaning |
| --- | --- |
| `DRAFT` | Unscheduled personal capsule |
| `COLLECTING` | Scheduled and accepting entries |
| `CLOSED` | Collection has stopped and the capsule is waiting for its opening date |
| `OPEN` | The capsule can be opened and viewed by members |
| `CANCELLED` | The capsule was cancelled and cannot be reopened or rescheduled |

Scheduled closing and opening dates must include a timezone. The opening date must be later than the closing date. A `COLLECTING` capsule closes automatically at `closeAt` or can be closed manually by its owner. A closed capsule opens automatically at `opensAt`; a capsule with no closing date can open automatically at `opensAt`. Lifecycle checks run every minute.

Entries and attachments can be changed only while the capsule is `DRAFT` or `COLLECTING`. Opened capsules cannot be cancelled or deleted. The delete operation is also restricted to owned capsules that contain no user-generated entries or attachments.

## Getting started

### Requirements

- Node.js 24 or a compatible recent LTS release
- npm
- PostgreSQL 17 (or a compatible PostgreSQL server)
- Docker and Docker Compose for the provided container setup

### Install

Run commands from this directory:

```bash
cd backend
npm ci
npx prisma generate
cp .env.example .env
```

Fill in the required values in `.env` before starting the application.

### Environment variables

| Name | Required | Description | Example |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection URL | `postgresql://memora:change_me@localhost:5433/memora_db?schema=public` |
| `JWT_ACCESS_SECRET` | Yes | Secret used to sign access tokens | `replace_with_a_long_random_secret` |
| `JWT_ACCESS_EXPIRES_IN` | Yes | Access-token duration (`s`, `m`, `h`, or `d`) | `15m` |
| `JWT_REFRESH_SECRET` | Yes | Secret used to sign refresh tokens | `replace_with_another_long_random_secret` |
| `JWT_REFRESH_EXPIRES_IN` | Yes | Refresh-token duration (`s`, `m`, `h`, or `d`) | `7d` |
| `MAIL_HOST` | Yes | SMTP server host | `smtp.gmail.com` |
| `MAIL_PORT` | Yes | SMTP server port | `587` |
| `MAIL_USER` | Yes | SMTP username | `your-gmail-address@gmail.com` |
| `MAIL_PASSWORD` | Yes | SMTP password or app password | `your-gmail-app-password` |
| `MAIL_FROM` | Yes | Sender displayed in email | `Memora <your-gmail-address@gmail.com>` |
| `FRONTEND_URL` | Yes | Frontend base URL used in email links | `http://localhost:5173` |
| `ADMIN_EMAIL` | Yes | Initial admin account email | `memora@memora.com` |
| `NODE_ENV` | No | Runtime environment | `development` |
| `PORT` | No | API listen port; default `3000` | `3000` |
| `TRUST_PROXY` | No | Express trust proxy setting; default `0` outside production | `0` |
| `BCRYPT_ROUNDS` | No | bcrypt work factor from `10` to `14`; default `12` | `12` |
| `REFRESH_TOKEN_COOKIE_NAME` | No | Refresh-token cookie name; default `memora_refresh` | `memora_refresh` |
| `REFRESH_TOKEN_COOKIE_SECURE` | No | Set the refresh cookie as secure; default `false` | `false` |
| `REFRESH_TOKEN_COOKIE_SAME_SITE` | No | Cookie SameSite value: `lax`, `strict`, or `none`; default `lax` | `lax` |
| `CORS_ORIGINS` | No | Comma-separated allowed HTTP(S) origins | `http://localhost:5173,http://localhost:8443` |
| `TRUSTED_ORIGINS` | No | Comma-separated trusted HTTP(S) origins | `http://localhost:3000,http://localhost:5173` |
| `MAX_CAPSULE_MEMBERS` | No | Maximum members per capsule; default `50` | `50` |
| `INVITATION_RETENTION_DAYS` | No | Invitation retention period; default `30` | `30` |
| `UPLOADS_DIR` | No | Local attachment storage directory; default `uploads` | `./uploads` |
| `MAX_ATTACHMENT_IMAGE_SIZE_MB` | No | Image size limit; default `10` | `10` |
| `MAX_ATTACHMENT_DOCUMENT_SIZE_MB` | No | Document size limit; default `20` | `20` |
| `MAX_ATTACHMENT_AUDIO_SIZE_MB` | No | Audio size limit; default `30` | `30` |
| `MAX_ATTACHMENT_VIDEO_SIZE_MB` | No | Video size limit; default `100` | `100` |
| `POSTGRES_USER` | Docker only | PostgreSQL container username | `memora` |
| `POSTGRES_PASSWORD` | Docker only | PostgreSQL container password | `change_me` |
| `POSTGRES_DB` | Docker only | PostgreSQL container database name | `memora_db` |

### Database setup

For a local PostgreSQL instance:

```bash
npx prisma migrate dev
```

To apply existing migrations in another environment:

```bash
npx prisma migrate deploy
```

To use the provided Docker setup:

```bash
cp .env.example .env
docker compose up --build
```

The Compose setup publishes PostgreSQL on host port `5433` and stores attachments and database data in named volumes. The Docker backend currently runs with the development watch command.

### Run

Development with watch mode:

```bash
npm run start:dev
```

Other development entry points:

```bash
npm start
npm run start:debug
```

Production build and run:

```bash
npm run build
npm run start:prod
```

Set `NODE_ENV=production` and valid production environment values before starting the production process.

## Available scripts

| Script | Command | Purpose |
| --- | --- | --- |
| `build` | `npm run build` | Compile the NestJS application |
| `format` | `npm run format` | Format source and test TypeScript files |
| `start` | `npm start` | Start the application |
| `start:dev` | `npm run start:dev` | Start with file watching |
| `start:debug` | `npm run start:debug` | Start in debug watch mode |
| `start:prod` | `npm run start:prod` | Run the compiled `dist/main` entry point |
| `admin:bootstrap` | `npm run admin:bootstrap` | Bootstrap an admin account from the configured environment |
| `lint` | `npm run lint` | Lint TypeScript and apply ESLint fixes |
| `test` | `npm test` | Run unit tests |
| `test:unit` | `npm run test:unit` | Run unit tests serially |
| `test:watch` | `npm run test:watch` | Run Jest in watch mode |
| `test:cov` | `npm run test:cov` | Run tests with coverage |
| `test:debug` | `npm run test:debug` | Start Jest with the Node inspector |
| `test:e2e` | `npm run test:e2e` | Run the E2E Jest configuration |

## Project structure

```text
src/
├── app.module.ts
├── main.ts
├── modules/
│   ├── admin/
│   ├── attachments/
│   ├── auth/
│   ├── capsule-members/
│   ├── capsules/
│   ├── email/
│   ├── entries/
│   ├── invitations/
│   └── users/
├── common/
├── config/
└── prisma/
```

## Testing

Unit tests are under `test/unit/`, and E2E tests are under `test/`. Run the main unit suite or a focused serial suite:

```bash
npm test
npm run test:unit
npm run test:cov
```

Run E2E tests separately:

```bash
npm run test:e2e
```

No GitHub Actions or other CI workflow configuration is currently included in this repository.
