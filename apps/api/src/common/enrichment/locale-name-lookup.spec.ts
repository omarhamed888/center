import {
  loadLocaleNames,
  loadTeacherNames,
  loadGroupFkSnapshots,
  loadScheduleTeacherNames,
} from './locale-name-lookup';

describe('locale-name-lookup', () => {
  it('loads locale translation names for allowlisted tables and skips blanks', async () => {
    const query = jest.fn().mockResolvedValue([
      { id: 1, name: 'رياضيات' },
      { id: 2, name: '  ' },
      { id: 3, name: null },
    ]);
    const source = { query } as never;

    const names = await loadLocaleNames(source, 'subject', ['1', '2', '3', '1', null, ''], 'ar');
    expect([...names.entries()]).toEqual([['1', 'رياضيات']]);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('subject_translations'),
      ['1', '2', '3', 'ar'],
    );
  });

  it('returns empty maps when ids are empty', async () => {
    const query = jest.fn();
    const source = { query } as never;
    expect(await loadLocaleNames(source, 'group', [], 'ar')).toEqual(new Map());
    expect(await loadTeacherNames(source, [null, ''])).toEqual(new Map());
    expect(await loadGroupFkSnapshots(source, [])).toEqual(new Map());
    expect(await loadScheduleTeacherNames(source, [])).toEqual(new Map());
    expect(query).not.toHaveBeenCalled();
  });

  it('loads teacher names and group FK snapshots', async () => {
    const query = jest.fn()
      .mockResolvedValueOnce([{ id: 9, name: 'أحمد' }])
      .mockResolvedValueOnce([{
        id: 4,
        study_class_id: 2,
        classroom_id: 3,
        academic_year_id: 1,
      }]);
    const source = { query } as never;

    expect(await loadTeacherNames(source, ['9'])).toEqual(new Map([['9', 'أحمد']]));
    expect(await loadGroupFkSnapshots(source, ['4'])).toEqual(new Map([['4', {
      studyClassId: '2',
      classroomId: '3',
      academicYearId: '1',
    }]]));
  });

  it('loads schedule teacher names keyed by group:subject', async () => {
    const query = jest.fn().mockResolvedValue([
      { group_id: 1, subject_id: 2, teacher_name: 'سارة' },
      { group_id: 1, subject_id: 2, teacher_name: 'duplicate-ignored' },
    ]);
    const source = { query } as never;
    const names = await loadScheduleTeacherNames(source, [
      { groupId: '1', subjectId: '2' },
      { groupId: '1', subjectId: '2' },
    ]);
    expect(names.get('1:2')).toBe('سارة');
  });
});
