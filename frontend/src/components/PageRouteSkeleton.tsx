import React from 'react';

export const PageRouteSkeleton: React.FC = () => {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading page">
      <div className="h-44 rounded-3xl bg-slate-200/80 dark:bg-slate-800/80" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-44 rounded-2xl bg-slate-200/75 dark:bg-slate-800/75" />
        ))}
      </div>
    </div>
  );
};
