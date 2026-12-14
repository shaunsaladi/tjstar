const SCHEDULE = [
  { time: '8:40 – 9:50', event: 'Keynote Address' },
  { time: '10:00 – 10:45', event: 'Block A' },
  { time: '10:55 – 11:40', event: 'Block B' },
  { time: '11:50 – 12:35', event: 'Block C' },
  { time: '12:35 – 1:25', event: 'Lunch' },
];

export default function Schedule() {
  return (
    <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8">
      <h2 className="text-2xl font-bold text-slate-900 border-b border-slate-200 pb-4 mb-8">Schedule</h2>
      <table className="w-full border border-slate-200 rounded-lg overflow-hidden text-left">
        <thead className="bg-slate-50 text-sm text-slate-500">
          <tr><th className="px-4 py-3 font-medium w-44">Time</th><th className="px-4 py-3 font-medium">Event</th></tr>
        </thead>
        <tbody>
          {SCHEDULE.map((row) => (
            <tr key={row.time} className="border-t border-slate-200">
              <td className="px-4 py-3 text-slate-600 tabular-nums">{row.time}</td>
              <td className="px-4 py-3 font-medium text-slate-900">{row.event}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
