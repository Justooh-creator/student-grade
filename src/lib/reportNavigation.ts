/** Only the active SBA screen carries a learner into Reports; other screens keep the class list. */
export function activeReportLearner(pathname: string, classId: string, selectedId: string | undefined, learners: readonly { id: string; classId: string }[]): string | undefined {
  if (pathname !== "/sba-details") return undefined;
  const sameClass = learners.filter((s) => s.classId === classId);
  return sameClass.find((s) => s.id === selectedId)?.id ?? sameClass[0]?.id;
}
export function canInviteStaff(role: string | undefined, developer = false): boolean {
  return role === "headteacher" || developer;
}
