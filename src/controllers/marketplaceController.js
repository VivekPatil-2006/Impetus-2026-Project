const asyncHandler = require('../utils/asyncHandler');
const marketplaceService = require('../services/marketplaceService');

const createListing = asyncHandler(async (req, res) => {
  const data = await marketplaceService.createListing({
    sellerId: req.user.id,
    payload: req.body,
  });

  res.status(201).json({ success: true, message: 'Marketplace listing created', data });
});

const listListings = asyncHandler(async (req, res) => {
  const data = await marketplaceService.getListings();
  res.status(200).json({ success: true, data });
});

const buyListing = asyncHandler(async (req, res) => {
  const data = await marketplaceService.buyListing({
    listingId: req.params.id,
    buyerId: req.user.id,
  });

  res.status(200).json({ success: true, message: 'Item purchased successfully', data });
});

module.exports = {
  createListing,
  listListings,
  buyListing,
};
