import type { QueryChartType, QueryRunResultDto } from '@ktask/contracts'
import { Download } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { downloadCsv, downloadExcel } from '../../../shared/lib/export-spreadsheet'
import { useFormatters } from '../../../shared/lib/i18n/use-formatters'
import { Button } from '../../../shared/ui/button'
import { Badge } from '../../../shared/ui/display'
import { SimpleBarChart, SimpleLineChart, SimplePieChart } from '../../../shared/ui/simple-charts'

export function QueryResults({
  result,
  chartType,
  projectKey,
}: {
  result: QueryRunResultDto
  chartType: QueryChartType
  projectKey: string
}) {
  const { t } = useTranslation('queries')
  const { formatDate } = useFormatters()

  function handleExport(format: 'csv' | 'excel') {
    const headers = [
      t('table.key'),
      t('table.type'),
      t('table.title'),
      t('table.status'),
      t('table.priority'),
      t('table.assignee'),
      t('table.storyPoints'),
      t('table.spentHours'),
      t('table.dueDate'),
    ]
    const rows = result.items.map((item) => [
      item.key,
      t(`workItemTypes.${item.type}`, { defaultValue: item.type }),
      item.title,
      item.statusName,
      t(`priorities.${item.priority}`, { defaultValue: item.priority }),
      item.assigneeName ?? '',
      item.storyPoints ?? '',
      item.spentHours,
      item.dueDate ? formatDate(item.dueDate) : '',
    ])
    const baseName = `${projectKey.toLowerCase()}-query-export`
    if (format === 'csv') downloadCsv(baseName, headers, rows)
    else downloadExcel(baseName, projectKey, headers, rows)
  }

  const chartData = (result?.groups ?? []).map((g) => ({
    label: g.label,
    value: result?.groupByAxis === 'timeLog' ? g.value : g.count,
  }))

  return (
    <section className="grid gap-4 rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-extrabold">{t('results.heading', { count: result.total })}</h2>
          {result.groupByAxis && (
            <Badge>
              {t('results.axisBadge', {
                axis: t(`axes.${result.groupByAxis}`, { defaultValue: result.groupByAxis }),
              })}
            </Badge>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => handleExport('csv')}>
            <Download className="size-3.5" />
            {t('results.exportCsv')}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleExport('excel')}>
            <Download className="size-3.5" />
            {t('results.exportExcel')}
          </Button>
        </div>
      </div>

          {chartType !== 'table' && chartData.length > 0 && (
            <div className="rounded-xl bg-surface-muted p-4">
              {chartType === 'bar' && (
                <SimpleBarChart
                  data={chartData}
                  unit={result.groupByAxis === 'timeLog' ? t('units.hoursShort') : ''}
                />
              )}
              {chartType === 'line' && <SimpleLineChart data={chartData} />}
              {chartType === 'pie' && <SimplePieChart data={chartData} />}
            </div>
          )}

          {result.items.length === 0 ? (
            <p className="py-6 text-center text-sm text-text-muted">{t('results.empty')}</p>
          ) : (
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-surface-muted text-text-muted">
                  <th className="px-3 py-2.5">{t('table.key')}</th>
                  <th className="px-3 py-2.5">{t('table.title')}</th>
                  <th className="px-3 py-2.5">{t('table.type')}</th>
                  <th className="px-3 py-2.5">{t('table.status')}</th>
                  <th className="px-3 py-2.5">{t('table.priority')}</th>
                  <th className="px-3 py-2.5">{t('table.assignee')}</th>
                  <th className="px-3 py-2.5 text-right">{t('table.ptsHrs')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.items.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-muted/40">
                    <td className="px-3 py-2.5 text-text-muted">
                      <Link
                        to={`/projects/${item.projectId}/work-items/${item.id}`}
                        className="hover:text-accent"
                      >
                        {item.key}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5 font-medium">
                      <Link
                        to={`/projects/${item.projectId}/work-items/${item.id}`}
                        className="hover:text-accent"
                      >
                        {item.title}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5">
                      {t(`workItemTypes.${item.type}`, { defaultValue: item.type })}
                    </td>
                    <td className="px-3 py-2.5">{item.statusName}</td>
                    <td className="px-3 py-2.5">
                      {t(`priorities.${item.priority}`, {
                        defaultValue: item.priority,
                      })}
                    </td>
                    <td className="px-3 py-2.5">{item.assigneeName ?? '—'}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {t('results.pointsHoursValue', {
                        points: item.storyPoints ?? '—',
                        hours: item.spentHours,
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
    </section>
  )
}
