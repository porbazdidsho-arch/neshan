import React from 'react';

interface JudicialEmblemProps {
  className?: string;
}

export const JudicialEmblem: React.FC<JudicialEmblemProps> = ({ className = 'w-9 h-9' }) => {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="نشان رسمی سامانه ملی نشان"
    >
      <rect width="48" height="48" rx="10" fill="#0F2942" />
      <rect x="2.5" y="2.5" width="43" height="43" rx="8" stroke="#B48A3E" strokeWidth="1.2" strokeOpacity="0.65" />
      {/* Balanced scales of justice + geometric star */}
      <path d="M24 10V35" stroke="#B48A3E" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M13 17H35" stroke="#E2C483" strokeWidth="2" strokeLinecap="round" />
      <path d="M18 35H30" stroke="#B48A3E" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M13 17L9.5 25.5H16.5L13 17Z" stroke="#E2C483" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M9.5 25.5C9.5 27.5 11 28.8 13 28.8C15 28.8 16.5 27.5 16.5 25.5H9.5Z" fill="#B48A3E" />
      <path d="M35 17L31.5 25.5H38.5L35 17Z" stroke="#E2C483" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M31.5 25.5C31.5 27.5 33 28.8 35 28.8C37 28.8 38.5 27.5 38.5 25.5H31.5Z" fill="#B48A3E" />
      <circle cx="24" cy="11.5" r="2.2" fill="#E2C483" />
    </svg>
  );
};
