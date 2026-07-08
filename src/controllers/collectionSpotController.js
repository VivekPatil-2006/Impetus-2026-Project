const asyncHandler = require('../utils/asyncHandler');
const collectionSpotService = require('../services/collectionSpotService');

const listCollectionSpots = asyncHandler(async (req, res) => {
  const data = await collectionSpotService.getCollectionSpots();
  res.status(200).json({ success: true, data });
});

const createCollectionSpot = asyncHandler(async (req, res) => {
  const data = await collectionSpotService.addCollectionSpot({
    payload: req.body,
    createdBy: req.user.id,
  });

  res.status(201).json({ success: true, message: 'Collection spot created', data });
});

module.exports = {
  listCollectionSpots,
  createCollectionSpot,
};
