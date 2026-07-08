const asyncHandler = require('../utils/asyncHandler');
const inventoryService = require('../services/inventoryService');

const listItems = asyncHandler(async (req, res) => {
  const data = await inventoryService.getItems();
  res.status(200).json({ success: true, data });
});

const createItem = asyncHandler(async (req, res) => {
  const data = await inventoryService.addItem(req.body);
  res.status(201).json({ success: true, message: 'Inventory item created', data });
});

const deleteItem = asyncHandler(async (req, res) => {
  const data = await inventoryService.removeItem(req.params.id);
  res.status(200).json({ success: true, message: 'Inventory item deleted', data });
});

module.exports = {
  listItems,
  createItem,
  deleteItem,
};
