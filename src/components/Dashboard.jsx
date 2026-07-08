import React, { useEffect, useMemo, useState } from "react";
import { GoogleMap, LoadScript, Marker } from "@react-google-maps/api";
import { NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import FleetView from "./FleetView";
import IssuesView from "./IssuesView";
import EnforcementView from "./EnforcementView";
import RouteManagementView from "./RouteManagementView";
import InventoryManagement from "./Inventory/InventoryManagement";
import EventsManagement from "./Events/EventsManagement";
import TrainingManagement from "./Training/TrainingManagement";
import ChampionsView from "./ChampionsView";
import { reportsApi, usersApi } from "../api/api";
import { clearAuth, getUser } from "../services/authStorage";

const SIDEBAR_ITEMS = [
  { key: "dashboard", label: "Dashboard", icon: "fas fa-th-large", to: "/" },
  { key: "fleet", label: "Fleet Management", icon: "fas fa-truck", to: "/fleet" },
  { key: "route", label: "Route & Assignment", icon: "fas fa-route", to: "/route-assignment" },
  { key: "issues", label: "Issue Resolution", icon: "fas fa-exclamation-circle", to: "/issues" },
  { key: "champions", label: "Green Champions", icon: "fas fa-award", to: "/champions" },
  { key: "inventory", label: "Inventory", icon: "fas fa-boxes", to: "/inventory" },
  { key: "events", label: "Events", icon: "fas fa-calendar-alt", to: "/events" },
  { key: "training", label: "Trainings", icon: "fas fa-graduation-cap", to: "/training" },
];

const formatDate = (value) => {
  if (!value) return "-";
  return new Date(value).toLocaleDateString();
};

const DEFAULT_MAP_CENTER = { lat: 18.5204, lng: 73.8567 };
const GOOGLE_MAPS_SCRIPT_ID = "wm-google-maps-script";

const parseReportCoords = (report) => {
  const lat = Number(report?.location?.lat);
  const lng = Number(report?.location?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
};

const badgeClasses = (status) =>
  status === "active" || status === "verified"
    ? "rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-700"
    : "rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-500";

const DashboardOverview = ({ reports, drivers }) => {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
  const routeSummary = [
    { title: "Route A - Kothrud", stops: 12, status: "active" },
    { title: "Route B - Baner", stops: 8, status: "active" },
    { title: "Route C - Wakad", stops: 15, status: "idle" },
    { title: "Route D - Hadapsar", stops: 10, status: "active" },
  ];

  const stats = useMemo(() => {
    const total = reports.length;
    const pending = reports.filter((report) => report.status === "pending").length;
    const verified = reports.filter((report) => report.status === "verified").length;
    const activeDrivers = Math.max(0, Math.floor(drivers.length * 0.82));
    return { total, pending, verified, activeDrivers };
  }, [reports, drivers]);

  const recentReports = useMemo(
    () => [...reports].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 6),
    [reports],
  );

  const mapReports = useMemo(
    () => reports.map((report) => ({ report, coords: parseReportCoords(report) })).filter((item) => item.coords),
    [reports],
  );

  const mapCenter = useMemo(() => mapReports[0]?.coords || DEFAULT_MAP_CENTER, [mapReports]);

  const statCards = [
    {
      title: "Total Reports",
      value: stats.total,
      hint: "+12% this week",
      icon: "fas fa-clipboard-list",
      border: "border-l-green-600",
      alert: false,
    },
    {
      title: "Pending Reports",
      value: stats.pending,
      hint: "5 new today",
      icon: "fas fa-clock",
      border: "border-l-orange-500",
      alert: true,
    },
    {
      title: "Verified Reports",
      value: stats.verified,
      hint: "+8% this month",
      icon: "fas fa-check-circle",
      border: "border-l-blue-600",
      alert: false,
    },
    {
      title: "Active Drivers",
      value: stats.activeDrivers,
      hint: `${Math.max(0, drivers.length - stats.activeDrivers)} idle`,
      icon: "fas fa-users",
      border: "border-l-green-600",
      alert: true,
    },
  ];

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => (
          <article
            key={card.title}
            className={`flex items-start justify-between rounded-2xl border border-slate-200 border-l-4 bg-white p-4 ${card.border}`}
          >
            <div>
              <p className="m-0 text-sm font-semibold text-slate-500">{card.title}</p>
              <h3 className="my-1 text-4xl font-bold leading-none text-slate-900">{card.value}</h3>
              <span className={`text-xs font-semibold ${card.alert ? "text-red-500" : "text-green-700"}`}>
                {card.hint}
              </span>
            </div>
            <i className={`${card.icon} grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-600`} />
          </article>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[2.1fr_minmax(300px,1fr)]">
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <header className="mb-3 text-2xl font-bold text-slate-800">Waste Report Map</header>
          <div className="relative h-[420px] overflow-hidden rounded-xl border border-slate-300 bg-[#e9efea]">
            <div className="absolute right-3 top-3 z-10 rounded-lg bg-slate-100 px-2 py-1 text-xs text-slate-500">
              Pune, Maharashtra
            </div>
            {!mapsApiKey ? (
              <div className="grid h-full place-items-center p-4 text-center text-sm font-semibold text-slate-500">
                Add VITE_GOOGLE_MAPS_API_KEY in frontend .env to enable map visualization.
              </div>
            ) : (
              <LoadScript
                id={GOOGLE_MAPS_SCRIPT_ID}
                googleMapsApiKey={mapsApiKey}
                loadingElement={
                  <div className="grid h-full place-items-center p-4 text-center text-sm font-semibold text-slate-500">
                    Loading map...
                  </div>
                }
              >
                <GoogleMap
                  mapContainerClassName="h-full w-full"
                  center={mapCenter}
                  zoom={12}
                  options={{
                    streetViewControl: false,
                    mapTypeControl: false,
                    fullscreenControl: false,
                  }}
                >
                  {mapReports.map(({ report, coords }) => (
                    <Marker
                      key={report.id}
                      position={coords}
                      title={`${report.waste_type || "Waste"} (${report.status})`}
                    />
                  ))}
                </GoogleMap>
              </LoadScript>
            )}
          </div>
        </section>

        <aside className="grid gap-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-3">
            <header className="px-1 pb-2 text-2xl font-bold text-slate-800">Route Summary</header>
            <div className="grid gap-2">
              {routeSummary.map((route) => (
                <article key={route.title} className="flex items-center justify-between rounded-xl bg-slate-100 px-3 py-2">
                  <div>
                    <h4 className="m-0 text-xl font-semibold text-slate-700">{route.title}</h4>
                    <p className="m-0 text-xs text-slate-500">{route.stops} stops</p>
                  </div>
                  <span className={badgeClasses(route.status)}>{route.status === "active" ? "Active" : "Idle"}</span>
                </article>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="m-0 flex items-center gap-2 font-bold text-green-700">
              <i className="fas fa-chart-line" /> Active Drivers
            </p>
            <h3 className="my-1 text-5xl font-bold text-green-700">{stats.activeDrivers}</h3>
            <span className="text-sm text-slate-500">out of {drivers.length} total drivers</span>
          </section>
        </aside>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white">
        <header className="px-4 pb-2 pt-4 text-2xl font-bold text-slate-800">Recent Reports</header>
        <div className="overflow-x-auto px-2 pb-2">
          <table className="w-full min-w-[640px] border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-left text-sm text-slate-500">
                <th className="px-3 py-3 font-bold">Image</th>
                <th className="px-3 py-3 font-bold">Category</th>
                <th className="px-3 py-3 font-bold">Location</th>
                <th className="px-3 py-3 font-bold">Status</th>
                <th className="px-3 py-3 font-bold">Date</th>
              </tr>
            </thead>
            <tbody>
              {recentReports.map((report) => (
                <tr key={report.id} className="border-b border-slate-100 text-sm text-slate-700">
                  <td className="px-3 py-3">
                    <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 text-xs font-bold text-white">
                      {report.waste_type?.slice(0, 1)?.toUpperCase() || "W"}
                    </div>
                  </td>
                  <td className="px-3 py-3">{report.waste_type || "Mixed Waste"}</td>
                  <td className="px-3 py-3">
                    {Number(report.location?.lat || 0).toFixed(4)}, {Number(report.location?.lng || 0).toFixed(4)}
                  </td>
                  <td className="px-3 py-3">
                    <span className={badgeClasses(report.status)}>{report.status}</span>
                  </td>
                  <td className="px-3 py-3">{formatDate(report.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default function Dashboard() {
  const [reports, setReports] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  const currentUser = getUser();

  const currentTitle = useMemo(() => {
    if (location.pathname.startsWith('/route-assignment')) {
      return 'Route & Driver Assignment';
    }

    const active = SIDEBAR_ITEMS.find((item) =>
      item.to === "/" ? location.pathname === "/" : location.pathname.startsWith(item.to),
    );
    return active?.label || "Dashboard";
  }, [location.pathname]);

  const loadDashboardData = async () => {
    setLoading(true);
    setError("");
    const [reportsResult, driversResult] = await Promise.allSettled([
      reportsApi.allForAdmin(),
      usersApi.drivers(),
    ]);

    const nextErrors = [];

    if (reportsResult.status === "fulfilled") {
      setReports(reportsResult.value.data || []);
    } else {
      setReports([]);
      nextErrors.push("reports");
    }

    if (driversResult.status === "fulfilled") {
      setDrivers(driversResult.value.data || []);
    } else {
      setDrivers([]);
      nextErrors.push("drivers");
    }

    if (nextErrors.length > 0) {
      setError(`Some dashboard data failed to load (${nextErrors.join(" and ")}). Please refresh.`);
    }

    setLoading(false);
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const handleLogout = () => {
    clearAuth();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 lg:flex">
      <aside className="left-0 top-0 w-full bg-gradient-to-b from-[#2f8a3d] to-[#277833] text-green-50 lg:fixed lg:h-screen lg:w-[250px]">
        <div className="flex items-center gap-2 border-b border-white/20 px-4 py-3">
          <div className="grid h-7 w-7 place-items-center rounded-lg bg-white/20 text-sm">
            <i className="fas fa-recycle" />
          </div>
          <div>
            <h1 className="m-0 text-lg font-semibold leading-tight">ULB Operator</h1>
            <p className="m-0 text-[11px] opacity-90">Portal</p>
          </div>
        </div>

        <nav className="grid gap-1 p-2 lg:block" aria-label="ULB navigation">
          {SIDEBAR_ITEMS.map((item) => (
            <NavLink
              key={item.key}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-normal transition ${
                  isActive ? "bg-[#256f2f] text-white" : "text-green-50/95 hover:bg-black/20 hover:text-white"
                }`
              }
            >
              <i className={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto p-4 lg:absolute lg:bottom-0 lg:left-0 lg:right-0">
          <button
            type="button"
            onClick={handleLogout}
            className="grid h-8 w-8 place-items-center rounded-full border-none bg-white/20 text-white"
          >
            <i className="fas fa-chevron-left" />
          </button>
        </div>
      </aside>

      <div className="w-full lg:ml-[250px] lg:w-[calc(100%-250px)]">
        <header className="sticky top-0 z-40 flex flex-col justify-center gap-2 border-b border-slate-200 bg-white px-5 py-3 sm:flex-row sm:items-center sm:justify-between lg:h-[68px]">
          <h2 className="m-0 text-[14px] font-bold text-slate-800 sm:text-[20px]">
            {currentTitle === "Dashboard" ? "Dashboard Overview" : currentTitle}
          </h2>
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="relative grid h-9 w-9 place-items-center rounded-full border-none bg-slate-100 text-slate-600"
              aria-label="notifications"
            >
              <i className="far fa-bell" />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-600" />
            </button>
            <div className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-600">
              <i className="far fa-user" />
              <span>{currentUser?.name || "Admin"}</span>
            </div>
            <button
              type="button"
              className="grid h-9 w-9 place-items-center rounded-full border-none bg-slate-100 text-slate-600"
              onClick={handleLogout}
              aria-label="logout"
            >
              <i className="fas fa-sign-out-alt" />
            </button>
          </div>
        </header>

        <main className="p-5">
          {error && <div className="alert alert-danger">{error}</div>}
          <Routes>
            <Route
              path="/"
              element={
                loading ? (
                  <div className="p-4">Loading dashboard...</div>
                ) : (
                  <DashboardOverview reports={reports} drivers={drivers} />
                )
              }
            />
            <Route path="/fleet" element={<FleetView />} />
            <Route path="/route-assignment" element={<RouteManagementView />} />
            <Route path="/issues" element={<IssuesView />} />
            <Route path="/enforcement" element={<EnforcementView />} />
            <Route path="/champions" element={<ChampionsView />} />
            <Route path="/inventory" element={<InventoryManagement />} />
            <Route path="/events" element={<EventsManagement />} />
            <Route path="/training" element={<TrainingManagement />} />
            <Route path="*" element={<div className="p-4">Page not found.</div>} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
