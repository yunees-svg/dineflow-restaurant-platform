import type { DietaryType } from "@/types/database";

const DIETARY_META: Record<
  DietaryType,
  { label: string; border: string; dot: string }
> = {
  veg: {
    label: "Veg",
    border: "border-emerald-600",
    dot: "bg-emerald-600",
  },
  vegan: {
    label: "Vegan",
    border: "border-emerald-700",
    dot: "bg-emerald-700",
  },
  egg: {
    label: "Egg",
    border: "border-amber-500",
    dot: "bg-amber-500",
  },
  non_veg: {
    label: "Non-Veg",
    border: "border-red-600",
    dot: "bg-red-600",
  },
};

export function DietaryBadge({ type }: { type: DietaryType }) {
  const meta = DIETARY_META[type] ?? DIETARY_META.veg;
  return (
    <span
      className="inline-flex items-center gap-1.5"
      title={meta.label}
      aria-label={meta.label}
    >
      <span
        className={`inline-flex h-4 w-4 items-center justify-center rounded-xs border-2 ${meta.border}`}
      >
        <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
      </span>
    </span>
  );
}
