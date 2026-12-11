import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABEL, ROLE_SHORT_LABEL } from '../demo/demoUsers';
import { ROLE_OPTIONS } from '../demo/roleOptions';

/** Selector rápido de rol de la demo (cabecera). Cambia el RBAC en vivo con un toque. */
export default function RoleSwitcher() {
  const { user, switchRole } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!user) return null;
  const current = ROLE_OPTIONS.find((o) => o.role === user.role) ?? ROLE_OPTIONS[0];
  const CurrentIcon = current.icon;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Cambiar rol de la demo"
        className="min-h-[44px] flex items-center gap-1.5 rounded-lg border border-light-gray bg-white px-2.5 text-xs font-semibold text-dark hover:bg-slate-50 transition-colors cursor-pointer"
      >
        <CurrentIcon size={16} className="text-primary shrink-0" />
        <span className="max-w-[5.5rem] truncate">{ROLE_SHORT_LABEL[user.role]}</span>
        <ChevronDown
          size={14}
          className={`text-slate-light shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-light-gray bg-white p-1.5 shadow-lg z-[60]"
        >
          <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-light">
            Rol de la demo
          </p>
          {ROLE_OPTIONS.map(({ role, hint, icon: Icon }) => {
            const active = role === user.role;
            return (
              <button
                key={role}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setOpen(false);
                  if (!active) switchRole(role);
                }}
                className={`w-full min-h-[48px] flex items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                  active ? 'bg-primary/10' : 'hover:bg-slate-50'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    active ? 'bg-primary text-white' : 'bg-slate-100 text-slate-mid'
                  }`}
                >
                  <Icon size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-dark leading-tight">
                    {ROLE_LABEL[role]}
                  </span>
                  <span className="block text-xs text-slate-mid leading-tight mt-0.5 truncate">
                    {hint}
                  </span>
                </span>
                {active && <Check size={16} className="text-primary shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
