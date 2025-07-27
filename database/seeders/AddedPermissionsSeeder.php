<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Permission;
use YlsIdeas\FeatureFlags\Facades\Features;

class AddedPermissionsSeeder extends Seeder
{
    /**
     * Run the database seeds.
     *
     * @return void
     */
    public function run()
    {
        $permissions = [
            // Departments
            'View Departments',
            'Create Departments',
            'Edit Departments',
            'Delete Departments',

            //Teachers
            'View Teachers',
            'Create Teachers',
            'Edit Teachers',
            'Delete Teachers',

            //Students
            'View Students',
            'Create Students',
            'Edit Students',
            'Delete Students',

            // Study Classes
            'View Study Classes',
            'Create Study Classes',
            'Edit Study Classes',
            'Delete Study Classes',

            // Total Grades
            'View Total Grades',
            'Create Total Grades',
            'Edit Total Grades',
            'Delete Total Grades',

            // Subjects
            'View Subjects',
            'Create Subjects',
            'Edit Subjects',
            'Delete Subjects',

            // Classrooms
            'View Classrooms',
            'Create Classrooms',
            'Edit Classrooms',
            'Delete Classrooms',

            // Student Behaviors
            'View Student Behaviors',
            'Create Student Behaviors',
            'Edit Student Behaviors',
            'Delete Student Behaviors',

            // Daily Studies
            'View Daily Studys',
            'Create Daily Studys',
            'Edit Daily Studys',
            'Delete Daily Studys',

            // Types
            'View Types',
            'Create Types',
            'Edit Types',
            'Delete Types',

            // Homework Status
            'View Homework Status',
            'Create Homework Status',
            'Edit Homework Status',
            'Delete Homework Status',

            // Grade Settings
            'View Grade Setting',
            'Create Grade Setting',
            'Edit Grade Setting',
            'Delete Grade Setting',

            // Groups
            'View Groups',
            'Create Groups',
            'Edit Groups',
            'Delete Groups',

            // Students Groups
            'View Students Groups',
            'Create Students Groups',
            'Edit Students Groups',
            'Delete Students Groups',

            // Expenses Types
            'View Expenses Types',
            'Create Expenses Types',
            'Edit Expenses Types',
            'Delete Expenses Types',

            // Payment Status
            'View Payment Status',
            /*'Create Payment Status',
            'Edit Payment Status',
            'Delete Payment Status',*/

            // Subject Grades
            // 'View Subject Grades',
            // 'Create Subject Grades',
            // 'Edit Subject Grades',
            // 'Delete Subject Grades',

            // Academic Years
            'View Academic Years',
            'Create Academic Years',
            'Edit Academic Years',
            'Delete Academic Years',

            // Group Schedules
            'View Group Schedules',
            'Create Group Schedules',
            'Edit Group Schedules',
            'Delete Group Schedules',

            // Expenses
            'View Expenses',
            'Create Expenses',
            'Edit Expenses',
            'Delete Expenses',

            // Exam Enrollment
            'View Exam Enrollment',
            'Create Exam Enrollment',
            'Edit Exam Enrollment',
            'Delete Exam Enrollment',

            // Exam Grades
            'View Exam Grades',
            'Create Exam Grades',
            'Edit Exam Grades',
            'Delete Exam Grades',

            // Group Sessions
            'View Group Sessions',
            'Create Group Sessions',
            'Edit Group Sessions',
            'Delete Group Sessions',
            'Edit Students Attendance',

            // Student Transactions
            'View Student Transactions',
            'Create Student Transactions',
            'Edit Student Transactions',
            'Delete Student Transactions',
            'Print Student Transactions',

            // Teacher Transactions
            'View Teacher Transactions',
            'Create Teacher Transactions',
            'Edit Teacher Transactions',
            'Delete Teacher Transactions',

            // Daily Follow-Up Settings
            'View Daily Follow-Up',
            'Create Daily Follow-Up',
            'Edit Daily Follow-Up',
            'Delete Daily Follow-Up',

            // Reports
            "View Expenses Report",
            "View Student Payment Report",
            "View Teacher Payment Report",
            "View Student Attendance Report",
            "View Student Daily Follow Up Report",
            "View Students Without Groups Report",
            "View Students With Groups Report",
            "View Students Grades Report",
            "View Students Report",
            "View Teachers Report",
            "View Schedules Report",
            "View Statistics Report",
            "View Track Financials Report",
            "View Full Report",
            "View Student In All Groups Report",
            "View Exam Grades Report",
            "View Monthly Student Report",

            //sheets
            "View Transactions Sheet",
            "View Exam Grades Sheet",
            "View Attendance Sheet",
            "View Students Sheet",
            "View Late Dues Sheet",
            "View Students Codes Sheet",
        ];

        $group_id = [
            2, 2, 2, 2, 
            1, 1, 1, 1, 
            1, 1, 1, 1,
            2, 2, 2, 2,
            2, 2, 2, 2, 
            2, 2, 2, 2, 
            2, 2, 2, 2, 
            2, 2, 2, 2,
            2, 2, 2, 2,
            2, 2, 2, 2, 
            2, 2, 2, 2, 
            2, 2, 2, 2,
            3, 3, 3, 3, 
            3, 3, 3, 3, 
            2, 2, 2, 2,
            2, 
            2, 2, 2, 2, 
                        3, 3, 3, 3,
            4, 4, 4, 4, 4,
            3, 3, 3, 3, 
            3, 3, 3, 3, 
            3, 3, 3, 3, 3,
            4, 4, 4, 4, 
            4, 4, 4, 4, 
            3, 3, 3, 3, 
            5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5,
            6, 6, 6, 6, 6, 6
        ];

        if (Features::accessible('track-financials-feature')) {
            $array = [
                "View Track Financials Report",
            ];
            $group_id_array = [
                5
            ];
            $permissions = array_merge($permissions, $array);
            $group_id = array_merge($group_id, $group_id_array);
        }

        $guards = config()->get('permission.guards');

        foreach ($guards as $key => $guard) {
            foreach($permissions as $permission_key => $permission){
                $row = Permission::updateOrCreate([
                    'name' => $permission,
                    'guard_name'=> $guard
                ],[
                    'name' => $permission,
                    'permission_group_id' => $group_id[$permission_key]
                ]);
            }
        }

    }
}
