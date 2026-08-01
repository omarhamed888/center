<a class="remove-from-cart modal-effect" href="javascript:void(0);" title="{{__('Delete')}}" data-effect="effect-scale" onclick="$('#modal-danger form').attr('action', '{{route(auth()->getDefaultDriver().'.student-transactions.destroy', [$group_id, $student_id, $academic_year_id])}}'); $('#modal-danger form').attr('method', 'post');" data-toggle="modal" data-target="#modal-danger"><i class="fa fa-trash"></i></a>
@if($canManage)
    <a href="{{ route(auth()->getDefaultDriver().'.student-transactions.edit', [$group_id, $student_id]) }}" class="btn-edit" data-placement="top" data-toggle="tooltip" title="{{__('Edit')}}"><i class="fa fa-edit"></i></a>
    <a href="javascript:void(0);" onclick="window.open('{{ route(auth()->getDefaultDriver().'.student-transactions.print', [$group_id, $student_id]) }}', '_blank')" class="btn-print" data-placement="top" data-toggle="tooltip" title="{{__('Print PDF')}}"><i class="fa fa-print"></i></a>
@endif
