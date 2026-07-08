// StateAnalystNavbar.jsx
import React from "react";
import { AppBar, Toolbar, Typography, Button, Box, Chip, Stack } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { clearAuth } from "../services/authStorage";
import { Analytics, Assessment, Policy } from "@mui/icons-material";

const StateAnalystNavbar = ({ activeItem, setActiveItem }) => {
  const navigate = useNavigate();

  const handleLogout = async () => {
    clearAuth();
    navigate("/login");
  };

  const handleNavigation = (path, itemName) => {
    setActiveItem(itemName);
    navigate(path);
  };

  return (
    <AppBar
      position="fixed"
      elevation={0}
      sx={{
        zIndex: (theme) => theme.zIndex.drawer + 1,
        background: "linear-gradient(135deg, #3583a2 0%, #243b91 45%, #3f51b5 100%)",
        borderBottom: "1px solid rgba(255,255,255,0.12)",
        backdropFilter: "blur(12px)",
      }}
    >
      <Toolbar sx={{ gap: 2, flexWrap: "wrap" }}>
        <Box display="flex" alignItems="center" sx={{ flexGrow: 1, minWidth: 260 }}>
          <Analytics sx={{ mr: 1.25 }} />
          <Stack spacing={0.2}>
            <Typography variant="h6" component="div" sx={{ fontWeight: 800, lineHeight: 1.1 }}>
              State Waste Management Analytics
            </Typography>
            <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.76)" }}>
              Monitor reports, policy tools, and compliance signals in one console.
            </Typography>
          </Stack>
          <Chip
            label="Analyst Dashboard"
            size="small"
            variant="outlined"
            sx={{ ml: 2, borderColor: "rgba(255,255,255,0.35)", color: "common.white" }}
          />
        </Box>

        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <Button 
            color="inherit"
            onClick={() => handleNavigation("/state-analysis-dashboard", "dashboard")}
            startIcon={<Assessment />}
            sx={{ 
              fontWeight: activeItem === "dashboard" ? 800 : 500,
              backgroundColor: activeItem === "dashboard" ? "rgba(255, 255, 255, 0.18)" : "transparent",
              borderRadius: 999,
              px: 2,
            }}
          >
            Dashboard
          </Button>
          <Button 
            color="inherit"
            onClick={() => handleNavigation("/state-analysis-dashboard/reports", "state-analysis-reports")}
            startIcon={<Analytics />}
            sx={{ 
              fontWeight: activeItem === "state-analysis-reports" ? 800 : 500,
              backgroundColor: activeItem === "state-analysis-reports" ? "rgba(255, 255, 255, 0.18)" : "transparent",
              borderRadius: 999,
              px: 2,
            }}
          >
            Reports
          </Button>
          <Button 
            color="inherit"
            onClick={() => handleNavigation("/state-analysis-dashboard/policy", "state-analysis-policy")}
            startIcon={<Policy />}
            sx={{ 
              fontWeight: activeItem === "state-analysis-policy" ? 800 : 500,
              backgroundColor: activeItem === "state-analysis-policy" ? "rgba(255, 255, 255, 0.18)" : "transparent",
              borderRadius: 999,
              px: 2,
            }}
          >
            Policy Tools
          </Button>
          <Button 
            color="inherit" 
            onClick={handleLogout}
            sx={{ borderRadius: 999, px: 2 }}
          >
            Logout
          </Button>
        </Box>
      </Toolbar>
    </AppBar>
  );
};

export default StateAnalystNavbar;