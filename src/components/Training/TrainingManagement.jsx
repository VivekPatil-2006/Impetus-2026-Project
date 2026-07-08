import React, { useEffect, useMemo, useState } from "react";
import { trainingsApi } from "../../api/api";
import "./TrainingManagement.css";

const youtubeIdFromUrl = (url = "") => {
  const text = String(url || "").trim();
  if (!text) return null;
  const match = text.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/))([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
};

const formatDateDisplay = (value) => {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Recently";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const TrainingManagement = () => {
  const [courses, setCourses] = useState([]);
  const [newCourse, setNewCourse] = useState({
    title: "",
    description: "",
    video_url: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchCourses = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await trainingsApi.list();
      setCourses(response.data || []);
    } catch (err) {
      setError(err.message || "Failed to load training courses.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  const sortedCourses = useMemo(() => {
    return [...courses].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  }, [courses]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewCourse((prev) => ({ ...prev, [name]: value }));
  };

  const handleAddCourse = async (e) => {
    e.preventDefault();
    if (!newCourse.title || !newCourse.description) return;

    setError("");
    setSuccess("");

    try {
      await trainingsApi.create({
        title: newCourse.title,
        description: newCourse.description,
        video_url: newCourse.video_url || undefined,
      });

      setNewCourse({ title: "", description: "", video_url: "" });
      setSuccess("Training course added successfully.");
      await fetchCourses();
    } catch (err) {
      setError(err.message || "Failed to add training course.");
    }
  };

  const handleDeleteCourse = async (id) => {
    setError("");
    setSuccess("");
    try {
      await trainingsApi.remove(id);
      setSuccess("Training course removed successfully.");
      await fetchCourses();
    } catch (err) {
      setError(err.message || "Failed to remove training course.");
    }
  };

  return (
    <div className="training-page">
      {error && <div className="training-error-banner">{error}</div>}
      {success && <div className="training-success-banner">{success}</div>}

      <div className="training-layout">
        <section className="training-form-card">
          <h3>Add New Training</h3>

          <form onSubmit={handleAddCourse} className="training-form">
            <label htmlFor="title">Training Title</label>
            <input
              type="text"
              id="title"
              name="title"
              value={newCourse.title}
              onChange={handleInputChange}
              required
            />

            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              name="description"
              value={newCourse.description}
              onChange={handleInputChange}
              rows={4}
              required
            />

            <label htmlFor="video_url">Video URL (optional)</label>
            <input
              type="url"
              id="video_url"
              name="video_url"
              value={newCourse.video_url}
              onChange={handleInputChange}
              placeholder="https://youtube.com/watch?v=..."
            />

            <button type="submit" className="training-add-btn" disabled={loading}>
              {loading ? "Adding..." : "Add Training"}
            </button>
          </form>
        </section>

        <section className="training-list-card">
          <h3>Training Materials ({sortedCourses.length})</h3>

          {loading ? (
            <div className="training-empty-state">Loading training materials...</div>
          ) : sortedCourses.length === 0 ? (
            <div className="training-empty-state">
              <i className="fas fa-video-slash" />
              <p>No training materials added yet.</p>
            </div>
          ) : (
            <div className="training-list">
              {sortedCourses.map((course) => {
                const ytId = youtubeIdFromUrl(course.video_url);
                return (
                  <article key={course.id} className="training-row-card">
                    <div className="training-row-content">
                      <h4>{course.title}</h4>
                      <p className="training-row-desc">{course.description}</p>

                      {course.video_url && (
                        <p className="training-row-link">
                          <i className="fas fa-play-circle" />
                          <a href={course.video_url} target="_blank" rel="noreferrer">
                            Open Video
                          </a>
                        </p>
                      )}

                      <span className="training-date-pill">{formatDateDisplay(course.created_at)}</span>
                    </div>

                    {ytId ? (
                      <div className="training-preview-wrap">
                        <iframe
                          title={course.title}
                          src={`https://www.youtube.com/embed/${ytId}`}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    ) : (
                      <div className="training-preview-placeholder">
                        <i className="fas fa-video" />
                      </div>
                    )}

                    <button
                      type="button"
                      className="training-remove-btn"
                      onClick={() => handleDeleteCourse(course.id)}
                    >
                      <i className="far fa-trash-alt" /> Remove
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default TrainingManagement;
