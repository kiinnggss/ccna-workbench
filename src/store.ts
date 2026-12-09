import type { WorkbenchProgress } from '../types';

const STORAGE_KEY = 'ccna_workbench_v1_progress';

export function createInitialProgress(): WorkbenchProgress {
  return {
    completedLessonIds: [],
    completedLabTaskIds: [],
    masteredFlashcardIds: [],
    subnetSolved: 0,
    subnetStreak: 0,
    bestSubnetStreak: 0,
    examHistory: [],
    totalXp: 0,
  };
}

export function loadProgress(): WorkbenchProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProgress();
    const parsed = JSON.parse(raw) as Partial<WorkbenchProgress>;
    return {
      ...createInitialProgress(),
      ...parsed,
    };
  } catch {
    return createInitialProgress();
  }
}

export function saveProgress(progress: WorkbenchProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}
