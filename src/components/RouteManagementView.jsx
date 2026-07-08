import React, { useEffect, useMemo, useState } from "react";
import { DirectionsRenderer, GoogleMap, InfoWindow, Marker, Polyline, useJsApiLoader } from "@react-google-maps/api";
import { collectionSpotsApi, reportsApi, usersApi } from "../api/api";

const DEFAULT_CENTER = { lat: 18.5204, lng: 73.8567 };

const parseReportLocation = (report) => {
  const lat = Number(report?.location?.lat);
  const lng = Number(report?.location?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
};

const parseSpotLocation = (spot) => {
  const lat = Number(spot?.latitude);
  const lng = Number(spot?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
};

const parsePathCoordinates = (coordinates) => {
  if (!Array.isArray(coordinates)) return [];

  return coordinates
    .map((point) => {
      const lat = Number(point?.lat);
      const lng = Number(point?.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      return { lat, lng };
    })
    .filter(Boolean);
};

const buildDirectionsRequestFromMarkers = (markers) => {
  if (!Array.isArray(markers) || markers.length < 2) {
    throw new Error("At least 2 valid markers are required to build a route.");
  }

  const normalizedMarkers = markers.map((marker, index) => {
    const lat = Number(marker?.lat);
    const lng = Number(marker?.lng);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new Error(`Invalid marker coordinates at index ${index}.`);
    }

    return { lat, lng };
  });

  return {
    origin: normalizedMarkers[0],
    destination: normalizedMarkers[normalizedMarkers.length - 1],
    waypoints: normalizedMarkers.slice(1, -1).map((location) => ({
      location,
      stopover: true,
    })),
  };
};

const toKm = (meters) => (meters / 1000).toFixed(2);
const toMinutes = (seconds) => Math.ceil(seconds / 60);

const toRad = (value) => (value * Math.PI) / 180;
const haversineDistanceMeters = (first, second) => {
  const R = 6371000;
  const dLat = toRad(second.lat - first.lat);
  const dLng = toRad(second.lng - first.lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(first.lat)) * Math.cos(toRad(second.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const estimatePathMetrics = (path) => {
  if (!Array.isArray(path) || path.length < 2) {
    return { distanceMeters: 0, durationSeconds: 0 };
  }

  const distanceMeters = path.slice(1).reduce((sum, point, index) => {
    return sum + haversineDistanceMeters(path[index], point);
  }, 0);

  const averageCitySpeedMps = 25 / 3.6;
  const durationSeconds = Math.round(distanceMeters / averageCitySpeedMps);
  return { distanceMeters, durationSeconds };
};

const buildLegSummariesFromDirectionsRoute = (route) => {
  if (!route?.legs?.length) return [];

  return route.legs.map((leg, index) => {
    const distanceMeters = leg.distance?.value || 0;
    const durationSeconds = leg.duration?.value || 0;

    return {
      index: index + 1,
      startLabel: leg.start_address || `Point ${index + 1}`,
      endLabel: leg.end_address || `Point ${index + 2}`,
      distanceMeters,
      durationSeconds,
      distanceText: leg.distance?.text || `${toKm(distanceMeters)} km`,
      durationText: leg.duration?.text || `${toMinutes(durationSeconds)} mins`,
      isEstimated: false,
    };
  });
};

const stripHtml = (value) => String(value || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

const buildStepSummariesFromDirectionsRoute = (route) => {
  if (!route?.legs?.length) return [];

  return route.legs.map((leg, legIndex) => {
    const steps = Array.isArray(leg.steps)
      ? leg.steps.map((step, stepIndex) => ({
          index: stepIndex + 1,
          instruction: stripHtml(step.instructions) || "Continue",
          distanceText: step.distance?.text || `${toKm(step.distance?.value || 0)} km`,
          durationText: step.duration?.text || `${toMinutes(step.duration?.value || 0)} mins`,
        }))
      : [];

    return {
      legIndex: legIndex + 1,
      startLabel: leg.start_address || `Point ${legIndex + 1}`,
      endLabel: leg.end_address || `Point ${legIndex + 2}`,
      steps,
    };
  });
};

const buildLegSummariesFromPath = (path) => {
  if (!Array.isArray(path) || path.length < 2) return [];

  const averageCitySpeedMps = 25 / 3.6;
  return path.slice(1).map((point, index) => {
    const previous = path[index];
    const distanceMeters = haversineDistanceMeters(previous, point);
    const durationSeconds = Math.round(distanceMeters / averageCitySpeedMps);

    return {
      index: index + 1,
      startLabel: `Point ${index + 1}`,
      endLabel: `Point ${index + 2}`,
      distanceMeters,
      durationSeconds,
      distanceText: `${toKm(distanceMeters)} km`,
      durationText: `${toMinutes(durationSeconds)} mins`,
      isEstimated: true,
    };
  });
};

const TABS = [
  { key: "route-map", label: "Route Map" },
  { key: "collection-spots", label: "Collection Spots" },
  { key: "routes", label: "Routes" },
  { key: "driver-assignment", label: "Driver Assignment" },
];

const ROUTE_PATH_COLORS = ["#1d4ed8", "#0f766e", "#ea580c", "#be123c", "#6d28d9", "#0e7490", "#15803d"];

const initialSpotForm = {
  name: "",
  address: "",
  area: "",
  status: "active",
  latitude: DEFAULT_CENTER.lat,
  longitude: DEFAULT_CENTER.lng,
};

const initialSpotRouteForm = {
  routeName: "",
  frequency: "daily",
  scheduledTime: "08:00",
  startSpotId: "",
  endSpotId: "",
};

const RouteManagementView = () => {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
  const [activeTab, setActiveTab] = useState("route-map");
  const [reports, setReports] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [collectionSpots, setCollectionSpots] = useState([]);
  const [selectedReportIds, setSelectedReportIds] = useState([]);
  const [selectedSpotIds, setSelectedSpotIds] = useState([]);
  const [selectedDriverId, setSelectedDriverId] = useState("");
  const [spotForm, setSpotForm] = useState(initialSpotForm);
  const [spotRouteForm, setSpotRouteForm] = useState(initialSpotRouteForm);
  const [spotSaving, setSpotSaving] = useState(false);
  const [spotRouteLoading, setSpotRouteLoading] = useState(false);
  const [spotRouteSaving, setSpotRouteSaving] = useState(false);
  const [routeAssigning, setRouteAssigning] = useState(false);
  const [startLocation, setStartLocation] = useState(DEFAULT_CENTER);
  const [directionsResult, setDirectionsResult] = useState(null);
  const [spotDirectionsResult, setSpotDirectionsResult] = useState(null);
  const [manualSpotPath, setManualSpotPath] = useState([]);
  const [routeSummary, setRouteSummary] = useState(null);
  const [spotRouteSummary, setSpotRouteSummary] = useState(null);
  const [savedRouteDirectionsResult, setSavedRouteDirectionsResult] = useState(null);
  const [savedRoutePath, setSavedRoutePath] = useState([]);
  const [savedRouteSummary, setSavedRouteSummary] = useState(null);
  const [savedSpotRoutes, setSavedSpotRoutes] = useState([]);
  const [selectedSpotRouteId, setSelectedSpotRouteId] = useState("");
  const [loading, setLoading] = useState(true);
  const [routeLoading, setRouteLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [activeMapPoint, setActiveMapPoint] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const { isLoaded, loadError } = useJsApiLoader({
    id: "route-assignment-map",
    googleMapsApiKey: mapsApiKey,
    libraries: ["directions"],
  });

  const pendingReports = useMemo(
    () => reports.filter((report) => report.status === "pending" && parseReportLocation(report)),
    [reports],
  );

  const selectedReports = useMemo(
    () => pendingReports.filter((report) => selectedReportIds.includes(report.id)),
    [pendingReports, selectedReportIds],
  );
  const collectionSpotMarkers = useMemo(
    () => collectionSpots.map((spot) => ({ ...spot, location: parseSpotLocation(spot) })).filter((spot) => spot.location),
    [collectionSpots],
  );
  const selectedSpots = useMemo(() => {
    const markerMap = new Map(collectionSpotMarkers.map((spot) => [spot.id, spot]));
    return selectedSpotIds.map((id) => markerMap.get(id)).filter(Boolean);
  }, [collectionSpotMarkers, selectedSpotIds]);
  const selectedSpotRoute = useMemo(
    () => savedSpotRoutes.find((route) => route.id === selectedSpotRouteId) || null,
    [savedSpotRoutes, selectedSpotRouteId],
  );
  const selectedRouteSpots = useMemo(() => {
    if (!selectedSpotRoute?.spots?.length) return [];

    return [...selectedSpotRoute.spots]
      .sort((first, second) => (first.sequence || 0) - (second.sequence || 0))
      .map((row) => {
        const location = parseSpotLocation(row.spot);
        if (!location) return null;
        return {
          id: row.collection_spot_id,
          sequence: row.sequence,
          name: row.spot?.name || "Stop",
          location,
        };
      })
      .filter(Boolean);
  }, [selectedSpotRoute]);
  const allSavedRoutePolylines = useMemo(() => {
    return savedSpotRoutes
      .map((route) => {
        const storedPath = parsePathCoordinates(route.path_coordinates);
        if (storedPath.length > 1) {
          return { routeId: route.id, routeName: route.route_name, path: storedPath };
        }

        const fallbackPath = (route.spots || [])
          .slice()
          .sort((first, second) => (first.sequence || 0) - (second.sequence || 0))
          .map((row) => parseSpotLocation(row.spot))
          .filter(Boolean);

        if (fallbackPath.length > 1) {
          return { routeId: route.id, routeName: route.route_name, path: fallbackPath };
        }

        return null;
      })
      .filter(Boolean);
  }, [savedSpotRoutes]);
  const routeMapRouteItems = useMemo(() => {
    return savedSpotRoutes.map((route) => ({
      id: route.id,
      name: route.route_name || "Collection Route",
      spotCount: route.spot_count || 0,
      distanceMeters: Number(route.total_distance) || 0,
      durationSeconds: Number(route.total_duration) || 0,
      status: route.status || "-",
    }));
  }, [savedSpotRoutes]);
  const selectedDriver = useMemo(
    () => drivers.find((driver) => driver.id === selectedDriverId) || null,
    [drivers, selectedDriverId],
  );
  const allRouteAssignments = useMemo(() => {
    const driverMap = new Map(drivers.map((driver) => [driver.id, driver]));

    return savedSpotRoutes
      .map((route) => {
        const assignment = route?.assignment || route?.route_assignments?.[0] || null;
        if (!assignment?.driver_id) return null;

        const driverDetails = assignment.driver || driverMap.get(assignment.driver_id) || null;
        return {
          routeId: route.id,
          routeName: route.route_name || "Collection Route",
          spotCount: route.spot_count ?? route.collection_spots?.length ?? 0,
          routeStatus: route.status || "-",
          driverId: assignment.driver_id,
          driverName: driverDetails?.name || "Unknown",
          assignmentStatus: assignment.status || "assigned",
          assignedAt: assignment.assigned_at || null,
        };
      })
      .filter(Boolean);
  }, [savedSpotRoutes, drivers]);
  const activeLegSummary = useMemo(() => {
    if (routeSummary?.legSummaries?.length) {
      return {
        title: "Optimized Route Segments",
        legs: routeSummary.legSummaries,
        stepsByLeg: routeSummary.stepSummaries || [],
      };
    }

    if (spotRouteSummary?.legSummaries?.length) {
      return {
        title: spotRouteSummary.isManual ? "Collection Route Segments (Estimated)" : "Collection Route Segments",
        legs: spotRouteSummary.legSummaries,
        stepsByLeg: spotRouteSummary.stepSummaries || [],
      };
    }

    if (savedRouteSummary?.legSummaries?.length) {
      return {
        title: savedRouteSummary.source === "fallback" ? "Saved Route Segments (Estimated)" : "Saved Route Segments",
        legs: savedRouteSummary.legSummaries,
        stepsByLeg: savedRouteSummary.stepSummaries || [],
      };
    }

    return null;
  }, [routeSummary, spotRouteSummary, savedRouteSummary]);

  useEffect(() => {
    if (!selectedSpots.length) {
      setSpotRouteForm((prev) => ({ ...prev, startSpotId: "", endSpotId: "" }));
      return;
    }

    const allowedSpotIds = new Set(selectedSpots.map((spot) => spot.id));
    setSpotRouteForm((prev) => {
      let startSpotId = allowedSpotIds.has(prev.startSpotId) ? prev.startSpotId : selectedSpots[0].id;
      let endSpotId = allowedSpotIds.has(prev.endSpotId)
        ? prev.endSpotId
        : selectedSpots[selectedSpots.length - 1].id;

      if (selectedSpots.length > 1 && startSpotId === endSpotId) {
        endSpotId = selectedSpots[selectedSpots.length - 1].id;
        if (endSpotId === startSpotId) {
          endSpotId = selectedSpots[0].id;
        }
      }

      return { ...prev, startSpotId, endSpotId };
    });
  }, [selectedSpots]);

  const mapCenter = useMemo(() => {
    if (savedRoutePath[0]) return savedRoutePath[0];
    if (allSavedRoutePolylines[0]?.path?.[0]) return allSavedRoutePolylines[0].path[0];
    if (selectedRouteSpots[0]) return selectedRouteSpots[0].location;
    if (selectedReports[0]) return parseReportLocation(selectedReports[0]);
    if (selectedSpots[0]) return selectedSpots[0].location;
    return startLocation;
  }, [savedRoutePath, allSavedRoutePolylines, selectedRouteSpots, selectedReports, selectedSpots, startLocation]);

  const loadAdminData = async () => {
    setLoading(true);
    setError("");
    try {
      const [reportsRes, driversRes, spotsRes] = await Promise.all([
        reportsApi.allForAdmin(),
        usersApi.drivers(),
        collectionSpotsApi.list(),
      ]);

      const spotRoutesRes = await reportsApi.listSpotRoutes();
      setReports(reportsRes.data || []);
      setDrivers(driversRes.data || []);
      setCollectionSpots(spotsRes.data || []);
      const routes = spotRoutesRes.data || [];
      setSavedSpotRoutes(routes);
      if (!selectedSpotRouteId && routes.length > 0) {
        setSelectedSpotRouteId(routes[0].id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const detectCurrentLocation = async () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by this browser.");
      return;
    }

    setLocating(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setStartLocation(coords);
        setSpotForm((prev) => ({
          ...prev,
          latitude: Number(coords.lat.toFixed(6)),
          longitude: Number(coords.lng.toFixed(6)),
        }));
        setLocating(false);
      },
      () => {
        setLocating(false);
        setError("Unable to detect current location. Please allow location access and retry.");
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
      },
    );
  };

  useEffect(() => {
    detectCurrentLocation();
  }, []);

  const toggleReportSelection = (reportId) => {
    setSelectedReportIds((prev) => {
      if (prev.includes(reportId)) {
        return prev.filter((id) => id !== reportId);
      }
      return [...prev, reportId];
    });
  };

  const clearPreview = () => {
    setDirectionsResult(null);
    setRouteSummary(null);
  };

  const clearSpotRoutePreview = () => {
    setSpotDirectionsResult(null);
    setManualSpotPath([]);
    setSpotRouteSummary(null);
  };

  const clearSavedRoutePreview = () => {
    setSavedRouteDirectionsResult(null);
    setSavedRoutePath([]);
    setSavedRouteSummary(null);
  };

  useEffect(() => {
    let cancelled = false;

    const buildSavedRoutePreview = async () => {
      if (!selectedSpotRouteId || !selectedSpotRoute) {
        clearSavedRoutePreview();
        return;
      }

      const storedPath = parsePathCoordinates(selectedSpotRoute.path_coordinates);
      if (storedPath.length > 1) {
        if (!cancelled) {
          setSavedRouteDirectionsResult(null);
          setSavedRoutePath(storedPath);
          setSavedRouteSummary({
            totalDistanceMeters: Number(selectedSpotRoute.total_distance) || 0,
            totalDurationSeconds: Number(selectedSpotRoute.total_duration) || 0,
            source: "stored",
            legSummaries: buildLegSummariesFromPath(storedPath),
            stepSummaries: [],
          });
        }
        return;
      }

      if (selectedRouteSpots.length < 2) {
        clearSavedRoutePreview();
        return;
      }

      if (!mapsApiKey || !window.google?.maps) {
        const fallbackPath = selectedRouteSpots.map((spot) => spot.location);
        const metrics = estimatePathMetrics(fallbackPath);
        if (!cancelled) {
          setSavedRouteDirectionsResult(null);
          setSavedRoutePath(fallbackPath);
          setSavedRouteSummary({
            totalDistanceMeters: metrics.distanceMeters,
            totalDurationSeconds: metrics.durationSeconds,
            source: "fallback",
            legSummaries: buildLegSummariesFromPath(fallbackPath),
            stepSummaries: [],
          });
        }
        return;
      }

      try {
        const directionsService = new window.google.maps.DirectionsService();
        const startSpot = selectedRouteSpots[0];
        const endSpot = selectedRouteSpots[selectedRouteSpots.length - 1];
        const middleSpots = selectedRouteSpots.slice(1, -1);

        const response = await directionsService.route({
          origin: startSpot.location,
          destination: endSpot.location,
          waypoints: middleSpots.map((spot) => ({
            location: spot.location,
            stopover: true,
          })),
          optimizeWaypoints: false,
          travelMode: window.google.maps.TravelMode.DRIVING,
        });

        const route = response.routes?.[0];
        if (!route) {
          throw new Error("Route not found");
        }

        const totalDistanceMeters = route.legs.reduce((sum, leg) => sum + (leg.distance?.value || 0), 0);
        const totalDurationSeconds = route.legs.reduce((sum, leg) => sum + (leg.duration?.value || 0), 0);

        if (!cancelled) {
          setSavedRouteDirectionsResult(response);
          setSavedRoutePath([]);
          setSavedRouteSummary({
            totalDistanceMeters,
            totalDurationSeconds,
            source: "directions",
            legSummaries: buildLegSummariesFromDirectionsRoute(route),
            stepSummaries: buildStepSummariesFromDirectionsRoute(route),
          });
        }
      } catch (err) {
        console.error("Failed to build saved route preview with DirectionsService.route", {
          error: err,
          routeId: selectedSpotRouteId,
          spotCount: selectedRouteSpots.length,
        });
        const fallbackPath = selectedRouteSpots.map((spot) => spot.location);
        const metrics = estimatePathMetrics(fallbackPath);
        if (!cancelled) {
          setSavedRouteDirectionsResult(null);
          setSavedRoutePath(fallbackPath);
          setSavedRouteSummary({
            totalDistanceMeters: Number(selectedSpotRoute.total_distance) || metrics.distanceMeters,
            totalDurationSeconds: Number(selectedSpotRoute.total_duration) || metrics.durationSeconds,
            source: "fallback",
            legSummaries: buildLegSummariesFromPath(fallbackPath),
            stepSummaries: [],
          });
        }
      }
    };

    buildSavedRoutePreview();

    return () => {
      cancelled = true;
    };
  }, [selectedSpotRouteId, selectedSpotRoute, selectedRouteSpots, mapsApiKey]);

  const buildOptimizedRoute = async () => {
    setError("");
    setSuccess("");

    if (!mapsApiKey) {
      setError("Missing Google Maps key. Add VITE_GOOGLE_MAPS_API_KEY in frontend .env.");
      return;
    }
    if (!window.google?.maps) {
      setError("Google Maps is not ready yet. Please wait a moment and retry.");
      return;
    }
    if (selectedReports.length < 2) {
      setError("Select at least 2 pending reports to generate a route.");
      return;
    }

    setRouteLoading(true);
    clearPreview();

    const routeMarkers = selectedReports.map((report) => parseReportLocation(report)).filter(Boolean);

    if (routeMarkers.length !== selectedReports.length) {
      setRouteLoading(false);
      setError("One or more selected reports have invalid coordinates.");
      return;
    }

    try {
      const directionsService = new window.google.maps.DirectionsService();
      const markerRouteRequest = buildDirectionsRequestFromMarkers(routeMarkers);
      const response = await directionsService.route({
        ...markerRouteRequest,
        optimizeWaypoints: true,
        travelMode: window.google.maps.TravelMode.DRIVING,
      });

      const route = response.routes?.[0];
      if (!route) {
        setError("Could not build a route from selected reports.");
        return;
      }

      const totalDistanceMeters = route.legs.reduce((sum, leg) => sum + (leg.distance?.value || 0), 0);
      const totalDurationSeconds = route.legs.reduce((sum, leg) => sum + (leg.duration?.value || 0), 0);
      const middleReports = selectedReports.slice(1, -1);
      const optimizedMiddleReportIds = route.waypoint_order
        .map((index) => middleReports[index]?.id)
        .filter(Boolean);
      const optimizedReportIds = [selectedReports[0].id, ...optimizedMiddleReportIds, selectedReports[selectedReports.length - 1].id];

      setDirectionsResult(response);
      setRouteSummary({
        optimizedReportIds,
        totalDistanceMeters,
        totalDurationSeconds,
        overviewPolyline: route.overview_polyline?.toString?.() || "",
        pathCoordinates: route.overview_path?.map((point) => ({ lat: point.lat(), lng: point.lng() })) || [],
        legSummaries: buildLegSummariesFromDirectionsRoute(route),
        stepSummaries: buildStepSummariesFromDirectionsRoute(route),
      });
      setActiveTab("route-map");
      setSuccess("New route created successfully. Review route map and assign a driver.");
    } catch (err) {
      console.error("Failed to build optimized report route with DirectionsService.route", {
        error: err,
        markerCount: routeMarkers.length,
        markers: routeMarkers,
      });
      setError(err.message || "Failed to build route from Google Maps.");
    } finally {
      setRouteLoading(false);
    }
  };

  const assignOptimizedRoute = async () => {
    setError("");
    setSuccess("");

    if (!selectedDriverId) {
      setError("Select a driver before assigning.");
      return;
    }
    if (!routeSummary) {
      setError("Create route first.");
      return;
    }

    try {
      const orderedReports = routeSummary.optimizedReportIds
        .map((id) => selectedReports.find((report) => report.id === id))
        .filter(Boolean);

      await reportsApi.assignToDriver({
        driver_id: selectedDriverId,
        report_ids: routeSummary.optimizedReportIds,
        route_meta: {
          start_location: startLocation,
          optimized_order: routeSummary.optimizedReportIds,
          total_distance_meters: routeSummary.totalDistanceMeters,
          total_duration_seconds: routeSummary.totalDurationSeconds,
          overview_polyline: routeSummary.overviewPolyline,
          path_coordinates: routeSummary.pathCoordinates?.length > 1 ? routeSummary.pathCoordinates : undefined,
          waypoints: orderedReports.map((report, index) => {
            const location = parseReportLocation(report);
            return {
              report_id: report.id,
              lat: location.lat,
              lng: location.lng,
              sequence: index + 1,
            };
          }),
        },
      });

      setSuccess("Driver assigned successfully.");
      setSelectedReportIds([]);
      setSelectedDriverId("");
      clearPreview();
      await loadAdminData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCollectionMapClick = (event) => {
    const latLng = event?.latLng;
    if (!latLng) return;

    setSpotForm((prev) => ({
      ...prev,
      latitude: Number(latLng.lat().toFixed(6)),
      longitude: Number(latLng.lng().toFixed(6)),
    }));
  };

  const toggleSpotSelection = (spotId) => {
    setSelectedSpotIds((prev) => {
      if (prev.includes(spotId)) return prev.filter((id) => id !== spotId);
      return [...prev, spotId];
    });
  };

  const buildRouteFromSelectedSpots = async () => {
    setError("");
    setSuccess("");

    if (!mapsApiKey) {
      setError("Missing Google Maps key. Add VITE_GOOGLE_MAPS_API_KEY in frontend .env.");
      return;
    }
    if (!window.google?.maps) {
      setError("Google Maps is not ready yet. Please wait a moment and retry.");
      return;
    }
    if (selectedSpots.length < 2) {
      setError("Select at least 2 collection spots to build a route.");
      return;
    }

    setSpotRouteLoading(true);
    clearSpotRoutePreview();

    try {
      const directionsService = new window.google.maps.DirectionsService();
      const selectedSpotsById = new Map(selectedSpots.map((spot) => [spot.id, spot]));
      const startSpot = selectedSpotsById.get(spotRouteForm.startSpotId) || selectedSpots[0];
      const endSpot = selectedSpotsById.get(spotRouteForm.endSpotId) || selectedSpots[selectedSpots.length - 1];

      if (!startSpot || !endSpot) {
        setError("Choose valid start and end spots.");
        return;
      }

      if (startSpot.id === endSpot.id) {
        setError("Start and end spots must be different.");
        return;
      }

      const middleSpots = selectedSpots.filter((spot) => spot.id !== startSpot.id && spot.id !== endSpot.id);
      const origin = startSpot.location;
      const destination = endSpot.location;

      const response = await directionsService.route({
        origin,
        destination,
        waypoints: middleSpots.map((spot) => ({
          location: spot.location,
          stopover: true,
        })),
        optimizeWaypoints: true,
        travelMode: window.google.maps.TravelMode.DRIVING,
      });

      const route = response.routes?.[0];
      if (!route) {
        setError("Could not build a route from selected collection spots.");
        return;
      }

      const totalDistanceMeters = route.legs.reduce((sum, leg) => sum + (leg.distance?.value || 0), 0);
      const totalDurationSeconds = route.legs.reduce((sum, leg) => sum + (leg.duration?.value || 0), 0);
      const optimizedMiddleSpotIds = route.waypoint_order.map((index) => middleSpots[index].id);
      const optimizedSpotIds = [startSpot.id, ...optimizedMiddleSpotIds, endSpot.id];
      const selectedSpotById = new Map(selectedSpots.map((spot) => [spot.id, spot]));
      const optimizedPath = optimizedSpotIds
        .map((spotId) => selectedSpotById.get(spotId)?.location)
        .filter(Boolean);

      setSpotDirectionsResult(response);
      setManualSpotPath(optimizedPath);
      setSpotRouteSummary({
        optimizedSpotIds,
        totalDistanceMeters,
        totalDurationSeconds,
        overviewPolyline: route.overview_polyline?.toString?.() || "",
        pathCoordinates: route.overview_path?.map((point) => ({ lat: point.lat(), lng: point.lng() })) || [],
        legSummaries: buildLegSummariesFromDirectionsRoute(route),
        stepSummaries: buildStepSummariesFromDirectionsRoute(route),
        isManual: false,
      });
      setActiveTab("route-map");
      setSuccess("Collection spot route generated. Review line and save route.");
    } catch (err) {
      const selectedSpotsById = new Map(selectedSpots.map((spot) => [spot.id, spot]));
      const startSpot = selectedSpotsById.get(spotRouteForm.startSpotId) || selectedSpots[0];
      const endSpot = selectedSpotsById.get(spotRouteForm.endSpotId) || selectedSpots[selectedSpots.length - 1];
      const middleSpots = selectedSpots.filter((spot) => spot.id !== startSpot.id && spot.id !== endSpot.id);
      const fallbackOrderedSpots = [startSpot, ...middleSpots, endSpot].filter(Boolean);
      const fallbackSpotIds = fallbackOrderedSpots.map((spot) => spot.id);
      const fallbackPath = fallbackOrderedSpots.map((spot) => spot.location);
      const metrics = estimatePathMetrics(fallbackPath);

      setSpotDirectionsResult(null);
      setManualSpotPath(fallbackPath);
      setSpotRouteSummary({
        optimizedSpotIds: fallbackSpotIds,
        totalDistanceMeters: metrics.distanceMeters,
        totalDurationSeconds: metrics.durationSeconds,
        overviewPolyline: "",
        pathCoordinates: fallbackPath,
        legSummaries: buildLegSummariesFromPath(fallbackPath),
        stepSummaries: [],
        isManual: true,
      });
      setActiveTab("route-map");
      setSuccess("Directions API is unavailable. Manual spot route created using selected order. You can save and assign this route.");

      if (!String(err?.message || "").includes("REQUEST_DENIED")) {
        setError(err.message || "Failed to build collection spot route from Google Maps.");
      }
    } finally {
      setSpotRouteLoading(false);
    }
  };

  const saveSelectedSpotRoute = async () => {
    setError("");
    setSuccess("");

    if (selectedSpots.length < 2) {
      setError("Select at least 2 collection spots before saving.");
      return;
    }

    setSpotRouteSaving(true);
    try {
      const spotById = new Map(collectionSpotMarkers.map((spot) => [spot.id, spot]));
      const effectiveSummary =
        spotRouteSummary || {
          optimizedSpotIds: selectedSpots.map((spot) => spot.id),
          totalDistanceMeters: 0,
          totalDurationSeconds: 0,
          isManual: true,
        };

      const startSpot = spotById.get(effectiveSummary.optimizedSpotIds[0]);
      const endSpot = spotById.get(effectiveSummary.optimizedSpotIds[effectiveSummary.optimizedSpotIds.length - 1]);

      const response = await reportsApi.createSpotRoute({
        collection_spot_ids: effectiveSummary.optimizedSpotIds,
        route_meta: {
          route_name: spotRouteForm.routeName.trim() || `Collection Route ${new Date().toLocaleDateString()}`,
          optimized_order: effectiveSummary.optimizedSpotIds,
          total_distance_meters: effectiveSummary.totalDistanceMeters || undefined,
          total_duration_seconds: effectiveSummary.totalDurationSeconds || undefined,
          overview_polyline: effectiveSummary.overviewPolyline || undefined,
          path_coordinates:
            effectiveSummary.pathCoordinates?.length > 1 ? effectiveSummary.pathCoordinates : undefined,
          frequency: spotRouteForm.frequency || undefined,
          scheduled_time: spotRouteForm.scheduledTime || undefined,
          start_location: startSpot
            ? {
                lat: startSpot.location.lat,
                lng: startSpot.location.lng,
                address: startSpot.address || undefined,
              }
            : undefined,
          end_location: endSpot
            ? {
                lat: endSpot.location.lat,
                lng: endSpot.location.lng,
                address: endSpot.address || undefined,
              }
            : undefined,
        },
      });

      const createdRouteId = response?.data?.id;
      if (createdRouteId) {
        setSelectedSpotRouteId(createdRouteId);
      }

      setSuccess("Collection spot route saved successfully. Go to Driver Assignment to assign it.");
      clearSpotRoutePreview();
      setSelectedSpotIds([]);
      await loadAdminData();
      setActiveTab("driver-assignment");
    } catch (err) {
      setError(err.message);
    } finally {
      setSpotRouteSaving(false);
    }
  };

  const assignSavedSpotRoute = async () => {
    setError("");
    setSuccess("");

    if (!selectedDriverId) {
      setError("Select a driver before assigning.");
      return;
    }
    if (!selectedSpotRouteId) {
      setError("Select a saved route before assigning it to a driver.");
      return;
    }

    setRouteAssigning(true);
    try {
      await reportsApi.assignRouteToDriver({
        route_id: selectedSpotRouteId,
        driver_id: selectedDriverId,
      });

      setSuccess("Spot route assigned to driver successfully.");
      setSelectedDriverId("");
      await loadAdminData();
    } catch (err) {
      setError(err.message);
    } finally {
      setRouteAssigning(false);
    }
  };

  const createCollectionSpot = async () => {
    setError("");
    setSuccess("");

    if (!spotForm.name.trim() || !spotForm.address.trim() || !spotForm.area.trim()) {
      setError("Name, address, and area are required for a collection spot.");
      return;
    }

    setSpotSaving(true);
    try {
      const payload = {
        name: spotForm.name.trim(),
        address: spotForm.address.trim(),
        area: spotForm.area.trim(),
        status: spotForm.status.trim() || "active",
        latitude: Number(spotForm.latitude),
        longitude: Number(spotForm.longitude),
      };

      await collectionSpotsApi.create(payload);
      setSuccess("Collection spot added successfully.");
      setSpotForm((prev) => ({
        ...initialSpotForm,
        latitude: prev.latitude,
        longitude: prev.longitude,
      }));

      const spotsRes = await collectionSpotsApi.list();
      setCollectionSpots(spotsRes.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setSpotSaving(false);
    }
  };

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">Loading route and report data...</div>;
  }

  return (
    <div className="w-full rounded-2xl border border-slate-200 bg-[#f3f4f6] p-4 sm:p-5">

      {!mapsApiKey && (
        <div className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-700">
          Google Maps is disabled. Set VITE_GOOGLE_MAPS_API_KEY in frontend .env to enable route planning.
        </div>
      )}
      {loadError && <div className="mb-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">Failed to load Google Maps.</div>}
      {error && <div className="mb-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      {success && <div className="mb-3 rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-700">{success}</div>}

      <div className="mb-4 rounded-2xl border border-slate-200 bg-slate-200/90 p-1">
        <div className="flex w-full justify-around gap-2">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 rounded-xl border border-transparent px-3 py-2.5 text-center text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f8a3d]/40 ${
                activeTab === tab.key
                  ? "border-slate-300 bg-white text-slate-800 shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
                  : "bg-transparent text-slate-500 hover:bg-white/70 hover:text-slate-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "route-map" && (
        <section className="rounded-2xl border border-slate-200 bg-[#eeeeef] p-4 sm:p-5">
          <header className="mb-3 text-2xl font-bold text-slate-800">Route Map</header>
          <div className="relative h-[560px] overflow-hidden rounded-2xl border border-slate-300 bg-[#dee6df]">
            <div className="absolute right-3 top-3 z-10 rounded-lg bg-white/90 px-2 py-1 text-xs text-slate-500">
              Pune, Maharashtra
            </div>

            {isLoaded && mapsApiKey ? (
              <GoogleMap
                mapContainerClassName="h-full w-full"
                center={mapCenter || DEFAULT_CENTER}
                zoom={12}
                onClick={() => setActiveMapPoint(null)}
                options={{
                  streetViewControl: false,
                  mapTypeControl: false,
                  fullscreenControl: false,
                }}
              >
                <Marker
                  position={startLocation}
                  label="S"
                  onClick={() =>
                    setActiveMapPoint({
                      position: startLocation,
                      title: "Start Location",
                      lines: [
                        `Lat: ${Number(startLocation.lat).toFixed(6)}`,
                        `Lng: ${Number(startLocation.lng).toFixed(6)}`,
                      ],
                    })
                  }
                />
                {selectedReports.map((report, index) => {
                  const location = parseReportLocation(report);
                  if (!location) return null;

                  return (
                    <Marker
                      key={report.id}
                      position={location}
                      label={`${index + 1}`}
                      onClick={() =>
                        setActiveMapPoint({
                          position: location,
                          title: report.title || report.category || `Report ${report.id}`,
                          lines: [
                            `Report ID: ${report.id}`,
                            `Status: ${report.status || "-"}`,
                            `Address: ${report.address || report.location?.address || "N/A"}`,
                            `Lat/Lng: ${location.lat.toFixed(6)}, ${location.lng.toFixed(6)}`,
                          ],
                        })
                      }
                    />
                  );
                })}
                {collectionSpotMarkers.map((spot) => (
                  <Marker
                    key={spot.id}
                    position={spot.location}
                    label="C"
                    onClick={() =>
                      setActiveMapPoint({
                        position: spot.location,
                        title: spot.name || `Collection Spot ${spot.id}`,
                        lines: [
                          `Spot ID: ${spot.id}`,
                          `Area: ${spot.area || "-"}`,
                          `Status: ${spot.status || "-"}`,
                          `Address: ${spot.address || "N/A"}`,
                          `Lat/Lng: ${spot.location.lat.toFixed(6)}, ${spot.location.lng.toFixed(6)}`,
                        ],
                      })
                    }
                  />
                ))}
                {selectedRouteSpots.map((spot, index) => (
                  <Marker
                    key={`saved-route-${spot.id}`}
                    position={spot.location}
                    label={`${index + 1}`}
                    onClick={() =>
                      setActiveMapPoint({
                        position: spot.location,
                        title: spot.name || `Stop ${index + 1}`,
                        lines: [
                          `Sequence: ${index + 1}`,
                          `Spot ID: ${spot.id}`,
                          `Lat/Lng: ${spot.location.lat.toFixed(6)}, ${spot.location.lng.toFixed(6)}`,
                        ],
                      })
                    }
                  />
                ))}
                {activeMapPoint && (
                  <InfoWindow position={activeMapPoint.position} onCloseClick={() => setActiveMapPoint(null)}>
                    <div className="max-w-[280px] text-xs text-slate-700">
                      <p className="m-0 mb-1 text-sm font-semibold text-slate-900">{activeMapPoint.title}</p>
                      {(activeMapPoint.lines || []).map((line, index) => (
                        <p key={`${activeMapPoint.title}-${index}`} className="m-0 leading-5">
                          {line}
                        </p>
                      ))}
                    </div>
                  </InfoWindow>
                )}
                {directionsResult && (
                  <DirectionsRenderer
                    directions={directionsResult}
                    options={{
                      preserveViewport: true,
                      suppressMarkers: true,
                      polylineOptions: { strokeColor: "#1d4ed8", strokeWeight: 5, strokeOpacity: 0.9 },
                    }}
                  />
                )}
                {spotDirectionsResult && (
                  <DirectionsRenderer
                    directions={spotDirectionsResult}
                    options={{
                      preserveViewport: true,
                      polylineOptions: { strokeColor: "#0f766e", strokeWeight: 5, strokeOpacity: 0.85 },
                      suppressMarkers: true,
                    }}
                  />
                )}
                {allSavedRoutePolylines.map((routeLine, index) => {
                  const skipBecauseSelectedHasOwnPreview =
                    routeLine.routeId === selectedSpotRouteId &&
                    (Boolean(savedRouteDirectionsResult) || savedRoutePath.length > 1);

                  if (skipBecauseSelectedHasOwnPreview) return null;

                  return (
                    <Polyline
                      key={`all-routes-${routeLine.routeId}`}
                      path={routeLine.path}
                      options={{
                        strokeColor: ROUTE_PATH_COLORS[index % ROUTE_PATH_COLORS.length],
                        strokeWeight: routeLine.routeId === selectedSpotRouteId ? 5 : 3,
                        strokeOpacity: routeLine.routeId === selectedSpotRouteId ? 0.95 : 0.65,
                      }}
                    />
                  );
                })}
                {savedRouteDirectionsResult && (
                  <DirectionsRenderer
                    directions={savedRouteDirectionsResult}
                    options={{
                      preserveViewport: true,
                      polylineOptions: { strokeColor: "#1d4ed8", strokeWeight: 5, strokeOpacity: 0.85 },
                      suppressMarkers: true,
                    }}
                  />
                )}
                {!spotDirectionsResult && manualSpotPath.length > 1 && (
                  <Polyline
                    path={manualSpotPath}
                    options={{
                      strokeColor: "#0f766e",
                      strokeWeight: 5,
                      strokeOpacity: 0.85,
                    }}
                  />
                )}
                {!savedRouteDirectionsResult && savedRoutePath.length > 1 && (
                  <Polyline
                    path={savedRoutePath}
                    options={{
                      strokeColor: "#1d4ed8",
                      strokeWeight: 5,
                      strokeOpacity: 0.9,
                    }}
                  />
                )}
              </GoogleMap>
            ) : (
              <div className="grid h-full place-items-center text-sm text-slate-500">
                {mapsApiKey ? "Loading map..." : "Map unavailable without API key"}
              </div>
            )}

            <div className="absolute bottom-3 left-3 z-10 flex items-center gap-3 rounded-lg border border-slate-200 bg-white/90 px-3 py-1.5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1"><i className="fas fa-map-pin text-red-500" /> Reports</span>
              <span className="inline-flex items-center gap-1"><i className="fas fa-location-arrow text-blue-500" /> Drivers</span>
              <span className="inline-flex items-center gap-1"><i className="fas fa-bullseye text-amber-500" /> Spots</span>
            </div>
          </div>

          {routeSummary && (
            <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-700">
              Distance: <strong>{toKm(routeSummary.totalDistanceMeters)} km</strong> | Time: <strong>{toMinutes(routeSummary.totalDurationSeconds)} mins</strong>
            </div>
          )}
          {spotRouteSummary && (
            <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              Spot Route: <strong>{toKm(spotRouteSummary.totalDistanceMeters)} km</strong> | <strong>{toMinutes(spotRouteSummary.totalDurationSeconds)} mins</strong>
              {spotRouteSummary.isManual ? " | Manual order mode" : ""}
            </div>
          )}
          {savedRouteSummary && selectedSpotRoute && (
            <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-700">
              Saved Route: <strong>{selectedSpotRoute.route_name || "Collection Route"}</strong> | Distance: <strong>{toKm(savedRouteSummary.totalDistanceMeters)} km</strong> | Time: <strong>{toMinutes(savedRouteSummary.totalDurationSeconds)} mins</strong>
            </div>
          )}
          {activeLegSummary && (
            <div className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
              <p className="m-0 mb-2 text-sm font-semibold text-slate-800">{activeLegSummary.title}</p>
              <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
                {activeLegSummary.legs.map((leg) => (
                  <div key={`route-leg-${leg.index}`} className="rounded border border-slate-200 bg-slate-50 px-2 py-1.5">
                    <p className="m-0 text-xs font-semibold text-slate-700">Leg {leg.index}: {leg.startLabel}{" -> "}{leg.endLabel}</p>
                    <p className="m-0 text-xs text-slate-600">Distance: {leg.distanceText} | Time: {leg.durationText}</p>
                    {leg.isEstimated && <p className="m-0 text-[11px] text-amber-700">Estimated (fallback mode)</p>}
                    {!leg.isEstimated && Array.isArray(activeLegSummary.stepsByLeg) && activeLegSummary.stepsByLeg[leg.index - 1]?.steps?.length > 0 && (
                      <div className="mt-1 rounded border border-slate-300 bg-white px-2 py-1.5">
                        <p className="m-0 mb-1 text-[11px] font-semibold text-slate-700">Turn-by-turn directions</p>
                        <div className="max-h-24 space-y-1 overflow-y-auto pr-1">
                          {activeLegSummary.stepsByLeg[leg.index - 1].steps.map((step) => (
                            <p key={`route-leg-${leg.index}-step-${step.index}`} className="m-0 text-[11px] text-slate-600">
                              {step.index}. {step.instruction} ({step.distanceText}, {step.durationText})
                            </p>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="m-0 text-sm font-semibold text-slate-700">All Routes on Map ({routeMapRouteItems.length})</p>
              <button
                type="button"
                onClick={loadAdminData}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Refresh
              </button>
            </div>

            {routeMapRouteItems.length === 0 ? (
              <p className="m-0 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-sm text-slate-500">
                No saved routes available.
              </p>
            ) : (
              <div className="max-h-48 space-y-2 overflow-y-auto">
                {routeMapRouteItems.map((route) => {
                  const isSelected = selectedSpotRouteId === route.id;

                  return (
                    <button
                      key={route.id}
                      type="button"
                      onClick={() => {
                        setSelectedSpotRouteId(route.id);
                        setActiveTab("route-map");
                        setError("");
                      }}
                      className={`w-full rounded-xl border px-3 py-2 text-left transition ${
                        isSelected
                          ? "border-blue-300 bg-blue-50 shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <p className="m-0 text-sm font-semibold text-slate-800">{route.name}</p>
                      <p className="m-0 text-xs text-slate-600">
                        {route.spotCount} spots | {route.distanceMeters ? `${toKm(route.distanceMeters)} km` : "Distance N/A"} | {route.durationSeconds ? `${toMinutes(route.durationSeconds)} mins` : "Time N/A"}
                      </p>
                      <p className="m-0 text-xs text-slate-500">Status: {route.status}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === "routes" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <header className="mb-4 text-2xl font-bold text-slate-800">Create Routes</header>

          {/* Route Setup Form */}
          <div className="mb-4 rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <p className="mb-3 text-sm font-semibold text-slate-700">Route Details</p>
            <div className="grid gap-3 md:grid-cols-2">
              <input
                type="text"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-transparent"
                value={spotRouteForm.routeName}
                onChange={(e) => setSpotRouteForm((prev) => ({ ...prev, routeName: e.target.value }))}
                placeholder="Route name"
              />
              <select
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                value={spotRouteForm.frequency}
                onChange={(e) => setSpotRouteForm((prev) => ({ ...prev, frequency: e.target.value }))}
              >
                <option className="bg-white text-slate-700" value="daily">Daily</option>
                <option className="bg-white text-slate-700" value="alternate_days">Alternate Days</option>
                <option className="bg-white text-slate-700" value="weekly">Weekly</option>
                <option className="bg-white text-slate-700" value="on_demand">On Demand</option>
              </select>
              <input
                type="time"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-transparent"
                value={spotRouteForm.scheduledTime}
                onChange={(e) => setSpotRouteForm((prev) => ({ ...prev, scheduledTime: e.target.value }))}
              />
              <div></div>
            </div>
          </div>

          {/* Spot Selection */}
          <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-700">Select Collection Spots (minimum 2)</p>
              {collectionSpots.length > 0 && (
                <span className="inline-flex items-center rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-semibold text-teal-700">
                  {selectedSpotIds.length} selected
                </span>
              )}
            </div>
            {collectionSpots.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                <p className="text-sm text-slate-500">No collection spots available.</p>
                <p className="text-xs text-slate-400">Create some first in the Collection Spots tab.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {collectionSpotMarkers.map((spot, index) => (
                  <div
                    key={spot.id}
                    className="flex items-start justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 transition hover:shadow-md"
                  >
                    <div className="flex flex-1 gap-3">
                      <div className="flex items-start gap-2">
                        <input
                          type="checkbox"
                          className="mt-0.5 h-5 w-5 cursor-pointer rounded border-slate-300 text-teal-600"
                          checked={selectedSpotIds.includes(spot.id)}
                          onChange={() => toggleSpotSelection(spot.id)}
                        />
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-100 text-xs font-semibold text-teal-700">
                          {index + 1}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="m-0 text-sm font-semibold text-slate-800">{spot.name}</p>
                        <p className="m-0 text-xs text-slate-600">{spot.address}</p>
                        {spot.area && <p className="m-0 text-xs text-slate-500">📍 {spot.area}</p>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Start and End Spot Selection */}
          {selectedSpots.length > 0 && (
            <div className="mb-4 rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <p className="mb-3 text-base font-semibold text-slate-700">Choose Start and End Stops</p>
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">Start Stop</label>
                  <select
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                    value={spotRouteForm.startSpotId}
                    onChange={(e) => setSpotRouteForm((prev) => ({ ...prev, startSpotId: e.target.value }))}
                  >
                    <option className="bg-white text-slate-700" value="">Choose start spot</option>
                    {selectedSpots.map((spot) => (
                      <option className="bg-white text-slate-700" key={`start-${spot.id}`} value={spot.id}>
                        {spot.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">End Stop</label>
                  <select
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                    value={spotRouteForm.endSpotId}
                    onChange={(e) => setSpotRouteForm((prev) => ({ ...prev, endSpotId: e.target.value }))}
                  >
                    <option className="bg-white text-slate-700" value="">Choose end spot</option>
                    {selectedSpots.map((spot) => (
                      <option className="bg-white text-slate-700" key={`end-${spot.id}`} value={spot.id}>
                        {spot.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Route Map */}
          <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-3">
            <p className="mb-3 text-sm font-semibold text-slate-700">Route Preview</p>
            <div className="relative h-[400px] overflow-hidden rounded-2xl border border-slate-300 bg-[#dee6df]">
              {isLoaded && mapsApiKey ? (
                <GoogleMap
                  mapContainerClassName="h-full w-full"
                  center={
                    selectedSpots.length > 0
                      ? selectedSpots[0].location
                      : DEFAULT_CENTER
                  }
                  zoom={13}
                  onClick={() => setActiveMapPoint(null)}
                  options={{
                    streetViewControl: false,
                    mapTypeControl: false,
                    fullscreenControl: false,
                  }}
                >
                  {selectedSpots.map((spot, index) => (
                    <Marker
                      key={spot.id}
                      position={spot.location}
                      label={String(index + 1)}
                      onClick={() =>
                        setActiveMapPoint({
                          position: spot.location,
                          title: spot.name || `Spot ${index + 1}`,
                          lines: [
                            `Sequence: ${index + 1}`,
                            `Spot ID: ${spot.id}`,
                            `Area: ${spot.area || "-"}`,
                            `Address: ${spot.address || "N/A"}`,
                            `Lat/Lng: ${spot.location.lat.toFixed(6)}, ${spot.location.lng.toFixed(6)}`,
                          ],
                        })
                      }
                    />
                  ))}
                  {activeMapPoint && (
                    <InfoWindow position={activeMapPoint.position} onCloseClick={() => setActiveMapPoint(null)}>
                      <div className="max-w-[280px] text-xs text-slate-700">
                        <p className="m-0 mb-1 text-sm font-semibold text-slate-900">{activeMapPoint.title}</p>
                        {(activeMapPoint.lines || []).map((line, index) => (
                          <p key={`${activeMapPoint.title}-${index}`} className="m-0 leading-5">
                            {line}
                          </p>
                        ))}
                      </div>
                    </InfoWindow>
                  )}
                  {spotDirectionsResult && (
                    <DirectionsRenderer
                      directions={spotDirectionsResult}
                      options={{
                        preserveViewport: true,
                        polylineOptions: { strokeColor: "#0f766e", strokeWeight: 5, strokeOpacity: 0.85 },
                        suppressMarkers: true,
                      }}
                    />
                  )}
                  {!spotDirectionsResult && manualSpotPath.length > 1 && (
                    <Polyline
                      path={manualSpotPath}
                      options={{
                        strokeColor: "#0f766e",
                        strokeWeight: 5,
                        strokeOpacity: 0.85,
                      }}
                    />
                  )}
                </GoogleMap>
              ) : (
                <div className="grid h-full place-items-center text-sm text-slate-500">
                  {mapsApiKey ? "Loading map..." : "Map unavailable without API key"}
                </div>
              )}
            </div>
          </div>

          {/* Route Summary */}
          {spotRouteSummary && (
            <div className="mb-4 rounded-2xl border border-teal-200 bg-teal-50 p-3">
              <p className="mb-2 text-sm font-semibold text-teal-700">Route Summary</p>
              <div className="grid gap-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Total Distance:</span>
                  <span className="font-semibold text-slate-800">{toKm(spotRouteSummary.totalDistanceMeters)} km</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Estimated Duration:</span>
                  <span className="font-semibold text-slate-800">{toMinutes(spotRouteSummary.totalDurationSeconds)} minutes</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Number of Stops:</span>
                  <span className="font-semibold text-slate-800">{selectedSpotIds.length}</span>
                </div>
                {spotRouteSummary.isManual && (
                  <div className="rounded border border-amber-300 bg-amber-50 p-2">
                    <p className="text-xs text-amber-700">ℹ Using fallback route calculation (API unavailable)</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="mb-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedSpotIds([]);
                setSpotRouteForm(initialSpotRouteForm);
                setSpotDirectionsResult(null);
                setManualSpotPath([]);
                setSpotRouteSummary(null);
              }}
              className="rounded-xl border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Clear Selection
            </button>
            <button
              type="button"
              onClick={buildRouteFromSelectedSpots}
              disabled={spotRouteLoading || selectedSpotIds.length < 2}
              className="rounded-xl bg-[#0f766e] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b5f58] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {spotRouteLoading ? "Building Route..." : "Build Route"}
            </button>
            <button
              type="button"
              onClick={saveSelectedSpotRoute}
              disabled={spotRouteSaving || selectedSpotIds.length < 2}
              className="rounded-xl bg-[#2f8a3d] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#277833] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {spotRouteSaving ? "Saving Route..." : "Save Route"}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("driver-assignment")}
              className="rounded-xl border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Next: Driver Assignment
            </button>
          </div>

          {/* Saved Routes List */}
          {savedSpotRoutes.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <p className="mb-3 text-sm font-semibold text-slate-700">Saved Routes ({savedSpotRoutes.length})</p>
              <div className="grid gap-2">
                {savedSpotRoutes.map((route) => (
                  <div key={route.id} className="rounded-xl border border-slate-300 bg-white p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-slate-800">{route.route_name || "Unnamed Route"}</p>
                        <p className="text-xs text-slate-600">
                          {route.spot_count || 0} stops | {route.frequency || "N/A"} |
                          {route.total_duration ? ` ${toMinutes(route.total_duration)} min` : ""}
                        </p>
                        <p className="text-xs text-slate-500">
                          {route.assignment?.driver_id ? `Assigned driver: ${route.assignment.driver_id}` : "Not assigned"}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {activeTab === "driver-assignment" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <header className="mb-4 text-2xl font-bold text-slate-800">Driver Assignment</header>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-600">Select Saved Route</label>
              <select
                className="mb-3 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                value={selectedSpotRouteId}
                onChange={(e) => setSelectedSpotRouteId(e.target.value)}
              >
                <option className="bg-white text-slate-700" value="">Select saved route</option>
                {savedSpotRoutes.map((route) => (
                  <option className="bg-white text-slate-700" key={route.id} value={route.id}>
                    {route.route_name || "Collection Route"} | {route.spot_count || 0} spots | {route.status}
                  </option>
                ))}
              </select>

              <label className="mb-2 block text-sm font-semibold text-slate-600">Select Driver</label>
              <select
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
                value={selectedDriverId}
                onChange={(e) => setSelectedDriverId(e.target.value)}
              >
                <option className="bg-white text-slate-700" value="">Select driver</option>
                {drivers.map((driver) => (
                  <option className="bg-white text-slate-700" key={driver.id} value={driver.id}>{driver.name}</option>
                ))}
              </select>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="mb-1 text-sm font-semibold text-slate-600">Route Details</p>
              <p className="m-0 text-sm text-slate-700">Name: <strong>{selectedSpotRoute?.route_name || "-"}</strong></p>
              <p className="m-0 text-sm text-slate-700">Route ID: <strong>{selectedSpotRoute?.id || "-"}</strong></p>
              <p className="m-0 text-sm text-slate-700">Spots: <strong>{selectedSpotRoute?.spot_count ?? 0}</strong></p>
              <p className="m-0 text-sm text-slate-700">Status: <strong>{selectedSpotRoute?.status || "-"}</strong></p>
              <p className="m-0 text-sm text-slate-700">Duration: <strong>{selectedSpotRoute?.total_duration ? `${toMinutes(selectedSpotRoute.total_duration)} mins` : "-"}</strong></p>
              <p className="m-0 text-sm text-slate-700">Frequency: <strong>{selectedSpotRoute?.frequency || "-"}</strong></p>
              <p className="m-0 text-sm text-slate-700">Scheduled Time: <strong>{selectedSpotRoute?.scheduled_time || "-"}</strong></p>
              <p className="m-0 text-sm text-slate-700">Assigned Driver ID: <strong>{selectedSpotRoute?.assignment?.driver_id || "Not assigned"}</strong></p>
              <p className="m-0 text-sm text-slate-700">Assignment Status: <strong>{selectedSpotRoute?.assignment?.status || "-"}</strong></p>

              {selectedSpotRoute?.spots?.length ? (
                <div className="mt-2 max-h-28 overflow-y-auto rounded border border-slate-200 bg-white p-2 text-xs text-slate-600">
                  {selectedSpotRoute.spots.map((row) => (
                    <p key={`${selectedSpotRoute.id}-${row.collection_spot_id}`} className="m-0">
                      {row.sequence}. {row.spot?.name || row.collection_spot_id}
                    </p>
                  ))}
                </div>
              ) : null}

              <p className="mb-1 mt-3 text-sm font-semibold text-slate-600">Driver Details</p>
              <p className="m-0 text-sm text-slate-700">Name: <strong>{selectedDriver?.name || "-"}</strong></p>
              <p className="m-0 text-sm text-slate-700">Phone: <strong>{selectedDriver?.phone || "-"}</strong></p>
              <p className="m-0 text-sm text-slate-700">Email: <strong>{selectedDriver?.email || "-"}</strong></p>
              <p className="m-0 text-sm text-slate-700">Vehicle: <strong>{selectedDriver?.vehicle_number || "-"}</strong></p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={selectedSpotRouteId ? assignSavedSpotRoute : assignOptimizedRoute}
              disabled={!selectedDriverId || (!routeSummary && !selectedSpotRouteId) || routeAssigning}
              className="rounded-xl bg-[#2f8a3d] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#277833] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {routeAssigning ? "Assigning..." : selectedSpotRouteId ? "Assign Selected Route" : "Assign Driver"}
            </button>
            <button
              type="button"
              onClick={loadAdminData}
              className="rounded-xl border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Refresh Routes
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("collection-spots")}
              className="rounded-xl border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Edit Spots
            </button>
          </div>

          <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-700">All Assignments ({allRouteAssignments.length})</p>
              <button
                type="button"
                onClick={loadAdminData}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Refresh
              </button>
            </div>

            {allRouteAssignments.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-300 bg-white px-3 py-4 text-sm text-slate-500">
                No route assignments yet.
              </p>
            ) : (
              <div className="space-y-2">
                {allRouteAssignments.map((item) => (
                  <div key={`${item.routeId}-${item.driverId}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
                    <div>
                      <p className="m-0 text-sm font-semibold text-slate-800">{item.routeName}</p>
                      <p className="m-0 text-xs text-slate-600">
                        {item.spotCount} spots | Route: {item.routeStatus} | Assignment: {item.assignmentStatus}
                      </p>
                      <p className="m-0 text-xs text-slate-500">
                        Driver: {item.driverName}
                        {item.assignedAt ? ` | Assigned: ${new Date(item.assignedAt).toLocaleString()}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSpotRouteId(item.routeId);
                        setSelectedDriverId(item.driverId);
                        setSuccess("Loaded assignment for editing. Update driver/route and click Assign Selected Route.");
                        setError("");
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                    >
                      Edit
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === "collection-spots" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <header className="mb-4 text-2xl font-bold text-slate-800">Collection Spots</header>

          <div className="relative mb-4 h-[550px] w-full overflow-hidden rounded-2xl border border-slate-300 bg-[#dee6df]">
            {isLoaded && mapsApiKey ? (
              <GoogleMap
                mapContainerClassName="h-full w-full"
                center={{ lat: Number(spotForm.latitude), lng: Number(spotForm.longitude) }}
                zoom={13}
                onClick={handleCollectionMapClick}
                options={{
                  streetViewControl: false,
                  mapTypeControl: false,
                  fullscreenControl: false,
                }}
              >
                <Marker
                  position={{ lat: Number(spotForm.latitude), lng: Number(spotForm.longitude) }}
                  label="N"
                  onClick={() =>
                    setActiveMapPoint({
                      position: { lat: Number(spotForm.latitude), lng: Number(spotForm.longitude) },
                      title: "New Spot Draft",
                      lines: [
                        `Name: ${spotForm.name || "(not set)"}`,
                        `Address: ${spotForm.address || "(not set)"}`,
                        `Lat/Lng: ${Number(spotForm.latitude).toFixed(6)}, ${Number(spotForm.longitude).toFixed(6)}`,
                      ],
                    })
                  }
                />
                {collectionSpotMarkers.map((spot) => (
                  <Marker
                    key={spot.id}
                    position={spot.location}
                    label={selectedSpotIds.includes(spot.id) ? "S" : "C"}
                    onClick={() =>
                      setActiveMapPoint({
                        position: spot.location,
                        title: spot.name || `Collection Spot ${spot.id}`,
                        lines: [
                          `Spot ID: ${spot.id}`,
                          `Area: ${spot.area || "-"}`,
                          `Status: ${spot.status || "-"}`,
                          `Address: ${spot.address || "N/A"}`,
                          `Lat/Lng: ${spot.location.lat.toFixed(6)}, ${spot.location.lng.toFixed(6)}`,
                        ],
                      })
                    }
                  />
                ))}
                {activeMapPoint && (
                  <InfoWindow position={activeMapPoint.position} onCloseClick={() => setActiveMapPoint(null)}>
                    <div className="max-w-[280px] text-xs text-slate-700">
                      <p className="m-0 mb-1 text-sm font-semibold text-slate-900">{activeMapPoint.title}</p>
                      {(activeMapPoint.lines || []).map((line, index) => (
                        <p key={`${activeMapPoint.title}-${index}`} className="m-0 leading-5">
                          {line}
                        </p>
                      ))}
                    </div>
                  </InfoWindow>
                )}
                {spotDirectionsResult && (
                  <DirectionsRenderer
                    directions={spotDirectionsResult}
                    options={{
                      preserveViewport: true,
                      polylineOptions: { strokeColor: "#0f766e", strokeWeight: 5, strokeOpacity: 0.85 },
                      suppressMarkers: true,
                    }}
                  />
                )}
                {!spotDirectionsResult && manualSpotPath.length > 1 && (
                  <Polyline
                    path={manualSpotPath}
                    options={{
                      strokeColor: "#0f766e",
                      strokeWeight: 5,
                      strokeOpacity: 0.85,
                    }}
                  />
                )}
              </GoogleMap>
            ) : (
              <div className="grid h-full place-items-center text-sm text-slate-500">
                {mapsApiKey ? "Loading map..." : "Map unavailable without API key"}
              </div>
            )}
            <div className="absolute left-3 top-3 rounded-md bg-white/90 px-2 py-1 text-xs text-slate-600">
              Click map to place a new collection spot
            </div>
          </div>

          <div className="mb-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-white text-slate-600 shadow-sm">
                <i className="fas fa-location-dot" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-800">Add New Spot</p>
                <p className="text-xs text-slate-500">Fill details and save this collection point.</p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="spot-name" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Spot Name
                </label>
                <div className="relative">
                  <i className="fas fa-tag pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
                  <input
                    id="spot-name"
                    type="text"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-700 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                    value={spotForm.name}
                    onChange={(e) => setSpotForm((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="Enter spot name"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="spot-area" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Area
                </label>
                <div className="relative">
                  <i className="fas fa-map pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
                  <input
                    id="spot-area"
                    type="text"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-700 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                    value={spotForm.area}
                    onChange={(e) => setSpotForm((prev) => ({ ...prev, area: e.target.value }))}
                    placeholder="Enter area"
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label htmlFor="spot-address" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Address
                </label>
                <div className="relative">
                  <i className="fas fa-house pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
                  <input
                    id="spot-address"
                    type="text"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-700 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                    value={spotForm.address}
                    onChange={(e) => setSpotForm((prev) => ({ ...prev, address: e.target.value }))}
                    placeholder="Street / locality / landmark"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="spot-status" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Status
                </label>
                <div className="relative">
                  <i className="fas fa-circle-check pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
                  <select
                    id="spot-status"
                    className="w-full appearance-none rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-8 text-sm text-slate-700 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                    value={spotForm.status}
                    onChange={(e) => setSpotForm((prev) => ({ ...prev, status: e.target.value }))}
                  >
                    <option className="bg-white text-slate-700" value="active">Active</option>
                    <option className="bg-white text-slate-700" value="inactive">Inactive</option>
                  </select>
                  <i className="fas fa-chevron-down pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Coordinates</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="spot-latitude" className="mb-1 block text-xs text-slate-500">Latitude</label>
                    <input
                      id="spot-latitude"
                      type="number"
                      step="any"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                      value={spotForm.latitude}
                      onChange={(e) => setSpotForm((prev) => ({ ...prev, latitude: Number(e.target.value) }))}
                      placeholder="Latitude"
                    />
                  </div>
                  <div>
                    <label htmlFor="spot-longitude" className="mb-1 block text-xs text-slate-500">Longitude</label>
                    <input
                      id="spot-longitude"
                      type="number"
                      step="any"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                      value={spotForm.longitude}
                      onChange={(e) => setSpotForm((prev) => ({ ...prev, longitude: Number(e.target.value) }))}
                      placeholder="Longitude"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                onClick={detectCurrentLocation}
                disabled={locating}
              >
                <i className="fas fa-location-crosshairs mr-2" />
                {locating ? "Detecting..." : "Use Current Location"}
              </button>
              <button
                type="button"
                onClick={createCollectionSpot}
                disabled={spotSaving}
                className="inline-flex items-center rounded-lg bg-[#2f8a3d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#277833] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <i className="fas fa-floppy-disk mr-2" />
                {spotSaving ? "Saving..." : "Save Spot"}
              </button>
            </div>
          </div>

          <div className="mb-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-700">Saved Collection Spots ({collectionSpots.length})</p>
              {collectionSpots.length > 0 && (
                <span className="inline-flex items-center rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-semibold text-teal-700">
                  {selectedSpotIds.length} selected
                </span>
              )}
            </div>
            
            {collectionSpots.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center">
                <p className="text-sm text-slate-500">No collection spots created yet.</p>
                <p className="text-xs text-slate-400">Click on the map above to add your first collection spot.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {collectionSpotMarkers.map((spot, index) => (
                  <div
                    key={spot.id}
                    className="flex items-start justify-between rounded-xl border border-slate-200 bg-white p-4 transition hover:shadow-md"
                  >
                    <div className="flex flex-1 gap-3">
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          className="mt-0.5 h-5 w-5 cursor-pointer rounded border-slate-300 text-teal-600"
                          checked={selectedSpotIds.includes(spot.id)}
                          onChange={() => toggleSpotSelection(spot.id)}
                        />
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                          {index + 1}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-800">{spot.name}</p>
                        <p className="text-xs text-slate-600">{spot.address}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {spot.area && (
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-600">
                              📍 {spot.area}
                            </span>
                          )}
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-500">
                            🧭 {spot.location.lat.toFixed(4)}, {spot.location.lng.toFixed(4)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="ml-3 flex items-center">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                          spot.status === "active"
                            ? "bg-green-100 text-green-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {spot.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setSpotForm((prev) => ({
                  ...initialSpotForm,
                  latitude: prev.latitude,
                  longitude: prev.longitude,
                }));
              }}
              className="rounded-xl border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Clear Form
            </button>
            <button
              type="button"
              onClick={createCollectionSpot}
              disabled={spotSaving}
              className="rounded-xl bg-[#2f8a3d] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#277833] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {spotSaving ? "Saving..." : "Save Spot"}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("routes")}
              className="rounded-xl border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Next: Create Routes
            </button>
          </div>
        </section>
      )}
    </div>
  );
};

export default RouteManagementView;
