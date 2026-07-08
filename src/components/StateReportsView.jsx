import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  Grid,
  Alert,
  Stack,
  Chip,
  TextField,
  MenuItem,
  InputAdornment,
  Paper,
} from "@mui/material";
import {
  Download,
  Refresh,
  Search,
  FilterList,
  CloudDownload,
  Report,
  PendingActions,
  TaskAlt,
  AssignmentTurnedIn,
  Dangerous,
} from "@mui/icons-material";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { analyticsApi } from "../api/api";

const STATUS_OPTIONS = ["all", "pending", "assigned", "completed", "verified"];
const PIE_COLORS = {
  pending: "#ff9800",
  assigned: "#1a237e",
  completed: "#4caf50",
  verified: "#00acc1",
};

const StateReportsView = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const loadReports = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await analyticsApi.reports();
      setReports(response.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const summary = useMemo(() => {
    const map = { pending: 0, assigned: 0, completed: 0, verified: 0 };
    for (const report of reports) {
      if (map[report.status] !== undefined) map[report.status] += 1;
    }
    return map;
  }, [reports]);

  const filteredReports = useMemo(() => {
    return reports.filter((report) => {
      const matchesStatus = statusFilter === "all" || report.status === statusFilter;
      const searchable = [report.id, report.user_id, report.waste_type, report.status]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const matchesSearch = searchable.includes(searchTerm.toLowerCase());
      return matchesStatus && matchesSearch;
    });
  }, [reports, searchTerm, statusFilter]);

  const chartData = useMemo(
    () => STATUS_OPTIONS.filter((status) => status !== "all").map((status) => ({ name: status, value: summary[status] })),
    [summary],
  );

  const recentReports = useMemo(
    () => [...filteredReports].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5),
    [filteredReports],
  );

  const downloadJson = () => {
    const blob = new Blob([JSON.stringify(filteredReports, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `state-reports-${statusFilter}-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const downloadCsv = () => {
    const rows = [
      ["id", "user_id", "waste_type", "status", "created_at"],
      ...filteredReports.map((report) => [report.id, report.user_id, report.waste_type, report.status, report.created_at]),
    ];
    const csv = rows
      .map((row) => row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `state-reports-${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "pending":
        return "warning";
      case "assigned":
        return "info";
      case "completed":
        return "success";
      case "verified":
        return "primary";
      default:
        return "default";
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "pending":
        return <PendingActions fontSize="small" />;
      case "assigned":
        return <Report fontSize="small" />;
      case "completed":
        return <TaskAlt fontSize="small" />;
      case "verified":
        return <AssignmentTurnedIn fontSize="small" />;
      default:
        return <Dangerous fontSize="small" />;
    }
  };

  const formatLocation = (report) => {
    if (report.lat == null || report.lng == null) return "Location unavailable";
    return `${Number(report.lat).toFixed(4)}, ${Number(report.lng).toFixed(4)}`;
  };

  if (loading) return <Box p={3}>Loading state reports...</Box>;

  return (
    <Box>
      <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ xs: "flex-start", md: "center" }} spacing={2} sx={{ mb: 3 }}>
        <Box>
          <Chip label="Report intelligence" sx={{ mb: 1.5 }} />
          <Typography
            variant="h4"
            gutterBottom
            sx={{
              mb: 1,
              background: "linear-gradient(135deg, #1a237e, #283593)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
              fontWeight: 800,
            }}
          >
            State Reports Repository
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 780 }}>
            Search, filter, export, and review waste reports by workflow stage and location.
          </Typography>
        </Box>

        <Stack direction="row" spacing={1} flexWrap="wrap">
          <Button variant="outlined" startIcon={<Refresh />} onClick={loadReports}>Refresh</Button>
          <Button variant="outlined" startIcon={<CloudDownload />} onClick={downloadCsv}>CSV</Button>
          <Button variant="contained" startIcon={<Download />} onClick={downloadJson}>JSON</Button>
        </Stack>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}

      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}><Card sx={{ borderRadius: 3 }}><CardContent><Typography variant="body2" color="text.secondary">Total</Typography><Typography variant="h4" sx={{ fontWeight: 800 }}>{reports.length}</Typography></CardContent></Card></Grid>
        <Grid item xs={12} sm={6} md={3}><Card sx={{ borderRadius: 3 }}><CardContent><Typography variant="body2" color="text.secondary">Pending</Typography><Typography variant="h4" sx={{ fontWeight: 800 }}>{summary.pending}</Typography></CardContent></Card></Grid>
        <Grid item xs={12} sm={6} md={3}><Card sx={{ borderRadius: 3 }}><CardContent><Typography variant="body2" color="text.secondary">Assigned</Typography><Typography variant="h4" sx={{ fontWeight: 800 }}>{summary.assigned}</Typography></CardContent></Card></Grid>
        <Grid item xs={12} sm={6} md={3}><Card sx={{ borderRadius: 3 }}><CardContent><Typography variant="body2" color="text.secondary">Verified</Typography><Typography variant="h4" sx={{ fontWeight: 800 }}>{summary.verified}</Typography></CardContent></Card></Grid>
      </Grid>

      <Card sx={{ borderRadius: 4, mb: 3 }}>
        <CardContent>
          <Stack direction={{ xs: "column", lg: "row" }} spacing={3} alignItems={{ xs: "stretch", lg: "flex-start" }}>
            <Box sx={{ flex: 1 }}>
              <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ mb: 2 }}>
                <TextField
                  fullWidth
                  placeholder="Search by ID, user, waste type, or status"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <Search />
                      </InputAdornment>
                    ),
                  }}
                />
                <TextField
                  select
                  label="Status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  sx={{ minWidth: { xs: "100%", md: 220 } }}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <FilterList />
                      </InputAdornment>
                    ),
                  }}
                >
                  {STATUS_OPTIONS.map((status) => (
                    <MenuItem key={status} value={status}>
                      {status === "all" ? "All statuses" : status}
                    </MenuItem>
                  ))}
                </TextField>
              </Stack>

              <Typography variant="h6" sx={{ fontWeight: 800, mb: 1 }}>Backend Report Records</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Showing {filteredReports.length} of {reports.length} records.
              </Typography>

              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>User</th>
                      <th>Waste Type</th>
                      <th>Location</th>
                      <th>Status</th>
                      <th>Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredReports.map((report) => (
                      <tr key={report.id}>
                        <td>{report.id.slice(0, 8)}...</td>
                        <td>{report.user_id?.slice(0, 8)}...</td>
                        <td>{report.waste_type}</td>
                        <td>{formatLocation(report)}</td>
                        <td>
                          <Chip
                            size="small"
                            icon={getStatusIcon(report.status)}
                            label={report.status}
                            color={getStatusColor(report.status)}
                            variant={report.status === "pending" ? "outlined" : "filled"}
                          />
                        </td>
                        <td>{new Date(report.created_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredReports.length === 0 && <Typography color="text.secondary">No records found.</Typography>}
              </div>
            </Box>

            <Box sx={{ width: { xs: "100%", lg: 340 } }}>
              <Stack spacing={3}>
                <Card variant="outlined" sx={{ borderRadius: 3 }}>
                  <CardContent>
                    <Typography variant="h6" sx={{ fontWeight: 800, mb: 1 }}>Status Mix</Typography>
                    <Box sx={{ width: "100%", height: 240 }}>
                      <ResponsiveContainer>
                        <PieChart>
                          <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={4}>
                            {chartData.map((entry) => (
                              <Cell key={entry.name} fill={PIE_COLORS[entry.name]} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </Box>
                  </CardContent>
                </Card>

                <Card variant="outlined" sx={{ borderRadius: 3 }}>
                  <CardContent>
                    <Typography variant="h6" sx={{ fontWeight: 800, mb: 1.5 }}>Recent Queue</Typography>
                    <Stack spacing={1.25}>
                      {recentReports.length > 0 ? recentReports.map((report) => (
                        <Paper key={report.id} elevation={0} sx={{ p: 1.5, borderRadius: 2, bgcolor: "grey.50" }}>
                          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                            <Box>
                              <Typography variant="subtitle2" fontWeight={700}>{report.waste_type}</Typography>
                              <Typography variant="caption" color="text.secondary">{new Date(report.created_at).toLocaleString()}</Typography>
                            </Box>
                            <Chip size="small" label={report.status} color={getStatusColor(report.status)} />
                          </Stack>
                        </Paper>
                      )) : (
                        <Typography variant="body2" color="text.secondary">No recent records to show.</Typography>
                      )}
                    </Stack>
                  </CardContent>
                </Card>
              </Stack>
            </Box>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
};

export default StateReportsView;
