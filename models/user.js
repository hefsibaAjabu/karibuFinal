const mongoose = require("mongoose");
const BRANCHES = ["Maganjo", "Matugga", "Kampala"];

const userSchema = new mongoose.Schema({
  username: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  passwordResetTokenHash: { type: String, select: false },
  passwordResetTokenExpiresAt: { type: Date, select: false },
  branch: {
    type: String,
    enum: BRANCHES,
    required: function requiredBranch() {
      return this.role === "Manager" || this.role === "SalesAgent";
    }
  },
  staffSlot: {
    type: Number,
    min: 1
  },
  role: { type: String, enum: ["Manager", "SalesAgent", "Director"],
    required: true
  }
});

userSchema.index({ branch: 1, role: 1 });

module.exports = mongoose.model("User", userSchema);
