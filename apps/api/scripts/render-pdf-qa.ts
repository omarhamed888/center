import { mkdir, writeFile } from 'fs/promises';
import { dirname, resolve } from 'path';
import { PdfDocumentService } from '../src/pdf/pdf-document.service';

async function main(): Promise<void> {
  const requested = process.argv[2] || '../../tmp/pdfs/phase7-pdf-qa.pdf';
  const output = resolve(process.cwd(), requested);
  const rows = Array.from({ length: 42 }, (_, index) => ({
    student: ['أحمد محمد علي', 'سارة محمود حسن', 'Omar Salem'][index % 3],
    group: index % 2 === 0 ? 'الصف الأول أ' : 'Grade 1 B',
    subject: ['اللغة العربية', 'Mathematics', 'العلوم'][index % 3],
    status: index % 4 === 0 ? 'غائب' : 'Present',
    grade: index % 4 === 0 ? null : 70 + (index % 30),
  }));
  const pdf = await new PdfDocumentService().create({
    title: 'تقرير الطلاب | Students Report',
    subtitle: 'Phase 7 PDF export visual verification',
    metadata: { Group: 'الصف الأول أ', Month: 'August 2026', Records: rows.length },
    generatedAt: new Date('2026-08-03T10:00:00.000Z'),
    sections: [{
      title: 'الحضور والدرجات | Attendance & Grades',
      columns: [
        { key: 'student', label: 'الطالب | Student', weight: 1.8 },
        { key: 'group', label: 'المجموعة | Group', weight: 1.4 },
        { key: 'subject', label: 'المادة | Subject', weight: 1.4 },
        { key: 'status', label: 'الحضور | Status', weight: 1 },
        { key: 'grade', label: 'الدرجة | Grade', weight: 0.8, align: 'center' },
      ],
      rows,
      totals: { Records: rows.length, Present: 31, Absent: 11 },
    }],
  });
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, pdf);
  process.stdout.write(`${output}\n`);
}

void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
});
