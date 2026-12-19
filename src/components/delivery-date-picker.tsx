"use client";

import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { calendarDays, localDateKey, shiftCalendarMonth } from "../lib/delivery-date";

const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const monthFormat = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" });
const dateFormat = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function DeliveryDatePicker({ value, onChange, name }: { value: string; onChange: (date: string) => void; name?: string }) {
  const id = useId();
  const field = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const calendar = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState("");
  const today = localDateKey(new Date());

  useLayoutEffect(() => {
    const panel = calendar.current;
    const button = trigger.current;
    if (!open || !panel || !button) return;
    panel.showPopover?.();
    function position() {
      if (!panel || !button) return;
      const anchor = button.getBoundingClientRect();
      const { width, height } = panel.getBoundingClientRect();
      const below = anchor.bottom + 6;
      const above = anchor.top - height - 6;
      panel.style.left = `${Math.max(8, Math.min(anchor.left, window.innerWidth - width - 8))}px`;
      panel.style.top = `${Math.max(8, Math.min(below + height <= window.innerHeight - 8 ? below : above, window.innerHeight - height - 8))}px`;
    }
    position();
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!field.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  function choose(date: string) {
    onChange(date);
    setOpen(false);
    trigger.current?.focus();
  }

  return <div ref={field} className="delivery-date-field" onBlur={(event) => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={(event) => {
    if (open && event.key === "Escape") {
      event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus();
    }
  }}>
    <label htmlFor={id}>Delivery date (optional)</label>
    {name && <input type="hidden" name={name} value={value} />}
    <button id={id} ref={trigger} type="button" className="delivery-date-trigger" aria-expanded={open} aria-controls={`${id}-calendar`} onClick={() => {
      if (!open) setMonth((value || today).slice(0, 7));
      setOpen(!open);
    }}>
      <CalendarDays size={17} aria-hidden="true" /><span data-empty={!value}>{value ? dateFormat.format(new Date(value + "T00:00:00Z")) : "Select date"}</span><ChevronDown size={15} aria-hidden="true" />
    </button>
    {open && <div ref={calendar} popover="manual" id={`${id}-calendar`} className="delivery-calendar" role="group" aria-label="Choose delivery date">
      <div className="delivery-calendar-header">
        <button type="button" aria-label="Previous month" disabled={month === "0001-01"} onClick={() => setMonth(shiftCalendarMonth(month, -1))}><ChevronLeft size={17} /></button>
        <strong aria-live="polite">{monthFormat.format(new Date(month + "-01T00:00:00Z"))}</strong>
        <button type="button" aria-label="Next month" disabled={month === "9999-12"} onClick={() => setMonth(shiftCalendarMonth(month, 1))}><ChevronRight size={17} /></button>
      </div>
      <div className="delivery-calendar-grid">
        {weekdays.map((day) => <span key={day} className="delivery-calendar-weekday">{day}</span>)}
        {calendarDays(month).map((date, index) => date ? <button type="button" key={date} aria-label={dateFormat.format(new Date(date + "T00:00:00Z"))} aria-pressed={date === value} aria-current={date === today ? "date" : undefined} onClick={() => choose(date)}>{Number(date.slice(-2))}</button> : <span key={`blank-${index}`} />)}
      </div>
      <div className="delivery-calendar-footer"><button type="button" onClick={() => choose("")} disabled={!value}>Clear</button><button type="button" onClick={() => choose(today)}>Today</button></div>
    </div>}
  </div>;
}
