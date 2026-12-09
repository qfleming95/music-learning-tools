const fullQuestionCount = 3;

/** Count distinct questions in one repeated exercise. A retry keeps the same index. */
export function repeatedQuestionPrompt(index: number, full: string, short: string): string {
  return index < fullQuestionCount ? full : short;
}
