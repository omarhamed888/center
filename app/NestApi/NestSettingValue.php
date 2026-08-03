<?php

namespace App\NestApi;

/**
 * Minimal stand-in for Setting::getProcessedValue() when General Settings
 * are loaded from Nest in Phase 8 Nest mode.
 */
final class NestSettingValue
{
    public function __construct(private mixed $value) {}

    public function getProcessedValue($locale = null): mixed
    {
        return $this->value ?? '';
    }
}
