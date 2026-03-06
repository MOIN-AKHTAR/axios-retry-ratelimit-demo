// client.js
// Run: npm install axios axios-retry && node client.js

const axios = require("axios");
const axiosRetry = require("axios-retry").default;

axiosRetry(axios, {
  retries: 5,
  retryDelay: axiosRetry.exponentialDelay,
  shouldResetTimeout: true,
  retryCondition: (error) => {
    const status = error.response?.status;
    // Retry on network errors, 429 (rate limited), or 5xx server errors
    return (
      axiosRetry.isNetworkError(error) ||
      status === 429 ||
      (status >= 500 && status <= 599)
    );
  },
  onRetry: (retryCount, error) => {
    console.log(
      `  ↻ Retry #${retryCount} — got ${error.response?.status ?? "network error"}`,
    );
  },
});

// ─────────────────────────────────────────────
// Helper to fire a GET /api/data request
// ─────────────────────────────────────────────
async function fetchData(label) {
  console.log(`\n[${label}] → GET /api/data`);
  try {
    const res = await axios.get("http://localhost:3000/api/data");
    console.log(
      `  ✓ ${res.status} —`,
      res.data.message,
      `| value:`,
      res.data.data.value,
    );
  } catch (err) {
    console.error(
      `  ✗ Failed after retries — status: ${err.response?.status ?? "no response"}`,
    );
    console.error(`    Reason: ${err.response?.data?.error ?? err.message}`);
  }
}

// ─────────────────────────────────────────────
// Helper to fire a POST /api/echo request
// ─────────────────────────────────────────────
async function postEcho(label, body) {
  console.log(`\n[${label}] → POST /api/echo`, body);
  try {
    const res = await axios.post("http://localhost:3000/api/echo", body);
    console.log(`  ✓ ${res.status} — echoed:`, res.data.received);
  } catch (err) {
    console.error(
      `  ✗ Failed after retries — status: ${err.response?.status ?? "no response"}`,
    );
  }
}

// ─────────────────────────────────────────────
// Demo: fire 8 rapid requests to trigger the
// rate limit and watch axios-retry kick in
// ─────────────────────────────────────────────
(async () => {
  console.log("=== axios-retry demo — intentionally exceeding rate limit ===");
  console.log("(Server allows 5 requests per 30 seconds)\n");
  let arr = [];
  for (let i = 1; i <= 8; i++) {
    // await fetchData(`Request ${i}`);
    arr.push(fetchData(`Request ${i}`));
  }

  await Promise.all(arr);

  await postEcho("POST test", { user: "Alice", action: "checkout" });

  console.log("\n=== Done ===");
})();
