const LABS = [
  { title: 'Astronomy and Astrophysics', img: '/labs/astro.jpg', desc: 'Observing, modeling and designing missions to study the universe.' },
  { title: 'Biotechnology and Life Sciences', img: '/labs/biotech.jpg', desc: 'Molecular and cell biology research at the bench.' },
  { title: 'Chemical Analysis and Nanochemistry', img: '', desc: 'Instrumental analysis and materials at the nanoscale.' },
  { title: 'Computer Systems', img: '/labs/csl.jpg', desc: 'AI, systems and software research, home to the student sysadmins.' },
  { title: 'Engineering', img: '/labs/eng.jpg', desc: 'Designing, prototyping and building hardware.' },
  { title: 'Mobile and Web Application Development', img: '/labs/mbw.jpg', desc: 'Building apps and web platforms for real users.' },
  { title: 'Neuroscience', img: '/labs/neuro.jpg', pos: 'center 80%', desc: 'Nervous systems, behavior and cognition.' },
  { title: 'Oceanography and Geophysical Systems', img: '/labs/ocean.jpg', desc: 'Marine biology, water quality and earth systems.' },
  { title: 'Quantum Physics and Optics', img: '/labs/quantum.jpg', desc: 'Lasers, fiber optics and quantum information experiments.' },
];

export default function Landing({ onNavigate }: { onNavigate: (page: 'landing' | 'submit' | 'admin') => void }) {
  return (
    <div className="w-full bg-white">

      <section className="py-20 border-b border-slate-200 bg-slate-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          
          <h5 className="text-4xl md:text-6xl font-display font-bold tracking-tight text-slate-900 mb-6">
            TJStar<br/>
            TJHSST's Annual Research Symposium
          </h5>
          
          <p className="mt-6 text-xl text-slate-600 max-w-2xl mx-auto font-light leading-relaxed mb-10">
            TJHSST's annual research symposium showcasing the innovative work of our senior research students across a wide range of fields. Join us for a day of discovery and inspiration!
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            {/* <button 
              onClick={() => onNavigate('submit')}
              className="w-full sm:w-auto px-6 py-3 rounded-md bg-blue-700 hover:bg-blue-800 text-white font-medium transition-colors flex items-center justify-center gap-2"
            >
              Submit Research <ArrowRight className="w-4 h-4" />
            </button> */}
            <button 
              className="w-full sm:w-auto px-6 py-3 rounded-md bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-medium transition-colors flex items-center justify-center"
            >
              View Schedule
            </button>
          </div>
        </div>
      </section>


      <section className="py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-slate-900 border-b border-slate-200 pb-4 mb-8">Fields of Research</h2>
          
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {LABS.map((lab) => (
              <figure key={lab.title} className="group overflow-hidden rounded-lg border border-slate-200 bg-white">
                <div className="aspect-[4/3] overflow-hidden bg-slate-100">
                  {lab.img ? (
                    <img src={lab.img} alt={lab.title} loading="lazy" style={{ objectPosition: (lab as { pos?: string }).pos }} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-slate-400">Photo coming soon</div>
                  )}
                </div>
                <figcaption className="p-4">
                  <h3 className="font-semibold text-slate-900">{lab.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{lab.desc}</p>
                  {lab.img && <p className="mt-2 text-xs text-slate-400">Photo: tjTODAY</p>}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
