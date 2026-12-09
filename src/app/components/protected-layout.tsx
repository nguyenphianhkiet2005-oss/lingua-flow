import type { ReactNode } from "react";
import ProtectedRoute from "./ProtectedRoute";

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return <ProtectedRoute>{children}</ProtectedRoute>;
}
