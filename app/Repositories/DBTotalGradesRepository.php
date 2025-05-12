<?php

namespace App\Repositories;
use App\RepositoryInterface\CrudRepositoryInterface;
use App\Models\TotalGrades;
use App\Models\TotalGradeRating;
use Illuminate\Support\Facades\App;

class DBTotalGradesRepository implements CrudRepositoryInterface
{
    private $totalGradeRepository;

    public function getAll()
    {
        return TotalGrades::get();
    }

    public function create(array $request)
    {
        $totalGrade = TotalGrades::create([
            'final_grade' => $request['final_grade'],
            'grading_type' => $request['grading_type'],
        ]);

        foreach ($request['grade_ids'] as $key => $gradeId) {
            TotalGradeRating::create([
                'total_grades_id'   => $totalGrade->id,
                'grade_settings_id' => $gradeId,
                'min_value'        => $request['min_value'][$key],
                'max_value'        => $request['max_value'][$key],
            ]);
        }

        return $totalGrade;
    }

    public function findById($id, $locale = null)
    {
        return TotalGrades::with('ratings')->findOrFail($id);
    }

    public function update(int $id, array $request)
    {
        $totalGrade = $this->findById($id);
        
        $totalGrade->update([
            'final_grade' => $request['final_grade'],
            'grading_type' => $request['grading_type'],
        ]);

        TotalGradeRating::where('total_grades_id', $id)->delete();

        foreach ($request['grade_ids'] as $key => $gradeId) {
            TotalGradeRating::create([
                'total_grades_id'   => $id,
                'grade_settings_id' => $gradeId,
                'min_value'        => $request['min_value'][$key],
                'max_value'        => $request['max_value'][$key],
            ]);
        }

        return $totalGrade;
    }

    public function delete(int $id)
    {
        $data = $this->findById($id);
        return $data->delete();
    }

    public function active(int $id, string $value)
    {
        $data = $this->findById($id);
        if (!$data)
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong during the process.')) );
        $data->active = ($value == 'true') ? 1 : 0;
        $data->save();
        if ($value == 'true')
            return response()->json( array('type' => 'success', 'text' => __('Record activated successfully.')) );
        return response()->json( array('type' => 'success', 'text' => __('Record deactivated successfully.')) );
    }

    public function getActiveRecords()
    {
        return TotalGrades::where('active', 1)
            ->get();
    }

}