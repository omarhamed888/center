@php
    $logoDataUri = null;
    $logoUrl = isset($settings['site_logo']) ? $settings['site_logo']->getProcessedValue() : null;
    $logoWebPath = is_string($logoUrl) ? parse_url($logoUrl, PHP_URL_PATH) : null;
    $logoCandidates = $logoWebPath ? [
        public_path(ltrim($logoWebPath, '/')),
        storage_path('app/public/' . ltrim(preg_replace('#^/storage/#', '', $logoWebPath), '/')),
    ] : [];
    $logoPath = collect($logoCandidates)->first(fn ($candidate) => is_file($candidate));

    if ($logoPath) {
        $extension = strtolower(pathinfo($logoPath, PATHINFO_EXTENSION));
        $detectedImage = @getimagesize($logoPath);
        $mime = $detectedImage['mime'] ?? match ($extension) {
            'jpg', 'jpeg' => 'image/jpeg',
            'gif' => 'image/gif',
            'svg' => 'image/svg+xml',
            default => 'image/png',
        };
        $logoDataUri = 'data:' . $mime . ';base64,' . base64_encode(file_get_contents($logoPath));
    }
@endphp
<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}" dir="{{ session()->get('rtl', 1)?'rtl':'ltr' }}">
<head>
    <meta charset="UTF-8">
    <title>{{$title}} | {{$settings['site_name']->value??config('app.name')}}</title>
    <style>
        body {
            font-family: 'Tajawal', 'DejaVu Sans', sans-serif;
            direction: rtl;
            text-align: right;
            margin: 0;
            padding: 0;
            color: #333;
        }

        .title {
            text-align: center;
            font-size: 24px;
            margin-bottom: 20px;
        }

        .header {
            align-items: center;
            margin-bottom: 20px;
            width: 79%;
            margin: auto;
            margin-bottom: 20px;
        }

        .header-left {
            display: flex;
            align-items: center;
        }

        .header-left img {
            width: 50px;
            height: 50px;
            margin-right: 10px;
            margin-left: 10px;
        }

        table {
            border-collapse: collapse;
            width: 100%;
            margin: auto;
        }

        th,
        td {
            border: 1px solid black;
            padding: 8px;
            text-align: center;
            font-size: 11px;
            font-weight: 700;
        }

        th {
            background-color: #f2f2f2;
            font-size: 11px;
            font-weight: 700;
        }

        .total-row {
            background-color: #f2f2f2;
            font-weight: bold;
        }

        .footer {
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            text-align: center;
            font-size: 10px;
            color: #777;
            padding: 10px;
            background-color: #f8f9fa;
            border-top: 1px solid #ddd;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }

        .footer .left {
            text-align: left;
        }

        .footer .right {
            text-align: right;
        }
    </style>
</head>
<body>
    <div class="header">
        <div class="header-left">
            @if($logoDataUri)
                <img style="height: 60px" src="{{ $logoDataUri }}" alt="Logo">
            @endif
            <h1 class="title">{{$title}}</h1>
        </div>
    </div>
