const ApiError = require('../utils/ApiError');
const inventoryRepository = require('../repositories/inventoryRepository');

const getItems = async () => {
  return inventoryRepository.listItems();
};

const addItem = async (payload) => {
  return inventoryRepository.createItem({
    title: payload.title,
    description: payload.description,
    stock: payload.stock,
    image_url: payload.image_url,
  });
};

const removeItem = async (id) => {
  const deleted = await inventoryRepository.deleteItem(id);
  if (!deleted) throw new ApiError(404, 'Inventory item not found');
  return deleted;
};

module.exports = {
  getItems,
  addItem,
  removeItem,
};
