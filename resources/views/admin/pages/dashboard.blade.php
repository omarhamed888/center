@extends('admin.layouts.master')
@section('page_title', __("Dashboard"))

@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Dashboard'), __('Dashboard & Statistics')]])
@endsection

@section('content')
		

		<!-- row opened -->
		<div class="row row-sm">
			<div class="col-md-12 col-lg-12 col-xl-12">
				<div class="card">
					<div class="card-body">
						@can('View Dashboard')

						@else
							<div class="text-center">
								<img src="{{$settings['site_logo']->getProcessedValue()??''}}">
							</div>
						@endcan
					</div>
				</div>
			</div>
		</div>
		<!-- row closed -->
	</div>
</div>
@endsection
