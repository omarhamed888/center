import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  Users,
  Settings,
  GraduationCap,
  Wallet,
  BarChart3,
  FileSpreadsheet,
  Shield,
  UserCog,
  UserRound,
  School,
  Globe,
  Mail,
  Flame,
  FolderOpen,
  Building2,
  Layers,
  BookOpen,
  DoorOpen,
  Smile,
  BookMarked,
  Tags,
  ClipboardList,
  Receipt,
  BadgeDollarSign,
  CalendarRange,
  Award,
  ChartPie,
  UsersRound,
  CalendarDays,
  UserPlus,
  ClipboardCheck,
  Banknote,
  CircleDollarSign,
  ScrollText,
  Bell,
} from 'lucide-react';
import { G } from '../modules/catalog';

const byPath: Record<string, LucideIcon> = {
  '/': LayoutDashboard,
  '/users/roles': Shield,
  '/users/admins': UserCog,
  '/users/teachers': UserRound,
  '/users/students': GraduationCap,
  '/settings': Settings,
  '/settings/languages': Globe,
  '/settings/smtp': Mail,
  '/settings/firebase': Flame,
  '/settings/file-manager': FolderOpen,
  '/settings/departments': Building2,
  '/settings/study-classes': Layers,
  '/settings/subjects': BookOpen,
  '/settings/classrooms': DoorOpen,
  '/settings/student-behaviors': Smile,
  '/settings/daily-studies': BookMarked,
  '/settings/types': Tags,
  '/settings/homework-status': ClipboardList,
  '/settings/expenses-types': Receipt,
  '/settings/payment-status': BadgeDollarSign,
  '/settings/academic-years': CalendarRange,
  '/settings/grade-settings': Award,
  '/settings/total-grades': ChartPie,
  '/settings/subject-grades': Award,
  '/student-affairs/groups': UsersRound,
  '/student-affairs/group-schedules': CalendarDays,
  '/student-affairs/student-groups': UserPlus,
  '/student-affairs/group-sessions': ClipboardCheck,
  '/student-affairs/exam-enrollment': ScrollText,
  '/student-affairs/exam-grade': Award,
  '/financial/expenses': CircleDollarSign,
  '/financial/group-transactions': Banknote,
  '/financial/student-transactions': Wallet,
  '/financial/teacher-group-transactions': Banknote,
  '/sheets/transaction': FileSpreadsheet,
  '/sheets/exam-grades': FileSpreadsheet,
  '/sheets/attendance': FileSpreadsheet,
  '/sheets/students': FileSpreadsheet,
  '/sheets/late-dues': FileSpreadsheet,
  '/sheets/students-codes': FileSpreadsheet,
  '/integrations/notifications': Bell,
};

const byGroup: Record<string, LucideIcon> = {
  [G.main]: LayoutDashboard,
  [G.users]: Users,
  [G.settings]: Settings,
  [G.affairs]: School,
  [G.financial]: Wallet,
  [G.reports]: BarChart3,
  [G.sheets]: FileSpreadsheet,
  [G.authz]: Shield,
};

export function navIconForPath(path: string): LucideIcon {
  if (byPath[path]) return byPath[path];
  if (path.startsWith('/reports/')) return BarChart3;
  if (path.startsWith('/authorization/')) return Shield;
  return LayoutDashboard;
}

export function navIconForGroup(group: string): LucideIcon {
  return byGroup[group] ?? Layers;
}
