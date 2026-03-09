const express = require("express");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");
const {
  listInventory
} = require("../controllers/inventoryController");

const router = express.Router();

// GET /api/inventory - List all inventory items
router.get("/", auth, role("SalesAgent", "Manager", "Director"), listInventory);

module.exports = router;
