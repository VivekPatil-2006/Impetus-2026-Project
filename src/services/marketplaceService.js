const ApiError = require('../utils/ApiError');
const marketplaceRepository = require('../repositories/marketplaceRepository');

const createListing = async ({ sellerId, payload }) => {
  return marketplaceRepository.createListing({
    product_name: payload.product_name,
    seller_id: sellerId,
    price: payload.price,
    description: payload.description,
    status: 'available',
  });
};

const getListings = async () => {
  return marketplaceRepository.listListings();
};

const buyListing = async ({ listingId, buyerId }) => {
  const listing = await marketplaceRepository.getListingById(listingId);

  if (!listing) throw new ApiError(404, 'Listing not found');
  if (listing.status === 'sold') throw new ApiError(400, 'Listing is already sold');
  if (listing.seller_id === buyerId) throw new ApiError(400, 'Seller cannot buy own listing');

  return marketplaceRepository.markSold(listingId, buyerId);
};

module.exports = {
  createListing,
  getListings,
  buyListing,
};
