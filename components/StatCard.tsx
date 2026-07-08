// components/StatCard.tsx
import React from 'react';

interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ReactNode;
  gradient?: string; // Tailwind gradient class, contoh: 'from-green-400 to-green-600'
  className?: string;
}

export default function StatCard({
  title,
  value,
  subtitle,
  icon,
  gradient = 'from-gray-400 to-gray-500',
  className = '',
}: StatCardProps) {
  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${gradient} text-white rounded-xl shadow-lg p-6 transition-transform hover:scale-[1.02] ${className}`}
    >
      <div className="flex justify-between items-start">
        <div>
          <p className="text-sm font-medium opacity-90">{title}</p>
          <p className="text-3xl font-bold mt-2">{value}</p>
          {subtitle && (
            <p className="text-sm mt-1 opacity-80">{subtitle}</p>
          )}
        </div>
        <div className="p-2 bg-white/20 rounded-lg">
          {icon}
        </div>
      </div>
      {/* Decorative circle */}
      <div className="absolute -bottom-4 -right-4 w-24 h-24 bg-white/10 rounded-full" />
    </div>
  );
}