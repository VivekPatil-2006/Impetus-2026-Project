import React, { useEffect, useMemo, useState } from "react";
import { GoogleMap, LoadScript, Marker } from "@react-google-maps/api";
import { reportsApi, usersApi } from "../api/api";
import "./FleetView.css";

const DEFAULT_MAP_CENTER = { lat: 18.5204, lng: 73.8567 };
const GOOGLE_MAPS_SCRIPT_ID = "wm-google-maps-script";

const hasValidGps = (lat, lng) => {
  const latNum = Number(lat);
  const lngNum = Number(lng);

  if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return false;
  if (Math.abs(latNum) < 0.0001 && Math.abs(lngNum) < 0.0001) return false;
  if (latNum < -90 || latNum > 90 || lngNum < -180 || lngNum > 180) return false;
  return true;
};

const normalizeDriverStatus = (status) => {
  const value = String(status || "").toLowerCase();
  if (["in_motion", "moving", "on_route"].includes(value)) return "in_motion";
  if (["active", "available", "online", "working"].includes(value)) return "active";
  if (["idle", "inactive", "offline", "rest"].includes(value)) return "idle";
  return "idle";
};

const toDisplayStatus = (status) => {
  if (status === "in_motion") return "In-motion";
  if (status === "active") return "Active";
  return "Idle";
};

const FleetView = () => {
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadFleetData = async () => {
    setLoading(true);
    setError("");
    try {
      const driversRes = await usersApi.drivers();
      setDrivers(driversRes.data || []);
    } catch (err) {
      setError(err.message || "Failed to load fleet data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFleetData();
  }, []);

  const driverRows = useMemo(() => {
    return (drivers || []).map((driver) => {
      const status = normalizeDriverStatus(driver.status);
      const contact = driver.phone?.startsWith("+") ? driver.phone : `+91 ${driver.phone || "0000000000"}`;
      return {
        id: driver.id,
        name: driver.name,
        email: driver.email || "N/A",
        phone: contact,
        contact,
        vehicle: driver.vehicle_number || "N/A",
        vehicleType: driver.vehicle_type || "N/A",
        speed: driver.current_speed ?? driver.speed ?? driver.speed_kmh ?? null,
        status,
      };
    });
  }, [drivers]);

  const stats = useMemo(() => {
    const totalDrivers = driverRows.length;
    const activeDrivers = driverRows.filter((driver) => ["active", "in_motion"].includes(driver.status)).length;
    const idleVehicles = driverRows.filter((driver) => driver.status === "idle").length;
    const movingVehicles = driverRows.filter((driver) => driver.status === "in_motion").length;
    return { totalDrivers, activeDrivers, idleVehicles, movingVehicles };
  }, [driverRows]);

  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";

  const mapDriverPoints = useMemo(() => {
    return (drivers || [])
      .filter((driver) => hasValidGps(driver.lat, driver.lng))
      .map((driver) => ({
        id: driver.id,
        name: driver.name,
        coords: { lat: Number(driver.lat), lng: Number(driver.lng) },
      }));
  }, [drivers]);

  const mapCenter = useMemo(() => {
    if (mapDriverPoints.length > 0) {
      return mapDriverPoints[0].coords;
    }
    return DEFAULT_MAP_CENTER;
  }, [mapDriverPoints]);

  const summaryDrivers = driverRows.slice(0, 4);

  if (loading) {
    return <div className="fleet-page">Loading fleet dashboard...</div>;
  }

  return (
    <div className="fleet-page">
      <div className="fleet-header-row">
        <h2 className="fleet-title">Fleet & Workforce Management</h2>
        <button className="fleet-refresh-btn" onClick={loadFleetData}>Refresh</button>
      </div>

      {error && <div className="fleet-error">{error}</div>}

      <section className="fleet-stats-grid">
        <article className="fleet-stat-card fleet-accent-green">
          <p>Total Drivers</p>
          <h3>{stats.totalDrivers}</h3>
        </article>
        <article className="fleet-stat-card fleet-accent-blue">
          <p>Active Drivers</p>
          <h3>{stats.activeDrivers}</h3>
        </article>
        <article className="fleet-stat-card fleet-accent-orange">
          <p>Idle Vehicles</p>
          <h3>{stats.idleVehicles}</h3>
        </article>
        <article className="fleet-stat-card fleet-accent-green">
          <p>In-motion Vehicles</p>
          <h3>{stats.movingVehicles}</h3>
        </article>
      </section>

      <section className="fleet-main-grid">
        <article className="fleet-map-card">
          <h4>Live Driver Locations</h4>
          <div className="fleet-map-surface">
            <div className="fleet-map-label">Pune, Maharashtra</div>

            {!mapsApiKey ? (
              <div className="fleet-map-placeholder">
                Add VITE_GOOGLE_MAPS_API_KEY in frontend .env to enable live map.
              </div>
            ) : (
              <LoadScript
                id={GOOGLE_MAPS_SCRIPT_ID}
                googleMapsApiKey={mapsApiKey}
                loadingElement={<div className="fleet-map-placeholder">Loading map...</div>}
              >
                <GoogleMap
                  mapContainerClassName="fleet-google-map"
                  center={mapCenter}
                  zoom={12}
                  options={{
                    streetViewControl: false,
                    mapTypeControl: false,
                    fullscreenControl: false,
                    gestureHandling: "cooperative",
                  }}
                >
                  {mapDriverPoints.map((point) => (
                    <Marker
                      key={`driver-${point.id}`}
                      position={point.coords}
                      title={`${point.name} (${point.coords.lat.toFixed(5)}, ${point.coords.lng.toFixed(5)})`}
                      icon={{
                        url: "http://maps.google.com/mapfiles/ms/icons/blue-dot.png",
                      }}
                    />
                  ))}
                </GoogleMap>
              </LoadScript>
            )}

            {mapDriverPoints.length === 0 && mapsApiKey && (
              <div className="fleet-map-note">No valid live driver GPS found. Showing default city view.</div>
            )}

            <div className="fleet-map-legend">
              <span><i className="fas fa-circle fleet-dot-blue" /> Drivers</span>
            </div>
          </div>
        </article>

        <aside className="fleet-summary-card">
          <h4>Driver Summary</h4>
          <div className="fleet-summary-list">
            {summaryDrivers.map((driver) => (
              <article key={driver.id} className="fleet-summary-item">
                <div>
                  <h5>{driver.name}</h5>
                  <p>Phone: {driver.phone}</p>
                  <p>Email: {driver.email}</p>
                  <p>Vehicle: {driver.vehicle}</p>
                  <p>Status: {toDisplayStatus(driver.status)}</p>
                </div>
                <span
                  className={
                    driver.status === "idle"
                      ? "fleet-badge-idle"
                      : driver.status === "in_motion"
                      ? "fleet-badge-motion"
                      : "fleet-badge-active"
                  }
                >
                  {toDisplayStatus(driver.status)}
                </span>
              </article>
            ))}
          </div>
        </aside>
      </section>

      <section className="fleet-table-card">
        <h4>All Drivers</h4>
        <div className="fleet-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Driver Name</th>
                <th>Contact</th>
                <th>Vehicle Number</th>
                <th>Vehicle Type</th>
                <th>Status</th>
                
              </tr>
            </thead>
            <tbody>
              {driverRows.map((driver) => (
                <tr key={driver.id}>
                  <td>{driver.name}</td>
                  <td>{driver.contact}</td>
                  <td>{driver.vehicle}</td>
                  <td>{driver.vehicleType}</td>
                  <td>
                    <span
                      className={
                        driver.status === "idle"
                          ? "fleet-badge-idle"
                          : driver.status === "in_motion"
                          ? "fleet-badge-motion"
                          : "fleet-badge-active"
                      }
                    >
                      {toDisplayStatus(driver.status)}
                    </span>
                  </td>
                  
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default FleetView;
