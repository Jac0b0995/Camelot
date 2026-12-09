import { Moon, Sun } from 'lucide-react';
import { useT } from '../../i18n/langContext';
import type { Theme } from '../../types';

interface Props {
  theme: Theme;
  onToggle: () => void;
}

export default function ThemeToggle({ theme, onToggle }: Props) {
  const { t } = useT();
  const toLight = theme === 'dark';
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={toLight ? t.theme.toLight : t.theme.toDark}
      className="touch-manipulation rounded-xl bg-surface p-3 text-ink hover:bg-raised focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
    >
      {toLight ? <Sun size={20} /> : <Moon size={20} />}
    </button>
  );
}
