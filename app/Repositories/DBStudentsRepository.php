<?php

namespace App\Repositories;
use App\RepositoryInterface\StudentRepositoryInterface;
use App\Models\Student;
use Illuminate\Support\Facades\Hash;
use App\Traits\ImageTrait;
use TaylorNetwork\UsernameGenerator\Generator;
use App\Models\StudentGroup;
use App\Models\Group;
use App\Rules\UniqueStudentSchedule;

class DBStudentsRepository implements StudentRepositoryInterface
{
    use ImageTrait;

    public function getAll()
    {
        return Student::with('roles')
            ->select(['id', 'code', 'name', 'user_name', 'phone', 'active'])
            ->get();
    }

    public function create(array $request)
    {
        if (isset($request['image'])) 
            $request['image'] = $this->verifyAndUpload($request, 'image', 'students');
        
        $request['password'] = $request['password']
            ? Hash::make($request['password'])
            : Hash::make("123456789");

        $student = Student::create($request);
        $student->syncRoles($request['role']);
        
        if (isset($request['group_ids']) && is_array($request['group_ids'])) {
            foreach ($request['group_ids'] as $group_id) {
                $group = Group::find($group_id);

                $rule = new UniqueStudentSchedule($student->id, $group->id);
                if (!$rule->passes('groupId', $group->id)) {
                    toastr()->error(__("Conflict detected in Group",[
                        'group' => $group->name
                    ]));
                    continue; 
                }

                StudentGroup::create([
                    'student_id' => $student->id,
                    'group_id' => $group->id,
                    'academic_year_id' => $group->academic_year_id,
                ]);
            }
        }

        return $student;
    }

    public function findById($id)
    {
        return Student::with('roles')->findOrFail($id);
    }

    public function update(int $id, array $request)
    {
        $student = $this->findById($id);

        if (isset($request['image'])) {
            if ($student->getRawOriginal('image') != null) {
                $this->deleteFile('students/' . $student->getRawOriginal('image'));
            }
            $request['image'] = $this->verifyAndUpload($request, 'image', 'students');
        }

        $request['password'] = $request['password']
            ? Hash::make($request['password'])
            : $student->password;

        $student->syncRoles($request['role']);

        if (isset($request['group_ids']) && is_array($request['group_ids'])) {
            $student->student_group()->delete();

            foreach ($request['group_ids'] as $group_id) {
                $group = Group::find($group_id);

                $rule = new UniqueStudentSchedule($student->id, $group->id);
                if (!$rule->passes('groupId', $group->id)) {
                    toastr()->error(__("Conflict detected in Group", [
                        'group' => $group->name
                    ]));
                    continue;
                }

                StudentGroup::create([
                    'student_id' => $student->id,
                    'group_id' => $group->id,
                    'academic_year_id' => $group->academic_year_id,
                ]);
            }
        }

        return $student->update($request);
    }


    public function delete(int $id)
    {
        if (auth()->guard('student')->id() == $id)
            return false;
        $student = $this->findById($id);
        if ($student->getRawOriginal('image') != null) 
            $this->deleteFile('students/'.$student->getRawOriginal('image'));
        return $student->delete();
    }

    public function active(int $id, string $value)
    {
        if (auth()->guard('student')->id() == $id)
            return response()->json( array('type' => 'error', 'text' => __('You cannot deactivate your own account.')) );
        $student = $this->findById($id);
        if (!$student)
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong during the process.')) );
        $student->active = ($value == 'true') ? 1 : 0;
        $student->save();
        if ($value == 'true') 
            return response()->json( array('type' => 'success', 'text' => __('Record activated successfully.')) );
        return response()->json( array('type' => 'success', 'text' => __('Record deactivated successfully.')) );
    }

    public function updateAccount(array $request)
    {
        $student = auth()->guard('student')->user();
        if(isset($request['image'])) {
            if ($student->getRawOriginal('image') != null)
                $this->deleteFile('students/'.$student->getRawOriginal('image'));
            $request['image'] = $this->verifyAndUpload($request, 'image', 'students');
        }
        return $student->update($request);
    }

    public function updatePassword(array $request)
    {
        $student = auth()->guard('student')->user();
        $hashedPassword = $student->password;
        if (Hash::check($request['oldpassword'] , $hashedPassword )) {
            if (! Hash::check($request['password'] , $hashedPassword)) {
                $student->password = Hash::make($request['password']);
                return $student->save();
            } else{
                toastr()->error(__('New password can not be the old password!'));
                return false;
            }
    
        } else{
            toastr()->error(__('Old password does not matched.'));
            return false;
        }
    }
}
