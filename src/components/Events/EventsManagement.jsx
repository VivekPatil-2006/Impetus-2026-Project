import React, { useEffect, useMemo, useState } from "react";
import { eventsApi } from "../../api/api";
import "./EventsManagement.css";

const formatDateDisplay = (value) => {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Invalid date";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const statusClass = (status) => {
  const value = String(status || "scheduled").toLowerCase();
  if (value === "ongoing") return "event-status event-status-ongoing";
  if (value === "completed") return "event-status event-status-completed";
  if (value === "cancelled") return "event-status event-status-cancelled";
  return "event-status event-status-scheduled";
};

const EventsManagement = () => {
  const [events, setEvents] = useState([]);
  const [newEvent, setNewEvent] = useState({
    title: "",
    description: "",
    location: "",
    start_date: "",
    end_date: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchEvents = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await eventsApi.list();
      setEvents(response.data || []);
    } catch (err) {
      setError(err.message || "Failed to load events.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const sortedEvents = useMemo(() => {
    return [...events].sort((a, b) => new Date(a.start_date) - new Date(b.start_date));
  }, [events]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewEvent((prev) => ({ ...prev, [name]: value }));
  };

  const handleAddEvent = async (e) => {
    e.preventDefault();
    if (!newEvent.title || !newEvent.location || !newEvent.start_date || !newEvent.end_date) return;

    setError("");
    setSuccess("");

    try {
      await eventsApi.create({
        title: newEvent.title,
        description: newEvent.description,
        location: newEvent.location,
        start_date: `${newEvent.start_date}T09:00:00.000Z`,
        end_date: `${newEvent.end_date}T18:00:00.000Z`,
      });

      setNewEvent({
        title: "",
        description: "",
        location: "",
        start_date: "",
        end_date: "",
      });
      setSuccess("Event added successfully.");
      await fetchEvents();
    } catch (err) {
      setError(err.message || "Failed to add event.");
    }
  };

  const handleDeleteEvent = async (id) => {
    setError("");
    setSuccess("");
    try {
      await eventsApi.remove(id);
      setSuccess("Event removed successfully.");
      await fetchEvents();
    } catch (err) {
      setError(err.message || "Failed to remove event.");
    }
  };

  return (
    <div className="events-page">
      {error && <div className="events-error-banner">{error}</div>}
      {success && <div className="events-success-banner">{success}</div>}

      <div className="events-layout">
        <section className="events-form-card">
          <h3>Add New Event</h3>

          <form onSubmit={handleAddEvent} className="events-form">
            <label htmlFor="title">Event Title</label>
            <input
              type="text"
              id="title"
              name="title"
              value={newEvent.title}
              onChange={handleInputChange}
              required
            />

            <label htmlFor="location">Location</label>
            <input
              type="text"
              id="location"
              name="location"
              value={newEvent.location}
              onChange={handleInputChange}
              required
            />

            <label htmlFor="description">Description</label>
            <input
              type="text"
              id="description"
              name="description"
              value={newEvent.description}
              onChange={handleInputChange}
              placeholder="Enter event details"
            />

            <label htmlFor="start_date">Start Date</label>
            <input
              type="date"
              id="start_date"
              name="start_date"
              value={newEvent.start_date}
              onChange={handleInputChange}
              required
            />

            <label htmlFor="end_date">End Date</label>
            <input
              type="date"
              id="end_date"
              name="end_date"
              value={newEvent.end_date}
              onChange={handleInputChange}
              required
            />

            <button type="submit" className="events-add-btn" disabled={loading}>
              {loading ? "Adding..." : "Add Event"}
            </button>
          </form>
        </section>

        <section className="events-list-card">
          <h3>Upcoming Events ({sortedEvents.length})</h3>

          {loading ? (
            <div className="events-empty-state">Loading events...</div>
          ) : sortedEvents.length === 0 ? (
            <div className="events-empty-state">
              <i className="fas fa-calendar-plus" />
              <p>No events scheduled yet.</p>
            </div>
          ) : (
            <div className="events-list">
              {sortedEvents.map((event) => (
                <article key={event.id} className="event-row-card">
                  <div className="event-date-pill">{formatDateDisplay(event.start_date)}</div>
                  <div className="event-row-content">
                    <h4>{event.title}</h4>
                    <p><i className="fas fa-map-marker-alt" /> {event.location}</p>
                    {event.description && <p><i className="fas fa-align-left" /> {event.description}</p>}
                    <p>
                      <i className="fas fa-calendar-day" /> {formatDateDisplay(event.start_date)} to {formatDateDisplay(event.end_date)}
                    </p>
                    <span className={statusClass(event.status)}>{event.status || "scheduled"}</span>
                  </div>
                  <button
                    type="button"
                    className="event-remove-btn"
                    onClick={() => handleDeleteEvent(event.id)}
                  >
                    <i className="far fa-trash-alt" /> Remove
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default EventsManagement;
