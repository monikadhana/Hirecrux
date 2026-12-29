import { Navigate, Outlet } from "react-router-dom";

interface ProtectedRouteProps {
    allowedRoles?: string[];
}

export default function ProtectedRoute({
                                           allowedRoles,
                                       }: ProtectedRouteProps) {
    const token = localStorage.getItem("hirecrux_token");
    const user = JSON.parse(localStorage.getItem("hirecrux_user") || "{}");

    if (!token) {
        return <Navigate to="/login" replace />;
    }

    const role = String(user.role || "")
        .replace(/^ROLE_/, "")
        .toUpperCase();

    if (allowedRoles && !allowedRoles.includes(role)) {
        return <Navigate to="/dashboard" replace />;
    }

    return <Outlet />;
}