import {
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Download,
  MoreHorizontal,
  Moon,
  Plus,
  RotateCcw,
  Settings as SettingsIcon,
  Sun,
} from 'lucide-react';
import Dropdown, { MenuItem, MenuSeparator } from './ui/Dropdown';
import { monthLabel, shiftMonth } from '../lib/format';
import { btn, cx } from '../lib/ui';

export default function Header({
  month,
  onMonthChange,
  onNewMonth,
  onExportCSV,
  onExportJSON,
  onResetMonth,
  onOpenSettings,
  theme,
  onToggleTheme,
  mode,
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
        {/* Brand */}
        <div className="flex shrink-0 items-center gap-2">
          <div className="grid h-7 w-7 place-items-center rounded-md bg-accent text-[13px] font-semibold text-accentFg">
            ₱
          </div>
          <span className="hidden text-[13px] font-semibold tracking-tight sm:block">
            Peso Ledger
          </span>
        </div>

        {/* Month switcher */}
        <div className="mx-auto flex items-center rounded-lg border border-line bg-surface">
          <button
            type="button"
            onClick={() => onMonthChange(shiftMonth(month, -1))}
            className="grid h-8 w-8 place-items-center rounded-l-lg text-muted transition-colors hover:bg-hover hover:text-ink"
            aria-label="Previous month"
          >
            <ChevronLeft size={16} strokeWidth={1.75} />
          </button>
          <div className="num min-w-[124px] px-1 text-center text-[13px] font-medium sm:min-w-[148px]">
            {monthLabel(month)}
          </div>
          <button
            type="button"
            onClick={() => onMonthChange(shiftMonth(month, 1))}
            className="grid h-8 w-8 place-items-center rounded-r-lg text-muted transition-colors hover:bg-hover hover:text-ink"
            aria-label="Next month"
          >
            <ChevronRight size={16} strokeWidth={1.75} />
          </button>
        </div>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={onNewMonth} className={cx(btn.base, btn.outline, 'hidden sm:inline-flex')}>
            <Plus size={14} strokeWidth={2} />
            New month
          </button>
          <button type="button" onClick={onNewMonth} className={cx(btn.base, btn.icon, 'sm:hidden')} aria-label="New month">
            <Plus size={16} strokeWidth={1.75} />
          </button>

          <Dropdown
            align="right"
            width="w-52"
            button={({ toggle }) => (
              <button type="button" onClick={toggle} className={cx(btn.base, btn.icon)} aria-label="More actions">
                <MoreHorizontal size={16} strokeWidth={1.75} />
              </button>
            )}
          >
            {({ close }) => (
              <>
                <MenuItem icon={Download} onClick={() => { onExportCSV(); close(); }}>
                  Export CSV
                </MenuItem>
                <MenuItem icon={Download} onClick={() => { onExportJSON(); close(); }}>
                  Export JSON
                </MenuItem>
                <MenuSeparator />
                <MenuItem danger icon={RotateCcw} onClick={() => { onResetMonth(); close(); }}>
                  Reset this month
                </MenuItem>
                <MenuSeparator />
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] text-faint">
                  {mode === 'firebase' ? (
                    <>
                      <Cloud size={12} strokeWidth={1.75} /> Synced to Firebase
                    </>
                  ) : (
                    <>
                      <CloudOff size={12} strokeWidth={1.75} /> Saved on this device
                    </>
                  )}
                </div>
              </>
            )}
          </Dropdown>

          <button type="button" onClick={onToggleTheme} className={cx(btn.base, btn.icon)} aria-label="Toggle theme">
            {theme === 'dark' ? <Sun size={16} strokeWidth={1.75} /> : <Moon size={16} strokeWidth={1.75} />}
          </button>

          <button type="button" onClick={onOpenSettings} className={cx(btn.base, btn.icon)} aria-label="Settings">
            <SettingsIcon size={16} strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </header>
  );
}