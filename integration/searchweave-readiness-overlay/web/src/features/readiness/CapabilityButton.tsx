import {
  ButtonHTMLAttributes,
  MouseEvent,
  ReactNode,
  useState,
} from "react";
import { apiFetch } from "../../lib/apiFetch";

interface Props
  extends Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    "onClick"
  > {
  capabilities: string[];
  children: ReactNode;
  onReady: () => void | Promise<void>;
}

export function CapabilityButton({
  capabilities,
  children,
  onReady,
  disabled,
  ...buttonProps
}: Props) {
  const [checking, setChecking] = useState(false);

  async function handleClick(
    event: MouseEvent<HTMLButtonElement>,
  ) {
    event.preventDefault();

    try {
      setChecking(true);

      await apiFetch(
        "/api/v1/system/readiness/preflight",
        {
          method: "POST",
          body: JSON.stringify({ capabilities }),
        },
      );

      await onReady();
    } finally {
      setChecking(false);
    }
  }

  return (
    <button
      {...buttonProps}
      type={buttonProps.type ?? "button"}
      disabled={disabled || checking}
      onClick={handleClick}
    >
      {checking ? "Checking setup…" : children}
    </button>
  );
}
