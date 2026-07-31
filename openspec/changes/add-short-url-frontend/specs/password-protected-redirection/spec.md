## ADDED Requirements

### Requirement: Backend stores password safely
The create URL API SHALL accept an optional string `password` with a maximum length of 128 characters, SHALL store every non-empty password only as a randomly salted scrypt hash, and MUST NOT return the password or hash in any response.

#### Scenario: Create a protected short URL
- **WHEN** a caller submits a reachable original URL with password `secret-123`
- **THEN** the database receives a non-plaintext salted scrypt hash
- **THEN** the HTTP 201 response contains `passwordProtected: true`
- **THEN** the response contains neither the password nor the password hash

#### Scenario: Create an unprotected short URL
- **WHEN** a caller submits a reachable original URL without a password
- **THEN** the database receives null for `password_hash`
- **THEN** the HTTP 201 response contains `passwordProtected: false`

#### Scenario: Reject an invalid password shape
- **WHEN** a caller submits a non-string password or a password longer than 128 characters
- **THEN** the API responds with HTTP 400
- **THEN** no reachability check, hash operation, or database query occurs

### Requirement: Protected redirect requires the correct password
The short URL resolver SHALL redirect an unprotected record immediately and SHALL require password verification before redirecting a protected record.

#### Scenario: Open an unprotected short URL
- **WHEN** a short code resolves to a record with null `password_hash`
- **THEN** GET `/:shortCode` responds with HTTP 302 to the original URL

#### Scenario: Open a protected short URL
- **WHEN** a short code resolves to a record with a non-null `password_hash`
- **THEN** GET `/:shortCode` responds with HTTP 200 and a password form
- **THEN** the response uses `Cache-Control: no-store`
- **THEN** the response contains neither the original URL nor the stored hash

#### Scenario: Unlock with the correct password
- **WHEN** the user submits the correct password to POST `/:shortCode/unlock`
- **THEN** the resolver responds with HTTP 302 to the original URL

#### Scenario: Reject an incorrect password
- **WHEN** the user submits an incorrect password to POST `/:shortCode/unlock`
- **THEN** the resolver responds with HTTP 401 and displays `密碼錯誤`
- **THEN** the response contains neither the original URL nor the stored hash

### Requirement: Existing database supports password protection
The database scripts SHALL define a nullable `password_hash` column and SHALL provide an idempotent migration for databases created before password protection.

#### Scenario: Migrate an existing urls table
- **WHEN** the password migration is executed one or more times
- **THEN** `urls.password_hash` exists as a nullable text column
- **THEN** existing rows remain valid and unprotected
