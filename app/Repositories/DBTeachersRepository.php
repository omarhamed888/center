<?php

namespace App\Repositories;
use App\RepositoryInterface\TeacherRepositoryInterface;
use App\Models\Teacher;
use Illuminate\Support\Facades\Hash;
use App\Traits\ImageTrait;

class DBTeachersRepository implements TeacherRepositoryInterface
{
    use ImageTrait;

    public function getAll()
    {
        return Teacher::with('roles')
            ->select(['id', 'code', 'name', 'user_name', 'phone', 'active'])
            ->get();
    }

    public function create(array $request)
    {
        $request['salary'] = $request['salary'] ?? 0;
        if (isset($request['image']))
            $request['image'] = $this->verifyAndUpload($request, 'image', 'teachers');
        $request['password'] = $request['password']
            ? Hash::make($request['password'])
            : Hash::make("123456789");
        $teacher = Teacher::create($request);
        $teacher->syncRoles($request['role']);
        return $teacher;
    }

    public function findById($id)
    {
        return Teacher::with('roles')->findOrFail($id);
    }

    public function update(int $id, array $request)
    {
        $teacher = $this->findById($id);
        $request['salary'] = isset($request['salary']) && $request['salary'] !== '' ? $request['salary'] : 0;
        if(isset($request['image'])) {
            if ($teacher->getRawOriginal('image') != null)
                $this->deleteFile('teachers/'.$teacher->getRawOriginal('image'));
            $request['image'] = $this->verifyAndUpload($request, 'image', 'teachers');
        }
        $request['password'] = $request['password']
            ? Hash::make($request['password'])
            : $teacher->password;
        $teacher->syncRoles($request['role']);
        return $teacher->update($request);
    }

    public function delete(int $id)
    {
        if (auth()->guard('teacher')->id() == $id)
            return false;
        $teacher = $this->findById($id);
        if ($teacher->getRawOriginal('image') != null)
            $this->deleteFile('teachers/'.$teacher->getRawOriginal('image'));
        return $teacher->delete();
    }

    public function active(int $id, string $value)
    {
        if (auth()->guard('teacher')->id() == $id)
            return response()->json( array('type' => 'error', 'text' => __('You cannot deactivate your own account.')) );
        $teacher = $this->findById($id);
        if (!$teacher)
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong during the process.')) );
        $teacher->active = ($value == 'true') ? 1 : 0;
        $teacher->save();
        if ($value == 'true')
            return response()->json( array('type' => 'success', 'text' => __('Record activated successfully.')) );
        return response()->json( array('type' => 'success', 'text' => __('Record deactivated successfully.')) );
    }

    public function updateAccount(array $request)
    {
        $teacher = auth()->guard('teacher')->user();
        if(isset($request['image'])) {
            if ($teacher->getRawOriginal('image') != null)
                $this->deleteFile('teachers/'.$teacher->getRawOriginal('image'));
            $request['image'] = $this->verifyAndUpload($request, 'image', 'teachers');
        }
        return $teacher->update($request);
    }

    public function updatePassword(array $request)
    {
        $teacher = auth()->guard('teacher')->user();
        $hashedPassword = $teacher->password;
        if (Hash::check($request['oldpassword'] , $hashedPassword )) {
            if (! Hash::check($request['password'] , $hashedPassword)) {
                $teacher->password = Hash::make($request['password']);
                return $teacher->save();
            } else{
                toastr()->error(__('New password can not be the old password!'));
                return false;
            }

        } else{
            toastr()->error(__('Old password does not matched.'));
            return false;
        }
    }

    public function getActiveRecords()
    {
        return Teacher::where('active', 1)
            ->get();
    }
}
