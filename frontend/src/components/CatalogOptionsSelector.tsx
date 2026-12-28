'use client';

import type { MenuOptionGroup, MenuTheme } from '@/data/menu';
import { formatXof } from '@/data/menu';

interface CatalogOptionsSelectorProps {
  groups: MenuOptionGroup[];
  selectedOptionIds: string[];
  onChange: (optionIds: string[]) => void;
  theme: MenuTheme;
  disabled?: boolean;
}

export function areCatalogOptionsValid(
  groups: MenuOptionGroup[],
  selectedOptionIds: string[],
): boolean {
  return groups.every((group) => {
    const count = group.options.filter((option) => selectedOptionIds.includes(option.id)).length;
    const minimum = group.isRequired ? Math.max(1, group.minSelect) : group.minSelect;
    return count >= minimum && count <= group.maxSelect;
  });
}

export function CatalogOptionsSelector({
  groups,
  selectedOptionIds,
  onChange,
  theme,
  disabled = false,
}: CatalogOptionsSelectorProps) {
  if (groups.length === 0) {
    return <p className="text-xs text-white/55">Aucune option de personnalisation.</p>;
  }

  function toggle(group: MenuOptionGroup, optionId: string) {
    const selected = selectedOptionIds.includes(optionId);
    if (selected) {
      onChange(selectedOptionIds.filter((id) => id !== optionId));
      return;
    }

    const groupIds = new Set(group.options.map((option) => option.id));
    const currentGroupSelection = selectedOptionIds.filter((id) => groupIds.has(id));
    if (currentGroupSelection.length >= group.maxSelect) return;

    const next = group.maxSelect === 1
      ? selectedOptionIds.filter((id) => !groupIds.has(id))
      : [...selectedOptionIds];
    onChange([...next, optionId]);
  }

  return (
    <div className="space-y-4">
      {groups.map((group) => {
        const selectedCount = group.options.filter((option) =>
          selectedOptionIds.includes(option.id),
        ).length;
        const minimum = group.isRequired ? Math.max(1, group.minSelect) : group.minSelect;
        return (
          <fieldset key={group.id} disabled={disabled} className="space-y-2">
            <legend className="mb-2 flex w-full items-center justify-between text-[11px] font-semibold text-white/75">
              <span>{group.name}</span>
              <span className="text-[10px] text-white/45">
                {minimum > 0 ? `Requis · ${minimum} min` : 'Facultatif'}
                {group.maxSelect > 1 ? ` · ${group.maxSelect} max` : ''}
              </span>
            </legend>
            {group.options.map((option) => {
              const checked = selectedOptionIds.includes(option.id);
              const atLimit = selectedCount >= group.maxSelect;
              return (
                <label
                  key={option.id}
                  style={checked ? { borderColor: `${theme.accent}88` } : undefined}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-xs transition ${
                    checked
                      ? 'border-white/30 bg-white/10'
                      : 'border-white/10 bg-black/10 hover:bg-white/[0.07]'
                  } ${!option.isAvailable || (atLimit && !checked) ? 'cursor-not-allowed opacity-45' : ''}`}
                >
                  <span className="flex items-center gap-2.5">
                    <input
                      type={group.maxSelect === 1 ? 'radio' : 'checkbox'}
                      name={`option-group-${group.id}`}
                      checked={checked}
                      disabled={disabled || !option.isAvailable || (atLimit && !checked)}
                      onChange={() => toggle(group, option.id)}
                      className="h-4 w-4 accent-[#FFE0B8]"
                      style={{ accentColor: theme.accent }}
                    />
                    <span className="font-medium text-white/90">{option.name}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-white/70">
                    {option.priceDeltaXof > 0n ? `+${formatXof(option.priceDeltaXof)}` : 'Inclus'}
                  </span>
                </label>
              );
            })}
            {selectedCount < minimum && (
              <p className="text-[10px] text-amber-100/80">Sélectionnez au moins {minimum} option(s).</p>
            )}
          </fieldset>
        );
      })}
    </div>
  );
}
