@extends('admin.layouts.master')

@section('title', __('Authorization Roles'))

@section('content')
@include('admin.partials.breadcrumb', ['breads' => [__('Authorization'), __('Roles')]])
<div class="row row-sm">
    <div class="col-lg-12">
        <div class="card custom-card">
            <div class="card-body">
                <div class="table-responsive">
                    <table class="table table-bordered text-nowrap mb-0">
                        <thead>
                            <tr>
                                <th>{{__('Key')}}</th>
                                <th>{{__('Name')}}</th>
                                <th>{{__('Principal')}}</th>
                                <th>{{__('Kind')}}</th>
                                <th>{{__('Status')}}</th>
                            </tr>
                        </thead>
                        <tbody>
                            @forelse($items as $item)
                                <tr>
                                    <td>{{ $item['roleKey'] ?? '' }}</td>
                                    <td>{{ $item['displayName'] ?? '' }}</td>
                                    <td>{{ $item['principalType'] ?? '' }}</td>
                                    <td>{{ $item['roleKind'] ?? '' }}</td>
                                    <td>{{ $item['status'] ?? '' }}</td>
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
