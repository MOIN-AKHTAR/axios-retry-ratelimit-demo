# Axios Retry + Rate Limit Demo

A minimal Node.js project demonstrating how to handle server-side rate limiting with automatic client-side retries using `axios-retry`.

---

## Project Structure

```
├── server.js   — Express API with rate limiting
└── client.js   — Axios client with auto-retry on 429s
```

---

## Setup

```bash
npm install express express-rate-limit axios axios-retry
```

---

## server.js

An Express server running on port `3000` with two endpoints, both protected by a rate limiter.

### Rate Limiting

Uses [`express-rate-limit`](https://www.npmjs.com/package/express-rate-limit) applied to all `/api/*` routes.

| Setting      | Value                                      |
| ------------ | ------------------------------------------ |
| Max requests | **2 per 30 seconds** (per IP)              |
| On exceeded  | Returns `429` with error message           |
| Headers      | Sends `RateLimit-*` headers back to client |

When the limit is exceeded the server responds with:

```json
{
  "status": 429,
  "error": "Too many requests — please wait and try again."
}
```

### Endpoints

#### `GET /api/data`

Returns a sample data payload.

**Response:**

```json
{
  "success": true,
  "message": "Here is your data!",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "data": { "id": 1, "name": "Sample Item", "value": "0.4823" }
}
```

#### `POST /api/echo`

Echoes back whatever JSON body you send.

**Request body:**

```json
{ "user": "Alice", "action": "checkout" }
```

**Response:**

```json
{
  "success": true,
  "received": { "user": "Alice", "action": "checkout" },
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### Run

```bash
node server.js
# → Server running on http://localhost:3000
# → Rate limit: 2 requests / 30 seconds on /api/*
```

---

## client.js

An Axios client that fires requests against the server and automatically retries when it hits rate limit (`429`) or server errors (`5xx`).

### Retry Configuration

Uses [`axios-retry`](https://www.npmjs.com/package/axios-retry) attached to the global `axios` instance.

| Setting          | Value                                                  |
| ---------------- | ------------------------------------------------------ |
| Max retries      | **5**                                                  |
| Backoff strategy | Exponential — `100ms → 200ms → 400ms → 800ms → 1600ms` |
| Retries on       | Network errors, `429`, `500–599`                       |
| Timeout reset    | Yes — timeout resets on each retry attempt             |

### What it does

1. Pushes **8 GET requests** into an array without awaiting them
2. Fires all 8 in parallel via `Promise.all`
3. Since the server only allows **2 requests per 30 seconds**, requests 3–8 will receive `429`
4. `axios-retry` catches each `429` and retries with exponential backoff automatically
5. Fires one final `POST /api/echo` after all GETs settle

### Key behaviour — `Promise.all` vs sequential

```js
// Current approach — all 8 fire in parallel
for (let i = 1; i <= 8; i++) {
  arr.push(fetchData(`Request ${i}`)); // NOT awaited — just pushed
}
await Promise.all(arr); // all run simultaneously
```

Because the rate limit is only **2 requests per 30 seconds**, most of these will get `429` responses immediately. `axios-retry` then retries each one independently with backoff until they succeed or exhaust retries.

> ⚠️ **Note:** Firing all requests at once with `Promise.all` when the rate limit is low means many retries will stack up. For production use, consider batching (e.g. groups of 2) to stay within the window and avoid a retry storm.

### Run

```bash
node client.js
```

**Example output:**

```
=== axios-retry demo — intentionally exceeding rate limit ===
(Server allows 5 requests per 30 seconds)

[Request 1] → GET /api/data
[Request 2] → GET /api/data
[Request 3] → GET /api/data
...
  ↻ Retry #1 — got 429
  ↻ Retry #2 — got 429
  ✓ 200 — Here is your data! | value: 0.3821
  ...

[POST test] → POST /api/echo { user: 'Alice', action: 'checkout' }
  ✓ 200 — echoed: { user: 'Alice', action: 'checkout' }

=== Done ===
```

---

## How Retry + Rate Limit interact

```
Client                          Server
  │                               │
  ├── GET /api/data ─────────────►│ 200 ✓  (request 1)
  ├── GET /api/data ─────────────►│ 200 ✓  (request 2)
  ├── GET /api/data ─────────────►│ 429 ✗  (limit hit)
  │   axios-retry waits 100ms     │
  ├── GET /api/data (retry #1) ──►│ 429 ✗  (still limited)
  │   axios-retry waits 200ms     │
  ├── GET /api/data (retry #2) ──►│ 200 ✓  (window reset)
  │                               │
```

---

## Retry Condition Logic

```js
retryCondition: (error) => {
  const status = error.response?.status;
  return (
    axiosRetry.isNetworkError(error) || // no response at all
    status === 429 || // rate limited
    (status >= 500 && status <= 599) // server error
  );
};
```

`4xx` errors other than `429` (e.g. `400 Bad Request`, `404 Not Found`) are **not retried** — these are client mistakes that won't resolve by retrying.

---

## Improvement Ideas

| Idea                                              | Benefit                                                |
| ------------------------------------------------- | ------------------------------------------------------ |
| Use `axios.create()` instead of global `axios`    | Isolated instance — safe for multiple parallel workers |
| Respect `Retry-After` header from server          | Wait exactly as long as the server asks                |
| Use `Promise.allSettled` instead of `Promise.all` | One failure won't cancel all other requests            |
| Batch requests to match rate limit window         | Avoids retry storm when limit is very low              |
