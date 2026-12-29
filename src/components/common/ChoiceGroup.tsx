import { Segmented } from './Segmented';

interface ChoiceGroupProps<T extends string | number> {
  label: string;
  value: string | number | undefined;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}

/** Elección única entre pocas opciones cortas. */
export const ChoiceGroup = <T extends string | number>({
  label,
  value,
  options,
  onChange,
}: ChoiceGroupProps<T>) => (
  <Segmented aria-label={label}>
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        data-label={option.label}
        aria-pressed={option.value === value}
        onClick={() => onChange(option.value)}
      >
        {option.label}
      </button>
    ))}
  </Segmented>
);
