import { useEffect } from "react";
import { useDB } from "@/lib/store";
import { normalizeTheme } from "@/lib/themes";

export function ThemeSync() {
  const db = useDB();
  useEffect(() => {
    const theme = normalizeTheme(db.tema);
    document.documentElement.dataset["theme"] = theme;
    document.documentElement.classList.toggle("dark", theme === "noturno");
  }, [db.tema]);
  return null;
}