import { MAX_STUDENTS_PER_CLASS, type ClassId } from "./ges";
import type { Student } from "./store";

export function canAddManualLearner(name: string, classCount: number): boolean {
  return !!name.trim() && classCount < MAX_STUDENTS_PER_CLASS;
}

export function manualLearner(id: string, name: string, classId: ClassId, admissionNo: string, dob = ""): Student {
  return {
    id, name: name.trim(), classId, admissionNo: admissionNo.trim(),
    ...(dob ? { dob } : {}),
    attendance: "", scores: {}, conduct: "", interest: "", remark: "",
  };
}