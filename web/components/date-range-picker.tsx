'use client';

import { useId } from 'react';
import { DayPicker, type DateRange } from 'react-day-picker';
import { es } from 'react-day-picker/locale';
import 'react-day-picker/style.css';
import { Icon } from './icons';

const day = new Intl.DateTimeFormat('es', { dateStyle: 'medium' });

function summary(range: DateRange | undefined, placeholder: string) {
  if (!range?.from) return placeholder;
  if (!range.to) return `Desde ${day.format(range.from)}`;
  if (range.to.getTime() === range.from.getTime()) return day.format(range.from);
  return `${day.format(range.from)} – ${day.format(range.to)}`;
}

interface Props {
  label: string;
  value: DateRange | undefined;
  onChange: (range: DateRange | undefined) => void;
}

/**
 * Rango de días en un popover nativo: el navegador da el cierre con Esc y al hacer clic fuera.
 * Los días son medianoche local, la misma zona en que se muestran las fechas de la tabla.
 */
export function DateRangePicker({ label, value, onChange }: Props) {
  const id = useId();
  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label={`${label}: ${summary(value, 'cualquier fecha')}`}
        className={`input date-range-trigger flex w-auto items-center gap-2 text-left ${value?.from ? '' : 'text-zinc-500'}`}
      >
        <Icon name="calendar" />
        {summary(value, label)}
      </button>
      <div id={id} popover="auto" className="date-range-popover rounded-lg border border-zinc-200 bg-white p-3 shadow-lg">
        <DayPicker
          mode="range"
          locale={es}
          numberOfMonths={2}
          selected={value}
          onSelect={onChange}
          defaultMonth={value?.from}
          disabled={{ after: new Date() }}
        />
        <div className="flex justify-end border-t border-zinc-100 pt-2">
          <button type="button" onClick={() => onChange(undefined)} disabled={!value?.from} className="btn-secondary py-1">
            Limpiar fechas
          </button>
        </div>
      </div>
    </>
  );
}
