import React from 'react';
import { BarChart3, Grid2x2, Home, Settings } from 'lucide-react';

export type MainTab = 'home' | 'modes' | 'progress' | 'settings';

interface BottomNavProps {
  active: MainTab;
  onSelect: (tab: MainTab) => void;
}

const TABS: Array<{ id: MainTab; label: string; Icon: React.FC<{ className?: string }> }> = [
  { id: 'home', label: 'Accueil', Icon: Home },
  { id: 'modes', label: 'Modes', Icon: Grid2x2 },
  { id: 'progress', label: 'Progrès', Icon: BarChart3 },
  { id: 'settings', label: 'Paramètres', Icon: Settings },
];

export const BottomNav: React.FC<BottomNavProps> = ({ active, onSelect }) => {
  return (
    <nav
      aria-label="Navigation principale"
      className="shrink-0 border-t-2 border-[var(--ink)] bg-[var(--surface-lowest)] px-2 py-1.5"
    >
      <ul className="grid grid-cols-4 gap-1">
        {TABS.map(({ id, label, Icon }) => {
          const isCurrent = active === id;
          return (
            <li key={id}>
              <button
                type="button"
                aria-current={isCurrent ? 'page' : undefined}
                onClick={() => onSelect(id)}
                className={`w-full flex flex-col items-center justify-center py-1 rounded-[6px] border-2 transition-colors ${
                  isCurrent
                    ? 'border-[var(--ink)] bg-[var(--surface-variant)] text-[var(--on-surface)]'
                    : 'border-transparent text-[var(--on-surface-variant)]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="font-label text-[11px] leading-[13px] font-semibold mt-0.5">
                  {label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};
