import { fetchCSV } from "./helper";

export const NUMERIC_FEATURES = [
  "price",
  "area",
  "bedrooms",
  "bathrooms",
  "stories",
  "parking",
];
export const CATEGORICAL_FEATURES = [
  "mainroad",
  "guestroom",
  "basement",
  "hotwaterheating",
  "airconditioning",
  "prefarea",
  "furnishingstatus",
];
export const ALL_FEATURES = [...NUMERIC_FEATURES, ...CATEGORICAL_FEATURES];

export function isNumericFeature(feature) {
  return NUMERIC_FEATURES.includes(feature);
}

export function isCategoricalFeature(feature) {
  return CATEGORICAL_FEATURES.includes(feature);
}

// Load and process housing data
export async function loadHousingData(callback) {
  const filePath = process.env.PUBLIC_URL + "/data/Housing.csv";

  fetchCSV(filePath, (result) => {
    if (result.errors && result.errors.length > 0) {
      console.error("CSV parsing errors:", result.errors);
    }

    // Process and clean data
    const processedData = result.data
      .filter((row) => row.price !== null && row.price !== undefined) // Filter out empty rows
      .map((row, index) => {
        // Convert categorical yes/no to boolean
        const processed = {
          ...row,
          id: index, // Unique identifier for selection
          mainroad: row.mainroad === "yes",
          guestroom: row.guestroom === "yes",
          basement: row.basement === "yes",
          hotwaterheating: row.hotwaterheating === "yes",
          airconditioning: row.airconditioning === "yes",
          prefarea: row.prefarea === "yes",
        };

        return processed;
      });

    callback(processedData);
  });
}

// Get unique values for a categorical feature
export function getUniqueValues(data, feature) {
  const values = new Set();
  data.forEach((row) => {
    if (row[feature] !== null && row[feature] !== undefined) {
      values.add(row[feature]);
    }
  });
  return Array.from(values).sort();
}

// Get extent (min, max) for a numeric feature
export function getExtent(data, feature) {
  let min = Infinity;
  let max = -Infinity;

  data.forEach((row) => {
    const value = row[feature];
    if (value !== null && value !== undefined && !isNaN(value)) {
      if (value < min) min = value;
      if (value > max) max = value;
    }
  });

  return [min, max];
}

// Get statistics for selected data
export function getSelectionStats(data, selectedIds) {
  const selectedData =
    selectedIds.size > 0 ? data.filter((row) => selectedIds.has(row.id)) : data;

  const stats = {
    count: selectedData.length,
    avgPrice: 0,
    avgArea: 0,
    minPrice: Infinity,
    maxPrice: -Infinity,
  };

  if (selectedData.length === 0) return stats;

  let totalPrice = 0;
  let totalArea = 0;

  selectedData.forEach((row) => {
    totalPrice += row.price || 0;
    totalArea += row.area || 0;
    if (row.price < stats.minPrice) stats.minPrice = row.price;
    if (row.price > stats.maxPrice) stats.maxPrice = row.price;
  });

  stats.avgPrice = totalPrice / selectedData.length;
  stats.avgArea = totalArea / selectedData.length;

  return stats;
}

// Format number for display
export function formatNumber(num) {
  if (num >= 10000000) {
    return (num / 10000000).toFixed(2) + " Cr";
  } else if (num >= 100000) {
    return (num / 100000).toFixed(2) + " L";
  } else if (num >= 1000) {
    return (num / 1000).toFixed(1) + "K";
  }
  return num.toFixed(0);
}

// Get color scale domain
export function getColorDomain(data, colorFeature) {
  if (isNumericFeature(colorFeature)) {
    return getExtent(data, colorFeature);
  } else {
    return getUniqueValues(data, colorFeature);
  }
}
