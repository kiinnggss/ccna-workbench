import { useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { OverviewHub } from './components/OverviewHub';
import { CurriculumView } from './components/CurriculumView';
import { LabWorkbench } from './components/LabWorkbench';
import { ProtocolVisualizers } from './components/ProtocolVisualizers';
import { ExamSimulator } from './components/ExamSimulator';
import { loadProgress, saveProgress } from './store';
import type { DomainId, ExamAttemptRecord, WorkbenchProgress, WorkspaceView } from './types';

export function App() {
  const [activeView, setActiveView] = useState<WorkspaceView>('overview');
  const [selectedDomain, setSelectedDomain] = useState<DomainId>('fundamentals');
  const [progress, setProgress] = useState<WorkbenchProgress>(() => loadProgress());

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  const handleNavigate = (view: WorkspaceView, domainId?: DomainId) => {
    if (domainId) setSelectedDomain(domainId);
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleLesson = (lessonId: string) => {
    setProgress((prev) => {
      const exists = prev.completedLessonIds.includes(lessonId);
      const nextIds = exists
        ? prev.completedLessonIds.filter((id) => id !== lessonId)
        : [...prev.completedLessonIds, lessonId];
      return {
        ...prev,
        completedLessonIds: nextIds,
        totalXp: Math.max(0, prev.totalXp + (exists ? -40 : 40)),
      };
    });
  };

  const handleToggleFlashcard = (cardId: string) => {
    setProgress((prev) => {
      const exists = prev.masteredFlashcardIds.includes(cardId);
      const nextIds = exists
        ? prev.masteredFlashcardIds.filter((id) => id !== cardId)
        : [...prev.masteredFlashcardIds, cardId];
      return {
        ...prev,
        masteredFlashcardIds: nextIds,
        totalXp: Math.max(0, prev.totalXp + (exists ? -15 : 15)),
      };
    });
  };

  const handleLabTasksCompleted = (taskIds: string[], xpGain: number) => {
    setProgress((prev) => {
      const merged = Array.from(new Set([...prev.completedLabTaskIds, ...taskIds]));
      return {
        ...prev,
        completedLabTaskIds: merged,
        totalXp: prev.totalXp + xpGain,
      };
    });
  };

  const handleSubnetAnswer = (correct: boolean) => {
    setProgress((prev) => {
      const nextStreak = correct ? prev.subnetStreak + 1 : 0;
      return {
        ...prev,
        subnetSolved: prev.subnetSolved + (correct ? 1 : 0),
        subnetStreak: nextStreak,
        bestSubnetStreak: Math.max(prev.bestSubnetStreak, nextStreak),
        totalXp: prev.totalXp + (correct ? 25 : 0),
      };
    });
  };

  const handleRecordExam = (attempt: ExamAttemptRecord) => {
    setProgress((prev) => ({
      ...prev,
      examHistory: [attempt, ...prev.examHistory].slice(0, 20),
      totalXp: prev.totalXp + attempt.correctCount * 10,
    }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#111317] text-[#F2ECE1]">
      <div className="film-grain" aria-hidden="true" />
      <Navbar activeView={activeView} onChangeView={(v) => handleNavigate(v)} totalXp={progress.totalXp} />

      <main className="flex-1">
        {activeView === 'overview' && <OverviewHub progress={progress} onNavigate={handleNavigate} />}
        {activeView === 'curriculum' && (
          <CurriculumView
            selectedDomain={selectedDomain}
            onSelectDomain={setSelectedDomain}
            progress={progress}
            onToggleLesson={handleToggleLesson}
            onToggleFlashcard={handleToggleFlashcard}
            onOpenLabForDomain={(d) => handleNavigate('lab', d)}
          />
        )}
        {activeView === 'lab' && (
          <LabWorkbench
            initialDomain={selectedDomain}
            completedTaskIds={progress.completedLabTaskIds}
            onTasksCompleted={handleLabTasksCompleted}
          />
        )}
        {activeView === 'visualizers' && (
          <ProtocolVisualizers
            subnetSolved={progress.subnetSolved}
            subnetStreak={progress.subnetStreak}
            onSubnetAnswer={handleSubnetAnswer}
          />
        )}
        {activeView === 'exam' && (
          <ExamSimulator history={progress.examHistory} onRecordAttempt={handleRecordExam} />
        )}
      </main>

      <footer className="border-t border-[rgba(217,203,179,0.1)] py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 font-mono text-[11px] text-[#9A8F7D]">
          <span>CCNA Workbench · Cisco 200-301 v1.1 Exam Suite</span>
          <span>100% Client-Side Offline PWA · Zero Backend Required</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
