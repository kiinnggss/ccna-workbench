import { useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { OverviewHub } from './components/OverviewHub';
import { CurriculumView } from './components/CurriculumView';
import { PacketTracerStudio } from './components/PacketTracerStudio';
import { ProtocolVisualizers } from './components/ProtocolVisualizers';
import { ExamSimulator } from './components/ExamSimulator';
import { loadProgress, saveProgress } from './store';
import type { DomainId, ExamAttemptRecord, VisualizerTab, WorkbenchProgress, WorkspaceView } from './types';

export function App() {
  const [activeView, setActiveView] = useState<WorkspaceView>('overview');
  const [selectedDomain, setSelectedDomain] = useState<DomainId>('fundamentals');
  const [selectedVisualizer, setSelectedVisualizer] = useState<VisualizerTab>('osi');
  const [selectedPtLabId, setSelectedPtLabId] = useState<string | null>('pt-lab-osi-simulation');
  const [returnLessonLabel, setReturnLessonLabel] = useState<string | null>(null);
  const [progress, setProgress] = useState<WorkbenchProgress>(() => loadProgress());

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  const handleNavigate = (
    view: WorkspaceView,
    domainId?: DomainId,
    visualizerTab?: VisualizerTab,
    ptLabId?: string,
  ) => {
    if (domainId) setSelectedDomain(domainId);
    if (visualizerTab) setSelectedVisualizer(visualizerTab);
    if (ptLabId) {
      setSelectedPtLabId(ptLabId);
      setReturnLessonLabel(null);
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLaunchPacketTracerFromLesson = (ptLabId: string, lessonLabel: string) => {
    setSelectedPtLabId(ptLabId);
    setReturnLessonLabel(lessonLabel);
    setActiveView('lab');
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
    <div className="min-h-screen flex flex-col bg-[#F7F7F3] text-[#161A17]">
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
            onLaunchPacketTracerLab={handleLaunchPacketTracerFromLesson}
          />
        )}
        {activeView === 'lab' && (
          <PacketTracerStudio
            initialLabId={selectedPtLabId}
            returnLessonLabel={returnLessonLabel}
            onReturnToLesson={
              returnLessonLabel
                ? () => {
                    setActiveView('curriculum');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                : undefined
            }
            completedTaskIds={progress.completedLabTaskIds}
            onTasksCompleted={handleLabTasksCompleted}
          />
        )}
        {activeView === 'visualizers' && (
          <ProtocolVisualizers
            initialTab={selectedVisualizer}
            subnetSolved={progress.subnetSolved}
            subnetStreak={progress.subnetStreak}
            onSubnetAnswer={handleSubnetAnswer}
          />
        )}
        {activeView === 'exam' && (
          <ExamSimulator history={progress.examHistory} onRecordAttempt={handleRecordExam} />
        )}
      </main>

      <footer className="border-t border-[#161A17]/[0.09] py-6 mt-12 bg-[#F7F7F3]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#5F6862]">
          <span>CCNA Workbench · Cisco 200-301 v1.1 Academy &amp; Packet Tracer Studio</span>
          <span>Offline-capable client PWA</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
