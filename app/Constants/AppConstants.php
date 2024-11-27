<?php

namespace App\Constants;

class AppConstants
{
    public static function init()
    {
        if (!defined('SUPER_ADMIN_ROLE_ID')) {
            define('SUPER_ADMIN_ROLE_ID', 1);
        }
        if (!defined('REGION_ADMIN_ROLE_ID')) {
            define('TEACHER_ADMIN_ROLE_ID', 2);
        }
        if (!defined('BRANCH_ADMIN_ROLE_ID')) {
            define('STUDENT_ADMIN_ROLE_ID', 3);
        }
        if (!defined('BASIC_ROLES_IDs')) {
            define('BASIC_ROLES_IDs', [1, 2, 3]);
        }
    }
}
