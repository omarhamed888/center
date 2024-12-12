<div>
    <div class="form-group mb-3">
        <label for="group_id">Select Group</label>
        <select id="group_id" class="form-control" wire:model="groupId">
            <option value="">Select a group</option>
            @foreach($groups as $group)
                <option value="{{ $group->id }}" @if($group->id == $groupId) selected @endif>
                    {{ $group->name }}
                </option>
            @endforeach
        </select>
        @error('groupId') <span class="text-danger">{{ $message }}</span> @enderror
    </div>

    <div class="mt-4">
        <h4>Group Students</h4>
        <table class="table table-bordered">
            <thead>
                <tr>
                    <th>Name</th>
                    <th>Code</th>
                    <th>Action</th>
                </tr>
            </thead>
            <tbody>
                @foreach($groupStudents as $student)
                    <tr>
                        <td>{{ $student['name'] }}</td>
                        <td>{{ $student['code'] }}</td>
                        <td>
                            <button class="btn btn-sm btn-danger" wire:click.prevent="removeStudent({{ $student['id'] }})">
                                <i class="fas fa-trash"></i> Remove
                            </button>
                        </td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    </div>

    <div class="mt-4">
        <h4>Add New Students</h4>
        <input type="text" class="form-control mb-3" placeholder="Search..." wire:model.live="search" />

        <table class="table table-bordered">
            <thead>
                <tr>
                    <th>Name</th>
                    <th>Code</th>
                    <th>Action</th>
                </tr>
            </thead>
            <tbody>
                @foreach($allStudents as $student)
                    <tr>
                        <td>{{ $student->name }}</td>
                        <td>{{ $student->code }}</td>
                        <td>
                            <button class="btn btn-sm btn-success" wire:click.prevent="addStudent({{ $student->id }})">
                                <i class="fas fa-plus"></i> Add
                            </button>
                        </td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    </div>

    <div class="mt-4">
        <button class="btn btn-primary" wire:click.prevent="saveGroupStudents">Save Students</button>
    </div>
</div>
