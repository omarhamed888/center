@extends('admin.layouts.master')
@section('page_title', __("Monthly Student Report"))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Reports'), __('Monthly Student Report')]])
@endsection

@include('admin.partials.datatable-plugins')

@push('css')
    <link href="{{asset('assets/admin')}}/plugins/select2/css/select2.min.css" rel="stylesheet">
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@700&amp;display=swap" rel="stylesheet" />

    <style type="text/css">
        .select2-container {
            width: 100% !important;
        }

        /* Border styling for monthly student report - only show after data is selected */
        .monthly-report-container {
            background: transparent;
            min-height: 100vh;
            position: relative;
            padding: 10px;
            transition: all 0.3s ease;
        }

        .monthly-report-container.has-data {
            background: linear-gradient(90deg,
                    #1e3a8a 0%, #1e3a8a 4%,
                    #f59e0b 4%, #f59e0b 6%,
                    transparent 6%, transparent 94%,
                    #f59e0b 94%, #f59e0b 96%,
                    #1e3a8a 96%, #1e3a8a 100%);
        }

        .monthly-report-content {
            background: white;
            border-radius: 15px;
            padding: 30px;
            margin: 0 auto;
            max-width: 75%;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
            position: relative;
            transition: all 0.3s ease;
        }

        .monthly-report-container.has-data .monthly-report-content {
            max-width: 75%;
        }

        .report-header {
            text-align: center;
            margin-bottom: 30px;
            font-family: 'Amiri', serif;
        }

        .report-title {
            font-size: 2.5rem;
            font-weight: 700;
            color: #1e3a8a;
            margin-bottom: 10px;
            text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.1);
        }

        .report-subtitle {
            font-size: 1.2rem;
            color: #f59e0b;
            font-weight: 600;
        }

        .report-content {
            background: white;
            border-radius: 10px;
            padding: 25px;
            margin-top: 20px;
        }

        /* Ensure all content containers respect the border space */
        .content-wrapper {
            max-width: 100%;
            margin: 0 auto;
        }

        .data-container {
            background: white;
            border-radius: 15px;
            padding: 15px;
            margin: 10px 0;
            box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
        }

        /* Responsive design */
        @media (max-width: 768px) {
            .monthly-report-container {
                padding: 10px;
            }

            .monthly-report-content {
                padding: 20px;
                max-width: 85%;
            }

            .monthly-report-container.has-data .monthly-report-content {
                max-width: 85%;
            }

            .report-title {
                font-size: 2rem;
            }

            .report-subtitle {
                font-size: 1rem;
            }
        }

        @media (max-width: 480px) {
            .monthly-report-content {
                max-width: 90%;
            }

            .monthly-report-container.has-data .monthly-report-content {
                max-width: 90%;
            }
        }
    </style>
@endpush

@section('content')
    <div class="row row-sm">
        <div class="col-xl-12">
            <div class="card mg-b-20">
                <div class="card-header pb-0">
                    <div class="d-flex justify-content-between">
                        <h4 class="card-title mg-b-0">{{__('Monthly Student Report')}}</h4>
                        <i class="mdi mdi-dots-horizontal text-gray"></i>
                    </div>
                </div>
                <div class="card-body">
                    <div class="table-responsive">
                        @livewire('admin.reports.monthly-student-report')
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- Report Display Area with Borders -->
    @php
        // Get hasData from the Livewire component if available
        $hasData = false;
        if (isset($fullRecords) && !empty($fullRecords)) {
            $hasData = true;
        } elseif (isset($studentReports) && !empty($studentReports)) {
            $hasData = true;
        } elseif (isset($gradesRecords) && !empty($gradesRecords)) {
            $hasData = true;
        }
    @endphp

    <div @class(['monthly-report-container', 'has-data' => $hasData])>
        @if($hasData)
            <div class="monthly-report-content">
                <div class="report-header">
                    <h1 class="report-title">{{__('Monthly Student Report')}}</h1>
                    <p class="report-subtitle">{{__('مجموعات التفوق - الأستاذ قطب عبد الله')}}</p>
                </div>
                <div class="report-content">
                    <div class="row">
                        <div class="col-lg-12 col-md-12">
                            <div class="content-wrapper">
                                <div class="data-container">
                                    @if(isset($fullRecords) && !empty($fullRecords))
                                        {{-- Render your report data here --}}
                                        {{-- Example: --}}
                                        @foreach($fullRecords as $record)
                                            {{-- Render each student report --}}
                                        @endforeach
                                    @endif
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        @endif
    </div>
@endsection

@push('js')
    <script src="{{asset('assets/admin')}}/plugins/select2/js/select2.full.min.js"></script>
    <script src="{{asset('assets/admin')}}/plugins/select2/js/i18n/{{ app()->getLocale() }}.js"></script>
@endpush
