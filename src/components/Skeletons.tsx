import React from 'react';

export const FeedSkeletonGrid: React.FC<{ count?: number }> = ({ count = 6 }) => {
  return (
    <div
      className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
      aria-label="Loading items"
      aria-busy="true"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-[24px] p-4 shadow-[var(--shadow-card)] flex flex-col gap-4"
        >
          <div className="aspect-[4/3] w-full rounded-[16px] skeleton-shimmer" />
          <div className="flex flex-col gap-2.5 px-1">
            <div className="h-3.5 w-28 rounded-md skeleton-shimmer" />
            <div className="h-5 w-4/5 rounded-md skeleton-shimmer" />
            <div className="h-3.5 w-3/5 rounded-md skeleton-shimmer" />
          </div>
          <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-100">
            <div className="h-10 rounded-xl skeleton-shimmer" />
            <div className="h-10 rounded-xl skeleton-shimmer" />
            <div className="h-10 rounded-xl skeleton-shimmer" />
            <div className="h-10 rounded-xl skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
};

export const AdminSkeletonList: React.FC = () => {
  return (
    <div className="flex flex-col gap-4" aria-label="Loading admin records" aria-busy="true">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-[24px] p-5 shadow-[var(--shadow-card)] flex flex-col sm:flex-row gap-4"
        >
          <div className="w-full sm:w-28 h-28 rounded-[16px] shrink-0 skeleton-shimmer" />
          <div className="flex-1 flex flex-col gap-3">
            <div className="h-5 w-2/3 rounded-md skeleton-shimmer" />
            <div className="h-3.5 w-1/2 rounded-md skeleton-shimmer" />
            <div className="h-9 w-48 rounded-xl skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
};
