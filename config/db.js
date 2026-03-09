const mongoose = require("mongoose");
const User = require("../models/user");

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.DATABASE_URI);
    await User.syncIndexes();
    console.log("MongoDB Connected");
  } catch (error) {
    console.error("DB connection failed", error);
    process.exit(1);
  }
};

module.exports = connectDB;
