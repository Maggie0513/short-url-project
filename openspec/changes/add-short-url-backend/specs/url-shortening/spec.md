## ADDED Requirements

### Requirement: URL records are stored in PostgreSQL
The system SHALL provide a `urls` table with an auto-incrementing `id` primary key, a non-null `ori_url` text column, and a non-null unique `short_code` column limited to 20 characters.

#### Scenario: Create the URL table
- **WHEN** an operator executes `backend/sql/create_urls_table.sql` against the configured PostgreSQL database
- **THEN** the `urls` table exists with `id SERIAL PRIMARY KEY`, `ori_url TEXT NOT NULL`, and `short_code VARCHAR(20) NOT NULL UNIQUE`

#### Scenario: Execute the table script more than once
- **WHEN** an operator executes the table creation script after the `urls` table already exists
- **THEN** PostgreSQL completes the script without attempting to replace the existing table

### Requirement: Create a short URL
The system SHALL accept `POST /api/urls` with a JSON `originalUrl`, generate an 8-character URL-safe short code, persist the URL record, and return the created record using camelCase API fields.

#### Scenario: Create from a valid HTTPS URL
- **WHEN** a client posts `{ "originalUrl": "https://example.com/articles/1" }` to `POST /api/urls`
- **THEN** the system returns HTTP 201 with numeric `id`, `originalUrl` equal to `https://example.com/articles/1`, and an 8-character `shortCode`
- **THEN** the database contains the same URL in `ori_url` and short code in `short_code`

#### Scenario: Create from a valid HTTP URL with surrounding whitespace
- **WHEN** a client posts an `originalUrl` containing surrounding whitespace around `http://example.com/path`
- **THEN** the system returns HTTP 201 and persists `http://example.com/path` without the surrounding whitespace

### Requirement: Reject an invalid original URL
The system MUST reject requests whose `originalUrl` is absent, empty, not parseable as a URL, or uses a protocol other than HTTP or HTTPS. The system MUST NOT send a network request to test whether the destination is reachable.

#### Scenario: Reject a missing original URL
- **WHEN** a client posts `{}` to `POST /api/urls`
- **THEN** the system returns HTTP 400 with `{ "message": "originalUrl must be a valid HTTP or HTTPS URL" }`
- **THEN** no URL record is inserted

#### Scenario: Reject an empty original URL
- **WHEN** a client posts an `originalUrl` that is empty or consists only of whitespace
- **THEN** the system returns HTTP 400 with `{ "message": "originalUrl must be a valid HTTP or HTTPS URL" }`
- **THEN** no URL record is inserted

#### Scenario: Reject an invalid or unsupported URL
- **WHEN** a client posts an unparseable URL or a URL using `ftp:`, `file:`, or another non-HTTP(S) protocol
- **THEN** the system returns HTTP 400 with `{ "message": "originalUrl must be a valid HTTP or HTTPS URL" }`
- **THEN** no URL record is inserted

### Requirement: Prevent duplicate short codes
The system MUST rely on the database unique constraint to detect a generated short-code collision and SHALL retry the insert with a newly generated short code up to 5 times.

#### Scenario: Recover from a generated short-code collision
- **WHEN** an insert fails with PostgreSQL error code `23505` before the fifth attempt
- **THEN** the system generates another short code and retries the insert
- **THEN** a successful retry returns the newly inserted record with HTTP 201

#### Scenario: Exhaust short-code collision retries
- **WHEN** every insert attempt through the fifth attempt fails with PostgreSQL error code `23505`
- **THEN** the system returns HTTP 500 with `{ "message": "Internal server error" }`
- **THEN** the response contains no SQL, stack trace, or database connection details

### Requirement: Resolve a short URL
The system SHALL resolve a stored short code through `GET /:shortCode` and respond with an HTTP 302 redirect to the corresponding original URL.

#### Scenario: Resolve an existing short code
- **WHEN** a client requests `GET /Ab12_cd3` and `Ab12_cd3` identifies a stored record
- **THEN** the system returns HTTP 302 with the record's `ori_url` in the `Location` header

#### Scenario: Resolve an unknown short code
- **WHEN** a client requests a short code that does not identify a stored record
- **THEN** the system returns HTTP 404 with `{ "message": "Short URL not found" }`

### Requirement: Hide unexpected backend errors
The system MUST return a generic error response for unexpected database or server failures and MUST NOT expose internal implementation details to API clients.

#### Scenario: Database query fails
- **WHEN** a database query for either endpoint fails with an error other than a recoverable short-code collision
- **THEN** the system returns HTTP 500 with `{ "message": "Internal server error" }`
- **THEN** the response contains no SQL, stack trace, credentials, or database connection details

