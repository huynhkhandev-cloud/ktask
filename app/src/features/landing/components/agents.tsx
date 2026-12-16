import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Glass } from '../../../shared/ui/glass/glass'

// Real tool names exposed by the Ktask MCP server.
const ROWS = [
  ['list_projects', 'create_task', 'create_child_tasks', 'log_task_time', 'add_task_comment', 'start_sprint', 'close_sprint', 'get_bug_context'],
  ['create_test_case', 'record_test_result', 'create_wiki_page', 'move_wiki_page', 'get_sprint_stats', 'search_tasks', 'set_task_labels', 'add_task_link'],
]

/** Tool names slide sideways with the scroll position. */
export function Agents() {
  const { t } = useTranslation('landing')
  const reduce = useReducedMotion()
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const forward = useTransform(scrollYProgress, [0, 1], reduce ? ['0%', '0%'] : ['0%', '-28%'])
  const backward = useTransform(scrollYProgress, [0, 1], reduce ? ['0%', '0%'] : ['-28%', '0%'])

  return (
    <section ref={ref} id="agents" aria-labelledby="agents-title" className="relative scroll-mt-24 py-24">
      <div className="mx-auto max-w-6xl px-4">
        <h2
          id="agents-title"
          className="max-w-2xl text-3xl font-extrabold tracking-tight md:text-5xl"
        >
          {t('agents.title')}
        </h2>
        <p className="mt-4 max-w-xl text-text-muted">{t('agents.body')}</p>
      </div>
      <div className="mt-10 grid gap-3" aria-hidden="true">
        {ROWS.map((row, index) => (
          <motion.ul key={row[0]} style={{ x: index === 0 ? forward : backward }} className="flex w-max gap-3">
            {[...row, ...row].map((name, position) => (
              <li key={`${name}-${position}`}>
                <Glass className="rounded-full px-5 py-3 font-mono text-sm whitespace-nowrap">
                  {name}
                </Glass>
              </li>
            ))}
          </motion.ul>
        ))}
      </div>
    </section>
  )
}
