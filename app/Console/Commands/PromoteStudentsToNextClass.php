<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\StudentGroup;
use App\Models\Group;
use Illuminate\Support\Facades\DB;

class PromoteStudentsToNextClass extends Command
{
    protected $signature = 'students:promote {old_year_id} {new_year_id}';
    protected $description = 'ترقية الطلاب للصف الأعلى مع الحفاظ على التوزيع حسب الجنس والمجموعات المحددة';

    public function handle()
    {
        $oldYearId = $this->argument('old_year_id');
        $newYearId = $this->argument('new_year_id');

        $this->info("بدء عملية الترقية من العام الدراسي $oldYearId إلى $newYearId...");

        DB::beginTransaction();
        try {
            // Load all student groups with their group data and translations
            $studentGroups = StudentGroup::where('academic_year_id', $oldYearId)
                ->with(['group.translations' => function($query) {
                    $query->where('locale', 'ar');
                }])
                ->get();

            // Load all groups for the new academic year with translations
            $newYearGroups = Group::where('academic_year_id', $newYearId)
                ->with(['translations' => function($query) {
                    $query->where('locale', 'ar');
                }])
                ->get();

            // Organize new groups by class and type
            $newGroupsByClass = [];
            foreach ($newYearGroups as $group) {
                $classId = $group->study_class_id;
                $translation = $group->translations->first();
                $groupName = $translation ? $translation->name : '';

                if (!isset($newGroupsByClass[$classId])) {
                    $newGroupsByClass[$classId] = [];
                }

                $newGroupsByClass[$classId][] = [
                    'id' => $group->id,
                    'name' => $groupName,
                    'type' => $this->determineGroupType($groupName),
                    'number' => $this->extractGroupNumber($groupName),
                ];
            }

            $promoted = 0;
            $graduated = 0;
            $unassigned = 0;
            $counters = [];

            foreach ($studentGroups as $studentGroup) {
                $group = $studentGroup->group;
                if (!$group || !$group->study_class_id) continue;

                $currentClassId = $group->study_class_id;
                $studentId = $studentGroup->student_id;
                $translation = $group->translations->first();
                $currentGroupName = $translation ? $translation->name : '';

                // Graduation for 6th grade and above
                if ($currentClassId >= 6) {
                    $graduated++;
                    continue;
                }

                $nextClassId = $currentClassId + 1;
                $assignedGroupId = null;

                if (isset($newGroupsByClass[$nextClassId])) {
                    $currentGroupType = $this->determineGroupType($currentGroupName);
                    $currentGroupNumber = $this->extractGroupNumber($currentGroupName);

                    // Try to find matching group in next class
                    foreach ($newGroupsByClass[$nextClassId] as $newGroup) {
                        // For classes 1-3: match gender (بنين/بنات)
                        if ($currentClassId <= 3) {
                            if ($newGroup['type'] === $currentGroupType) {
                                $assignedGroupId = $newGroup['id'];
                                break;
                            }
                        }
                        // For class 4 to 5: match group number (4/1 → 5/1)
                        elseif ($currentClassId == 4 || $currentClassId == 5) {
                            if ($newGroup['number'] === $currentGroupNumber) {
                                $assignedGroupId = $newGroup['id'];
                                break;
                            }
                        }
                        // For class 3 to 4: distribute evenly across all groups
                        elseif ($currentClassId == 3) {
                            // We'll handle this case after the loop if not assigned yet
                            continue;
                        }
                    }

                    // Special handling for class 3 to 4 distribution
                    if ($currentClassId == 3 && !$assignedGroupId) {
                        $nextGroups = $newGroupsByClass[$nextClassId];
                        if (!empty($nextGroups)) {
                            if (!isset($counters[$nextClassId])) {
                                $counters[$nextClassId] = 0;
                            }
                            $groupIndex = $counters[$nextClassId] % count($nextGroups);
                            $assignedGroupId = $nextGroups[$groupIndex]['id'];
                            $counters[$nextClassId]++;
                        }
                    }
                }

                if ($assignedGroupId) {
                    $promoted++;
                } else {
                    $unassigned++;
                }

                // Create/update student record for new academic year
                StudentGroup::updateOrCreate(
                    ['student_id' => $studentId, 'academic_year_id' => $newYearId],
                    ['group_id' => $assignedGroupId]
                );
            }

            DB::commit();
            $this->info("اكتملت العملية بنجاح!");
            $this->line("- ✅ تم ترقية وتوزيع: $promoted طالب.");
            $this->line("- 🎓 تم تخرج (بدون مجموعة): $graduated طالب.");
            if ($unassigned > 0) {
                $this->warn("- ⚠️ لم يتم العثور على مجموعة في الصف التالي لـ: $unassigned طالب.");
            }

        } catch (\Exception $e) {
            DB::rollBack();
            $this->error('❌ حدث خطأ فادح: ' . $e->getMessage());
            $this->error('التفاصيل: ' . $e->getFile() . ':' . $e->getLine());
        }
    }

    private function determineGroupType($groupName)
    {
        if (strpos($groupName, 'بنين') !== false) {
            return 'boys';
        } elseif (strpos($groupName, 'بنات') !== false) {
            return 'girls';
        } else {
            return 'other';
        }
    }

    private function extractGroupNumber($groupName)
    {
        if (preg_match('/\(\d+ \/ (\d+)\)/', $groupName, $matches)) {
            return $matches[1];
        }
        return null;
    }
}