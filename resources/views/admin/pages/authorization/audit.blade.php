@extends('admin.layouts.master')

@section('title', __('Authorization Audit'))

@section('content')
@include('admin.partials.breadcrumb', ['breads' => [__('Authorization'), __('Audit')]])
<div class="row row-sm">
    <div class="col-lg-12">
        <div class="card custom-card">
            <div class="card-body">
                <div class="table-responsive">
                    <table class="table table-bordered text-nowrap mb-0">
                        <thead>
                            <tr>
                                <th>{{__('When')}}</th>
                                <th>{{__('Event')}}</th>
                                <th>{{__('Outcome')}}</th>
                                <th>{{__('Actor')}}</th>
                                <th>{{__('Target')}}</th>
                                <th>{{__('Reason')}}</th>
                            </tr>
                        </thead>
                        <tbody>
                            @forelse($items as $item)
                                <tr>
                                    <td>{{ $item['occurredAt'] ?? '' }}</td>
                                    <td>{{ $item['eventType'] ?? '' }}</td>
                                    <td>{{ $item['outcome'] ?? '' }}</td>
                                    <td>{{ ($item['actorPrincipalType'] ?? '').':'.($item['actorPrincipalId'] ?? '') }}</td>
                                    <td>{{ ($item['targetType'] ?? '').' / '.($item['targetKey'] ?? '') }}</td>
                                    <td>{{ $item['reasonCode'] ?? '' }}</td>
                                </tr>
                            @empty
                                <tr><td colspan="6" class="text-center">{{__('No data available')}}</td></tr>
                            @endforelse
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection
