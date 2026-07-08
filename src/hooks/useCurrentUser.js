import { useEffect, useState } from "react";
import { authApi } from "../api/api";
import { clearAuth, getUser, setAuth } from "../services/authStorage";

const useCurrentUser = () => {
  const [user, setUser] = useState(getUser());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refreshUser = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await authApi.me();
      const nextUser = response.data;
      setUser(nextUser);
      const token = localStorage.getItem("ecovation_token");
      if (token) {
        setAuth({ token, user: nextUser });
      }
    } catch (err) {
      setError(err.message);
      clearAuth();
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (localStorage.getItem("ecovation_token")) {
      refreshUser();
    }
  }, []);

  return { user, loading, error, refreshUser };
};

export default useCurrentUser;
