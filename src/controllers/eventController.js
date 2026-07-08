const asyncHandler = require('../utils/asyncHandler');
const eventService = require('../services/eventService');

const listEvents = asyncHandler(async (req, res) => {
  const data = await eventService.getEvents();
  res.status(200).json({ success: true, data });
});

const createEvent = asyncHandler(async (req, res) => {
  const data = await eventService.addEvent({ payload: req.body, createdBy: req.user.id });
  res.status(201).json({ success: true, message: 'Event created', data });
});

const deleteEvent = asyncHandler(async (req, res) => {
  const data = await eventService.removeEvent(req.params.id);
  res.status(200).json({ success: true, message: 'Event removed', data });
});

module.exports = {
  listEvents,
  createEvent,
  deleteEvent,
};
