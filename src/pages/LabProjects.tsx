import { useEffect, useState } from 'react';
import LAST_YEAR from '../data/lastYearProjects.json';

interface PublicProject {
  id: number;
  title: string;
  authors: string;
  lab: string;
  lab_director: string | null;
  cross_lab: string | null;
  format: string;
  abstract: string;
}

export default function LabProjects({ lab, title, onBack }: { lab: string; title: string; onBack: () => void }) {
  const [projects, setProjects] = useState<PublicProject[] | null>(null);
  const [year, setYear] = useState<number | null>(null);

  useEffect(() => {
    fetch(`http://localhost:8000/api/projects?lab=${encodeURIComponent(lab)}`)
      .then((r) => r.json())
      .then((d) => { setProjects(d.projects); setYear(d.year); })
      .catch(() => setProjects([]));
  }, [lab]);

  return (
    <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-16">
      <button onClick={onBack} className="text-sm text-blue-700 hover:underline mb-4">← All labs</button>
      <h1 className="text-3xl font-bold text-slate-900">{title}</h1>
      {projects === null && <p className="mt-10 text-slate-500">Loading…</p>}
      {projects && projects.length > 0 && (
        <>
          <p className="mt-2 text-slate-500">tjSTAR {year} projects</p>
          <ul className="mt-8 space-y-6">
            {projects.map((p) => (
              <ProjectCard key={p.id} title={p.title} authors={p.authors}
                meta={[p.lab_director, p.format, p.cross_lab && p.cross_lab !== lab ? `Cross-listed with ${p.cross_lab}` : p.cross_lab ? `Cross-listed from ${p.lab}` : null]}
                abstract={p.abstract} />
            ))}
          </ul>
        </>
      )}
      {projects && projects.length === 0 && (
        <>
          <p className="mt-2 text-slate-500">This year's projects will appear here closer to tjSTAR. Here are last year's.</p>
          <ul className="mt-8 space-y-6">
            {LAST_YEAR.filter((p) => p.labs.includes(title)).map((p) => (
              <ProjectCard key={p.id} title={p.title} authors={p.authors.join(', ')}
                meta={[p.timeslot && `Block ${p.timeslot}`, p.room && `Room ${p.room}`, p.labs.length > 1 ? p.labs.filter((l) => l !== title).join(', ') : null]}
                abstract={p.abstract} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function ProjectCard({ title, authors, meta, abstract }: { key?: number; title: string; authors: string; meta: (string | null | false | undefined)[]; abstract: string }) {
  return (
    <li className="border border-slate-200 rounded-lg p-5">
      <h2 className="font-semibold text-slate-900">{title}</h2>
      <p className="mt-1 text-sm text-slate-600">{authors}</p>
      <p className="mt-1 text-xs text-slate-400">{meta.filter(Boolean).join(' · ')}</p>
      {abstract && <p className="mt-3 text-sm text-slate-700 leading-relaxed">{abstract}</p>}
    </li>
  );
}
