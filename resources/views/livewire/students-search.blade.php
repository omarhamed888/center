<div>
    <div class="form-group mb-3">
        <label for="group_id">Select Group</label>
        <select wire:model="groupId" class="form-control">
            <option value="">Select a Group</option>
            @foreach($groups as $group)
                <option value="{{ $group->id }}" {{ $group->id == $groupId ? 'selected' : '' }}>
                    {{ $group->name }}
                </option>
            @endforeach
        </select>
    </div>

    @if(count($selectedStudents))
        <h3 class="mt-4">Selected Students</h3>
        <table class="table table-bordered">
            <thead>
                <tr>
                    <th>Name</th>
                    <th>Code</th>
                    <th>Action</th>
                </tr>
            </thead>
            <tbody>
                @foreach($selectedStudents as $id => $student)
                    <tr>
                        <td>{{ $student['name'] }}</td>
                        <td>{{ $student['code'] }}</td>
                        <td class="text-center">
                            <button class="btn btn-sm btn-danger" wire:click.prevent="removeStudent({{ $id }})">
                                <i class="fas fa-trash"></i> Remove
                            </button>
                        </td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    <div class="mb-3">
        <input
            type="text"
            class="form-control"
            placeholder="Search..."
            wire:model.live="search"
        />
    </div>

    <table class="table table-bordered">
        <thead>
            <tr>
                <th>Name</th>
                <th>Code</th>
                <th>Action</th>
            </tr>
        </thead>
        <tbody>
            @forelse($students as $student)
                <tr>
                    <td>{{ $student->name }}</td>
                    <td>{{ $student->code }}</td>
                    <td class="text-center">
                        <button class="btn btn-sm btn-success" wire:click.prevent="addStudent({{ $student->id }})"
                            {{ in_array($student->id, $selectedStudents) ? 'disabled' : '' }}>
                            <i class="fas fa-plus"></i> Add
                        </button>
                    </td>
                </tr>
            @empty
                <tr>
                    <td colspan="3" class="text-center">No Students Found</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <div class="mt-3">
        {{ $students->links() }}
    </div>



    @include('adminroleauthmodule::includes.save-buttons')
</div>
