'use client';

import React, { useState } from 'react';
import LatihanSoalPulauAngka from '@/components/PulauAngkaView';
import LatihanSoalView from '@/components/LatihanSoalView';
import { Compass, BookOpen } from 'lucide-react';

export default function LatihanSoalPage() {
  const [activeMode, setActiveMode] = useState<'pulau-angka' | 'ai-quiz'>('pulau-angka');

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Switcher Tab Antara Pulau Angka & AI Quiz Dokumen */}
      <div className="bg-white border-b border-slate-200 px-4 py-2.5 shadow-sm sticky top-0 z-30">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setActiveMode('pulau-angka')}
              className={`px-4 py-2 rounded-xl font-extrabold text-xs sm:text-sm flex items-center gap-2 transition-all ${
                activeMode === 'pulau-angka'
                  ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/20'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Compass className="w-4 h-4" />
              <span>🏝️ Pulau Angka (Game Berhitung Cepat)</span>
            </button>

            <button
              onClick={() => setActiveMode('ai-quiz')}
              className={`px-4 py-2 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-2 transition-all ${
                activeMode === 'ai-quiz'
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-600/20'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>📚 Generator Soal Dokumen (AI Quiz)</span>
            </button>
          </div>

          <span className="text-[11px] font-semibold text-slate-400 hidden md:inline">
            Portalkeu • Media Pembelajaran & Latihan Mandiri
          </span>
        </div>
      </div>

      {/* Konten Mode Aktif */}
      <div className="flex-1">
        {activeMode === 'pulau-angka' ? (
          <LatihanSoalPulauAngka />
        ) : (
          <div className="max-w-6xl mx-auto p-4 sm:p-6">
            <LatihanSoalView />
          </div>
        )}
      </div>
    </div>
  );
}
