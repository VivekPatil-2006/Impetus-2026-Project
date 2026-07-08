import React, { useEffect, useMemo, useState } from "react";
import { reportsApi, usersApi } from "../api/api";
import "./ChampionsView.css";

const getPerformance = (points) => {
  if (points >= 1000) return "Excellent";
  if (points >= 700) return "Good";
  return "Average";
};

const toTimeAgo = (value) => {
  const ts = new Date(value).getTime();
  if (!Number.isFinite(ts)) return "Recently";
  const diffHours = Math.max(1, Math.floor((Date.now() - ts) / (1000 * 60 * 60)));
  if (diffHours < 24) return `${diffHours} hours ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;
};

const isPermissionError = (error) => {
  const text = String(error?.message || "").toLowerCase();
  return text.includes("forbidden") || text.includes("insufficient permissions") || text.includes("unauthorized");
};

const pickFirst = (...values) => values.find((value) => value !== undefined && value !== null && value !== "");

const buildActivitiesFromReports = (reports = []) => {
  return reports.slice(0, 6).map((report, index) => {
    const actorName = pickFirst(
      report.verifier_name,
      report.verified_by_name,
      report.champion_name,
      report.updated_by_name,
      report.updated_by ? `Champion ${String(report.updated_by).slice(0, 6)}` : null,
      report.verified_by ? `Champion ${String(report.verified_by).slice(0, 6)}` : null,
      "Champion",
    );
    const category = String(report.waste_type || report.category || "waste report").toLowerCase();
    const status = String(report.status || "updated").toLowerCase();
    const place = pickFirst(report.zone, report.area, report.address, "assigned zone");

    return {
      id: report.id || `activity-${index}`,
      name: actorName,
      action: `${status === "verified" ? "Verified" : "Updated"} ${category} in ${place}`,
      time: toTimeAgo(report.updated_at || report.created_at),
    };
  });
};

const ChampionsView = () => {
  const [champions, setChampions] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadChampionsData = async () => {
      setLoading(true);
      setError("");

      try {
        const [championsResult, reportsResult] = await Promise.allSettled([
          usersApi.champions(),
          reportsApi.allForAdmin(),
        ]);

        const championsRes = championsResult.status === "fulfilled" ? championsResult.value : null;
        const reportsRes = reportsResult.status === "fulfilled" ? reportsResult.value : null;

        const championsList = Array.isArray(championsRes?.data) ? championsRes.data : [];
        const liveChampions = championsList.map((champion, index) => {
          const points = Number(champion.points ?? 0);
          return {
            id: champion.id || `${index + 1}`,
            name: champion.full_name || champion.name || "Unnamed Champion",
            zone: champion.zone || "N/A",
            role: points >= 1000 ? "Zone Lead" : "Verifier",
            points,
            age: champion.age ?? null,
            email: champion.email || "N/A",
            phone: champion.phone || "N/A",
            latitude: champion.latitude ?? null,
            longitude: champion.longitude ?? null,
            created_at: champion.created_at,
          };
        });

        const reports = Array.isArray(reportsRes?.data) ? reportsRes.data : [];
        setChampions(liveChampions);

        const liveActivities = buildActivitiesFromReports(reports);
        setActivities(liveActivities);

        const usersError = championsResult.status === "rejected" ? championsResult.reason : null;
        const reportsError = reportsResult.status === "rejected" ? reportsResult.reason : null;
        const hasPermissionError = isPermissionError(usersError) || isPermissionError(reportsError);
        const hasOtherError =
          (usersError && !isPermissionError(usersError)) ||
          (reportsError && !isPermissionError(reportsError));

        if (hasOtherError) {
          setError("Some champion data could not be loaded. Showing available information.");
        } else if (hasPermissionError) {
          // Permission-limited roles should still see the champions UI without an error banner.
          setError("");
        }
      } catch (err) {
        setError(isPermissionError(err) ? "" : err.message || "Failed to load champion data.");
        setChampions([]);
        setActivities([]);
      } finally {
        setLoading(false);
      }
    };

    loadChampionsData();
  }, []);

  const stats = useMemo(() => {
    const totalChampions = champions.length;
    const activeChampions = Math.max(0, totalChampions - Math.floor(totalChampions * 0.12));
    const tasksCompleted = champions.reduce((sum, item) => sum + Math.max(1, Math.floor(item.points / 12)), 0);

    return { totalChampions, activeChampions, tasksCompleted };
  }, [champions]);

  if (loading) {
    return <div className="champions-page">Loading champion dashboard...</div>;
  }

  return (
    <div className="champions-page">
      {error && <div className="champions-error">{error}</div>}

      <section className="champions-stats-grid">
        <article className="champion-kpi champion-kpi-green">
          <div>
            <p>Total Champions</p>
            <h3>{stats.totalChampions}</h3>
          </div>
          <span className="champion-kpi-icon"><i className="fas fa-award" /></span>
        </article>

        <article className="champion-kpi champion-kpi-blue">
          <div>
            <p>Active Champions</p>
            <h3>{stats.activeChampions}</h3>
          </div>
          <span className="champion-kpi-icon"><i className="fas fa-users" /></span>
        </article>

        <article className="champion-kpi champion-kpi-green">
          <div>
            <p>Tasks Completed</p>
            <h3>{stats.tasksCompleted}</h3>
          </div>
          <span className="champion-kpi-icon"><i className="fas fa-check-circle" /></span>
        </article>
      </section>

      <section className="champions-main-grid">
        <article className="champions-directory-card">
          <h4>Champions Directory</h4>

          <div className="champions-table-wrap">
            {champions.length === 0 ? (
              <p className="champions-empty-state">No green champion records available from backend.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Zone</th>
                    <th>Role</th>
                    <th>Age</th>
                    <th>Points</th>
                    <th>Performance</th>
                  </tr>
                </thead>
                <tbody>
                  {champions.map((champion) => {
                    const performance = getPerformance(champion.points);
                    return (
                      <tr key={champion.id}>
                        <td className="champion-name">{champion.name}</td>
                        <td>{champion.zone}</td>
                        <td>{champion.role}</td>
                        <td>{champion.age ?? "-"}</td>
                        <td className="champion-points">{champion.points}</td>
                        <td>
                          <span
                            className={`champion-performance ${
                              performance === "Excellent"
                                ? "performance-excellent"
                                : performance === "Good"
                                ? "performance-good"
                                : "performance-average"
                            }`}
                          >
                            {performance}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </article>

        <aside className="champions-activity-card">
          <h4><i className="fas fa-wave-square" /> Recent Activities</h4>

          <div className="champions-activity-list">
            {activities.length === 0 ? (
              <p className="champions-empty-state">No recent champion activities available from backend.</p>
            ) : (
              activities.map((activity) => (
                <article key={activity.id} className="champions-activity-item">
                  <h5>{activity.name}</h5>
                  <p>{activity.action}</p>
                  <span>{activity.time}</span>
                </article>
              ))
            )}
          </div>
        </aside>
      </section>
    </div>
  );
};

export default ChampionsView;
