/**
 * Calculate distance between two coordinates using Haversine formula
 * @param {number} lat1 - Latitude of first point
 * @param {number} lon1 - Longitude of first point
 * @param {number} lat2 - Latitude of second point
 * @param {number} lon2 - Longitude of second point
 * @returns {number} Distance in kilometers
 */
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in kilometers
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  return distance;
};

/**
 * Find the nearest driver from a list of drivers to a given location
 * @param {Array} drivers - Array of driver objects with lat/lng
 * @param {number} latitude - Target latitude
 * @param {number} longitude - Target longitude
 * @returns {Object} Nearest driver object or null
 */
const findNearestDriver = (drivers, latitude, longitude) => {
  if (!drivers || drivers.length === 0) {
    return null;
  }

  let nearestDriver = null;
  let minDistance = Infinity;

  for (const driver of drivers) {
    // Skip drivers without valid coordinates
    if (!driver.lat || !driver.lng) {
      continue;
    }

    const distance = calculateDistance(latitude, longitude, driver.lat, driver.lng);

    if (distance < minDistance) {
      minDistance = distance;
      nearestDriver = driver;
    }
  }

  return nearestDriver;
};

module.exports = {
  calculateDistance,
  findNearestDriver,
};
