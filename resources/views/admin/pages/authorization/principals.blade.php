@extends('admin.layouts.master')

@section('title', __('Authorization Principals'))

@section('content')
@include('admin.partials.breadcrumb', ['breads' => [__('Authorization'), __('Principals')]])
<div class="row row-sm">
    <div class="col-lg-12">
        <div class="card custom-card">
            <div class="card-body">
                <div class="table-responsive">
                    <table class="table table-bordered text-nowrap mb-0">
                        <thead>
                            <tr>
                                <th>{{__('Type')}}</th>
                                <th>{{__('ID')}}</th>
                                <th>{{__('Status')}}</th>
                                <th>{{__('Protected')}}</th>
                                <th>{{__('Version')}}</th>
                            </tr>
                        </thead>
                        <tbody>
                            @forelse($items as $item)
                                <tr>
                                    <td>{{ $item['principalType'] ?? '' }}</td>
                                    <td>{{ $item['principalId'] ?? '' }}</td>
                                    <td>{{ $item['authorizationStatus'] ?? '' }}</td>
                                    <td>{{ !empty($item['isProtected']) ? __('Yes') : __('No') }}</td>
                                    <td>{{ $item['authorizationVersion'] ?? '' }}</td>
                                </tr>
                            @empty
                                <tr><td colspan="5" class="text-center">{{__('No data available')}}</td></tr>
                            @endforelse
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection
