import type { ReactNode } from "react";
import { X } from "lucide-react";
import * as Icons from "lucide-react";
import type { LucideIcon } from "lucide-react";

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3 no-print">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-semibold text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/30 p-4 backdrop-blur-sm">
      <div className={`card-glow mt-10 w-full ${wide ? "max-w-3xl" : "max-w-lg"} p-6`}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button className="btn btn-ghost px-2" onClick={onClose} aria-label="Fechar"><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Search({ value, onChange, placeholder = "Buscar..." }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return <input className="field max-w-xs" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />;
}

export function Badge({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "success" | "warning" | "primary" | "danger" }) {
  const map = {
    muted: "bg-muted text-muted-foreground",
    success: "bg-success/15 text-success",
    warning: "bg-warning/20 text-foreground",
    primary: "bg-primary/15 text-primary",
    danger: "bg-destructive/15 text-destructive",
  };
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${map[tone]}`}>{children}</span>;
}

export const ICONES = ["Sticker", "Flag", "Tag", "RectangleHorizontal", "Triangle", "Wind", "Frame", "Image", "Printer", "Shirt", "CreditCard", "Package", "Signpost", "Star", "Lightbulb", "Box", "RectangleEllipsis", "Monitor", "NotebookPen", "ContactRound", "Magnet", "UtensilsCrossed", "Copy", "Wrench", "Coffee", "Mouse", "Landmark", "Car"];

export function Icone({ name, size = 18 }: { name: string; size?: number }) {
  const I = (Icons as unknown as Record<string, LucideIcon>)[name] ?? Icons.Package;
  return <I size={size} />;
}

/** Busca sem diferenciar maiúsculas/acentos; números (telefone, CNPJ) também batem só pelos dígitos. */
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const match = (q: string, ...vals: (string | number | undefined)[]) => {
  const t = norm(q.trim());
  if (!t) return true;
  const dig = /\d/.test(t) && !/[a-z]/.test(t) ? t.replace(/\D/g, "") : "";
  return vals.some((v) => {
    const s = String(v ?? "");
    return norm(s).includes(t) || (dig.length > 0 && s.replace(/\D/g, "").includes(dig));
  });
};
