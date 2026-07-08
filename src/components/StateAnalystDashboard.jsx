// StateAnalystDashboard.jsx
import React, { useState } from "react";
import { Box, Container } from "@mui/material";
import { Routes, Route, useLocation } from "react-router-dom";
import StateAnalystNavbar from "./StateAnalystNavbar";
import StateAnalystView from "./StateAnalystView";
import StateReportsView from "./StateReportsView";
import StatePolicyView from "./StatePolicyView";

export default function StateAnalystDashboard() {
  const [activeItem, setActiveItem] = useState("dashboard");
  const location = useLocation();

  // Update active item based on current path
  React.useEffect(() => {
    const path = location.pathname;
    if (path.includes("/state-analysis-dashboard/reports")) {
      setActiveItem("state-analysis-reports");
    } else if (path.includes("/state-analysis-dashboard/policy")) {
      setActiveItem("state-analysis-policy");
    } else {
      setActiveItem("dashboard");
    }
  }, [location]);

  const handleNavClick = (itemName) => setActiveItem(itemName);

  const tabMeta = {
    "state-analysis-reports": {
      label: "Reports",
      description: "Inspect case volume, queues, and exportable records.",
      chip: "Report intelligence",
    },
    "state-analysis-policy": {
      label: "Policy Tools",
      description: "Simulate interventions and draft rollout guidance.",
      chip: "Planning workspace",
    },
  };

  const activeTab = tabMeta[activeItem] || tabMeta.dashboard;

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        minHeight: "100vh",
        background: "linear-gradient(180deg, #f3f7ff 0%, #f8fafc 24%, #eef4ff 100%)",
      }}
    >
      <StateAnalystNavbar activeItem={activeItem} setActiveItem={handleNavClick} />

      <Box component="main" sx={{ flexGrow: 1, pt: 12, pb: 4 }}>
        <Container maxWidth="xl">
          <Routes>
            <Route index element={<StateAnalystView />} />
            <Route path="reports" element={<StateReportsView />} />
            <Route path="policy" element={<StatePolicyView />} />
          </Routes>
        </Container>
      </Box>
    </Box>
  );
}