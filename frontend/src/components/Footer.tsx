import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-10 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div>
          <Link to="/" className="flex items-center gap-2 text-slate-900 dark:text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white dark:bg-teal-600">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-base font-bold">
              CCOP — Cambodia Career Opportunity Platform
            </span>
          </Link>
          <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
            Centralizing verified internships, scholarships, fellowships, jobs, and training programs for Cambodian students and young professionals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          <Link to="/opportunities" className="hover:text-teal-700 dark:hover:text-teal-400">
            Explore
          </Link>
          <Link to="/opportunities?category=scholarships" className="hover:text-teal-700 dark:hover:text-teal-400">
            Scholarships
          </Link>
          <Link to="/opportunities?category=internships" className="hover:text-teal-700 dark:hover:text-teal-400">
            Internships
          </Link>
          <Link to="/dashboard" className="hover:text-teal-700 dark:hover:text-teal-400">
            Dashboard
          </Link>
        </div>
      </div>
      <div className="border-t border-slate-100 py-4 text-center text-xs text-slate-500 dark:border-slate-900 dark:text-slate-500">
        © {new Date().getFullYear()} Cambodia Career Opportunity Platform (CCOP). Built for students & graduates in Cambodia.
      </div>
    </footer>
  );
}
