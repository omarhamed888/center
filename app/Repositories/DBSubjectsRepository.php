<?php

namespace App\Repositories;
use App\RepositoryInterface\CrudRepositoryInterface;
use App\Models\Subject;

class DBSubjectsRepository implements CrudRepositoryInterface
{
    public function getAll()
    {
        return Subject::withTranslation()
            ->with(['department' => function ($query) {
                $query->withTranslation();
            }])
            ->with(['grades' => function ($query) {
                $query->withTranslation();
            }])
            ->select(['id', 'active', 'department_id', 'teacher_id'])
            ->get();
    }

    public function create(array $request)
    {
        $locale = getDefaultLanguageCode();
        $data = [
            'department_id' => $request['department_id'],
            'teacher_id' => $request['teacher_id'],
            'payment_teacher' => $request['payment_teacher'] ?? 0,
            $locale => [
                'name' => $request['name']
            ]
        ];
        return Subject::create($data);
    }

    public function findById($id, $locale = null)
    {
        return Subject::withTranslation($locale)
            ->with(['department' => function ($query) {
                $query->withTranslation();
            }])
            ->with(['grades' => function ($query) {
                $query->withTranslation();
            }])
            ->findOrFail($id);
    }

    public function update(int $id, array $request)
    {
        $subject = $this->findById($id, $request['locale']);
        
        $subject->translateOrNew($request['locale'])->name = $request['name'];
        $subject->department_id = $request['department_id'];
        $subject->teacher_id = $request['teacher_id'];
        $subject->payment_teacher = $request['payment_teacher'] ?? 0.00;
        return $subject->save();
    }

    public function delete(int $id)
    {
        $subject = $this->findById($id);
        return $subject->delete();
    }

    public function active(int $id, string $value)
    {
        $subject = $this->findById($id);
        if (!$subject)
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong during the process.')) );
        $subject->active = ($value == 'true') ? 1 : 0;
        $subject->save();
        if ($value == 'true')
            return response()->json( array('type' => 'success', 'text' => __('Record activated successfully.')) );
        return response()->json( array('type' => 'success', 'text' => __('Record deactivated successfully.')) );
    }

    public function getActiveRecords()
    {
        return Subject::withTranslation()
            ->with(['department' => function ($query) {
                $query->withTranslation();
            }])
            ->with(['grades' => function ($query) {
                $query->withTranslation();
            }])
            ->whereHas('teacher')
            ->where('active', 1)
            ->get();
    }

}
