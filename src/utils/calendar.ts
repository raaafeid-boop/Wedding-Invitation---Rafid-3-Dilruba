const EVENT_START_UTC = '20270110T130000Z'; // 10 Jan 2027, 7:00 PM Asia/Dhaka (UTC+6)
const EVENT_END_UTC = '20270110T163000Z'; // 10 Jan 2027, 10:30 PM Asia/Dhaka (UTC+6)

const EVENT_TITLE = 'Rafid & Dilruba — Wedding Reception';
const EVENT_LOCATION = "Officer's Club, Bailey Road (Ground Floor), Dhaka";
const EVENT_DESCRIPTION =
  "Join Rafid & Dilruba to celebrate their wedding reception on 10 January 2027 at 7:00 PM at Officer's Club, Bailey Road (Ground Floor).";

export function getGoogleCalendarUrl(): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: EVENT_TITLE,
    dates: `${EVENT_START_UTC}/${EVENT_END_UTC}`,
    details: EVENT_DESCRIPTION,
    location: EVENT_LOCATION,
    ctz: 'Asia/Dhaka',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function downloadReceptionIcs(): void {
  const dtStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Rafid & Dilruba//Wedding Reception//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:rafid-dilruba-reception-20270110@invitation`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${EVENT_START_UTC}`,
    `DTEND:${EVENT_END_UTC}`,
    `SUMMARY:${escapeIcsText(EVENT_TITLE)}`,
    `DESCRIPTION:${escapeIcsText(EVENT_DESCRIPTION)}`,
    `LOCATION:${escapeIcsText(EVENT_LOCATION)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'rafid-dilruba-wedding-reception.ics';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
