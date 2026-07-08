const collectionSpotRepository = require('../repositories/collectionSpotRepository');

const getCollectionSpots = async () => {
  return collectionSpotRepository.listCollectionSpots();
};

const addCollectionSpot = async ({ payload, createdBy }) => {
  return collectionSpotRepository.createCollectionSpot({
    name: payload.name,
    address: payload.address,
    latitude: payload.latitude,
    longitude: payload.longitude,
    area: payload.area,
    status: payload.status,
    created_by: createdBy,
  });
};

module.exports = {
  getCollectionSpots,
  addCollectionSpot,
};
