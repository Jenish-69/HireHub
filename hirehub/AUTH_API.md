# HireHub authentication and API testing

## Local configuration

The backend requires a base64-encoded JWT signing key supplied through `JWT_SECRET`. Generate a fresh key locally, then set it in the same terminal used to start the backend. Do not commit the generated value.

```powershell
$env:JWT_SECRET = (node -p "require('crypto').randomBytes(32).toString('base64')")
```

The Maven `spring-boot:run` goal activates the `local` profile. That local-only profile creates or resets the development administrator on startup using BCrypt:

```powershell
.\mvnw.cmd spring-boot:run
```

Local administrator sign-in: `admin@hirehub.com` / `123`. This temporary password reset is restricted to the `local` profile; do not activate that profile outside local development. For other profiles, the optional environment-based administrator bootstrap still requires a stronger password. The existing MySQL settings are unchanged. JPA adds the user table and nullable ownership columns without removing existing jobs or applications.

## Postman setup

Create a Postman environment with:

- `baseUrl`: `http://localhost:8080`
- `token`: initially empty
- `jobId`: initially empty
- `applicationId`: initially empty

For authenticated requests, use **Authorization → Bearer Token** and set the value to `{{token}}`. Keep tokens and bootstrap credentials out of shared collections.

### Register and sign in

`POST {{baseUrl}}/api/auth/register`

```json
{
  "fullName": "Example Student",
  "email": "student@example.com",
  "password": "use-a-unique-password",
  "role": "STUDENT"
}
```

`RECRUITER` can also be selected. Public registration rejects `ADMIN`. Copy `accessToken` from the response into `token`. The response contains only the user's public profile; it does not include a password or hash.

`POST {{baseUrl}}/api/auth/login`

```json
{
  "email": "student@example.com",
  "password": "use-a-unique-password"
}
```

`GET {{baseUrl}}/api/auth/me` returns the authenticated profile. `POST {{baseUrl}}/api/auth/logout` invalidates the account's existing access tokens; sign in again to obtain a new one.

### Role and ownership checks

- Public job browsing: `GET {{baseUrl}}/api/jobs` and `GET {{baseUrl}}/api/jobs/{{jobId}}`.
- Recruiter listings: `GET {{baseUrl}}/api/jobs/mine` returns only the signed-in recruiter's jobs; admins receive all jobs.
- Create, edit, or delete jobs as a recruiter or admin. Recruiters can mutate only jobs they created; jobs predating ownership tracking remain manageable by admins.
- Submit an application as a student with `POST {{baseUrl}}/api/applications`:

```json
{
  "jobId": 1,
  "resumeUrl": "https://example.com/resume",
  "coverLetter": "I am interested in this role."
}
```

- `GET {{baseUrl}}/api/applications` is scoped to the signed-in student, the recruiter's job listings, or all applications for an admin.
- Students can fetch their own application records; recruiters can fetch records for their jobs; admins can fetch any record. `GET /api/applications/email/{email}` applies the same scope.
- Recruiters may change status with `PATCH {{baseUrl}}/api/applications/{{applicationId}}/status` and body `{"applicationStatus":"Under Review"}`. Allowed values: `Applied`, `Under Review`, `Shortlisted`, `Rejected`.
- Admin user management: `GET /api/admin/users`, `PUT /api/admin/users/{id}/role` with `{"role":"RECRUITER"}`, and `DELETE /api/admin/users/{id}`. The last admin cannot be demoted or deleted, and admins cannot delete their own account.

Expected security responses: `401` without a valid token, `403` for a role or ownership violation, `400` for invalid request data, and `409` for duplicate email or protected deletion.
