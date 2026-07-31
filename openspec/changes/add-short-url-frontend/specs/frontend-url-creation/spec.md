## ADDED Requirements

### Requirement: Frontend submits a valid original URL
The homepage SHALL trim a destination URL, validate that it is a parseable HTTP or HTTPS URL, and invoke `POST /api/urls` with JSON `{ "originalUrl": "<trimmed URL>" }` plus a non-empty optional `password` when the user submits the form by button or Enter.

#### Scenario: Submit a valid HTTPS URL
- **WHEN** the user enters `  https://example.com/articles/1  ` and submits the form
- **THEN** the frontend sends exactly one `POST /api/urls` request with `{ "originalUrl": "https://example.com/articles/1" }`
- **THEN** submission controls remain disabled until the request settles

#### Scenario: Prevent a duplicate submission while loading
- **WHEN** a create request is pending and the user attempts to submit again
- **THEN** the frontend sends no additional create request

#### Scenario: Submit an optional password
- **WHEN** the user enters `https://example.com/private`, enters password `secret-123`, and submits the form
- **THEN** the frontend sends exactly one `POST /api/urls` request with `{ "originalUrl": "https://example.com/private", "password": "secret-123" }`

#### Scenario: Omit an empty password
- **WHEN** the user submits a valid destination URL with an empty password field
- **THEN** the request JSON contains `originalUrl` and does not contain `password`

### Requirement: Frontend rejects missing or invalid input
The homepage MUST reject empty, whitespace-only, unparseable, and non-HTTP(S) destination URLs before making an API request and SHALL display a specific Traditional Chinese validation message.

#### Scenario: Reject missing input
- **WHEN** the user submits an empty or whitespace-only destination URL
- **THEN** the homepage displays `請輸入網址`
- **THEN** the frontend sends no API request

#### Scenario: Reject an invalid URL
- **WHEN** the user submits an unparseable URL or a URL using a protocol other than HTTP or HTTPS
- **THEN** the homepage displays `請輸入有效的 HTTP 或 HTTPS 網址`
- **THEN** the frontend sends no API request

### Requirement: Homepage displays a created short URL
The homepage SHALL display the `originalUrl` returned by the API and SHALL construct a complete short URL from `window.location.origin` and the returned `shortCode` after a successful HTTP 201 response.

#### Scenario: Display a successful result
- **WHEN** the API resolves with `{ "id": 1, "originalUrl": "https://example.com/articles/1", "shortCode": "Ab12_cd3" }`
- **THEN** the homepage displays `https://example.com/articles/1` as the original URL
- **THEN** the readonly short URL result ends with `/Ab12_cd3` and uses the current page origin

### Requirement: Homepage reports API failures
The homepage SHALL display a non-empty string from `error.response.data.message` when the create request fails with such a message and SHALL otherwise display `建立短網址失敗，請稍後再試`.

#### Scenario: Display a backend error message
- **WHEN** the create request rejects with response data `{ "message": "URL is not reachable or did not return HTTP 200-399" }`
- **THEN** the homepage displays `URL is not reachable or did not return HTTP 200-399`

#### Scenario: Display a fallback API error
- **WHEN** the create request rejects without a non-empty response message
- **THEN** the homepage displays `建立短網址失敗，請稍後再試`

### Requirement: User can copy the created short URL
The homepage SHALL expose the existing copy affordance as a button that writes the complete created short URL through `navigator.clipboard.writeText` and SHALL preserve the result after either clipboard success or failure.

#### Scenario: Copy the short URL successfully
- **WHEN** a short URL has been created and the user activates the copy button
- **THEN** the Clipboard API receives the complete displayed short URL
- **THEN** the homepage displays `已複製短網址`

#### Scenario: Clipboard write fails
- **WHEN** the Clipboard API rejects the copy operation
- **THEN** the homepage displays `無法複製短網址，請手動複製`
- **THEN** the created original URL and short URL remain displayed

#### Scenario: Copy is unavailable before creation
- **WHEN** no short URL has been created
- **THEN** the copy button is disabled

### Requirement: Development server proxies backend routes
The Vite development server SHALL proxy `/api` requests and root paths containing exactly one 8-character URL-safe short code to `http://localhost:3000`.

#### Scenario: Create through the development server
- **WHEN** the browser sends `POST /api/urls` to the Vite development origin
- **THEN** Vite forwards the request to `http://localhost:3000/api/urls`

#### Scenario: Resolve a generated short URL through the development server
- **WHEN** the browser requests `/Ab12_cd3` from the Vite development origin
- **THEN** Vite forwards the request to `http://localhost:3000/Ab12_cd3`
