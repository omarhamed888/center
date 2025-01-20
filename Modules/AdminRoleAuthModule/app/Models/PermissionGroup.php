<?php

namespace Modules\AdminRoleAuthModule\Models;

use Illuminate\Database\Eloquent\Model;
use Astrotomic\Translatable\Contracts\Translatable as TranslatableContract;
use Astrotomic\Translatable\Translatable;

class PermissionGroup extends Model implements TranslatableContract
{
    use Translatable;

    protected $table = 'permission_groups';

    public $translationModel = 'Modules\AdminRoleAuthModule\Models\PermissionGroupTranslation';

    public $translatedAttributes = ['group_name'];

}
