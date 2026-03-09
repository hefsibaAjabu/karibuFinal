const Inventory = require("../models/inventory");

// List all inventory items
const listInventory = async (req, res) => {
  try {
    const inventory = await Inventory.find({})
      .sort({ branch: 1, produceName: 1, produceType: 1 });

    res.status(200).json({
      success: true,
      data: {
        inventory: inventory
      }
    });
  } catch (error) {
    console.error("Error fetching inventory:", error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch inventory data"
    });
  }
};

module.exports = {
  listInventory
};