'use client';
import { useId, useState } from 'react';
import {
  dateLabel,
  genealogyCalendars,
  genealogyDateModifiers,
  type GenealogyDate,
} from '@/lib/gramps/dates';

export function GenealogyDateFields({
  date,
  disabled = false,
  prefix = 'date',
}: {
  date?: GenealogyDate;
  disabled?: boolean;
  prefix?: string;
}) {
  const id = useId();
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState(String(date?.modifier ?? 0));
  const [calendar, setCalendar] = useState(Number(date?.calendar ?? 0));
  const values = date?.dateval || [];
  return (
    <fieldset className="archive-date-fields" disabled={disabled}>
      <legend>Genealogy date</legend>
      <p>Current date: {dateLabel(date)}</p>
      <label className="archive-checkbox">
        <input
          type="checkbox"
          name={`${prefix}-change`}
          checked={enabled}
          onChange={(event) => setEnabled(event.target.checked)}
        />
        <span>Change this date</span>
      </label>
      {enabled && (
        <>
          <div className="auth-field">
            <label htmlFor={`${id}-modifier`}>Date description</label>
            <select
              id={`${id}-modifier`}
              name={`${prefix}-modifier`}
              value={mode}
              onChange={(event) => setMode(event.target.value)}
            >
              {genealogyDateModifiers.map((label, index) => (
                <option key={label} value={index}>
                  {label}
                </option>
              ))}
              <option value="clear">Remove date</option>
            </select>
          </div>
          {mode === 'clear' ? (
            <p>The recorded date will be cleared when you save.</p>
          ) : (
            <>
              <div className="auth-field">
                <label htmlFor={`${id}-calendar`}>Calendar</label>
                <select
                  id={`${id}-calendar`}
                  name={`${prefix}-calendar`}
                  value={calendar}
                  onChange={(event) => setCalendar(Number(event.target.value))}
                >
                  {genealogyCalendars.map((label, index) => (
                    <option key={label} value={index}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="auth-field">
                <label htmlFor={`${id}-quality`}>Certainty</label>
                <select
                  id={`${id}-quality`}
                  name={`${prefix}-quality`}
                  defaultValue={date?.quality ?? 0}
                >
                  <option value="0">As recorded</option>
                  <option value="1">Estimated</option>
                  <option value="2">Calculated</option>
                </select>
              </div>
              {mode === '6' ? (
                <div className="auth-field">
                  <label htmlFor={`${id}-text`}>Date as recorded</label>
                  <input
                    id={`${id}-text`}
                    name={`${prefix}-text`}
                    maxLength={2000}
                    required
                    defaultValue={date?.text || ''}
                  />
                </div>
              ) : (
                <>
                  <p id={`${id}-help`}>
                    Leave unknown components blank. Use a negative year for BCE. Day and month
                    numbers follow the chosen calendar.
                  </p>
                  {Array.from({ length: mode === '4' || mode === '5' ? 2 : 1 }, (_, index) => (
                    <fieldset key={index} aria-describedby={`${id}-help`}>
                      <legend>
                        {index
                          ? 'End date'
                          : mode === '4' || mode === '5'
                            ? 'Start date'
                            : 'Date components'}
                      </legend>
                      <div className="archive-date-parts">
                        <div className="auth-field">
                          <label htmlFor={`${id}-year-${index}`}>Year</label>
                          <input
                            id={`${id}-year-${index}`}
                            name={`${prefix}-year-${index}`}
                            type="number"
                            step="1"
                            min="-9999"
                            max="9999"
                            defaultValue={Number(values[index * 4 + 2]) || ''}
                          />
                        </div>
                        <div className="auth-field">
                          <label htmlFor={`${id}-month-${index}`}>Month</label>
                          <input
                            id={`${id}-month-${index}`}
                            name={`${prefix}-month-${index}`}
                            type="number"
                            step="1"
                            min="1"
                            max={calendar === 2 || calendar === 3 ? 13 : 12}
                            defaultValue={Number(values[index * 4 + 1]) || ''}
                          />
                        </div>
                        <div className="auth-field">
                          <label htmlFor={`${id}-day-${index}`}>Day</label>
                          <input
                            id={`${id}-day-${index}`}
                            name={`${prefix}-day-${index}`}
                            type="number"
                            step="1"
                            min="1"
                            max="31"
                            defaultValue={Number(values[index * 4]) || ''}
                          />
                        </div>
                      </div>
                      <label className="archive-checkbox">
                        <input
                          type="checkbox"
                          name={`${prefix}-dual-${index}`}
                          defaultChecked={Boolean(values[index * 4 + 3])}
                        />
                        <span>Dual year, as written in the source</span>
                      </label>
                    </fieldset>
                  ))}
                </>
              )}
            </>
          )}
        </>
      )}
    </fieldset>
  );
}
