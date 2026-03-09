const OWN_FARM_NAMES = ["Maganjo", "Matugga"];

const normalizeText = (value) => String(value || "").trim().toLowerCase();

const canonicalizeFarmSourceName = (sourceName) => {
  const normalized = normalizeText(sourceName);
  if (!normalized) {
    return null;
  }

  return OWN_FARM_NAMES.find((farmName) => normalizeText(farmName) === normalized) || null;
};

const validateProcurementSource = ({ sourceType, sourceName, tonnage }) => {
  if (sourceType === "IndividualDealer" && Number(tonnage) < 1000) {
    return {
      valid: false,
      message: "IndividualDealer procurements must be at least 1000kg"
    };
  }

  if (sourceType === "Farm" && !canonicalizeFarmSourceName(sourceName)) {
    return {
      valid: false,
      message: "Farm sourceName must be Maganjo or Matugga"
    };
  }

  return { valid: true };
};

module.exports = {
  validateProcurementSource,
  canonicalizeFarmSourceName
};
