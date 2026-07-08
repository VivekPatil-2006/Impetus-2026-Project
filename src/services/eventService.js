const ApiError = require('../utils/ApiError');
const eventRepository = require('../repositories/eventRepository');

const getEvents = async () => {
  return eventRepository.listEvents();
};

const addEvent = async ({ payload, createdBy }) => {
  const startDate = new Date(payload.start_date);
  const endDate = payload.end_date ? new Date(payload.end_date) : new Date(startDate);

  if (!Number.isFinite(startDate.getTime())) {
    throw new ApiError(400, 'Invalid start date');
  }
  if (!Number.isFinite(endDate.getTime())) {
    throw new ApiError(400, 'Invalid end date');
  }
  if (endDate.getTime() < startDate.getTime()) {
    throw new ApiError(400, 'End date must be on or after start date');
  }

  return eventRepository.createEvent({
    title: payload.title,
    description: payload.description,
    location: payload.location,
    start_date: startDate.toISOString(),
    end_date: endDate.toISOString(),
    created_by: createdBy,
    status: payload.status,
  });
};

const removeEvent = async (id) => {
  const deleted = await eventRepository.deleteEvent(id);
  if (!deleted) throw new ApiError(404, 'Event not found');
  return deleted;
};

module.exports = {
  getEvents,
  addEvent,
  removeEvent,
};
