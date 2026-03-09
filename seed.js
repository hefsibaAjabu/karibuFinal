require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const connectDB = require("./config/db");
const User = require("./models/user");
const Inventory = require("./models/inventory");

const REQUIRED_ENV_VARS = ["DATABASE_URI"];
// Baseline workforce required by business rules: 1 director, 1 manager + 2 sales agents per branch.
const SEED_USERS = [
  {
    username: "MrOrban",
    email: "orban@kgl.local",
    password: "Orban@2026!",
    role: "Director"
  },
  {
    username: "manager_maganjo",
    email: "manager.maganjo@kgl.local",
    password: "ManagerMaganjo@2026",
    role: "Manager",
    branch: "Maganjo"
  },
  {
    username: "salesagent_maganjo_1",
    email: "salesagent1.maganjo@kgl.local",
    password: "SalesMaganjo1@2026",
    role: "SalesAgent",
    branch: "Maganjo",
    staffSlot: 1
  },
  {
    username: "salesagent_maganjo_2",
    email: "salesagent2.maganjo@kgl.local",
    password: "SalesMaganjo2@2026",
    role: "SalesAgent",
    branch: "Maganjo",
    staffSlot: 2
  },
  {
    username: "manager_matugga",
    email: "manager.matugga@kgl.local",
    password: "ManagerMatugga@2026",
    role: "Manager",
    branch: "Matugga"
  },
  {
    username: "salesagent_matugga_1",
    email: "salesagent1.matugga@kgl.local",
    password: "SalesMatugga1@2026",
    role: "SalesAgent",
    branch: "Matugga",
    staffSlot: 1
  },
  {
    username: "salesagent_matugga_2",
    email: "salesagent2.matugga@kgl.local",
    password: "SalesMatugga2@2026",
    role: "SalesAgent",
    branch: "Matugga",
    staffSlot: 2
  },
];

const SEED_INVENTORY = [
  {
    produceName: "Beans",
    produceType: "Legume",
    branch: "Maganjo",
    stockKg: 500,
    sellingPrice: 2500
  },
  {
    produceName: "Beans",
    produceType: "Legume",
    branch: "Matugga",
    stockKg: 300,
    sellingPrice: 2400
  },
  
  {
    produceName: "Grain Maize",
    produceType: "Cereal",
    branch: "Maganjo",
    stockKg: 1000,
    sellingPrice: 1800
  },
  {
    produceName: "Grain Maize",
    produceType: "Cereal",
    branch: "Matugga",
    stockKg: 800,
    sellingPrice: 1750
  },

  {
    produceName: "Cow peas",
    produceType: "Legume",
    branch: "Maganjo",
    stockKg: 200,
    sellingPrice: 3000
  },
  {
    produceName: "Cow peas",
    produceType: "Legume",
    branch: "Matugga",
    stockKg: 150,
    sellingPrice: 2900
  },
  
  {
    produceName: "G-nuts",
    produceType: "Nut",
    branch: "Maganjo",
    stockKg: 100,
    sellingPrice: 5000
  },
  {
    produceName: "G-nuts",
    produceType: "Nut",
    branch: "Matugga",
    stockKg: 80,
    sellingPrice: 4800
  },
  
  {
    produceName: "Soybeans",
    produceType: "Legume",
    branch: "Maganjo",
    stockKg: 400,
    sellingPrice: 2200
  },
  {
    produceName: "Soybeans",
    produceType: "Legume",
    branch: "Matugga",
    stockKg: 350,
    sellingPrice: 2100
  },
  
];

const assertRequiredEnvVars = () => {
  const missing = REQUIRED_ENV_VARS.filter(
    (name) => !process.env[name] || !String(process.env[name]).trim()
  );

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
};

// Idempotent upsert so re-running seed keeps required users in sync.
const upsertUser = async (seedUser) => {
  const existing = await User.findOne({
    $or: [{ username: seedUser.username }, { email: seedUser.email }]
  });

  // Keep credentials deterministic for seeded accounts.
  const hashedPassword = await bcrypt.hash(seedUser.password, 10);

  if (!existing) {
    await User.create({
      username: seedUser.username,
      email: seedUser.email,
      password: hashedPassword,
      role: seedUser.role,
      branch: seedUser.role === "Director" ? undefined : seedUser.branch,
      staffSlot: seedUser.role === "SalesAgent" ? seedUser.staffSlot : undefined
    });
    return "created";
  }

  existing.username = seedUser.username;
  existing.email = seedUser.email;
  existing.password = hashedPassword;
  existing.role = seedUser.role;
  existing.branch = seedUser.role === "Director" ? undefined : seedUser.branch;
  existing.staffSlot = seedUser.role === "SalesAgent" ? seedUser.staffSlot : undefined;
  await existing.save();
  return "updated";
};

// Idempotent upsert for inventory
const upsertInventory = async (seedItem) => {
  const existing = await Inventory.findOne({
    produceName: seedItem.produceName,
    produceType: seedItem.produceType,
    branch: seedItem.branch
  });

  if (!existing) {
    await Inventory.create(seedItem);
    return "created";
  }

  existing.stockKg = seedItem.stockKg;
  existing.sellingPrice = seedItem.sellingPrice;
  await existing.save();
  return "updated";
};

const seed = async () => {
  assertRequiredEnvVars();
  await connectDB();

  let createdUsers = 0;
  let updatedUsers = 0;
  let createdInventory = 0;
  let updatedInventory = 0;

  for (const seedUser of SEED_USERS) {
    const action = await upsertUser(seedUser);
    if (action === "created") {
      createdUsers += 1;
    } else {
      updatedUsers += 1;
    }
  }

  for (const seedItem of SEED_INVENTORY) {
    const action = await upsertInventory(seedItem);
    if (action === "created") {
      createdInventory += 1;
    } else {
      updatedInventory += 1;
    }
  }

  console.log(`Seed complete. Users: created=${createdUsers}, updated=${updatedUsers}. Inventory: created=${createdInventory}, updated=${updatedInventory}`);
};

seed()
  .catch((error) => {
    console.error("Seeding failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.connection.close();
  });
