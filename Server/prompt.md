## 1. AUTHENTICATION, AUTHORIZATION & USER ONBOARDING

### 1.1 Stack & Token Strategy

Implement JWT-based authentication with rotating refresh tokens. Follow My Folder Structer and i want follow Do no repet your self and Use bcryptjs with a cost factor of 12 for password hashing. Store authentication tokens in HttpOnly cookies and never expose password hashes or sensitive token data.

### 1.2 Seed Admin (No Public Admin Registration)

Create prisma/seed-admin.js to initialize the system administrator. Use admin@gmail.com as the default email and admin123 as the default password. Allow both credentials to be overridden through ADMIN_EMAIL and ADMIN_PASSWORD environment variables. Hash the password using bcryptjs with a cost factor of 12. Set role = ADMIN and isActive = true. Use Prisma upsert to ensure the operation is idempotent. Register the seed command in package.json. No public API endpoint may create an ADMIN account.

### 1.3 Public Registration (Student Self-Onboarding)

Endpoint: `POST /api/auth/register`

Accept `{ name, email, password }` as the request body. Validate the payload using Zod. Name must contain 2–150 characters, email must be valid and unique, and password must contain at least 8 characters. Hash the password before storing it in PostgreSQL. Assign `role = STUDENT` on the server and ignore any client-supplied role. Public registration must only allow Student accounts. Return sanitized user information without exposing `passwordHash`.

### 1.4 Admin-Created Users

Endpoint: `POST /api/admin/users`

Protect this endpoint using `authenticate` followed by `authorize('ADMIN')`. Accept `{ name, email, password, role }` as the request body. Only `INSTRUCTOR` and `STUDENT` roles are permitted. Validate all input fields, check for duplicate email addresses, and hash passwords before creating users through Prisma. Return the sanitized user information. Only Admin can create Instructor and Student accounts.

### 1.5 Login

Endpoint: `POST /api/auth/login`

Accept `{ email, password }` and support ADMIN, INSTRUCTOR, and STUDENT through a common login endpoint. Find the user by email, verify that the account is active, and compare the password using `bcrypt.compare()`. Return a generic `401 Invalid credentials` response for failed login attempts to prevent user enumeration. On successful authentication, issue an access token and refresh token, store the hashed refresh token in the database, and return the authenticated user's `id`, `name`, `email`, and `role`.## 1. AUTHENTICATION, AUTHORIZATION & USER ONBOARDING


### 1.1 Seed Admin (No Public Admin Registration)

Create `prisma/seed-admin.js` to initialize the system administrator. Use `admin@gmail.com` as the default email and `admin123` as the default password. Allow both credentials to be overridden through `ADMIN_EMAIL` and `ADMIN_PASSWORD` environment variables. Hash the password using bcryptjs with a cost factor of 12. Set `role = ADMIN` and `isActive = true`. Use Prisma upsert to ensure the operation is idempotent. Register the seed command in `package.json`. No public API endpoint may create an ADMIN account.

### 1.2 Public Registration (Student Self-Onboarding)

Endpoint: `POST /api/auth/register`

Accept `{ name, email, password }` as the request body. Validate the payload using Zod. Name must contain 2–150 characters, email must be valid and unique, and password must contain at least 8 characters. Hash the password before storing it in PostgreSQL. Assign `role = STUDENT` on the server and ignore any client-supplied role. Public registration must only allow Student accounts. Return sanitized user information without exposing `passwordHash`.

### 1.3 Admin-Created Users

Endpoint: `POST /api/admin/users`

Protect this endpoint using `authenticate` followed by `authorize('ADMIN')`. Accept `{ name, email, password, role }` as the request body. Only `INSTRUCTOR` and `STUDENT` roles are permitted. Validate all input fields, check for duplicate email addresses, and hash passwords before creating users through Prisma. Return the sanitized user information. Only Admin can create Instructor and Student accounts.

### 1.4 Login

Endpoint: `POST /api/auth/login`

Accept `{ email, password }` and support ADMIN, INSTRUCTOR, and STUDENT through a common login endpoint. Find the user by email, verify that the account is active, and compare the password using `bcrypt.compare()`. Return a generic `401 Invalid credentials` response for failed login attempts to prevent user enumeration. On successful authentication, issue an access token and refresh token, store the hashed refresh token in the database, and return the authenticated user's `id`, `name`, `email`, and `role`.