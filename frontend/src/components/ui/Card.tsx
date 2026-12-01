import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
}

export function Card({ children, className = '' }: CardProps) {
  return (
    <div
      className={`rounded-xl border border-sand-200 bg-sand-50 shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}
