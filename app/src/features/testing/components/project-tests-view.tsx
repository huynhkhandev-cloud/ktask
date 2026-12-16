import {
  TEST_AUTOMATION_STATUSES,
  TEST_ENVIRONMENTS,
  TEST_PRIORITIES,
  TEST_RESULT_STATUSES,
  TEST_TYPES,
  type TestAutomationStatus,
  type TestEnvironment,
  type TestPriority,
  type TestResultStatus,
  type TestStepInput,
  type TestType,
} from '@ktask/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Play, Plus, Search } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useProjectContext } from '../../projects'
import { workItemKeys, workItemsApi } from '../../work-items'
import { ApiError } from '../../../shared/lib/api-client'
import { translateApiError } from '../../../shared/lib/i18n/error-translation'
import { Button } from '../../../shared/ui/button'
import { Dialog } from '../../../shared/ui/dialog'
import { Banner } from '../../../shared/ui/display'
import { FormField, Input, Select, Textarea } from '../../../shared/ui/form-controls'
import { testingApi, testingKeys } from '../api/testing-api'
import { ResultSummary } from './result-status'
import { CaseList, HistoryList, RunList } from './test-lists'
import { useConfirmDelete } from '../../../shared/ui/use-confirm-delete'

type TestTab = 'cases' | 'runs' | 'history'

export function ProjectTestsView() {
  const { t } = useTranslation('testing')
  const { project, hasPermission, workspaceId } = useProjectContext()
  const queryClient = useQueryClient()
  const [askDelete, confirmDialog] = useConfirmDelete()
  const canWrite = hasPermission('WorkItemWrite')
  const canDelete = hasPermission('WorkItemDelete')

  const [tab, setTab] = useState<TestTab>('cases')
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  )

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')

  // Case modal state
  const [caseOpen, setCaseOpen] = useState(false)
  const [tcTitle, setTcTitle] = useState('')
  const [tcPreconditions, setTcPreconditions] = useState('')
  const [tcPriority, setTcPriority] = useState<TestPriority>('Medium')
  const [tcType, setTcType] = useState<TestType>('Functional')
  const [tcAutomation, setTcAutomation] = useState<TestAutomationStatus>('Manual')
  const [tcMinutes, setTcMinutes] = useState('5')
  const [tcWorkItemId, setTcWorkItemId] = useState('')
  const [tcSteps, setTcSteps] = useState<TestStepInput[]>([
    { order: 0, action: '', expected: '' },
  ])

  // Run modal state
  const [runOpen, setRunOpen] = useState(false)
  const [runName, setRunName] = useState('')
  const [runEnv, setRunEnv] = useState<TestEnvironment>('QC')
  const [runCaseIds, setRunCaseIds] = useState<string[]>([])

  // Record Result modal state
  const [resultOpen, setResultOpen] = useState(false)
  const [resCaseId, setResCaseId] = useState('')
  const [resRunId, setResRunId] = useState('')
  const [resStatus, setResStatus] = useState<TestResultStatus>('Passed')
  const [resEnv, setResEnv] = useState<TestEnvironment>('QC')
  const [resDuration, setResDuration] = useState('')
  const [resNotes, setResNotes] = useState('')
  const [resCreateBug, setResCreateBug] = useState(false)

  const casesQuery = useQuery({
    queryKey: testingKeys.cases(workspaceId, project.id),
    queryFn: () => testingApi.listCases(project.id),
    enabled: Boolean(workspaceId),
  })

  const runsQuery = useQuery({
    queryKey: testingKeys.runs(workspaceId, project.id),
    queryFn: () => testingApi.listRuns(project.id),
    enabled: Boolean(workspaceId),
  })

  const resultsQuery = useQuery({
    queryKey: testingKeys.results(workspaceId, project.id),
    queryFn: () => testingApi.listResults(project.id),
    enabled: Boolean(workspaceId),
  })

  const workItemsQuery = useQuery({
    queryKey: workItemKeys.projectList(workspaceId, project.id, { archived: false }),
    queryFn: () =>
      workItemsApi.listByProject(project.id, { archived: false, pageSize: 200 }),
    enabled: Boolean(workspaceId && caseOpen),
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: testingKeys.cases(workspaceId, project.id),
    })
    void queryClient.invalidateQueries({
      queryKey: testingKeys.runs(workspaceId, project.id),
    })
    void queryClient.invalidateQueries({
      queryKey: testingKeys.results(workspaceId, project.id),
    })
  }

  const createCaseMutation = useMutation({
    mutationFn: () =>
      testingApi.createCase(project.id, {
        title: tcTitle.trim(),
        preconditions: tcPreconditions.trim() || null,
        priority: tcPriority,
        type: tcType,
        automationStatus: tcAutomation,
        estimatedMinutes: tcMinutes ? Number(tcMinutes) : null,
        workItemId: tcWorkItemId || null,
        steps: tcSteps
          .filter((s) => s.action.trim())
          .map((s, i) => ({ order: i, action: s.action.trim(), expected: s.expected.trim() })),
      }),
    onSuccess: () => {
      setTcTitle('')
      setTcPreconditions('')
      setTcSteps([{ order: 0, action: '', expected: '' }])
      setCaseOpen(false)
      setNotice({ tone: 'success', text: t('notices.caseCreated') })
      invalidate()
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('errors.createCaseFailed'),
      }),
  })

  const deleteCaseMutation = useMutation({
    mutationFn: (id: string) => testingApi.deleteCase(project.id, id),
    onSuccess: invalidate,
  })

  const createRunMutation = useMutation({
    mutationFn: () =>
      testingApi.createRun(project.id, {
        name: runName.trim(),
        environment: runEnv,
        testCaseIds: runCaseIds,
      }),
    onSuccess: () => {
      setRunName('')
      setRunCaseIds([])
      setRunOpen(false)
      setNotice({ tone: 'success', text: t('notices.runCreated') })
      invalidate()
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('errors.createRunFailed'),
      }),
  })

  const deleteRunMutation = useMutation({
    mutationFn: (id: string) => testingApi.deleteRun(project.id, id),
    onSuccess: invalidate,
  })

  const recordResultMutation = useMutation({
    mutationFn: async () => {
      let bugWorkItemId: string | null = null
      if (resStatus === 'Failed' && resCreateBug) {
        const tc = (casesQuery.data ?? []).find((c) => c.id === resCaseId)
        const bug = await workItemsApi.create({
          projectId: project.id,
          type: 'Bug',
          title: t('autoBug.title', {
            key: tc?.key ?? 'TC',
            title: tc?.title ?? '',
          }),
          description: resNotes.trim() || t('autoBug.defaultDescription'),
          priority: 'High',
        })
        bugWorkItemId = bug.id
      }
      return testingApi.recordResult(project.id, {
        testCaseId: resCaseId,
        testRunId: resRunId || null,
        status: resStatus,
        environment: resEnv,
        durationSeconds: resDuration ? Number(resDuration) : null,
        notes: resNotes.trim() || null,
        bugWorkItemId,
      })
    },
    onSuccess: () => {
      setResNotes('')
      setResDuration('')
      setResCreateBug(false)
      setResultOpen(false)
      setNotice({ tone: 'success', text: t('notices.resultRecorded') })
      invalidate()
      void queryClient.invalidateQueries({ queryKey: workItemKeys.all(workspaceId) })
    },
    onError: (err) =>
      setNotice({
        tone: 'error',
        text:
          err instanceof ApiError
            ? translateApiError(err, t)
            : t('errors.recordResultFailed'),
      }),
  })

  const cases = casesQuery.data ?? []
  const runs = runsQuery.data ?? []
  const results = resultsQuery.data ?? []
  const needle = search.trim().toLowerCase()
  const shownCases = cases.filter(
    (tc) => (!status || tc.latestStatus === status) && (!needle || `${tc.key} ${tc.title}`.toLowerCase().includes(needle)),
  )
  const openRun = () => {
    setRunCaseIds(cases.map((c) => c.id))
    setRunOpen(true)
  }
  const openResult = (caseId: string) => {
    setResCaseId(caseId)
    setResRunId(runs[0]?.id ?? '')
    setResultOpen(true)
  }

  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-0.5 rounded-[20px] bg-surface p-1">
          {(
            [
              ['cases', t('tabs.cases', { count: cases.length })],
              ['runs', t('tabs.runs', { count: runs.length })],
              ['history', t('tabs.history', { count: results.length })],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                tab === id ? 'bg-[#d63a00] text-white' : 'text-text-muted hover:text-text'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'cases' && cases.length > 0 && (
          <label className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-3.5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
            <Input
              type="search"
              aria-label={t('summary.searchAria')}
              placeholder={t('summary.search')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-64 !rounded-full !pl-10"
            />
          </label>
        )}

        {canWrite && (
          <div className="ml-auto flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={openRun}>
              <Plus className="size-3.5" />
              {t('actions.newRun')}
            </Button>
            <Button variant="secondary" size="sm" disabled={cases.length === 0} onClick={() => openResult(cases[0]?.id ?? '')}>
              <Play className="size-3.5" />
              {t('actions.recordResult')}
            </Button>
            <Button size="sm" onClick={() => setCaseOpen(true)}>
              <Plus className="size-3.5" />
              {t('actions.newCase')}
            </Button>
          </div>
        )}
      </div>

      {notice && <Banner tone={notice.tone}>{notice.text}</Banner>}

      {tab === 'cases' && cases.length > 0 && (
        <ResultSummary statuses={cases.map((tc) => tc.latestStatus)} value={status} onChange={setStatus} />
      )}
      {tab === 'cases' && (
        <CaseList
          cases={shownCases}
          total={cases.length}
          canWrite={canWrite}
          canDelete={canDelete}
          onRun={openResult}
          onDelete={(id) => askDelete(cases.find((c) => c.id === id)?.key ?? '', () => deleteCaseMutation.mutate(id))}
          onCreate={() => setCaseOpen(true)}
        />
      )}
      {tab === 'runs' && (
        <RunList runs={runs} canWrite={canWrite} canDelete={canDelete} onDelete={(id) => askDelete(runs.find((r) => r.id === id)?.name ?? '', () => deleteRunMutation.mutate(id))} onCreate={openRun} />
      )}
      {tab === 'history' && <HistoryList results={results} />}

      {confirmDialog}
      {/* Create Case Dialog */}
      <Dialog
        open={caseOpen}
        onClose={() => setCaseOpen(false)}
        title={t('caseDialog.title')}
        maxWidth="2xl"
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            if (!tcTitle.trim()) return
            createCaseMutation.mutate()
          }}
          className="grid gap-4"
        >
          <FormField id="tc-title" label={t('caseDialog.titleLabel')}>
            <Input
              id="tc-title"
              value={tcTitle}
              onChange={(e) => setTcTitle(e.target.value)}
              placeholder={t('caseDialog.titlePlaceholder')}
              required
            />
          </FormField>

          <div className="grid gap-3 sm:grid-cols-4">
            <FormField id="tc-prio" label={t('caseDialog.priorityLabel')}>
              <Select
                id="tc-prio"
                value={tcPriority}
                onChange={(e) => setTcPriority(e.target.value as TestPriority)}
              >
                {TEST_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {t(`enums.priorities.${p}`, { defaultValue: p })}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField id="tc-type" label={t('caseDialog.typeLabel')}>
              <Select
                id="tc-type"
                value={tcType}
                onChange={(e) => setTcType(e.target.value as TestType)}
              >
                {TEST_TYPES.map((testType) => (
                  <option key={testType} value={testType}>
                    {t(`enums.types.${testType}`, { defaultValue: testType })}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField id="tc-auto" label={t('caseDialog.automationLabel')}>
              <Select
                id="tc-auto"
                value={tcAutomation}
                onChange={(e) =>
                  setTcAutomation(e.target.value as TestAutomationStatus)
                }
              >
                {TEST_AUTOMATION_STATUSES.map((a) => (
                  <option key={a} value={a}>
                    {t(`enums.automation.${a}`, { defaultValue: a })}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField id="tc-min" label={t('caseDialog.estimatedMinutesLabel')}>
              <Input
                id="tc-min"
                type="number"
                min={1}
                value={tcMinutes}
                onChange={(e) => setTcMinutes(e.target.value)}
              />
            </FormField>
          </div>

          <FormField id="tc-wi" label={t('caseDialog.workItemLabel')}>
            <Select
              id="tc-wi"
              value={tcWorkItemId}
              onChange={(e) => setTcWorkItemId(e.target.value)}
            >
              <option value="">{t('caseDialog.noneOption')}</option>
              {(workItemsQuery.data?.items ?? []).map((wi) => (
                <option key={wi.id} value={wi.id}>
                  {wi.key} · {wi.title.slice(0, 48)}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField id="tc-pre" label={t('caseDialog.preconditionsLabel')}>
            <Textarea
              id="tc-pre"
              rows={2}
              value={tcPreconditions}
              onChange={(e) => setTcPreconditions(e.target.value)}
            />
          </FormField>

          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold">
                {t('caseDialog.stepsHeading')}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setTcSteps((prev) => [
                    ...prev,
                    { order: prev.length, action: '', expected: '' },
                  ])
                }
              >
                <Plus className="size-3" />
                {t('caseDialog.addStep')}
              </Button>
            </div>
            {tcSteps.map((st, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-2">
                <Input
                  value={st.action}
                  onChange={(e) =>
                    setTcSteps((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, action: e.target.value } : s,
                      ),
                    )
                  }
                  placeholder={t('caseDialog.stepActionPlaceholder', {
                    index: idx + 1,
                  })}
                />
                <Input
                  value={st.expected}
                  onChange={(e) =>
                    setTcSteps((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, expected: e.target.value } : s,
                      ),
                    )
                  }
                  placeholder={t('caseDialog.stepExpectedPlaceholder')}
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="secondary" onClick={() => setCaseOpen(false)}>
              {t('actions.cancel')}
            </Button>
            <Button type="submit" disabled={createCaseMutation.isPending}>
              {t('caseDialog.submit')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Create Run Dialog */}
      <Dialog
        open={runOpen}
        onClose={() => setRunOpen(false)}
        title={t('runDialog.title')}
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            if (!runName.trim()) return
            createRunMutation.mutate()
          }}
          className="grid gap-4"
        >
          <FormField id="tr-name" label={t('runDialog.nameLabel')}>
            <Input
              id="tr-name"
              value={runName}
              onChange={(e) => setRunName(e.target.value)}
              placeholder={t('runDialog.namePlaceholder')}
              required
            />
          </FormField>
          <FormField id="tr-env" label={t('runDialog.environmentLabel')}>
            <Select
              id="tr-env"
              value={runEnv}
              onChange={(e) => setRunEnv(e.target.value as TestEnvironment)}
            >
              {TEST_ENVIRONMENTS.map((env) => (
                <option key={env} value={env}>
                  {t(`enums.environments.${env}`, { defaultValue: env })}
                </option>
              ))}
            </Select>
          </FormField>
          <p className="text-xs text-text-muted">
            {t('runDialog.includesCases', { count: runCaseIds.length })}
          </p>
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="secondary" onClick={() => setRunOpen(false)}>
              {t('actions.cancel')}
            </Button>
            <Button type="submit" disabled={createRunMutation.isPending}>
              {t('runDialog.submit')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Record Result Dialog */}
      <Dialog
        open={resultOpen}
        onClose={() => setResultOpen(false)}
        title={t('resultDialog.title')}
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            if (!resCaseId) return
            recordResultMutation.mutate()
          }}
          className="grid gap-4"
        >
          <FormField id="res-tc" label={t('resultDialog.testCaseLabel')}>
            <Select
              id="res-tc"
              value={resCaseId}
              onChange={(e) => setResCaseId(e.target.value)}
              required
            >
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.key} · {c.title}
                </option>
              ))}
            </Select>
          </FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="res-st" label={t('resultDialog.resultLabel')}>
              <Select
                id="res-st"
                value={resStatus}
                onChange={(e) => setResStatus(e.target.value as TestResultStatus)}
              >
                {TEST_RESULT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {t(`enums.resultStatuses.${st}`, { defaultValue: st })}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField id="res-env" label={t('resultDialog.environmentLabel')}>
              <Select
                id="res-env"
                value={resEnv}
                onChange={(e) => setResEnv(e.target.value as TestEnvironment)}
              >
                {TEST_ENVIRONMENTS.map((env) => (
                  <option key={env} value={env}>
                    {t(`enums.environments.${env}`, { defaultValue: env })}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="res-run" label={t('resultDialog.testRunLabel')}>
              <Select
                id="res-run"
                value={resRunId}
                onChange={(e) => setResRunId(e.target.value)}
              >
                <option value="">{t('resultDialog.standaloneOption')}</option>
                {runs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.key} · {r.name}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField id="res-dur" label={t('resultDialog.durationLabel')}>
              <Input
                id="res-dur"
                type="number"
                min={0}
                value={resDuration}
                onChange={(e) => setResDuration(e.target.value)}
              />
            </FormField>
          </div>
          <FormField id="res-notes" label={t('resultDialog.notesLabel')}>
            <Textarea
              id="res-notes"
              rows={3}
              value={resNotes}
              onChange={(e) => setResNotes(e.target.value)}
            />
          </FormField>
          {resStatus === 'Failed' && (
            <label className="flex items-center gap-2 text-xs font-medium text-red-700 dark:text-red-300">
              <input
                type="checkbox"
                className="size-4 accent-[#d63a00]"
                checked={resCreateBug}
                onChange={(e) => setResCreateBug(e.target.checked)}
              />
              {t('resultDialog.autoLogBug')}
            </label>
          )}
          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="secondary" onClick={() => setResultOpen(false)}>
              {t('actions.cancel')}
            </Button>
            <Button type="submit" disabled={recordResultMutation.isPending}>
              {t('resultDialog.submit')}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  )
}
