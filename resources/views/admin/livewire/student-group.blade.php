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
        <div class="col-12 table-responsive">
            <table class="table table-bordered mg-b-18 text-md-nowrap">
                <tr>
                    <th width="20%">{{__('Study Class')}}</th><td>{{ $groupDetails->study_class->name }}</td>
                    <th width="15%">{{__('Classroom')}}</th><td>{{ $groupDetails->classroom->name }}</td>
                </tr>
                <tr>
                    <th width="15%">{{__('Student Number')}}</th><td>{{ count($selectedStudents) }}</td>
                    <th width="15%">{{__('Student Remain Number')}}</th><td>{{ $remain }}</td>
                </tr>
            </table>
            <input type="hidden" name="academic_year_id" value="{{$groupDetails->academic_year_id}}">
        </div>
    @endif

    @if(count($selectedStudents) > 0)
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