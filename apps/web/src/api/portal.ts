import { apiFetch } from './client';

export type PortalMe = {
  principal: { type: 'admin' | 'teacher' | 'student'; id: string };
  profile: {
    id: string;
    name: string;
    code: string;
    user_name: string | null;
    phone: string | null;
    email: string | null;
    active: boolean;
  } | null;
};

export type TeacherSummary = {
  profile: PortalMe['profile'];
  groups: Array<{
    group_id: string;
    group_name: string;
    subject_id: string | null;
    subject_name: string | null;
    academic_year_id: string | null;
  }>;
};

export type StudentSummary = {
  profile: PortalMe['profile'];
  groups: Array<{
    group_id: string;
    group_name: string;
    academic_year_id: string | null;
  }>;
  notifications: {
    unread_count: number;
    recent: Array<{
      id: string;
      message: string;
      seen: boolean;
      created_at: string | null;
    }>;
  };
};

export function portalMe() {
  return apiFetch<PortalMe>('/portal/me');
}

export function teacherSummary() {
  return apiFetch<TeacherSummary>('/portal/teacher/summary');
}

export function studentSummary() {
  return apiFetch<StudentSummary>('/portal/student/summary');
}
