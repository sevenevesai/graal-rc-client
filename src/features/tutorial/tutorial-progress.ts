const STORAGE_KEY = 'graal-rc-tutorial-progress';

export function loadCompletedTutorials(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    const completed = (stored as { completedTutorials?: unknown }).completedTutorials;
    return Array.isArray(completed) ? completed.map(String) : [];
  } catch (error) {
    console.warn('Ignoring unreadable tutorial progress:', error);
    return [];
  }
}

export function saveCompletedTutorials(completedTutorials: readonly string[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ completedTutorials }));
}
