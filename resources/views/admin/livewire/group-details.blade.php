<div>
    @if ($group)
    <div class="col-12 table-responsive">
        <table class="table table-bordered mg-b-0 text-md-nowrap">
            <tr>
                <th width="15%">{{__('Teacher')}}</th><td>{{$group->teacher->name??'-'}}</td>
                <th width="15%">{{__('Subject')}}</th><td>{{$group->subject->name??'-'}}</td>

                <th width="15%">{{__('Study Class')}}</th><td>{{$group->study_class->name}}</td>
                <th width="15%">{{__('Classroom')}}</th><td>{{$group->classroom->name}}</td>
            </tr>
            <tr>
                <th width="15%">{{__('Student Number')}}</th><td>{{$group->student_number-$group->remain}}</td>
                <th width="15%">{{__('Student Remain Number')}}</th><td>{{$group->remain}}</td>
            </tr>
            <tr>
                <th width="15%">{{__('Academic Year')}}</th><td>{{$group->academic_year->name}}</td>
            </tr>
        </table>
    </div>
    @endif
</div>