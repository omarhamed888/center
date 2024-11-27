@push('css')
	<!-- Internal Data table css -->
	<link href="{{asset('assets/admin')}}/plugins/datatable/css/dataTables.bootstrap4.min.css" rel="stylesheet" />
	<style type="text/css">
		table.table tbody td {
			vertical-align: middle;
		}
	</style>
@endpush

@push('js')
	<!-- Internal Data tables -->
	<script src="{{asset('assets/admin')}}/plugins/datatable/js/jquery.dataTables.min.js"></script>
	<script src="{{asset('assets/admin')}}/plugins/datatable/js/dataTables.bootstrap4.js"></script>
	<script src="{{asset('assets/admin')}}/plugins/datatable/js/dataTables.buttons.min.js"></script>
	<script src="{{asset('assets/admin')}}/plugins/datatable/js/buttons.bootstrap4.min.js"></script>
	<script src="{{asset('assets/admin')}}/plugins/datatable/js/jszip.min.js"></script>
	<script src="{{asset('assets/admin')}}/plugins/datatable/js/pdfmake.min.js"></script>
	<script src="{{asset('assets/admin')}}/plugins/datatable/js/vfs_fonts.js"></script>
	<script src="{{asset('assets/admin')}}/plugins/datatable/js/buttons.html5.min.js"></script>
	<script src="{{asset('assets/admin')}}/plugins/datatable/js/buttons.print.min.js"></script>
	<script src="{{asset('assets/admin')}}/plugins/datatable/js/buttons.colVis.min.js"></script>
	<script type="text/javascript">
		var languageUrl = '{{asset('assets/admin')}}/plugins/datatable/i18n/{{app()->getLocale()}}.json';
 	</script>
@endpush