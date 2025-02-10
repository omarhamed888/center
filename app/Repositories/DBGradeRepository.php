<?php

namespace App\Repositories;
use App\RepositoryInterface\GradeRepositoryInterface;
use Illuminate\Support\Facades\App;
use App\Models\Grade;
use App\Models\Subject;

class DBGradeRepository implements GradeRepositoryInterface
{
    private $subjectRepository;

    public function __construct()
    {
        $this->subjectRepository = App::make('SubjectCrudRepository');
    }

    // public function getSubjectsHaveNoGrades($subject_id = null)
    // {
    //     $data = Subject::withTranslation()
    //         ->with(['department' => function ($query) {
    //             $query->withTranslation();
    //         }])
    //         ->with(['grades' => function ($query) {
    //             $query->withTranslation();
    //         }])
    //         ->where('active', 1)
    //         ->whereDoesntHave('grades');
    //     if ($subject_id)
    //         $data->orWhere('id', $subject_id);
    //     return $data->get();
    // }
    public function getExamsHaveNoGrades($subject_id = null){

    }

    public function getAll()
    {
        return Subject::withTranslation()
            ->whereHas('grades')
            ->with(['grades' => function ($query) {
                $query->withTranslation();
            }])
            ->get();
    }

    public function create(array $request)
    {
        $subject = $this->subjectRepository->findById($request['subject_id']);
        $subject->final_grade = $request['final_grade'];
        $subject->grading_type = $request['grading_type'];
        $subject->save();
        $locale = getDefaultLanguageCode();
        foreach ($request['name'] as $key => $value) {
            $data = [
                'subject_id' => $request['subject_id'],
                'color'      => $request['color'][$key],
                'min_value'  => $request['min_value'][$key],
                'max_value'  => $request['max_value'][$key],
                $locale => [
                    'name' => $value
                ]
            ];
            Grade::create($data);
        }
        
        return $request['subject_id'];
    }

    public function findById($id)
    {
        return Subject::withTranslation()
            ->where('id', $id)
            ->whereHas('grades')
            ->with(['grades' => function ($query) {
                    $query->withTranslation();
                }])
            ->first();
    }

    public function update(int $id, array $request)
    {
        $this->delete($id);
        return $this->create($request);
    }

    public function delete(int $id)
    {
        $data = $this->findById($id);
        return $data->grades()->delete();
    }

}
