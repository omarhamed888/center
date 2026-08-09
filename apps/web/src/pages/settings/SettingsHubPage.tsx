import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  Award,
  BellRing,
  BookOpen,
  Building2,
  CalendarRange,
  ChevronLeft,
  CircleDollarSign,
  ClipboardCheck,
  DoorOpen,
  FolderOpen,
  Globe2,
  GraduationCap,
  Layers3,
  Mail,
  Receipt,
  School,
  Settings2,
  Shapes,
  Smile,
  UserRoundCheck,
  WalletCards,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { PageHeader } from '../../components/PageHeader';
import { MODULE_VIEW_CELLS } from '../../modules/catalog';

type SettingsItem = {
  to: string;
  title: string;
  description: string;
  icon: LucideIcon;
};

type SettingsSection = {
  title: string;
  description: string;
  icon: LucideIcon;
  items: SettingsItem[];
};

const sections: SettingsSection[] = [
  {
    title: 'الدراسة والمركز',
    description: 'كل ما يخص هيكل المركز والسنة الدراسية',
    icon: School,
    items: [
      { to: '/settings/academic-years', title: 'العام الدراسي', description: 'مواعيد بداية ونهاية العام', icon: CalendarRange },
      { to: '/settings/departments', title: 'الشُّعب', description: 'تقسيمات الدراسة داخل المركز', icon: Building2 },
      { to: '/settings/study-classes', title: 'المراحل والصفوف', description: 'المراحل الدراسية المتاحة', icon: Layers3 },
      { to: '/settings/subjects', title: 'المواد الدراسية', description: 'المواد ورسوم الطلاب والمدرسين', icon: BookOpen },
      { to: '/settings/classrooms', title: 'القاعات', description: 'أماكن انعقاد المجموعات', icon: DoorOpen },
    ],
  },
  {
    title: 'الطلاب والمتابعة',
    description: 'الاختيارات المستخدمة أثناء متابعة الطلاب',
    icon: GraduationCap,
    items: [
      { to: '/settings/types', title: 'أنواع الطلاب', description: 'تصنيفات الطلاب المسجلة', icon: Shapes },
      { to: '/settings/student-behaviors', title: 'سلوكيات الطلاب', description: 'اختيارات تقييم السلوك', icon: Smile },
      { to: '/settings/daily-studies', title: 'المذاكرة اليومية', description: 'مستويات متابعة المذاكرة', icon: UserRoundCheck },
      { to: '/settings/homework-status', title: 'حالات الواجب', description: 'حالات إنجاز الواجب اليومي', icon: ClipboardCheck },
    ],
  },
  {
    title: 'المالية',
    description: 'الاختيارات المستخدمة في المصروفات والتحصيل',
    icon: WalletCards,
    items: [
      { to: '/settings/expenses-types', title: 'أنواع المصروفات', description: 'تصنيف مصروفات المركز', icon: Receipt },
      { to: '/settings/payment-status', title: 'حالات الدفع', description: 'حالات سداد الطلاب', icon: CircleDollarSign },
    ],
  },
  {
    title: 'الدرجات والامتحانات',
    description: 'التقديرات المستخدمة في نتائج الطلاب',
    icon: Award,
    items: [
      { to: '/settings/grade-settings', title: 'تقديرات الامتحانات', description: 'أسماء وألوان التقديرات', icon: Award },
      { to: '/settings/total-grades', title: 'تقديرات المجموع الكلي', description: 'حدود التقدير النهائي', icon: GraduationCap },
    ],
  },
];

const advancedItems: SettingsItem[] = [
  { to: '/settings/languages', title: 'اللغة', description: 'اللغات المتاحة واتجاه الكتابة', icon: Globe2 },
  { to: '/settings/smtp', title: 'إرسال البريد', description: 'ربط البريد المستخدم لإرسال الرسائل', icon: Mail },
  { to: '/settings/firebase', title: 'إشعارات التطبيق', description: 'ربط خدمة الإشعارات بالتطبيق', icon: BellRing },
  { to: '/settings/file-manager', title: 'ملفات النظام', description: 'إدارة الملفات والمجلدات المحفوظة', icon: FolderOpen },
];

export function SettingsHubPage() {
  const { canView } = useAuth();
  const canOpen = (item: SettingsItem) => {
    const resourceKey = MODULE_VIEW_CELLS[item.to];
    return Boolean(resourceKey && canView(resourceKey));
  };

  const visibleSections = sections
    .map((section) => ({ ...section, items: section.items.filter(canOpen) }))
    .filter((section) => section.items.length > 0);
  const visibleAdvanced = advancedItems.filter(canOpen);

  return (
    <div className="settings-hub">
      <PageHeader
        title="الإعدادات"
        subtitle="اختر القسم الذي تريد تعديله؛ تم ترتيب الخيارات حسب الاستخدام اليومي."
      />

      {visibleSections.length > 0 ? (
        <div className="settings-section-grid">
          {visibleSections.map((section) => {
            const SectionIcon = section.icon;
            return (
              <section className="settings-section panel" key={section.title}>
                <header className="settings-section-header">
                  <span className="settings-section-icon" aria-hidden>
                    <SectionIcon size={20} />
                  </span>
                  <div>
                    <h2>{section.title}</h2>
                    <p>{section.description}</p>
                  </div>
                </header>
                <div className="settings-link-list">
                  {section.items.map((item) => (
                    <SettingsLink item={item} key={item.to} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="panel empty">
          <Settings2 size={24} aria-hidden />
          <p>لا توجد إعدادات متاحة لصلاحيات حسابك.</p>
        </div>
      )}

      {visibleAdvanced.length > 0 ? (
        <details className="settings-advanced panel">
          <summary>
            <span className="settings-section-icon settings-section-icon--advanced" aria-hidden>
              <Wrench size={19} />
            </span>
            <span>
              <strong>إعدادات متقدمة</strong>
              <small>لا تحتاج لتعديلها أثناء الاستخدام اليومي</small>
            </span>
            <ChevronLeft className="settings-advanced-chevron" size={18} aria-hidden />
          </summary>
          <div className="settings-link-list settings-link-list--advanced">
            {visibleAdvanced.map((item) => (
              <SettingsLink item={item} key={item.to} />
            ))}
          </div>
        </details>
      ) : null}
    </div>
  );
}

function SettingsLink({ item }: { item: SettingsItem }) {
  const ItemIcon = item.icon;
  return (
    <Link className="settings-link" to={item.to}>
      <span className="settings-link-icon" aria-hidden>
        <ItemIcon size={18} />
      </span>
      <span className="settings-link-copy">
        <strong>{item.title}</strong>
        <small>{item.description}</small>
      </span>
      <ChevronLeft className="settings-link-arrow" size={17} aria-hidden />
    </Link>
  );
}
