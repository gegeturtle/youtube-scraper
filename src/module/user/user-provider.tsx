"use client";

import { createContext, useContext, type ReactNode } from "react";
import { userSchema, type User } from "./schema";

const UserContext = createContext<User | null>(null);

export function UserProvider({ user, children }: { user: User; children: ReactNode }) {
  const validatedUser = userSchema.parse(user);
  return <UserContext.Provider value={validatedUser}>{children}</UserContext.Provider>;
}

export function useCurrentUser() {
  const user = useContext(UserContext);
  if (!user) throw new Error("useCurrentUser must be used inside UserProvider.");
  return user;
}
