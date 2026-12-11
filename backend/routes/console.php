<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('ccop:collect-opportunities')->hourly();
Schedule::command('ccop:send-deadline-alerts --days=3')->daily();
Schedule::command('ccop:send-saved-search-alerts')->hourly();
