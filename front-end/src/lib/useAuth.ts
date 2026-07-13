"use client";

import { useCallback, useEffect, useState } from "react";

export interface AuthUser {
  id: number;
  email: string;
}

function fetchCurrentUser(): Promise<AuthUser | null> {
  return fetch("/api/auth/me")
    .then((response) => response.json())
    .then((data) => data.user ?? null)
    .catch(() => null);
}

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(() => {
    setLoading(true);
    return fetchCurrentUser().then((currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
  }, []);

  // Runs once on mount; loading already starts true, and the fetch itself
  // (not a setState call) is the first thing this effect does.
  useEffect(() => {
    let cancelled = false;
    fetchCurrentUser().then((currentUser) => {
      if (cancelled) return;
      setUser(currentUser);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return { user, loading, refresh };
}
