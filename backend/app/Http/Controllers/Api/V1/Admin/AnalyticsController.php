<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Services\AnalyticsService;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AnalyticsController extends Controller
{
    /**
     * Return the platform analytics summary for administrators.
     */
    public function index(AnalyticsService $analyticsService): JsonResponse
    {
        return response()->json([
            'data' => $analyticsService->summary(),
        ]);
    }

    /**
     * Export the current analytics summary as a CSV report.
     */
    public function export(AnalyticsService $analyticsService): StreamedResponse
    {
        $summary = $analyticsService->summary();
        $filename = 'ccop-analytics-' . now()->format('Ymd-His') . '.csv';

        return response()->streamDownload(function () use ($summary): void {
            $out = fopen('php://output', 'w');

            if ($out === false) {
                return;
            }

            fputcsv($out, ['Section', 'Key', 'Value']);

            foreach ($summary['kpis'] as $key => $value) {
                fputcsv($out, ['KPI', $key, $value]);
            }

            foreach ($summary['by_status'] as $status => $count) {
                fputcsv($out, ['Opportunities by status', $status, $count]);
            }

            foreach ($summary['applications_by_status'] as $status => $count) {
                fputcsv($out, ['Applications by status', $status, $count]);
            }

            foreach ($summary['by_category'] as $category) {
                fputcsv($out, [
                    'Opportunities by category',
                    $category['name'] ?? '',
                    $category['opportunities_count'] ?? 0,
                ]);
            }

            foreach ($summary['top_organizations'] as $organization) {
                fputcsv($out, [
                    'Top organizations',
                    $organization['name'] ?? '',
                    $organization['opportunities_count'] ?? 0,
                ]);
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}
