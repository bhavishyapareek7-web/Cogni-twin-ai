import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
const Appearance = createContext({ light: false, toggle: () => {} });
export const useAppearance = () => useContext(Appearance);
export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [light, setLight] = useState(false);
  useEffect(() => {
    try { setLight(localStorage.getItem("edutwin-appearance") === "light"); } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("light", light);
    document.documentElement.classList.toggle("dark", !light);
  }, [light]);
  const toggle = () => setLight((previous) => {
    try { localStorage.setItem("edutwin-appearance", previous ? "dark" : "light"); } catch {}
    return !previous;
  });
  return <Appearance.Provider value={{ light, toggle }}>{children}</Appearance.Provider>;
}