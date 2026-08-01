<a class="remove-from-cart modal-effect" href="javascript:void(0);" title="{{__('Delete')}}" data-effect="effect-scale" onclick="$('#modal-danger form').attr('action', '{{route(auth()->getDefaultDriver().'.exam-enrollment.destroy', $id)}}'); $('#modal-danger form').attr('method', 'post');" data-toggle="modal" data-target="#modal-danger"><i class="fa fa-trash"></i></a>
<a href="{{ route(auth()->getDefaultDriver().'.exam-enrollment.edit', $id) }}" class="btn-edit" data-placement="top" data-toggle="tooltip" title="{{__('Edit')}}"><i class="fa fa-edit"></i></a>
@if($canEnterGrades)
    <a href="{{ route(auth()->getDefaultDriver().'.exam-grade.checkGrade', $id) }}" class="btn-edit" style="color:#00ff00" data-placement="top" data-toggle="tooltip" title="{{__('Exam Grades')}}"><i class="fas fa-clipboard-check"></i></a>
@endif
@if ($image != null)
    <a href="{{ route(auth()->getDefaultDriver().'.exam-enrollment.download', $id) }}" class="btn-edit" style="color:#0162e8" data-placement="top" data-toggle="tooltip" title="{{__('Download Exam')}}"><i class='fas fa-cloud-download-alt'></i></a>
@endif
