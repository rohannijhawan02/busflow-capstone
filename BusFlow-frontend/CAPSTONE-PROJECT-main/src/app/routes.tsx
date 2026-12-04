import { createBrowserRouter } from "react-router";
import Home from "./pages/Home";
import DriverDashboard from "./pages/DriverDashboard";
import PassengerDashboard from "./pages/PassengerDashboard";
import PassengerTracking from "./pages/PassengerTracking";
import AuthorityDashboard from "./pages/AuthorityDashboard";
import DigilockerCallback from "./pages/DigilockerCallback";
import EkycCallback from "./pages/EkycCallback";
import ProtectedRoute from "./components/ProtectedRoute";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Home,
  },
  {
    path: "/auth/digilocker/callback",
    Component: DigilockerCallback,
  },
  {
    path: "/auth/ekyc/callback",
    Component: EkycCallback,
  },
  {
    path: "/driver",
    element: (
      <ProtectedRoute allowedRole="driver">
        <DriverDashboard />
      </ProtectedRoute>
    ),
  },
  {
    path: "/passenger",
    element: (
      <ProtectedRoute allowedRole="passenger">
        <PassengerDashboard />
      </ProtectedRoute>
    ),
  },
  {
    path: "/passenger/track/:busId",
    element: (
      <ProtectedRoute allowedRole="passenger">
        <PassengerTracking />
      </ProtectedRoute>
    ),
  },
  {
    path: "/authority",
    element: (
      <ProtectedRoute allowedRole="authority">
        <AuthorityDashboard />
      </ProtectedRoute>
    ),
  },
]);
