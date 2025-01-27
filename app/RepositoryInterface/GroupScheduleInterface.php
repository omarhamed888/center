<?php

namespace App\RepositoryInterface;

interface GroupScheduleInterface {

    public function getGroupsHaveNoSchedules($group_id = null, $subject_id = null);
    
    public function getAll();

    public function create(array $request);

    public function findById(int $id);

    public function update(int $group_id, int $subject_id, array $request);

    public function delete(int $group_id, int $subject_id);
}
