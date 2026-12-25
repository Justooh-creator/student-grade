export function staffJoinPayload(teacherName: string, schoolName: string, noticeId: string) {
  return { title: "New Staff Joined", body: `${teacherName} has joined ${schoolName}'s School Cloud.`, url: "/school-cloud", tag: `edureport-staff-${noticeId}` };
}
/** Recipient membership, not a device's last school label, determines who receives the alert. */
export function headteacherIds(members: readonly { user_id: string; role: string }[]): string[] {
  return [...new Set(members.filter((m) => m.role === "headteacher").map((m) => m.user_id))];
}
