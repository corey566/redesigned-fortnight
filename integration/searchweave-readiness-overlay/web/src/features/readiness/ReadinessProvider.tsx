import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { apiFetch } from "../../lib/apiFetch";
import {
  SETUP_REQUIRED_EVENT,
} from "./readinessEvents";
import {
  CapabilityPreconditionError,
  SystemReadiness,
} from "./types";
import { SetupRequiredDialog } from "./SetupRequiredDialog";

interface ReadinessContextValue {
  readiness: SystemReadiness | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

const ReadinessContext =
  createContext<ReadinessContextValue | null>(null);

export function ReadinessProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [readiness, setReadiness] =
    useState<SystemReadiness | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [precondition, setPrecondition] =
    useState<CapabilityPreconditionError | null>(null);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const result = await apiFetch<SystemReadiness>(
        "/api/v1/system/readiness",
      );

      setReadiness(result);
    } catch (refreshError) {
      setError(
        refreshError instanceof Error
          ? refreshError.message
          : "Unable to load system readiness.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const listener = (event: Event) => {
      const customEvent =
        event as CustomEvent<CapabilityPreconditionError>;
      setPrecondition(customEvent.detail);
    };

    window.addEventListener(SETUP_REQUIRED_EVENT, listener);

    return () => {
      window.removeEventListener(
        SETUP_REQUIRED_EVENT,
        listener,
      );
    };
  }, []);

  const value = useMemo(
    () => ({
      readiness,
      loading,
      error,
      refresh,
    }),
    [readiness, loading, error, refresh],
  );

  return (
    <ReadinessContext.Provider value={value}>
      {children}

      <SetupRequiredDialog
        error={precondition}
        onClose={() => setPrecondition(null)}
      />
    </ReadinessContext.Provider>
  );
}

export function useReadiness(): ReadinessContextValue {
  const value = useContext(ReadinessContext);

  if (!value) {
    throw new Error(
      "useReadiness must be used inside ReadinessProvider.",
    );
  }

  return value;
}
