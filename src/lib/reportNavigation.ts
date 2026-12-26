/** Reports opens one learner only after the teacher picks that learner on the SBA screen; otherwise it keeps the class list. */
export function activeReportLearner(pathname: string, classId: string, selectedId: string | undefined, learners: readonly { id: string; classId: string }[]): string | undefined {
  if (pathname !== "/sba-details" || !selectedId) return undefined;
  return learners.find((s) => s.classId === classId && s.id === selectedId)?.id;
}
export function canInviteStaff(role: string | undefined, developer = false): boolean {
  return role === "headteacher" || developer;
}
