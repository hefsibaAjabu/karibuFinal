const { validationResult } = require("express-validator");

const validateRequest = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const details = errors.array();
    res.status(400).json({
      message: details[0]?.msg || "Validation error",
      errors: details
    });
    return false;
  }

  return true;
};

module.exports = validateRequest;
