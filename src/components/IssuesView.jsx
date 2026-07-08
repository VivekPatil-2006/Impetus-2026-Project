import React, { useEffect, useMemo, useState } from "react";
import { reportsApi, usersApi } from "../api/api";
import aiIcon from "../assets/ai-icon.svg";

import "./IssuesView.css";

const normalizeReportImageSrc = (rawImage) => {
  if (!rawImage || typeof rawImage !== "string") return "";

  const value = rawImage.trim();
  if (!value) return "";

  if (
    value.startsWith("data:") ||
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("blob:")
  ) {
    return value;
  }

  if (value.startsWith("iVBOR")) return `data:image/png;base64,${value}`;
  if (value.startsWith("/9j/")) return `data:image/jpeg;base64,${value}`;
  if (value.startsWith("R0lGOD")) return `data:image/gif;base64,${value}`;
  if (value.startsWith("UklGR")) return `data:image/webp;base64,${value}`;

  return `data:image/jpeg;base64,${value}`;
};

const IssuesView = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [assigningReport, setAssigningReport] = useState(null);
  const [viewingReport, setViewingReport] = useState(null);
  const [resolvedLocation, setResolvedLocation] = useState("");
  const [locationLoading, setLocationLoading] = useState(false);
  const [drivers, setDrivers] = useState([]);
  const [selectedDriver, setSelectedDriver] = useState("");
  const [aiAssigningReportId, setAiAssigningReportId] = useState(null);
  const [aiAssignmentSuccess, setAiAssignmentSuccess] = useState(null);

  const getCategoryIcon = (category) => {
    const iconMap = {
      "Illegal Dumping": "fas fa-trash",
      "Missed Pickup": "fas fa-recycle",
      "E-waste Dump": "fas fa-microchip",
      "Overflowing Bin": "fas fa-trash-alt",
      "Street Waste": "fas fa-broom",
      "Hazardous Waste": "fas fa-exclamation-triangle",
    };
    return iconMap[category] || "fas fa-circle-question";
  };

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [reportsRes, driversRes] = await Promise.all([
        reportsApi.allForAdmin(),
        usersApi.drivers(),
      ]);
      setReports(reportsRes.data || []);
      setDrivers(driversRes.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredReports = useMemo(() => {
    return (reports || []).filter((report) => {
      const matchesSearch =
        searchTerm === "" ||
        report.waste_type?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        report.description?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus = statusFilter === "all" || report.status === statusFilter;

      const matchesCategory = categoryFilter === "all" || report.waste_type === categoryFilter;

      return matchesSearch && matchesStatus && matchesCategory;
    });
  }, [reports, searchTerm, statusFilter, categoryFilter]);

  const categories = useMemo(() => {
    const unique = [...new Set(reports.map((r) => r.waste_type))];
    return unique.filter(Boolean);
  }, [reports]);

  const handleAssign = async (reportId, driverId) => {
    if (!driverId) return;
    try {
      await reportsApi.assignToDriver({
        driver_id: driverId,
        report_ids: [reportId],
      });
      setAssigningReport(null);
      setSelectedDriver("");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAssignWithAI = async (reportId) => {
    setAiAssigningReportId(reportId);
    setAiAssignmentSuccess(null);
    try {
      const result = await reportsApi.assignWithAI(reportId);
      setAiAssignmentSuccess({
        success: true,
        message: result.message,
        routeId: result.assigned_route_id,
        driverId: result.assigned_driver_id,
        score: result.ai_score,
      });
      // Reload data to reflect the assignment
      setTimeout(() => {
        loadData();
        setAiAssigningReportId(null);
        // Clear success message after 5 seconds
        setTimeout(() => setAiAssignmentSuccess(null), 5000);
      }, 1000);
    } catch (err) {
      setAiAssignmentSuccess({
        success: false,
        message: err.message,
      });
      setAiAssigningReportId(null);
      // Clear error message after 5 seconds
      setTimeout(() => setAiAssignmentSuccess(null), 5000);
    }
  };

  const getStatusBadgeClass = (status) => {
    const statusMap = {
      pending: "issues-badge-pending",
      assigned: "issues-badge-assigned",
      completed: "issues-badge-completed",
      resolved: "issues-badge-resolved",
      verified: "issues-badge-verified",
    };
    return statusMap[status] || "issues-badge-pending";
  };

  const getStatusDisplay = (status) => {
    const value = String(status || "pending");
    return value.charAt(0).toUpperCase() + value.slice(1);
  };

  const getCoordinates = (report) => {
    const lat = Number(report?.location?.lat ?? report?.lat ?? report?.latitude);
    const lng = Number(report?.location?.lng ?? report?.lng ?? report?.longitude);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

    return { lat, lng };
  };

  useEffect(() => {
    let isCancelled = false;

    const loadAddress = async () => {
      if (!viewingReport) {
        setResolvedLocation("");
        return;
      }

      const coords = getCoordinates(viewingReport);
      if (!coords) {
        setResolvedLocation("N/A");
        return;
      }

      setLocationLoading(true);
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords.lat}&lon=${coords.lng}`,
        );
        const data = await response.json();
        if (!isCancelled) {
          setResolvedLocation(data?.display_name || `${coords.lat}, ${coords.lng}`);
        }
      } catch {
        if (!isCancelled) {
          setResolvedLocation(`${coords.lat}, ${coords.lng}`);
        }
      } finally {
        if (!isCancelled) {
          setLocationLoading(false);
        }
      }
    };

    loadAddress();

    return () => {
      isCancelled = true;
    };
  }, [viewingReport]);

  if (loading) {
    return <div className="issues-page">Loading issues...</div>;
  }

  return (
    <div className="issues-page">
      {/* <header className="issues-header">
        <h1 className="issues-title">Issue Resolution</h1>
        <div className="issues-user-section">
          <div className="issues-notification-bell">
            <i className="fas fa-bell"></i>
            <span className="issues-badge-dot">1</span>
          </div>
          <div className="issues-user-profile">
            <i className="fas fa-user-circle"></i>
            <span>{user?.name || "Admin"}</span>
          </div>
          <button className="issues-logout-btn">
            <i className="fas fa-sign-out-alt"></i>
          </button>
        </div>
      </header> */}

      {error && <div className="issues-error-banner">{error}</div>}

      {aiAssignmentSuccess && (
        <div
          style={{
            padding: "16px 20px",
            margin: "16px 20px",
            borderRadius: "8px",
            display: "flex",
            alignItems: "center",
            gap: "12px",
            backgroundColor: aiAssignmentSuccess.success ? "#f0fdf4" : "#fef2f2",
            border: `1px solid ${aiAssignmentSuccess.success ? "#bbf7d0" : "#fecaca"}`,
            animation: "slideDown 0.3s ease",
          }}
        >
          <i
            className={`fas ${aiAssignmentSuccess.success ? "fa-check-circle" : "fa-exclamation-circle"}`}
            style={{
              fontSize: "18px",
              color: aiAssignmentSuccess.success ? "#16a34a" : "#dc2626",
              flexShrink: 0,
            }}
          ></i>
          <div style={{ flex: 1, fontSize: "14px", color: aiAssignmentSuccess.success ? "#15803d" : "#991b1b" }}>
            <strong>{aiAssignmentSuccess.success ? "Success!" : "Error!"}</strong>
            <p style={{ margin: "4px 0 0 0", fontSize: "13px" }}>{aiAssignmentSuccess.message}</p>
          </div>
        </div>
      )}

      <section className="issues-controls">
        <div className="issues-search-wrapper">
          <i className="fas fa-search"></i>
          <input
            type="text"
            className="issues-search-input"
            placeholder="Search issues..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="issues-filter-group">
          <select
            className="issues-dropdown"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All</option>
            <option value="pending">Pending</option>
            <option value="assigned">Assigned</option>
            <option value="completed">Completed</option>
            <option value="verified">Verified</option>
          </select>

          <select
            className="issues-dropdown"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">All</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="issues-table-section">
        <h3 className="issues-table-title">Issue Reports ({filteredReports.length})</h3>

        <div className="issues-table-wrapper">
          <table className="issues-table">
            <thead>
              <tr>
                <th>Image</th>
                <th>Category</th>
                <th>Description</th>
                <th>Status</th>
                <th>Assigned To</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredReports.length > 0 ? (
                filteredReports.map((report) => {
                  const createdDate = report.created_at
                    ? new Date(report.created_at).toISOString().split("T")[0]
                    : "N/A";
                  const icon = getCategoryIcon(report.waste_type);
                  const imageSrc = normalizeReportImageSrc(
                    report.image_url || report.image || report.image_base64,
                  );
                  const assignedDriver =
                    report.assigned_driver_id && drivers.find((d) => d.id === report.assigned_driver_id);

                  return (
                    <tr key={report.id}>
                      <td className="issues-cell-image">
                        {imageSrc ? (
                          <img
                            src={imageSrc}
                            alt={report.waste_type || "Waste report"}
                            className="issues-report-thumb"
                          />
                        ) : (
                          <div className="issues-report-no-image">N/A</div>
                        )}
                      </td>
                      <td className="issues-cell-category">
                        <i className={icon}></i>
                        <span>{report.waste_type}</span>
                      </td>
                      <td className="issues-cell-description">
                        {report.description?.substring(0, 50) || "No description"}...
                      </td>
                      <td>
                        <span className={`issues-badge ${getStatusBadgeClass(report.status)}`}>
                          {getStatusDisplay(report.status)}
                        </span>
                      </td>
                      <td className="issues-cell-assigned">{assignedDriver?.name || "—"}</td>
                      <td className="issues-cell-date">{createdDate}</td>
                      <td className="issues-cell-actions">
                        <button
                          className="issues-action-btn issues-action-view"
                          title="View"
                          onClick={() => {
                            setViewingReport({
                              ...report,
                              imageSrc,
                              assignedDriverName: assignedDriver?.name || "-",
                            });
                          }}
                        >
                          <i className="fas fa-eye"></i>
                        </button>
                        <button
                          className="issues-action-btn issues-action-assign"
                          title="Assign"
                          onClick={() => {
                            setAssigningReport(report.id);
                            setSelectedDriver("");
                          }}
                        >
                          <i className="fas fa-user-plus"></i>
                        </button>
                        <button
                          className="issues-action-btn issues-action-ai"
                          title="Assign with AI"
                          disabled={aiAssigningReportId === report.id}
                          onClick={() => handleAssignWithAI(report.id)}
                        >
                          {aiAssigningReportId === report.id ? (
                            <>
                              <i className="fas fa-spinner fa-spin"></i>
                              <span className="issues-ai-label">Assigning</span>
                            </>
                          ) : (
                            <>
                              <img src={aiIcon} alt="AI" className="issues-ai-icon" />
                              <span className="issues-ai-label">AI Assign</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" className="issues-cell-empty">
                    No issues found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {assigningReport && (
        <div className="issues-modal-overlay" onClick={() => setAssigningReport(null)}>
          <div className="issues-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: "0", width: "100%" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px", paddingBottom: "16px", borderBottom: "1px solid #e2e8f0" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "40px", height: "40px", borderRadius: "50%", backgroundColor: "#f0fdf4" }}>
                  <i className="fas fa-user-check" style={{ fontSize: "20px", color: "#22c55e" }}></i>
                </div>
                <div>
                  <p style={{ margin: "0", fontSize: "18px", fontWeight: "600", color: "#1e293b" }}>Assign Driver to Report</p>
                  <p style={{ margin: "4px 0 0 0", fontSize: "13px", color: "#64748b" }}>Select a driver to handle this waste collection issue</p>
                </div>
                <button
                  onClick={() => setAssigningReport(null)}
                  style={{ marginLeft: "auto", background: "none", border: "none", fontSize: "24px", cursor: "pointer", color: "#94a3b8", padding: "0" }}
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>

              <div style={{ display: "grid", gap: "20px" }}>
                {assigningReport && (() => {
                  const report = reports.find((r) => r.id === assigningReport);
                  if (!report) return null;
                  return (
                    <div style={{ borderRadius: "12px", border: "1px solid #e2e8f0", backgroundColor: "#f8fafc", padding: "16px" }}>
                      <p style={{ margin: "0 0 12px 0", fontSize: "13px", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px", color: "#64748b" }}>Report Details</p>
                      <div style={{ display: "grid", gap: "10px", fontSize: "14px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ color: "#64748b" }}>📋 ID:</span>
                          <span style={{ fontWeight: "500", color: "#1e293b", fontFamily: "monospace" }}>{report.id?.substring(0, 12)}...</span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ color: "#64748b" }}>🗑️ Category:</span>
                          <span style={{ fontWeight: "500", color: "#1e293b" }}>{report.waste_type || "N/A"}</span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ color: "#64748b" }}>📝 Description:</span>
                          <span style={{ fontWeight: "500", color: "#1e293b", maxWidth: "200px", textAlign: "right", fontSize: "12px" }}>{report.description?.substring(0, 30) || "N/A"}...</span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ color: "#64748b" }}>📍 Location:</span>
                          <span style={{ fontWeight: "500", color: "#1e293b", fontSize: "12px" }}>({report.location?.lat?.toFixed(4) || "N/A"}, {report.location?.lng?.toFixed(4) || "N/A"})</span>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: "600", marginBottom: "10px", textTransform: "uppercase", letterSpacing: "0.5px", color: "#64748b" }}>
                    🚗 Select Driver
                  </label>
                  <div style={{ position: "relative" }}>
                    <select
                      value={selectedDriver}
                      onChange={(e) => setSelectedDriver(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "12px 14px",
                        paddingRight: "40px",
                        borderRadius: "8px",
                        border: "1px solid #cbd5e1",
                        backgroundColor: "#ffffff",
                        fontSize: "14px",
                        color: "#1e293b",
                        fontWeight: "500",
                        appearance: "none",
                        cursor: "pointer",
                        transition: "all 0.2s"
                      }}
                    >
                      <option value="" style={{ backgroundColor: "#ffffff", color: "#64748b" }}>Choose a driver...</option>
                      {drivers.map((driver) => (
                        <option key={driver.id} value={driver.id} style={{ backgroundColor: "#ffffff", color: "#1e293b" }}>
                          {driver.name} {driver.phone ? `(${driver.phone})` : ""}
                        </option>
                      ))}
                    </select>
                    <i className="fas fa-chevron-down" style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: "#94a3b8", fontSize: "12px" }}></i>
                  </div>
                </div>

                {selectedDriver && (() => {
                  const driver = drivers.find((d) => d.id === selectedDriver);
                  if (!driver) return null;
                  return (
                    <div style={{ borderRadius: "12px", border: "1px solid #dbeafe", backgroundColor: "#eff6ff", padding: "16px" }}>
                      <p style={{ margin: "0 0 12px 0", fontSize: "13px", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.5px", color: "#0369a1" }}>Driver Information</p>
                      <div style={{ display: "grid", gap: "10px", fontSize: "14px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ color: "#0369a1" }}>👤 Name:</span>
                          <span style={{ fontWeight: "600", color: "#0c4a6e" }}>{driver.name}</span>
                        </div>
                        {driver.phone && (
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={{ color: "#0369a1" }}>📞 Phone:</span>
                            <span style={{ fontWeight: "500", color: "#0c4a6e" }}>{driver.phone}</span>
                          </div>
                        )}
                        {driver.email && (
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={{ color: "#0369a1" }}>📧 Email:</span>
                            <span style={{ fontWeight: "500", color: "#0c4a6e", fontSize: "12px" }}>{driver.email}</span>
                          </div>
                        )}
                        {driver.vehicle_number && (
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={{ color: "#0369a1" }}>🚙 Vehicle:</span>
                            <span style={{ fontWeight: "500", color: "#0c4a6e" }}>{driver.vehicle_number}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div style={{ display: "flex", gap: "12px", marginTop: "24px", paddingTop: "16px", borderTop: "1px solid #e2e8f0" }}>
                <button
                  onClick={() => setAssigningReport(null)}
                  style={{
                    flex: 1,
                    padding: "12px 16px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#ffffff",
                    color: "#475569",
                    fontSize: "14px",
                    fontWeight: "600",
                    cursor: "pointer",
                    transition: "all 0.2s"
                  }}
                  onMouseEnter={(e) => e.target.style.backgroundColor = "#f1f5f9"}
                  onMouseLeave={(e) => e.target.style.backgroundColor = "#ffffff"}
                >
                  <i className="fas fa-times" style={{ marginRight: "8px" }}></i>
                  Cancel
                </button>
                <button
                  onClick={() => handleAssign(assigningReport, selectedDriver)}
                  disabled={!selectedDriver}
                  style={{
                    flex: 1,
                    padding: "12px 16px",
                    borderRadius: "8px",
                    border: "none",
                    backgroundColor: selectedDriver ? "#22c55e" : "#cbd5e1",
                    color: "#ffffff",
                    fontSize: "14px",
                    fontWeight: "600",
                    cursor: selectedDriver ? "pointer" : "not-allowed",
                    transition: "all 0.2s",
                    opacity: selectedDriver ? 1 : 0.6
                  }}
                  onMouseEnter={(e) => {
                    if (selectedDriver) e.target.style.backgroundColor = "#16a34a";
                  }}
                  onMouseLeave={(e) => {
                    if (selectedDriver) e.target.style.backgroundColor = "#22c55e";
                  }}
                >
                  <i className="fas fa-check" style={{ marginRight: "8px" }}></i>
                  Assign Driver
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {viewingReport && (
        <div className="issues-modal-overlay" onClick={() => setViewingReport(null)}>
          <div className="issues-modal issues-view-modal" onClick={(e) => e.stopPropagation()}>
            <div className="issues-view-header">
              <h3>Issue Report Details</h3>
              <button className="issues-view-close" onClick={() => setViewingReport(null)}>
                <i className="fas fa-times"></i>
              </button>
            </div>

            <div className="issues-view-body">
              <div className="issues-view-image-wrap">
                {viewingReport.imageSrc ? (
                  <img
                    src={viewingReport.imageSrc}
                    alt={viewingReport.waste_type || "Waste report"}
                    className="issues-view-image"
                  />
                ) : (
                  <div className="issues-report-no-image issues-view-no-image">No Image</div>
                )}
              </div>

              <div className="issues-view-grid">
                <p><strong>Report ID:</strong> {viewingReport.id || "N/A"}</p>
                <p><strong>Category:</strong> {viewingReport.waste_type || "N/A"}</p>
                <p>
                  <strong>Status:</strong>{" "}
                  <span className={`issues-badge ${getStatusBadgeClass(viewingReport.status)}`}>
                    {getStatusDisplay(viewingReport.status)}
                  </span>
                </p>
                <p><strong>Assigned To:</strong> {viewingReport.assignedDriverName}</p>
                <p>
                  <strong>Date:</strong>{" "}
                  {viewingReport.created_at
                    ? new Date(viewingReport.created_at).toLocaleString()
                    : "N/A"}
                </p>
                <p>
                  <strong>Location:</strong>{" "}
                  {locationLoading ? "Resolving address..." : resolvedLocation || "N/A"}
                </p>
                {getCoordinates(viewingReport) && (
                  <p>
                    <strong>Coordinates:</strong>{" "}
                    {getCoordinates(viewingReport).lat}, {getCoordinates(viewingReport).lng}{" "}
                    <a
                      href={`https://www.google.com/maps?q=${getCoordinates(viewingReport).lat},${getCoordinates(viewingReport).lng}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View on Map
                    </a>
                  </p>
                )}
                <p className="issues-view-description">
                  <strong>Description:</strong> {viewingReport.description || "No description"}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default IssuesView;
