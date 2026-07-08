import React from "react";
import { getUser } from "../../../services/authStorage";

const UserInfo = ({ handleLogout }) => {
  const user = getUser();

  const getInitials = () => {
    if (user && user.name) {
      return user.name
        .split(" ")
        .map((name) => name[0])
        .join("")
        .toUpperCase()
        .substring(0, 2);
    }
    if (user && user.email) {
      return user.email[0].toUpperCase();
    }
    return "US";
  };

  const getDisplayName = () => {
    if (user && user.name) {
      return user.name;
    }
    if (user && user.email) {
      return user.email;
    }
    return "User";
  };

  const getUserRole = () => {
    return user?.role || "unknown";
  }

  return (
    <div className="user-section">
      <div className="user-info">
        <div className="user-avatar">{getInitials()}</div>
        <div className="user-details">
          <div className="user-name">{getDisplayName()}</div>
          <div className="user-role">{getUserRole()}</div>
        </div>
      </div>
      <div className="user-actions">
        <button className="btn btn-outline-light">Profile</button>
        <button className="btn btn-outline-light" onClick={handleLogout}>Logout</button>
      </div>
    </div>
  );
};

export default UserInfo;