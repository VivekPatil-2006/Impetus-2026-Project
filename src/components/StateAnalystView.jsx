import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Alert,
  Button,
  Stack,
  Chip,
  Divider,
  LinearProgress,
  Paper,
} from "@mui/material";
import {
  Refresh,
  Group,
  ReportProblem,
  Insights,
  Place,
  TaskAlt,
  TrendingUp,
  Shield,
} from "@mui/icons-material";
import {
  BarChart,
  Bar,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { analyticsApi } from "../api/api";

const StateAnalystView = () => {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const areaWiseReports = analytics?.area_wise_reports || [];

  const chartData = useMemo(
    () =>
      areaWiseReports.map((row) => ({
        name: row.area,
        reports: row.report_count,
      })),
    [areaWiseReports],
  );

  const topArea = areaWiseReports[0];
  const priorityAreas = areaWiseReports.slice(0, 4);
  const activeUsers = analytics?.active_users || 0;
  const totalReports = analytics?.total_reports || 0;
  const completedReports = analytics?.waste_collected_stats?.completed_reports || 0;
  const verifiedReports = analytics?.waste_collected_stats?.verified_reports || 0;
  const completionRate = totalReports > 0 ? Math.round((completedReports / totalReports) * 100) : 0;
  const verificationRate = totalReports > 0 ? Math.round((verifiedReports / totalReports) * 100) : 0;
  const totalAreaReports = chartData.reduce((sum, item) => sum + (Number(item.reports) || 0), 0);

  const activeLoad = totalReports - completedReports;
  const topAreaLoad = topArea?.report_count || 0;
  const topAreaShare = totalAreaReports > 0 ? Math.round((topAreaLoad / totalAreaReports) * 100) : 0;

  const operationalSignals = [
    {
      label: "Active citizens",
      value: activeUsers,
      helper: "Users contributing to waste monitoring",
      icon: <Group />,
    },
    {
      label: "Open reports",
      value: totalReports - completedReports,
      helper: "Cases still moving through the workflow",
      icon: <ReportProblem />,
    },
    {
      label: "Completion rate",
      value: `${completionRate}%`,
      helper: "Share of reports already completed",
      icon: <TaskAlt />,
    },
    {
      label: "Verification rate",
      value: `${verificationRate}%`,
      helper: "Reports fully verified by the workflow",
      icon: <Shield />,
    },
  ];

  const loadAnalytics = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await analyticsApi.overview();
      setAnalytics(response.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  if (loading) return <Box p={3}>Loading analytics dashboard...</Box>;

  return (
    <Box>
      <Box
        sx={{
          p: { xs: 2.5, md: 3 },
          mb: 3,
          borderRadius: 4,
          color: "common.white",
          background: "linear-gradient(135deg, #12215a 0%, #243b91 45%, #3f51b5 100%)",
          boxShadow: "0 18px 40px rgba(26, 35, 126, 0.18)",
        }}
      >
        <Stack direction={{ xs: "column", lg: "row" }} justifyContent="space-between" alignItems={{ xs: "flex-start", lg: "center" }} spacing={2}>

          <Stack direction="row" spacing={1} flexWrap="wrap" justifyContent={{ xs: "flex-start", lg: "flex-end" }}>
            <Chip label={`${totalReports} total reports`} sx={{ bgcolor: "rgba(255,255,255,0.16)", color: "common.white" }} />
            <Chip label={`${activeLoad} open cases`} sx={{ bgcolor: "rgba(255,255,255,0.16)", color: "common.white" }} />
            <Button variant="contained" onClick={loadAnalytics} startIcon={<Refresh />} sx={{ bgcolor: "#ffffff", color: "#12215a", fontWeight: 800, '&:hover': { bgcolor: '#e8ecff' } }}>
              Refresh
            </Button>
          </Stack>
        </Stack>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}

      <Grid container spacing={3} sx={{ mb: 3 }}>
        {operationalSignals.map((item) => (
          <Grid item xs={12} sm={6} md={4} key={item.label}>
            <Card
              sx={{
                height: "100%",
                borderRadius: 3,
                border: "1px solid rgba(15,23,42,0.06)",
                boxShadow: "0 10px 30px rgba(15,23,42,0.05)",
              }}
            >
              <CardContent>
                <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="space-between">
                  <Box>
                    <Typography variant="body2" color="text.secondary">
                      {item.label}
                    </Typography>
                    <Typography variant="h4" sx={{ mt: 0.5, fontWeight: 900 }}>
                      {item.value}
                    </Typography>
                  </Box>
                  <Box
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 44,
                      height: 44,
                      borderRadius: 2,
                      bgcolor: "rgba(26,35,126,0.08)",
                      color: "primary.main",
                    }}
                  >
                    {item.icon}
                  </Box>
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                  {item.helper}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={3}>
        <Grid item xs={12} lg={8}>
          <Card sx={{ borderRadius: 4, height: "100%", border: "1px solid rgba(15,23,42,0.06)" }}>
            <CardContent>
              <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "flex-start", sm: "center" }} spacing={2} sx={{ mb: 2 }}>
                <Box>
                  <Chip label="Operational distribution" size="small" sx={{ mb: 1.2 }} />
                  <Typography variant="h6" sx={{ fontWeight: 900 }}>Area-wise Reports</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Distribution of report density across monitored clusters based on real backend data.
                  </Typography>
                </Box>
                <Stack direction="row" spacing={1} flexWrap="wrap">
                  <Chip icon={<Insights />} label={`${priorityAreas.length} priority zones`} variant="outlined" />
                  <Chip label={`Top area share: ${topAreaShare}%`} color="primary" variant="outlined" />
                </Stack>
              </Stack>
              <Box sx={{ width: "100%", height: 320 }}>
                <ResponsiveContainer>
                  <BarChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="reports" fill="#1a237e" radius={[8, 8, 0, 0]} name="Reports" />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} lg={4}>
          <Stack spacing={3}>
            <Card sx={{ borderRadius: 4 }}>
              <CardContent>
                <Typography variant="h6" sx={{ fontWeight: 800, mb: 1.5 }}>Operational Signals</Typography>
                <Stack spacing={2}>
                  <Box>
                    <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                      <Typography variant="body2">Completion rate</Typography>
                      <Typography variant="body2" fontWeight={700}>{completionRate}%</Typography>
                    </Stack>
                    <LinearProgress variant="determinate" value={completionRate} sx={{ height: 8, borderRadius: 999 }} />
                  </Box>
                  <Box>
                    <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                      <Typography variant="body2">Verification rate</Typography>
                      <Typography variant="body2" fontWeight={700}>{verificationRate}%</Typography>
                    </Stack>
                    <LinearProgress variant="determinate" value={verificationRate} color="success" sx={{ height: 8, borderRadius: 999 }} />
                  </Box>
                  <Divider />
                  <Stack spacing={1.5}>
                    <Box>
                      <Typography variant="body2" color="text.secondary">Highest activity zone</Typography>
                      <Typography variant="subtitle1" fontWeight={700}>
                        {topArea?.area || "No hotspot detected"}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="body2" color="text.secondary">Area reports tracked</Typography>
                      <Typography variant="subtitle1" fontWeight={700}>
                        {totalAreaReports}
                      </Typography>
                    </Box>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>

            <Card sx={{ borderRadius: 4 }}>
              <CardContent>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                  <Place color="primary" />
                  <Typography variant="h6" sx={{ fontWeight: 800 }}>Priority Areas</Typography>
                </Stack>
                <Stack spacing={1.25}>
                  {priorityAreas.length > 0 ? priorityAreas.map((row, index) => (
                    <Paper
                      key={row.area}
                      elevation={0}
                      sx={{ p: 1.5, borderRadius: 3, bgcolor: index === 0 ? "rgba(26,35,126,0.05)" : "grey.50", border: "1px solid rgba(15,23,42,0.06)" }}
                    >
                      <Stack direction="row" justifyContent="space-between" spacing={1} alignItems="center">
                        <Box>
                          <Typography variant="subtitle2" fontWeight={700}>{row.area}</Typography>
                          <Typography variant="body2" color="text.secondary">{row.report_count} reports</Typography>
                        </Box>
                        <Chip size="small" label={`#${index + 1}`} />
                      </Stack>
                    </Paper>
                  )) : (
                    <Typography color="text.secondary">No area-wise report data available.</Typography>
                  )}
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </Grid>
      </Grid>
    </Box>
  );
};

export default StateAnalystView;
