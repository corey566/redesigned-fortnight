import Link from "next/link";

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link className="brand" href="/" style={{ color: light ? "white" : undefined }}>
      <span className="brand-mark" aria-hidden="true">S</span>
      <span>SearchWeave</span>
    </Link>
  );
}
