<div>
    <div wire:loading wire:target="groupId" class="text-center mg-b-20 mb-4 mt-2 w-100">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{__('Loading...')}}</span>
        </div>
    </div>
    
    <div class="form-group mb-3 col-6">
        <label for="group_id">{{__('Select Group')}}</label>
        <select name="group_id" wire:model="groupId" class="form-control" wire:change="loadGroupDetails" required>
            <option value="">{{__('Select Group')}}</option>
            @foreach($dataGroups as $group)
                <option value="{{ $group->id }}" {{ $group->id == $groupId ? 'selected' : '' }}>
                    {{ $group->name }}
                </option>
            @endforeach
        </select>
    </div>

    @if($groupDetails)
        <div class="group-details mt-4">
            <h5>{{__('Group Details')}}</h3>
            <div class="row">
            <div class="col-md-4">
                <strong>{{__('Group Name')}}:</strong> {{ $groupDetails->name }}
            </div>
            <div class="col-md-4">
                <strong>{{__('Study Class')}}:</strong> {{ $groupDetails->study_class->name }}
            </div>
            <div class="col-md-4">
                <strong>{{__('Subject')}}:</strong> {{ $groupDetails->subject->name }}
            </div>
            <div class="col-md-4">
                <strong>{{__('Teacher')}}:</strong> {{ $groupDetails->teacher->name }}
            </div>
            <div class="col-md-4 mt-2">
                <strong>{{__('Classroom')}}:</strong> {{ $groupDetails->classroom->name }}
            </div>
            <div class="col-md-2 mt-2">
                <strong>{{__('Student Number')}}:</strong> {{ count($selectedStudents) }}
            </div>
            <div class="col-md-2 mt-2">
                <strong>{{__('Student Remain Number')}}:</strong> {{ $remain }}
            </div>
            <input type="hidden" name="academic_year_id" value="{{$groupDetails->academic_year_id}}">
            </div>
        </div>
    @endif

    @if(count($selectedStudents) > 0)
        <h3 class="mt-4">{{__('Selected Students')}}</h3>
        <table class="table table-bordered">
            <thead>
                <tr>
                    <th>{{ __('Name') }}</th>
                    <th>{{ __('Code') }}</th>
                    <th>{{ __('Actions') }}</th>
                </tr>
            </thead>
            <tbody>
                @foreach($selectedStudents as $id => $student)
                    <input type="hidden" name="student_id[]" value="{{ $student['id'] }}">
                    <tr>
                        <td>{{ $student['name'] }}</td>
                        <td>{{ $student['code'] }}</td>
                        <td class="text-center">
                            <button class="btn btn-sm btn-danger" wire:click.prevent="removeStudent({{ $id }})">
                                <i class="fas fa-trash"></i> {{ __('Remove') }}
                            </button>
                        </td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif
    <div class="mb-3 col-6">
        <label>{{__('Search For Student')}}</label>
        <input
            type="text"
            class="form-control"
            placeholder="{{__('Search...')}}"
            wire:model.live="search"
        />
    </div>
    @if($search)
        <table class="table table-bordered">
            <thead>
                <tr>
                    <th>{{ __('Name') }}</th>
                    <th>{{ __('Code') }}</th>
                    <th>{{ __('Actions') }}</th>
                </tr>
            </thead>
            <tbody>
                @forelse($students as $student)
                    <tr>
                        <td>{{ $student->name }}</td>
                        <td>{{ $student->code }}</td>
                        <td class="text-center">
                            <button type="button" class="btn btn-sm btn-success" wire:click.prevent="addStudent({{ $student->id }})"
                                {{ in_array($student->id, array_keys($selectedStudents)) ? 'disabled' : '' }}>
                                <i class="fas fa-plus"></i> {{ __('Add') }}
                            </button>
                        </td>
                    </tr>
                @empty
                    <tr>
                        <td colspan="3" class="text-center">{{ __('No Data Found') }}</td>
                    </tr>
                @endforelse
            </tbody>
        </table>
        <div class="mt-3">
            {{ $students->links() }}
        </div>
    @endif
    @include('adminroleauthmodule::includes.save-buttons')
</div>

@push('js')
    <script type="text/javascript">
        Livewire.on('alert',(data)=>{
            var data = data[0];
            toastr[data.type](data.message);
        });
    </script>
@endpush