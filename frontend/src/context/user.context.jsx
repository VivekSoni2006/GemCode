import { useCallback, useEffect, useRef, useState } from "react";
import axios from "../config/axios";
import { UserContext } from "./user-context";

export const UserProvider = ({ children }) => {
  const [user, setUserState] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const authRequestId = useRef(0);

  const setUser = useCallback((nextUser) => {
    authRequestId.current += 1;
    setUserState((currentUser) =>
      typeof nextUser === "function" ? nextUser(currentUser) : nextUser,
    );
    setAuthError("");
    setIsAuthLoading(false);
  }, []);

  const refreshUser = useCallback(async () => {
    const requestId = ++authRequestId.current;
    const token = localStorage.getItem("token");

    setIsAuthLoading(true);
    setAuthError("");

    if (!token) {
      setUserState(null);
      setIsAuthLoading(false);
      return null;
    }

    try {
      const response = await axios.get("/users/profile");
      if (requestId !== authRequestId.current) return null;

      setUserState(response.data.user);
      return response.data.user;
    } catch (error) {
      if (requestId !== authRequestId.current) return null;

      if (error.response?.status === 401) {
        localStorage.removeItem("token");
        setUserState(null);
        return null;
      }

      console.error("Unable to verify the current user session.", error);
      setUserState(null);
      setAuthError(
        "We couldn't verify your session. Check your connection and try again.",
      );
      return null;
    } finally {
      if (requestId === authRequestId.current) {
        setIsAuthLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  return (
    <UserContext.Provider
      value={{ user, setUser, isAuthLoading, authError, refreshUser }}
    >
      {children}
    </UserContext.Provider>
  );
};
