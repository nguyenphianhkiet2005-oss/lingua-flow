"use client";

import { createContext, useContext, type ReactNode } from "react";

type AuthenticatedUser = {
  name: string;
  email: string;
};

const AuthenticatedUserContext = createContext<AuthenticatedUser | null>(null);

export default function AuthenticatedUserProvider({
  children,
  ...user
}: AuthenticatedUser & { children: ReactNode }) {
  return (
    <AuthenticatedUserContext.Provider value={user}>
      {children}
    </AuthenticatedUserContext.Provider>
  );
}

export function useAuthenticatedUser() {
  return useContext(AuthenticatedUserContext);
}
