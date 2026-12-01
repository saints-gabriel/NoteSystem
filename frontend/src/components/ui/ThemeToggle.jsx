import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../hooks/useTheme.js";

export function ThemeToggle({ floating = false }) {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === "light";
  const label = isLight ? "Ativar modo escuro" : "Ativar modo claro";

  const button = (
    <button type="button" className="icon-button" onClick={toggleTheme} aria-label={label} title={label}>
      {isLight ? <Moon size={18} /> : <Sun size={18} />}
    </button>
  );
  return floating ? <div className="theme-toggle-floating">{button}</div> : button;
}
