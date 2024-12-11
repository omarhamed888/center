<?php

namespace App\Constants;

class AppConstants
{
    public static function init()
    {
        if (!defined('SUPER_ADMIN_ROLE_ID')) {
            define('SUPER_ADMIN_ROLE_ID', 1);
        }
        if (!defined('EMPLOYEE_ADMIN_ROLE_ID')) {
            define('EMPLOYEE_ADMIN_ROLE_ID', 2);
        }
        if (!defined('UPPER_ROLES_IDs')) {
            define('UPPER_ROLES_IDs', [1]);
        }
        if (!defined('BASIC_ROLES_IDs')) {
            define('BASIC_ROLES_IDs', [1, 2]);
        }
        if (!defined('WEEK_DAYES')) {
            define('WEEK_DAYES', [ __('Sunday'), __('Monday'), __('Tuesday'), __('Wednesday'), __('Thursday'), __('Friday'), __('Saturday')]);
        }
    }
}
