<?php

namespace Modules\AdminRoleAuthModule\Repositories;
use Modules\AdminRoleAuthModule\RepositoryInterface\RolesRepositoryInterface;
use Spatie\Permission\Models\Role;
use Spatie\Permission\Models\Permission;
use Config;

class DBRolesRepository implements RolesRepositoryInterface
{
    protected $mainRoles;

    public function __construct()
    {
        $this->mainRoles = BASIC_ROLES_IDs;
    }

    public function getRoles()
    {
        return Role::get();
    }

    public function getRolesByGuard()
    {
        return Role::where('guard_name', auth()->getDefaultDriver())->get();
    }

    public function getPermissionsByGuard(string $guard = 'admin')
    {
        return Permission::where('guard_name', $guard)->get();
    }

    public function create(array $request)
    {
        $role = Role::create(['name' => $request['name'], 'guard_name' => $request['guard_name']]);
        $role->syncPermissions($request['permissions']);
        return $role;
    }

    public function findById($id)
    {
        return Role::with('permissions')->findOrFail($id);
    }

    public function findByName($name)
    {
        return Role::with('permissions')->where('name', $name)->first();
    }

    public function update(int $id, array $request)
    {
        if ($id == SUPER_ADMIN_ROLE_ID)
            return toastr()->error(__('This role cannot be updated because it is essential to the system.'));
        $role = $this->findById($id);
        $role['name'] = $request['name'];
        $role['guard_name'] = $request['guard_name'];
        $role->save();
        $permissions = Permission::whereIn('id', $request['permissions'])->get();
        $role->syncPermissions($permissions);
        return toastr()->success(__('Record successfully updated.')); 
    }

    public function delete(int $id)
    {
        $currentRole = auth()->guard('admin')->user()->getRoleNames()->first();
        $role = $this->findById($id);
        if ($role->name == $currentRole) 
            return toastr()->error(__('You cannot delete your own role.'));
        if (in_array($id, $this->mainRoles))
            return toastr()->error(__('This role cannot be deleted because it is essential to the system.'));
        $role->delete();
        return toastr()->success(__('Record successfully deleted.'));
    }
}
