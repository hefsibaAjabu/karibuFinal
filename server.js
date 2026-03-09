require("dotenv").config();
const express = require("express");
const path = require("path");
const connectDB = require("./config/db");
const swaggerJsdoc = require("swagger-jsdoc");
const swaggerUi = require("swagger-ui-express");

const procurementRoutes = require("./routes/procurementRoute");
const salesRoutes = require("./routes/saleRoute");
const notificationRoutes = require("./routes/notificationRoute");
const userRoutes = require("./routes/userRoute");
const inventoryRoutes = require("./routes/inventoryRoute");

const app = express();

// CORS Middleware
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS, PATCH");
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

// Cache Control Middleware for authenticated pages
app.use((req, res, next) => {
  // Prevent caching of authenticated pages
  if (req.path.includes('.html') && !req.path.includes('index.html')) {
    res.set({
      'Cache-Control': 'no-cache, no-store, must-revalidate, private, max-age=0',
      'Pragma': 'no-cache',
      'Expires': '0',
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff'
    });
  }
  next();
});

// Body parser middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from Public directory
app.use(express.static(path.join(__dirname, "Public")));
app.get("/", (req, res) => {
  res.status(200).json({
    message: "Karibu Groceries API is running",
    docs: "/api-docs"
  });
});

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Karibu Groceries API",
      version: "1.0.0"
    },
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT"
        }
      }
    },
    security: [
      {
        bearerAuth: []
      }
    ]
  },
  apis: ["./routes/*.js"]
};

app.get("/api-docs.json", (req, res) => {
  const swaggerSpec = swaggerJsdoc(options);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json");
  res.send(swaggerSpec);
});

app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(null, {
    swaggerOptions: {
      url: "/api-docs.json",
      persistAuthorization: true
    }
  })
);

app.use("/api/procurement", procurementRoutes);
app.use("/api/sales", salesRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/users", userRoutes);
app.use("/procurement", procurementRoutes);
app.use("/sales", salesRoutes);
app.use("/notifications", notificationRoutes);
app.use("/inventory", inventoryRoutes);
app.use("/users", userRoutes);

// Serve frontend pages for SPA routing
app.get("/home.html", (req, res) => {
  res.sendFile(path.join(__dirname, "Public", "home.html"));
});

app.get("/agent.html", (req, res) => {
  res.sendFile(path.join(__dirname, "Public", "agent.html"));
});

app.get("/manager.html", (req, res) => {
  res.sendFile(path.join(__dirname, "Public", "manager.html"));
});

app.get("/director.html", (req, res) => {
  res.sendFile(path.join(__dirname, "Public", "director.html"));
});

app.get("/sales.html", (req, res) => {
  res.sendFile(path.join(__dirname, "Public", "sales.html"));
});

app.get("/index.html", (req, res) => {
  res.sendFile(path.join(__dirname, "Public", "index.html"));
});

// 404 handler for API routes
app.use((req, res, next) => {
  if (req.path.startsWith("/api") || req.path.startsWith("/users") || req.path.startsWith("/procurement") || req.path.startsWith("/sales") || req.path.startsWith("/notifications")) {
    return res.status(404).json({ message: "API endpoint not found" });
  }
  next();
});

// Fallback to index.html for unknown routes (SPA)
app.use((req, res) => {
  res.sendFile(path.join(__dirname, "Public", "index.html"));
});

const REQUIRED_ENV_VARS = [
  "PORT",
  "DATABASE_URI",
  "JWT_SECRET"
];

const assertRequiredEnvVars = () => {
  const missing = REQUIRED_ENV_VARS.filter(
    (name) => !process.env[name] || !String(process.env[name]).trim()
  );

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
};

const startServer = async () => {
  assertRequiredEnvVars();
  await connectDB();

  app.listen(process.env.PORT, () =>
    console.log(`Server running on port ${process.env.PORT}`)
  );
};

startServer().catch((error) => {
  console.error("Failed to start server", error);
  process.exit(1);
});
