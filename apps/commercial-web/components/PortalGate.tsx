"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, ApiError } from "@/lib/api";

export interface PortalIdentity {
  user: {
    id: string;
    email: string;
    displayName: string;
    isPlatformAdmin: boolean;
  };
  organization: { id: string; name: string; slug: string };
  role: string;
}

export function usePortalIdentity() {
  const router = useRouter();
  const [identity, setIdentity] = useState<PortalIdentity | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<PortalIdentity>("/auth/me")
      .then(setIdentity)
      .catch((error) => {
        if (error instanceof ApiError && error.status === 401) {
          router.replace("/portal/login");
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  return { identity, loading };
}

export function PortalLoading() {
  return <div className="card">Loading customer portal…</div>;
}
