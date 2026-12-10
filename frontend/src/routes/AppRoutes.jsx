import React, { Suspense, lazy } from "react";
import { Route, BrowserRouter, Routes } from "react-router-dom";
import Home from "../pages/Home";
import Register from "../pages/Register";
import Login from "../pages/Login";
import UserAuth from "../auth/UserAuth";
const Project = lazy(() => import("../pages/Project"));

function AppRoutes() {
  const projectRouteElement = (
    <Suspense
      fallback={
        <div
          className="flex min-h-screen items-center justify-center bg-background text-sm text-muted"
          role="status"
          aria-live="polite"
          aria-busy="true"
        >
          Loading project…
        </div>
      }
    >
      <UserAuth>
        <Project />
      </UserAuth>
    </Suspense>
  );

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<UserAuth><Home /></UserAuth>} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/project" element={projectRouteElement} />
        <Route path="/project/:projectId" element={projectRouteElement} />
      </Routes>
    </BrowserRouter>
  )
}

export default AppRoutes