import React from 'react';

export interface StickerDef {
  id: string;
  label: string;
  mood: string;
  render: (size?: number) => React.ReactNode;
}

export const STICKERS: StickerDef[] = [
  {
    id: 'cat',
    label: '薄荷小猫',
    mood: '开心',
    render: (size = 34) => (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path
          d="M11 22c0-7 5.5-12 13-12s13 5 13 12c0 8.5-5.5 14-13 14s-13-5.5-13-14Z"
          fill="#edf7f2"
          stroke="#5f9c82"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M13 15 10.5 7.5 18 11.5M35 15 37.5 7.5 30 11.5"
          fill="#edf7f2"
          stroke="#5f9c82"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M21 11.5v3M24 10.5v4M27 11.5v3" stroke="#5f9c82" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="19" cy="22" r="1.7" fill="#3f6655" />
        <circle cx="29" cy="22" r="1.7" fill="#3f6655" />
        <path d="M22.5 25.5c1 1.3 2 1.3 3 0M24 24.5v2" stroke="#3f6655" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M12 24h4M12 27h3.5M32 24h4M32.5 27h3.5" stroke="#8abca6" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'elephant',
    label: '草莓小象',
    mood: '甜甜',
    render: (size = 34) => (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path
          d="M16 18c-5 0-8 3.5-8 8.5S11 35 16 35c1.5 0 3-.5 4-1.5"
          fill="#fdf0f4"
          stroke="#d9869d"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M16 25c0-7 5-12 12-12s11 5 11 11.5c0 6-4 10.5-10 10.5h-5c-1.5 0-2.5 1-2.5 2.3 0 1.4 1.3 2.2 2.8 2.2"
          fill="#fdf0f4"
          stroke="#d9869d"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M23 13c2-3 6-3 8 0" fill="#f6adc2" stroke="#d9869d" strokeWidth="2" strokeLinecap="round" />
        <circle cx="24" cy="23" r="1.7" fill="#9a4f66" />
        <circle cx="32" cy="23" r="1.7" fill="#9a4f66" />
        <circle cx="21" cy="26.5" r="2" fill="#f7c0cf" />
      </svg>
    ),
  },
  {
    id: 'dog',
    label: '毛绒小狗',
    mood: '元气',
    render: (size = 34) => (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path
          d="M15 17c-4 1.5-6 6-4.5 10.5M33 17c4 1.5 6 6 4.5 10.5"
          stroke="#6d6962"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M14 23c0-7 4.5-12 10-12s10 5 10 12c0 7.5-4 13-10 13s-10-5.5-10-13Z"
          fill="#f6f4ee"
          stroke="#6d6962"
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <path d="M18 14l2-4 3 3 3-3 2 4" stroke="#6d6962" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="20" cy="22" r="1.7" fill="#46433e" />
        <circle cx="28" cy="22" r="1.7" fill="#46433e" />
        <ellipse cx="24" cy="25.5" rx="2.4" ry="1.8" fill="#6d6962" />
        <path d="M20 29c2.5 2 5.5 2 8 0" stroke="#6d6962" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'bear',
    label: '焦糖小熊',
    mood: '充实',
    render: (size = 34) => (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <circle cx="14.5" cy="14.5" r="4.5" fill="#fbeee2" stroke="#c86b42" strokeWidth="2.3" />
        <circle cx="33.5" cy="14.5" r="4.5" fill="#fbeee2" stroke="#c86b42" strokeWidth="2.3" />
        <rect
          x="12"
          y="14"
          width="24"
          height="22"
          rx="10"
          fill="#fbeee2"
          stroke="#c86b42"
          strokeWidth="2.3"
        />
        <path d="M16 14.5c2 3 14 3 16 0" fill="#d97b52" stroke="#c86b42" strokeWidth="1.6" />
        <circle cx="19.5" cy="23.5" r="1.7" fill="#7c3e23" />
        <circle cx="28.5" cy="23.5" r="1.7" fill="#7c3e23" />
        <ellipse cx="24" cy="27.5" rx="4.2" ry="3" fill="#fff7ee" stroke="#c86b42" strokeWidth="1.5" />
        <circle cx="24" cy="26.8" r="1.2" fill="#7c3e23" />
      </svg>
    ),
  },
  {
    id: 'coffee',
    label: '奶茶罐罐',
    mood: '悠闲',
    render: (size = 34) => (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M27 8l2 7" stroke="#c58a4b" strokeWidth="2.5" strokeLinecap="round" />
        <rect
          x="14"
          y="15"
          width="20"
          height="22"
          rx="6"
          fill="#fff5e6"
          stroke="#c58a4b"
          strokeWidth="2.3"
        />
        <path d="M14 21h20" stroke="#c58a4b" strokeWidth="2" />
        <circle cx="20.5" cy="27" r="1.5" fill="#7a5125" />
        <circle cx="27.5" cy="27" r="1.5" fill="#7a5125" />
        <path d="M22.5 30c1 1.2 2 1.2 3 0" stroke="#7a5125" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="18" cy="33" r="1.3" fill="#c58a4b" />
        <circle cx="24" cy="34" r="1.3" fill="#c58a4b" />
        <circle cx="30" cy="33" r="1.3" fill="#c58a4b" />
      </svg>
    ),
  },
  {
    id: 'duck',
    label: '柠檬小鸭',
    mood: '放空',
    render: (size = 34) => (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path
          d="M14 26c0-8 4.5-14 10.5-14S35 18 35 26c0 6.5-4.5 11-10.5 11S14 32.5 14 26Z"
          fill="#fffbe2"
          stroke="#d1ad3c"
          strokeWidth="2.3"
        />
        <path d="M22 12c0-2.5 2-4 3.5-3M26 12c1-2 2.5-2.5 3.5-1.5" stroke="#d1ad3c" strokeWidth="2" strokeLinecap="round" />
        <circle cx="20.5" cy="23" r="1.6" fill="#7c6318" />
        <circle cx="28.5" cy="23" r="1.6" fill="#7c6318" />
        <ellipse cx="24.5" cy="27" rx="4.2" ry="2.2" fill="#f7b357" stroke="#c98026" strokeWidth="1.5" />
      </svg>
    ),
  },
];

export function getStickerById(id: string | null | undefined): StickerDef | undefined {
  if (!id) return undefined;
  return STICKERS.find((s) => s.id === id);
}

export function AllDoneStamp({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-label="当日待办全部完成"
      className="all-done-stamp"
    >
      <circle cx="12" cy="12" r="10" fill="#fef0d5" stroke="#d8823c" strokeWidth="1.8" strokeDasharray="3 1.5" />
      <path
        d="M7.5 12.2 10.6 15.2 16.8 9"
        stroke="#c96528"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TinyCatMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path
        d="M9 21c0-6 4.8-10 11-10s11 4 11 10c0 6.8-4.5 11-11 11S9 27.8 9 21Z"
        fill="#fffdf8"
        stroke="#4f4841"
        strokeWidth="2"
      />
      <path d="M11 14 9 8l6 3.5M29 14l2-6-6 3.5" fill="#fffdf8" stroke="#4f4841" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="16" cy="21" r="1.4" fill="#4f4841" />
      <circle cx="24" cy="21" r="1.4" fill="#4f4841" />
      <path d="M18.8 24.5c.8 1 1.6 1 2.4 0" stroke="#4f4841" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
