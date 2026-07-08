// StatePolicyView.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { 
  Box, Card, CardContent, Typography, Button, Grid, 
  TextField, FormControl, InputLabel, Select, MenuItem, 
  Paper, Chip, Divider, Stack, Alert, LinearProgress
} from '@mui/material';
import {
  Upload,
  Analytics,
  Policy,
  TrendingUp,
  Assessment,
  PlayArrow,
  Lightbulb,
  CheckCircle,
  Timeline,
  AutoGraph,
  FactCheck,
  MapOutlined,
} from '@mui/icons-material';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { analyticsApi } from '../api/api';

const StatePolicyView = () => {
  const [policyArea, setPolicyArea] = useState('');
  const [timeframe, setTimeframe] = useState('');
  const [audience, setAudience] = useState('ulb');
  const [analytics, setAnalytics] = useState(null);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPolicyData = async () => {
    setLoading(true);
    setError('');
    try {
      const [overviewResponse, reportsResponse] = await Promise.all([
        analyticsApi.overview(),
        analyticsApi.reports(),
      ]);

      setAnalytics(overviewResponse.data || null);
      setReports(Array.isArray(reportsResponse.data) ? reportsResponse.data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPolicyData();
  }, []);

  const statusStats = useMemo(() => {
    return {
      pending: analytics?.waste_collected_stats?.pending_reports || 0,
      assigned: analytics?.waste_collected_stats?.assigned_reports || 0,
      completed: analytics?.waste_collected_stats?.completed_reports || 0,
      verified: analytics?.waste_collected_stats?.verified_reports || 0,
    };
  }, [analytics]);

  const areaRows = analytics?.area_wise_reports || [];
  const topArea = areaRows[0];
  const activeUsers = analytics?.active_users || 0;
  const totalReports = analytics?.total_reports || 0;
  const completionRate = totalReports > 0 ? Math.round((statusStats.completed / totalReports) * 100) : 0;
  const verificationRate = totalReports > 0 ? Math.round((statusStats.verified / totalReports) * 100) : 0;
  const openBacklog = statusStats.pending + statusStats.assigned;
  const topAreaLoad = topArea?.report_count || 0;
  const topAreaShare = totalReports > 0 ? Math.round((topAreaLoad / totalReports) * 100) : 0;

  const impactData = useMemo(() => {
    const currentBacklog = statusStats.pending + statusStats.assigned;
    return [
      {
        name: 'Current',
        backlog: currentBacklog,
        completion: completionRate,
        verification: verificationRate,
      },
      {
        name: 'Top hotspot',
        backlog: topAreaLoad,
        completion: Math.max(completionRate - 8, 0),
        verification: Math.max(verificationRate - 6, 0),
      },
      {
        name: '30-day target',
        backlog: Math.max(currentBacklog - 2, 0),
        completion: Math.min(completionRate + 8, 100),
        verification: Math.min(verificationRate + 6, 100),
      },
      {
        name: '90-day target',
        backlog: Math.max(currentBacklog - 4, 0),
        completion: Math.min(completionRate + 15, 100),
        verification: Math.min(verificationRate + 12, 100),
      },
    ];
  }, [completionRate, statusStats.assigned, statusStats.pending, statusStats.verified, topArea]);

  const policyPulse = [
    {
      title: 'Active users',
      value: activeUsers,
      note: 'Real citizens contributing to the system',
      icon: <FactCheck />,
    },
    {
      title: 'Open backlog',
      value: openBacklog,
      note: 'Pending and assigned reports combined',
      icon: <AutoGraph />,
    },
    {
      title: 'Hotspot share',
      value: `${topAreaShare}%`,
      note: topArea?.area || 'No hotspot available yet',
      icon: <MapOutlined />,
    },
    {
      title: 'Verified coverage',
      value: `${verificationRate}%`,
      note: 'Reports already validated by the workflow',
      icon: <CheckCircle />,
    },
  ];

  const policyTools = [
    {
      id: 1,
      title: 'Policy Impact Simulator',
      description: 'Simulate the potential impact of new waste management policies before implementation',
      icon: <Analytics fontSize="large" color="primary" />,
      status: 'active',
      action: 'Launch simulator',
    },
    {
      id: 2,
      title: 'Infrastructure Planner',
      description: 'Plan optimal locations for new waste processing facilities based on current data',
      icon: <Policy fontSize="large" color="secondary" />,
      status: 'active',
      action: 'Open planner',
    },
    {
      id: 3,
      title: 'Awareness Campaign Manager',
      description: 'Design and track the effectiveness of public awareness campaigns',
      icon: <Upload fontSize="large" color="action" />,
      status: 'development',
      action: 'Coming soon',
    },
  ];

  const policyStats = useMemo(() => {
    const selectedAreaScore = policyArea
      ? Math.min(100, Math.round(completionRate + verificationRate / 2))
      : completionRate;
    const urgency = timeframe === 'immediate' ? 95 : timeframe === '30days' ? 82 : timeframe === '90days' ? 70 : 60;
    return [
      { label: 'Implementation readiness', value: `${selectedAreaScore}%` },
      { label: 'Urgency score', value: `${urgency}%` },
      { label: 'Open backlog', value: `${statusStats.pending + statusStats.assigned}` },
      { label: 'Live report rows', value: `${reports.length}` },
    ];
  }, [completionRate, timeframe, policyArea, reports.length, statusStats.assigned, statusStats.pending, verificationRate]);

  const workflowSteps = [
    { title: 'Assess', detail: 'Review cluster data, backlog, and compliance gaps.' },
    { title: 'Simulate', detail: 'Test intervention cost, reach, and likely impact.' },
    { title: 'Roll out', detail: 'Publish guidance, schedule follow-up, and monitor adoption.' },
  ];

  const getImpactColor = (impact) => {
    switch(impact) {
      case 'Very High': return 'success';
      case 'High': return 'primary';
      case 'Medium': return 'warning';
      case 'Low': return 'default';
      default: return 'default';
    }
  };

  const getCostColor = (cost) => {
    switch(cost) {
      case 'Low': return 'success';
      case 'Medium': return 'warning';
      case 'High': return 'error';
      default: return 'default';
    }
  };

  const scenarioHeadline = policyArea
    ? `Prepared to publish ${policyArea.replace(/^[a-z]/, (char) => char.toUpperCase())} guidance for ${audience === 'ulb' ? 'ULBs' : audience}`
    : 'Choose a policy area to generate a tailored action plan.';

  const recommendationRows = useMemo(() => {
    const topAreaLabel = topArea?.area || 'overall state';
    return [
      {
        id: 1,
        area: 'Source Segregation Push',
        impact: completionRate >= 60 ? 'High' : 'Very High',
        cost: 'Medium',
        timeframe: '30 days',
        note: `Focus on ${topAreaLabel} where the highest concentration of reports is recorded.`,
      },
      {
        id: 2,
        area: 'Recycling and Recovery',
        impact: verificationRate >= 50 ? 'High' : 'Very High',
        cost: 'Medium',
        timeframe: '90 days',
        note: `Use live backlog data from ${statusStats.pending + statusStats.assigned} open cases to target recovery workflows.`,
      },
      {
        id: 3,
        area: 'Public Awareness',
        impact: activeUsers > 0 ? 'High' : 'Medium',
        cost: 'Low',
        timeframe: '3 months',
        note: `Active participation from ${activeUsers} users supports broad communication rollout.`,
      },
      {
        id: 4,
        area: 'Hotspot Intervention',
        impact: topArea?.report_count ? 'Very High' : 'Medium',
        cost: 'High',
        timeframe: '6 months',
        note: topArea?.area
          ? `Prioritize ${topArea.area} as the current highest-load cluster.`
          : 'No hotspot data available yet.',
      },
    ];
  }, [activeUsers, completionRate, statusStats.assigned, statusStats.pending, topArea, verificationRate]);

  if (loading) return <Box p={3}>Loading policy tools...</Box>;

  return (
    <Box>
      <Box
        sx={{
          p: { xs: 2.5, md: 3 },
          mb: 3,
          borderRadius: 4,
          color: 'common.white',
          background: 'linear-gradient(135deg, #12215a 0%, #243b91 45%, #3f51b5 100%)',
          boxShadow: '0 18px 40px rgba(26, 35, 126, 0.18)',
        }}
      >
        <Stack direction={{ xs: 'column', lg: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', lg: 'center' }} spacing={2}>
          <Stack direction="row" spacing={1} flexWrap="wrap" justifyContent={{ xs: 'flex-start', lg: 'flex-end' }}>
            <Chip label={`${totalReports} live reports`} sx={{ bgcolor: 'rgba(255,255,255,0.16)', color: 'common.white' }} />
            <Chip label={`${openBacklog} open backlog`} sx={{ bgcolor: 'rgba(255,255,255,0.16)', color: 'common.white' }} />
            <Button variant="contained" startIcon={<PlayArrow />} sx={{ bgcolor: '#ffffff', color: '#12215a', fontWeight: 800, '&:hover': { bgcolor: '#e8ecff' } }}>
              Run scenario
            </Button>
          </Stack>
        </Stack>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}

      <Grid container spacing={2} sx={{ mb: 3 }}>
        {policyPulse.map((item) => (
          <Grid item xs={12} sm={6} md={3} key={item.label}>
            <Card sx={{ borderRadius: 3, height: '100%', border: '1px solid rgba(15,23,42,0.06)', boxShadow: '0 10px 30px rgba(15,23,42,0.05)' }}>
              <CardContent>
                <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="space-between">
                  <Box>
                    <Typography variant="body2" color="text.secondary">{item.title}</Typography>
                    <Typography variant="h5" sx={{ mt: 0.5, fontWeight: 900 }}>{item.value}</Typography>
                  </Box>
                  <Box sx={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 42, height: 42, borderRadius: 2, bgcolor: 'rgba(26,35,126,0.08)', color: 'primary.main' }}>
                    {item.icon}
                  </Box>
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                  {item.note}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Alert severity={policyArea ? 'success' : 'info'} sx={{ mb: 3 }} icon={policyArea ? <CheckCircle /> : <Lightbulb />}>
        {scenarioHeadline}
      </Alert>

      {/* Policy Impact Visualization */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} lg={8}>
          <Card sx={{ p: 3, borderRadius: 4, height: '100%', border: '1px solid rgba(15,23,42,0.06)' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2} sx={{ mb: 2 }}>
              <Box>
                <Chip label="Scenario lab" size="small" sx={{ mb: 1.2 }} />
                <Typography variant="h5" sx={{ fontWeight: 900 }}>
                  Policy Impact Comparison
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  Compare backlog, completion, and verification signals before publishing a statewide directive.
                </Typography>
              </Box>
              <Chip label={`Top hotspot: ${topArea?.area || 'N/A'}`} variant="outlined" />
            </Stack>
            <Box sx={{ width: '100%', height: 320 }}>
              <ResponsiveContainer>
                <BarChart data={impactData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="backlog" fill="#1a237e" name="Backlog" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="completion" fill="#4caf50" name="Completion %" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="verification" fill="#ff9800" name="Verification %" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </Card>
        </Grid>

        <Grid item xs={12} lg={4}>
          <Card sx={{ p: 3, borderRadius: 4, height: '100%', border: '1px solid rgba(15,23,42,0.06)' }}>
            <Typography variant="h6" sx={{ fontWeight: 900, mb: 2 }}>
              Live Policy Snapshot
            </Typography>
            <Stack spacing={2.25}>
              <Box>
                <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.6 }}>
                  <Typography variant="body2">Completion</Typography>
                  <Typography variant="body2" fontWeight={700}>{completionRate}%</Typography>
                </Stack>
                <LinearProgress variant="determinate" value={completionRate} sx={{ height: 8, borderRadius: 999 }} />
              </Box>
              <Box>
                <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.6 }}>
                  <Typography variant="body2">Verification</Typography>
                  <Typography variant="body2" fontWeight={700}>{verificationRate}%</Typography>
                </Stack>
                <LinearProgress variant="determinate" value={verificationRate} color="success" sx={{ height: 8, borderRadius: 999 }} />
              </Box>
              <Divider />
              <Stack spacing={1.5}>
                <Box>
                  <Typography variant="body2" color="text.secondary">Highest activity zone</Typography>
                  <Typography variant="subtitle1" fontWeight={800}>{topArea?.area || 'No hotspot detected'}</Typography>
                </Box>
                <Box>
                  <Typography variant="body2" color="text.secondary">Hotspot share</Typography>
                  <Typography variant="subtitle1" fontWeight={800}>{topAreaShare}% of live reports</Typography>
                </Box>
                <Box>
                  <Typography variant="body2" color="text.secondary">Audience focus</Typography>
                  <Typography variant="subtitle1" fontWeight={800}>{audience === 'ulb' ? 'ULB operators' : audience === 'state' ? 'State analysts' : 'Field teams'}</Typography>
                </Box>
              </Stack>
            </Stack>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid item xs={12} md={8}>
          <Grid container spacing={3}>
            {policyTools.map((tool) => (
              <Grid item xs={12} md={6} key={tool.id}>
                <Card sx={{ height: '100%', p: 2.5, position: 'relative', borderRadius: 4, border: '1px solid rgba(15,23,42,0.06)', boxShadow: '0 10px 30px rgba(15,23,42,0.05)' }}>
                  {tool.status === 'development' && (
                    <Chip
                      label="In Development"
                      color="warning"
                      size="small"
                      sx={{ position: 'absolute', top: 14, right: 14 }}
                    />
                  )}
                  <Box sx={{ textAlign: 'center', mb: 2 }}>
                    {tool.icon}
                  </Box>
                  <Typography variant="h6" gutterBottom align="center" sx={{ fontWeight: 800 }}>
                    {tool.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" align="center">
                    {tool.description}
                  </Typography>
                  <Box sx={{ textAlign: 'center', mt: 2.5 }}>
                    <Button
                      variant={tool.status === 'active' ? 'contained' : 'outlined'}
                      disabled={tool.status !== 'active'}
                      startIcon={tool.status === 'active' ? <PlayArrow /> : null}
                    >
                      {tool.action}
                    </Button>
                  </Box>
                </Card>
              </Grid>
            ))}
          </Grid>

          <Card sx={{ p: 3, mt: 3, borderRadius: 4, border: '1px solid rgba(15,23,42,0.06)' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2} sx={{ mb: 2 }}>
              <Box>
                <Chip label="Recommended focus areas" size="small" sx={{ mb: 1.2 }} />
                <Typography variant="h5" sx={{ fontWeight: 900 }}>
                  Policy Recommendations
                </Typography>
              </Box>
              <Chip label={`${recommendationRows.length} live recommendations`} variant="outlined" />
            </Stack>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              {recommendationRows.map((rec) => (
                <Grid item xs={12} key={rec.id}>
                  <Paper sx={{ p: 2, borderRadius: 3, border: '1px solid rgba(15,23,42,0.06)', bgcolor: 'rgba(248,250,252,0.8)' }} elevation={0}>
                    <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', md: 'center' }} spacing={1.5}>
                      <Box>
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>{rec.area}</Typography>
                        <Typography variant="body2" color="text.secondary">{rec.note}</Typography>
                      </Box>
                      <Stack direction="row" spacing={1} flexWrap="wrap">
                        <Chip label={`Impact: ${rec.impact}`} color={getImpactColor(rec.impact)} size="small" />
                        <Chip label={`Cost: ${rec.cost}`} color={getCostColor(rec.cost)} size="small" />
                        <Chip label={`Time: ${rec.timeframe}`} variant="outlined" size="small" />
                      </Stack>
                    </Stack>
                  </Paper>
                </Grid>
              ))}
            </Grid>
          </Card>
        </Grid>

        {/* Push New Guidelines */}
        <Grid item xs={12} md={4}>
          <Card sx={{ p: 3, borderRadius: 4, mb: 3, border: '1px solid rgba(15,23,42,0.06)', boxShadow: '0 10px 30px rgba(15,23,42,0.05)' }}>
            <Typography variant="h5" gutterBottom sx={{ fontWeight: 900 }}>
              Push New Guidelines
            </Typography>
            <Typography variant="body2" color="text.secondary" paragraph>
              Distribute updated waste management guidance and training materials to the selected audience.
            </Typography>

            <Grid container spacing={2}>
              <Grid item xs={12}>
                <FormControl fullWidth>
                  <InputLabel>Policy Area</InputLabel>
                  <Select
                    value={policyArea}
                    label="Policy Area"
                    onChange={(e) => setPolicyArea(e.target.value)}
                  >
                    <MenuItem value="segregation">Source Segregation</MenuItem>
                    <MenuItem value="recycling">Recycling Guidelines</MenuItem>
                    <MenuItem value="hazardous">Hazardous Waste Handling</MenuItem>
                    <MenuItem value="composting">Home Composting</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12}>
                <FormControl fullWidth>
                  <InputLabel>Implementation Timeframe</InputLabel>
                  <Select
                    value={timeframe}
                    label="Implementation Timeframe"
                    onChange={(e) => setTimeframe(e.target.value)}
                  >
                    <MenuItem value="immediate">Immediate</MenuItem>
                    <MenuItem value="30days">30 Days</MenuItem>
                    <MenuItem value="90days">90 Days</MenuItem>
                    <MenuItem value="custom">Custom</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12}>
                <FormControl fullWidth>
                  <InputLabel>Audience</InputLabel>
                  <Select
                    value={audience}
                    label="Audience"
                    onChange={(e) => setAudience(e.target.value)}
                  >
                    <MenuItem value="ulb">ULB Operators</MenuItem>
                    <MenuItem value="state">State Analysts</MenuItem>
                    <MenuItem value="field">Field Teams</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Additional Instructions"
                  multiline
                  rows={4}
                  placeholder="Add specific instructions or context for this policy update..."
                />
              </Grid>
              <Grid item xs={12}>
                <Button variant="contained" startIcon={<Upload />} fullWidth>
                  Upload Documents & Distribute
                </Button>
              </Grid>
            </Grid>
          </Card>

          <Card sx={{ p: 3, borderRadius: 4, border: '1px solid rgba(15,23,42,0.06)', boxShadow: '0 10px 30px rgba(15,23,42,0.05)' }}>
            <Typography variant="h6" gutterBottom sx={{ fontWeight: 900 }}>
              Rollout Path
            </Typography>
            <Stack spacing={1.5}>
              {workflowSteps.map((step, index) => (
                <Paper key={step.title} elevation={0} sx={{ p: 1.5, borderRadius: 3, bgcolor: index === 0 ? 'rgba(26,35,126,0.05)' : 'grey.50', border: '1px solid rgba(15,23,42,0.06)' }}>
                  <Stack direction="row" spacing={1.5} alignItems="flex-start">
                    <Timeline color="primary" />
                    <Box>
                      <Typography variant="subtitle2" fontWeight={700}>{step.title}</Typography>
                      <Typography variant="body2" color="text.secondary">{step.detail}</Typography>
                    </Box>
                  </Stack>
                </Paper>
              ))}
            </Stack>
            <Divider sx={{ my: 2 }} />
            <Typography variant="body2" color="text.secondary">
              Use the policy selector to tailor guidelines, then push documents to the relevant operational team.
            </Typography>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default StatePolicyView;