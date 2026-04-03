# 🔐 Auth Backend

A REST API built with **Node.js + Express + MongoDB** featuring OTP-based email verification, verified-only login, and stateful JWT sessions with refresh token rotation.

---

## 📦 Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js (ESM modules) |
| Framework | Express v5 |
| Database | MongoDB via Mongoose |
| Authentication | JWT (jsonwebtoken) |
| Validation | Zod |
| Password Hashing | Node.js built-in `crypto` (PBKDF2 + SHA-512) |
| Token Hashing | Node.js built-in `crypto` (SHA-256) |
| Cookie Parsing | cookie-parser |
| Logging | morgan (dev) |

---

## 📁 Folder Structure

```
backend-4/
├── server.js                        # Entry point — connects DB, starts server
├── package.json
├── .env                             # Environment variables (never commit this)
│
└── src/
    ├── app.js                       # Express app setup — registers middleware & routes
    │
    ├── configs/
    │   ├── env.js                   # Loads & validates environment variables
    │   └── db.js                    # MongoDB connection logic
    │
    ├── models/
    │   ├── user.model.js            # User schema (name, email, hashed password, salt, isVerified)
    │   ├── otp.model.js             # OTP schema (userId, otpHash, expiresAt, attempts, maxAttempts)
    │   └── session.model.js         # Session schema (userId, refreshToken hash, isRevoked, TTL)
    │
    ├── daos/                        # Data Access Objects — all direct DB queries live here
    │   └── user.dao.js
    │
    ├── dtos/                        # Data Transfer Objects — sanitise raw request body
    │   └── user.dto.js
    │
    ├── validations/                 # Zod schemas for request validation
    │   └── auth.validation.js
    │
    ├── services/
    │   ├── auth.service.js          # Auth + OTP + session lifecycle logic
    │   ├── otp.service.js           # OTP generation, hashing, expiry, attempt tracking
    │   ├── email.service.js         # OTP/welcome email sending
    │   └── user.service.js          # User resource logic (profile/list)
    │
    ├── controllers/
    │   ├── auth.controller.js       # Register, verify OTP, resend OTP, login, refresh, logout
    │   └── user.controller.js       # Profile/list endpoints
    │
    ├── middleware/
    │   ├── auth.middleware.js        # `protect` — verifies access token + session
    │   ├── validation.middleware.js  # `validate(schema)` — runs Zod validation
    │   └── errorHandling.middleware.js # Global error handler
    │
    ├── routes/
    │   ├── auth.route.js            # /api/auth/*
    │   └── user.route.js            # /api/users/*
    │
    └── utils/
        ├── appError.js              # Custom operational error class
        ├── asyncWrapper.js          # Wraps async controllers to forward errors to next()
        └── auth.js                  # JWT sign/verify + SHA-256 token hashing
```

---

## ⚙️ Setup Instructions

### 1. Clone & Install

```bash
git clone <your-repo-url>
cd backend-4
npm install
```

### 2. Create `.env` file

```env
PORT=8000
MONGODB_URI=mongodb://localhost:27017/auth-backend
ACCESS_SECRET=your_super_secret_access_key_here
REFRESH_SECRET=your_super_secret_refresh_key_here
NODE_ENV=development
```

> ⚠️ Use long, random strings for `ACCESS_SECRET` and `REFRESH_SECRET`. Never reuse them or commit them to Git.

### 3. Start the Server

```bash
npm start
```

Server starts at `http://localhost:8000`

---

## 🌍 Environment Variables

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | Port to run the server on. Defaults to `8000` |
| `MONGODB_URI` | **Yes** | Full MongoDB connection string |
| `ACCESS_SECRET` | **Yes** | Secret key to sign access tokens (JWT) |
| `REFRESH_SECRET` | **Yes** | Secret key to sign refresh tokens (JWT) |
| `EMAIL_USER` | **Yes** | Sender email address |
| `GOOGLE_CLIENT_ID` | **Yes** | OAuth client ID for Nodemailer |
| `GOOGLE_CLIENT_SECRET` | **Yes** | OAuth client secret for Nodemailer |
| `GOOGLE_REFRESH_TOKEN` | **Yes** | OAuth refresh token for email sending |
| `NODE_ENV` | No | Set to `production` to enable secure cookies |

> `env.js` will **throw and crash the server** at startup if required DB, JWT, or email variables are missing.

---

## 🏗️ Overall Architecture

### How a Request Travels Through the App

```
Client Request
     │
     ▼
server.js          — starts the process, connects DB, calls app.listen()
     │
     ▼
app.js             — registers global middleware (JSON parser, cookie parser, morgan)
     │
     ▼
auth.route.js / user.route.js — matches the URL and method to the right handler chain
     │
     ├── validate(schema)       (if route uses validation)
     ├── rateLimiter            (if route is rate-limited)
     ├── protect                (if route is protected)
     └── asyncWrapper(controller)
                   │
                   ▼
auth.controller.js / user.controller.js — reads from req, calls service, writes to res
                   │
                   ▼
auth.service.js / user.service.js — business logic lives here
                   │
                   ▼
MongoDB models / user.dao.js — executes the actual DB queries
                   │
                   ▼
MongoDB            — stores/retrieves data
                   │
                   ▼
Response sent back to client
```

### How Errors Travel

```
Any error thrown (AppError or unexpected)
     │
     ▼
asyncWrapper catches it → calls next(error)
     │
     ▼
errorHandling.middleware.js (global error handler, last middleware in app.js)
     │
     ├── If AppError  →  res.status(err.statusCode).json({ status, message })
     └── If unknown   →  res.status(500).json({ status: 'error', message: 'Internal Server Error' })
```

### Layered Architecture (Separation of Concerns)

| Layer | Responsibility |
|---|---|
| **Route** | Declares the URL, method, and middleware chain |
| **Controller** | Reads `req`, calls one service, writes `res` |
| **Service** | Business logic — OTP flow, login rules, sessions, user resource logic |
| **DAO** | One function = one DB query, no business logic |
| **Validation** | Ensures the request shape is correct before controller runs |

---

## 🔄 Project Flow

### 1. Register Flow

`POST /api/auth/register`

```
Route
  └── auth.route.js
      ├── signupLimiter
      ├── validate(registerSchema)
      └── asyncWrapper(signup)

Controller
  └── auth.controller.js → signup(req, res)

Service
  └── auth.service.js → signupService({ name, email, password })
      ├── Finds existing user by email
      ├── If verified user exists → 409 conflict
      ├── If unverified user exists → create fresh OTP and resend email
      ├── Else:
      │   ├── generate random salt
      │   ├── hash password with PBKDF2 + SHA-512
      │   └── create user with isVerified: false
      ├── calls otpService.createOTP(userId)
      └── calls emailService.sendOTPEmail(email, otp)

OTP Service
  └── otp.service.js
      ├── deletes old OTPs for that user
      ├── generates secure 6-digit OTP with crypto.randomInt
      ├── hashes OTP using SHA-256
      ├── stores otpHash, expiresAt, attempts, maxAttempts
      └── returns plain OTP only for email sending

Response
  └── 201 created for new user
  └── 200 when existing unverified user gets a new OTP
```

### Register Flow, Code by Code

1. `src/app.js`
```js
app.use('/api/auth', authRouter);
```
- This mounts all auth routes under `/api/auth`.

2. `src/routes/auth.route.js`
```js
router.post("/register", signupLimiter, validate(registerSchema), asyncWrapper(signup));
```
- `signupLimiter` protects the route from abuse.
- `validate(registerSchema)` checks `name`, `email`, and `password`.
- `asyncWrapper(signup)` runs the controller safely.

3. `src/validations/auth.validation.js`
```js
export const registerSchema = z.object({
    body: z.object({
        name: z.string().trim().min(1, 'name cannot be empty'),
        email: emailSchema,
        password: passwordSchema,
    }),
});
```
- This ensures invalid input never reaches the controller.

4. `src/controllers/auth.controller.js`
```js
export const signup = async (req, res, next) => {
    const result = await signupService(req.body);

    res.status(result.statusCode).json({
        status: "success",
        message: result.message,
        data: result.data,
    });
};
```
- Controller does not contain business logic.
- It only sends request data to the service and returns the response.

5. `src/services/auth.service.js`
```js
export const signupService = async ({ name, email, password }) => {
    const normalizedEmail = email.toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
```
- Service starts by normalizing email and checking whether the user already exists.

```js
    if (existingUser) {
        if (!existingUser.isVerified) {
            const { otp, expiryMinutes } = await otpService.createOTP(existingUser._id);
            await emailService.sendOTPEmail(existingUser.email, otp, expiryMinutes);
```
- If the email exists but is still unverified:
  - no new user is created
  - old OTP is replaced with a new OTP
  - OTP is emailed again

```js
    const salt = crypto.randomBytes(16).toString("hex");
    const hashedPassword = hashPassword(password, salt);

    const user = await User.create({
        name,
        email: normalizedEmail,
        password: hashedPassword,
        salt,
        isVerified: false,
    });
```
- For a new user:
  - a random salt is generated
  - password is hashed
  - user is created with `isVerified: false`

```js
    const { otp, expiryMinutes } = await otpService.createOTP(user._id);
    await emailService.sendOTPEmail(user.email, otp, expiryMinutes);
```
- Then OTP is generated and emailed.

6. `src/services/otp.service.js`
```js
export const createOTP = async (userId) => {
    await Otp.deleteMany({ userId });
    const plainOTP = generateOTP();
    const otpHash = hashOTP(plainOTP);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
```
- Old OTPs are deleted first.
- New OTP is generated.
- Only hashed OTP is stored.
- Expiry time is set.

```js
    const otpDoc = await Otp.create({
        userId,
        otpHash,
        expiresAt,
        attempts: 0,
        maxAttempts: MAX_ATTEMPTS,
    });
```
- MongoDB stores:
  - `userId`
  - `otpHash`
  - `expiresAt`
  - `attempts`
  - `maxAttempts`

7. `src/services/email.service.js`
```js
export const sendOTPEmail = async (email, otp, expiryMinutes = 10) => {
    const transporter = createTransporter();
    await transporter.sendMail({ ... });
};
```
- Plain OTP is sent to the user’s email.
- DB still stores only the hash, not the plain code.

### 2. Verify OTP Flow

`POST /api/auth/verify-otp`

```
Route
  └── verifyOTPLimiter → validate(verifyOTPSchema) → asyncWrapper(verifyOTP)

Controller
  └── auth.controller.js → verifyOTP(req, res)

Service
  └── auth.service.js → verifyOTPService({ email, otp })
      ├── find user by email
      ├── reject if user missing
      ├── reject if user already verified
      ├── call otpService.validateOTP(userId, otp)
      ├── set user.isVerified = true
      ├── delete OTP document
      └── send welcome email in background

OTP Validation Rules
  └── otp.service.js → validateOTP(userId, otp)
      ├── no OTP found → fail
      ├── expired OTP → delete doc and fail
      ├── attempts exceeded → delete doc and fail
      ├── wrong OTP → increment attempts and fail
      └── correct OTP → success
```

### Verify OTP Flow, Code by Code

1. `src/routes/auth.route.js`
```js
router.post("/verify-otp", verifyOTPLimiter, validate(verifyOTPSchema), asyncWrapper(verifyOTP));
```
- Rate limit runs first.
- Zod validates email and 6-digit OTP.
- Controller runs only if request is valid.

2. `src/controllers/auth.controller.js`
```js
export const verifyOTP = async (req, res, next) => {
    const result = await verifyOTPService(req.body);
```
- Controller passes `{ email, otp }` to the service.

3. `src/services/auth.service.js`
```js
export const verifyOTPService = async ({ email, otp }) => {
    const user = await User.findOne({ email: email.toLowerCase() });
```
- Finds user by email.

```js
    if (!user) {
        throw new AppError("User not found", 404);
    }

    if (user.isVerified) {
        throw new AppError("Email is already verified", 400);
    }
```
- Fails if user does not exist or is already verified.

```js
    await otpService.validateOTP(user._id, otp);
```
- This is the main OTP check.

4. `src/services/otp.service.js`
```js
export const validateOTP = async (userId, providedOTP) => {
    const otpDoc = await Otp.findOne({ userId });
```
- Finds OTP document for that user.

```js
    if (!otpDoc) {
        throw new AppError("No OTP found. Please request a new OTP.", 400);
    }
```
- If no OTP exists, verification fails.

```js
    if (otpDoc.isExpired()) {
        await Otp.deleteOne({ _id: otpDoc._id });
        throw new AppError("OTP has expired. Please request a new OTP.", 400);
    }
```
- Expired OTP is deleted immediately.

```js
    if (otpDoc.hasExceededAttempts()) {
        await Otp.deleteOne({ _id: otpDoc._id });
        throw new AppError(
            "Maximum verification attempts exceeded. Please request a new OTP.",
            400
        );
    }
```
- If attempt limit is already reached, OTP is deleted.

```js
    const isValid = verifyOTPHash(providedOTP, otpDoc.otpHash);
```
- User’s entered OTP is hashed and compared with stored hash.

```js
    if (!isValid) {
        await otpDoc.incrementAttempts();
        const remainingAttempts = otpDoc.maxAttempts - otpDoc.attempts;
        throw new AppError(`Invalid OTP. ${remainingAttempts} attempt(s) remaining.`, 400);
    }
```
- Wrong OTP increases attempt count.

5. `src/services/auth.service.js`
```js
    user.isVerified = true;
    await user.save();
    await otpService.deleteOTP(user._id);
```
- If OTP is correct:
  - account becomes verified
  - OTP record is deleted

```js
    emailService.sendWelcomeEmail(user.email, user.name).catch(console.error);
```
- Welcome email is sent in background.

### 3. Resend OTP Flow

`POST /api/auth/resend-otp`

```
Route
  └── resendOTPLimiter → validate(resendOTPSchema) → asyncWrapper(resendOTP)

Flow
  ├── user must exist
  ├── user must still be unverified
  ├── previous OTP is deleted
  ├── new OTP is generated and hashed
  └── new OTP email is sent
```

### Resend OTP Flow, Code by Code

1. `src/routes/auth.route.js`
```js
router.post("/resend-otp", resendOTPLimiter, validate(resendOTPSchema), asyncWrapper(resendOTP));
```

2. `src/controllers/auth.controller.js`
```js
export const resendOTP = async (req, res, next) => {
    const result = await resendOTPService(req.body);
```

3. `src/services/auth.service.js`
```js
export const resendOTPService = async ({ email }) => {
    const user = await User.findOne({ email: email.toLowerCase() });
```
- Finds the user.

```js
    if (!user) {
        throw new AppError("User not found", 404);
    }

    if (user.isVerified) {
        throw new AppError("Email is already verified", 400);
    }
```
- Only unverified users can request OTP resend.

```js
    const { otp, expiryMinutes } = await otpService.createOTP(user._id);
    await emailService.sendOTPEmail(user.email, otp, expiryMinutes);
```
- Old OTP is replaced, new one is emailed.

### 4. Login Flow

`POST /api/auth/login`

```
Route
  └── loginLimiter → validate(loginSchema) → asyncWrapper(login)

Controller
  └── auth.controller.js → login(req, res)

Service
  └── auth.service.js → loginService({ email, password }, reqMeta)
      ├── find user with password + salt
      ├── reject if credentials are invalid
      ├── if user is unverified:
      │   ├── create fresh OTP
      │   ├── send OTP email
      │   └── reject login with 403
      ├── verify password with PBKDF2 + stored salt
      ├── create session document
      ├── sign access token
      └── sign refresh token

Response
  ├── access token returned in JSON
  └── refresh token set as httpOnly cookie
```

### Login Flow, Code by Code

1. `src/routes/auth.route.js`
```js
router.post("/login", loginLimiter, validate(loginSchema), asyncWrapper(login));
```

2. `src/controllers/auth.controller.js`
```js
export const login = async (req, res, next) => {
    const reqMeta = {
        userAgent: req.headers["user-agent"],
        ipAddress: req.ip || req.connection.remoteAddress,
    };
    const data = await loginService(req.body, reqMeta);
```
- Controller builds request metadata and calls the service.

3. `src/services/auth.service.js`
```js
export const loginService = async ({ email, password }, reqMeta) => {
    const user = await User.findOne({ email: email.toLowerCase() }).select("+password +salt");
```
- Finds user including hidden fields `password` and `salt`.

```js
    if (!user) {
        throw new AppError("Invalid email or password", 401);
    }
```
- Missing user gives generic login error.

```js
    if (!user.isVerified) {
        const { otp, expiryMinutes } = await otpService.createOTP(user._id);
        await emailService.sendOTPEmail(user.email, otp, expiryMinutes);
        throw new AppError("Email not verified. A new OTP has been sent to your email.", 403);
    }
```
- Unverified user cannot log in.
- Backend automatically sends a fresh OTP.

```js
    if (!verifyPassword(password, user.salt, user.password)) {
        throw new AppError("Invalid email or password", 401);
    }
```
- Password is re-hashed and matched.

```js
    const tokens = await createSessionAndTokens(user._id, reqMeta);
```
- Login success creates a session and JWTs.

4. `src/services/auth.service.js`
```js
const createSessionAndTokens = async (userId, reqMeta) => {
    const rawRefreshToken = refreshToken(userId);
    const hashedRefreshToken = hashToken(rawRefreshToken);

    const session = await Session.create({
        userId,
        refreshToken: hashedRefreshToken,
        userAgent: reqMeta.userAgent || "unknown",
        ipAddress: reqMeta.ipAddress || "unknown",
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    return {
        accessToken: accessToken(userId, session._id),
        refreshToken: rawRefreshToken,
    };
};
```
- Refresh token is hashed before storing.
- Access token includes `userId` and `sessionId`.
- Session is stored in MongoDB.

5. `src/controllers/auth.controller.js`
```js
    res.cookie("refreshToken", data.refreshToken, COOKIE_OPTIONS);
```
- Refresh token goes into an `httpOnly` cookie.

```js
    res.status(200).json({
        status: "success",
        message: "Login successful",
        data: {
            user: data.user,
            accessToken: data.accessToken,
        },
    });
```
- Access token is returned in JSON.

### 5. Refresh and Logout Flow

`POST /api/auth/refresh`
- reads refresh token from cookie
- verifies token signature
- hashes token and finds matching session
- if revoked token is reused, all user sessions are revoked
- otherwise rotates session and issues a fresh token pair

`POST /api/auth/logout`
- requires access token
- revokes only the current session
- clears refresh token cookie

`POST /api/auth/logout-all`
- requires access token
- revokes all active sessions for the user
- clears refresh token cookie

---

## 🔑 Authentication & Authorization Architecture

### Token Strategy

| Token | Where stored | Expiry | Signed with |
|---|---|---|---|
| Access Token | JS memory (returned in JSON body) | 15 minutes | `ACCESS_SECRET` |
| Refresh Token | `httpOnly` cookie | 7 days | `REFRESH_SECRET` |

**Access token payload:** `{ id: userId, sessionId }`
**Refresh token payload:** `{ id: userId }`

### Why two tokens?

- **Access token** is short-lived (15 min). If stolen, damage is time-limited.
- **Refresh token** lives in an `httpOnly` cookie — JavaScript on the page **cannot read it**, which eliminates XSS-based token theft.
- When the access token expires, the client hits `POST /api/auth/refresh` to get a new pair without making the user log in again.

### Session Model

Every login/register creates a **Session document** in MongoDB:

```
Session {
  userId       → which user this belongs to
  refreshToken → SHA-256 hash of the raw token (never store raw tokens)
  userAgent    → browser/client info
  ipAddress    → client IP
  isRevoked    → false by default, true after logout or token rotation
  expiresAt    → 7 days from creation (MongoDB TTL index auto-deletes this)
}
```

### Why store a session if we already have JWTs?

JWTs are stateless by default — once issued, you can't invalidate them before expiry. By linking every access token to a session document, logout becomes **instant**: set `isRevoked = true`, and the `protect` middleware rejects the token even if the JWT itself hasn't expired.

---

## 🛣️ API Routes

### Auth Routes

| Method | Route | Purpose |
|---|---|---|
| `POST` | `/api/auth/register` | Register a user and send OTP |
| `POST` | `/api/auth/verify-otp` | Verify OTP and activate account |
| `POST` | `/api/auth/resend-otp` | Send a fresh OTP for an unverified user |
| `POST` | `/api/auth/login` | Login only after email verification |
| `POST` | `/api/auth/refresh` | Rotate refresh token and issue a new access token |
| `POST` | `/api/auth/logout` | Logout the current session |
| `POST` | `/api/auth/logout-all` | Logout all sessions for the current user |

### User Routes

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/users/` | Get all users |
| `GET` | `/api/users/profile` | Get current user profile |

### `GET /api/users/`

**Middleware chain:** `protect` → `asyncWrapper(getAllUsers)`

**Step-by-step flow:**

```
1. Requires: Authorization: Bearer <accessToken> header

2. protect middleware → authenticates request

3. getAllUsers controller  [user.controller.js]
   └── Calls getAllUsersService()

4. getAllUsersService  [user.service.js]
   └── getAllUsersDAO() → returns all users sorted by createdAt DESC
       (password and salt are excluded from the query projection)

5. Returns 200 JSON:
   {
     status: 'success',
     results: <count>,
     data: { users: [ ... ] }
   }
```

---

### `GET /api/users/profile`

**Middleware chain:** `protect` → `asyncWrapper(getUserProfile)`

**Step-by-step flow:**

```
1. Requires: Authorization: Bearer <accessToken> header

2. protect middleware → attaches req.user (the full user document, no password)

3. getUserProfile controller  [user.controller.js]
   └── Calls getUserProfileService(req.user._id)

4. getUserProfileService  [user.service.js]
   └── findUserByIdDAO(userId) → fetch user by ID (excludes password)
       └── If not found → throw AppError('user not found', 404)

5. Returns 200 JSON:
   {
     status: 'success',
     data: { user: { id, name, email } }
   }
```

---

## 🔄 Full Authentication Lifecycle

```
REGISTER
      │
      ▼
 User created with isVerified: false
 OTP generated, hashed, stored in MongoDB
 OTP emailed to user

      │
      ▼
VERIFY OTP
      │
      ▼
 user.isVerified = true
 OTP document deleted

      │
      ▼
LOGIN
      │
      ▼
 AccessToken (15m)  ──────────────────────────────────────────► Use in Authorization header
 RefreshToken (7d)  ──► Stored in httpOnly cookie
 Session created in MongoDB

      │
      │  (15 min passes, access token expires)
      ▼
 POST /api/auth/refresh
      │
      ▼
 Old session revoked (isRevoked: true)
 New session created
 New AccessToken + new RefreshToken issued  ──────────────────► cycle continues

      │
      │ (user clicks "Logout")
      ▼
 POST /api/auth/logout
      │
      ▼
 Session isRevoked: true
 Cookie cleared
 Any future request with the old accessToken → rejected by protect middleware
```

---

## 🛡️ Security Features

| Feature | Implementation |
|---|---|
| Password hashing | PBKDF2 + SHA-512 + random salt per user |
| Refresh token storage | Only SHA-256 hash stored in DB, raw token only in cookie |
| httpOnly cookies | Refresh token inaccessible to JavaScript (XSS-safe) |
| Refresh token rotation | Every `/refresh` call issues a brand new token pair |
| Token reuse detection | Replayed refresh tokens trigger full session revocation |
| Stateful logout | Sessions linked to access tokens via `sessionId` — logout is instant |
| Session TTL | MongoDB auto-deletes sessions after 7 days |
| User enumeration prevention | Login returns same error message for wrong email or wrong password |

---

## 🧰 Utility Reference

### `AppError` (src/utils/appError.js)
Custom error class extending `Error`. Sets `statusCode`, `status` (`'fail'` for 4xx, `'error'` for 5xx), and `isOperational: true` to distinguish known errors from unexpected crashes.

### `asyncWrapper` (src/utils/asyncWrapper.js)
Wraps an async controller function so that any rejected promise is automatically forwarded to `next()` (and thus to the global error handler). Removes the need for try/catch in every controller.

### `hashToken` (src/utils/auth.js)
One-way SHA-256 hash of a token string. Used to store a safe representation of the refresh token in MongoDB — if the DB is breached, attackers get hashes, not usable tokens.
