import { Link } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-10 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div>
          <Link to="/" className="flex items-center gap-2.5 text-slate-900 dark:text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-700 to-indigo-700 text-white shadow-xs dark:from-blue-600 dark:to-indigo-600">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-display text-base font-bold">
              CCOP — Cambodia Career Opportunity Platform
            </span>
          </Link>
          <p className="mt-2.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
            Centralizing verified internships, scholarships, fellowships, jobs, and training programs for Cambodian students and young professionals.
          </p>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium text-slate-600 dark:text-slate-300">
          <Link to="/opportunities" className="transition-colors hover:text-blue-700 dark:hover:text-blue-400">
            Explore
          </Link>
          <Link to="/opportunities?category=scholarships" className="transition-colors hover:text-blue-700 dark:hover:text-blue-400">
            Scholarships
          </Link>
          <Link to="/opportunities?category=internships" className="transition-colors hover:text-blue-700 dark:hover:text-blue-400">
            Internships
          </Link>
          <Link to="/opportunities?category=fellowships" className="transition-colors hover:text-blue-700 dark:hover:text-blue-400">
            Fellowships
          </Link>
          <Link to="/dashboard" className="transition-colors hover:text-blue-700 dark:hover:text-blue-400">
            Student Hub
          </Link>
        </nav>
      </div>
    </footer>
  );
}
