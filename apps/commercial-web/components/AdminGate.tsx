"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { usePortalIdentity } from "./PortalGate";

export function useAdminIdentity() {
  const router = useRouter();
  const state = usePortalIdentity();

  useEffect(() => {
    if (!state.loading && state.identity && !state.identity.user.isPlatformAdmin) {
      router.replace("/portal");
    }
  }, [router, state.identity, state.loading]);

  return state;
}
