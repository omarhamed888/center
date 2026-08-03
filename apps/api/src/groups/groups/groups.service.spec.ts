import { GroupsService } from './groups.service';

describe('GroupsService helpers', () => {
  it('pairs subject_ids with teacher_ids by index and skips missing teachers', () => {
    const service = Object.create(GroupsService.prototype) as GroupsService;
    const pairs = (service as unknown as {
      pairSubjectTeachers: (
        subjectIds: string[],
        teacherIds: string[],
      ) => Array<{ subjectId: string; teacherId: string }>;
    }).pairSubjectTeachers(['10', '20', '30'], ['100']);
    expect(pairs).toEqual([
      { subjectId: '10', teacherId: '100' },
    ]);
  });
});
