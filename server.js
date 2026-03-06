// server.js
// Run: npm install express express-rate-limit && node server.js

const express = require("express");
const rateLimit = require("express-rate-limit");

const app = express();
app.use(express.json());

// ─────────────────────────────────────────────
// Rate Limiter — max 5 requests per 30 seconds
// ─────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: 30 * 1000, // 30-second window
  max: 2, // allow 5 requests per window
  standardHeaders: true, // sends RateLimit-* headers back to client
  legacyHeaders: false,
  message: {
    status: 429,
    error: "Too many requests — please wait and try again.",
  },
});

// Apply rate limiter to all /api/* routes
app.use("/api", limiter);

// ─────────────────────────────────────────────
// Endpoints
// ─────────────────────────────────────────────

// GET /api/data  — simple data endpoint
app.get("/api/data", (req, res) => {
  res.json({
    success: true,
    message: "Here is your data!",
    timestamp: new Date().toISOString(),
    data: { id: 1, name: "Sample Item", value: Math.random().toFixed(4) },
  });
});

// POST /api/echo  — echoes back whatever you send
app.post("/api/echo", (req, res) => {
  res.json({
    success: true,
    received: req.body,
    timestamp: new Date().toISOString(),
  });
});

// ─────────────────────────────────────────────
// Start
// ─────────────────────────────────────────────
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Rate limit: 2 requests / 30 seconds on /api/*`);
});
