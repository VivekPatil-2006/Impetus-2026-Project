import React, { useState } from "react";
import {
  TextField,
  Button,
  Container,
  Paper,
  Typography,
  Box,
  Tabs,
  Tab,
  MenuItem,
  Alert,
} from "@mui/material";
import { useNavigate } from "react-router-dom";
import { authApi } from "../api/api";
import { setAuth } from "../services/authStorage";

const Login = () => {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [portal, setPortal] = useState("ulb_operator");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const redirectByPortal = () => {
    if (portal === "state_analyst") {
      navigate("/state-analysis-dashboard");
      return;
    }

    navigate("/");
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await authApi.login({ email, password });

      const allowedRoles = ["ulb_operator", "state_analyst", "admin"];
      if (!allowedRoles.includes(response.data.user.role)) {
        setError("This website currently supports only ULB Operator and State Analyst access.");
        return;
      }

      if (portal === "state_analyst" && response.data.user.role !== "state_analyst") {
        setError("This account is not registered as State Analyst.");
        return;
      }

      if (portal === "ulb_operator" && !["ulb_operator", "admin"].includes(response.data.user.role)) {
        setError("This account is not registered as ULB Operator.");
        return;
      }

      setAuth(response.data);
      redirectByPortal();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await authApi.register({
        name,
        email,
        phone,
        password,
        role: portal,
      });

      setAuth(response.data);
      redirectByPortal();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container component="main" maxWidth="sm">
      <Box
        sx={{
          marginTop: 6,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <Paper elevation={3} sx={{ p: 4, width: "100%" }}>
          <Typography component="h1" variant="h5" sx={{ mb: 2, textAlign: "center" }}>
            EcoVation Access Portal
          </Typography>

          <Typography variant="body2" color="text.secondary" sx={{ mb: 2, textAlign: "center" }}>
            Access is limited to ULB Operator and State Analyst.
          </Typography>

          <Tabs value={mode} onChange={(_, value) => setMode(value)} centered sx={{ mb: 2 }}>
            <Tab label="Login" value="login" />
            <Tab label="Register" value="register" />
          </Tabs>

          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

          <Box component="form" onSubmit={mode === "login" ? handleLogin : handleRegister} sx={{ mt: 1 }}>
            <TextField
              select
              margin="normal"
              required
              fullWidth
              label="Portal"
              value={portal}
              onChange={(e) => setPortal(e.target.value)}
            >
              <MenuItem value="ulb_operator">ULB Operator</MenuItem>
              <MenuItem value="state_analyst">State Analyst</MenuItem>
            </TextField>
            {mode === "register" && (
              <>
                <TextField
                  margin="normal"
                  required
                  fullWidth
                  label="Full Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <TextField
                  margin="normal"
                  required
                  fullWidth
                  label="Phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </>
            )}
            <TextField
              margin="normal"
              required
              fullWidth
              label="Email Address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <TextField
              margin="normal"
              required
              fullWidth
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button type="submit" fullWidth variant="contained" sx={{ mt: 3 }} disabled={loading}>
              {loading ? "Processing..." : mode === "login" ? "Sign In" : "Create Account"}
            </Button>
          </Box>
        </Paper>
      </Box>
    </Container>
  );
};

export default Login;
