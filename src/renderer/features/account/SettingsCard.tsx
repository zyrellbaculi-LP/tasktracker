/**
 * Settings (PLAN 7.4): colour theme cards and mode, behaviour switches, and the
 * data tools. Every change applies at once and is saved.
 */
import { LoaderCircle } from 'lucide-react'
import { useCallback, useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import type { Palette, ThemeMode } from '@shared/types'
import { Segmented, type SegmentOption } from '../../components/Segmented'
import { Switch } from '../../components/Switch'
import { useDataTools, type DataTool } from '../../hooks/useDataTools'
import { useLoaded } from '../../hooks/useLoaded'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { useSettings } from '../../hooks/useSettings'
import { useTheme, type Origin } from '../../theme/ThemeProvider'

interface PaletteCard {
  value: Palette
  name: string
  subtitle: string
  /** Theme class the mini preview is drawn in. */
  preview: string
}

const PALETTES: PaletteCard[] = [
  { value: 'indigo', name: 'Indigo', subtitle: 'Default · light & dark', preview: 'indigo-d' },
  { value: 'kyoto', name: 'Kyoto', subtitle: 'Cherry blossom · light & dark', preview: 'kyoto-l' },
  { value: 'synth', name: 'Synthwave 01', subtitle: 'Neon glow · dark only', preview: 'synth' }
]

const DATA_TOOLS: { tool: DataTool; label: string }[] = [
  { tool: 'backup', label: 'Back up now' },
  { tool: 'restore', label: 'Restore from backup' },
  { tool: 'exportAllXlsx', label: 'Export all (.xlsx)' }
]

const MODES: SegmentOption<ThemeMode>[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Match Windows' }
]

const centreOf = (el: Element | undefined): Origin | undefined => {
  if (!el) return undefined
  const box = el.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2.5">
      <div className="flex min-h-9 items-center justify-between gap-4">
        <h3 id={id} className="text-[12px] font-semibold tracking-[0.06em] text-mt uppercase">
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

/** A miniature of the palette: background, a card, a course bar, an assignment bar, an accent square. */
function Preview({ themeClass }: { themeClass: string }) {
  return (
    <span aria-hidden className={`${themeClass} flex h-[50px] gap-2 rounded-lg border border-bd bg-bg p-2`}>
      <span className="w-14 rounded-md bg-sf" />
      <span className="flex flex-1 flex-col gap-1.5">
        <span className="h-1.5 w-4/5 rounded-full bg-sf2" />
        <span className="h-2 w-3/5 rounded-full bg-co" />
        <span className="h-2 w-2/5 rounded-full bg-as" />
      </span>
      <span className="size-3.5 rounded bg-ac" />
    </span>
  )
}

function ThemeCards() {
  const { palette, setPalette } = useTheme()
  const refs = useRef(new Map<Palette, HTMLButtonElement>())

  const choose = (next: Palette) => void setPalette(next, centreOf(refs.current.get(next)))

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    if (step === undefined) return
    event.preventDefault()
    const index = PALETTES.findIndex((p) => p.value === palette)
    const next = PALETTES[(index + step + PALETTES.length) % PALETTES.length]
    if (!next) return
    refs.current.get(next.value)?.focus()
    choose(next.value)
  }

  return (
    <div role="radiogroup" aria-label="Colour theme" onKeyDown={onKeyDown} className="grid grid-cols-3 gap-3">
      {PALETTES.map((card) => {
        const checked = card.value === palette
        return (
          <button
            key={card.value}
            ref={(el) => {
              if (el) refs.current.set(card.value, el)
              else refs.current.delete(card.value)
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => choose(card.value)}
            className={[
              'flex flex-col gap-2.5 rounded-[14px] border bg-sf2 p-2.5 text-left transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5',
              checked ? 'border-ac shadow-[0_0_0_3px_var(--ring)]' : 'border-bd hover:border-ac'
            ].join(' ')}
          >
            <Preview themeClass={card.preview} />
            <span className="px-1 pb-0.5">
              <span className="block text-[14px] font-semibold text-tx">{card.name}</span>
              <span className="block text-[12px] text-mt">{card.subtitle}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function SettingsCard() {
  const ids = useId()
  const { settings, update } = useSettings()
  const { mode, setMode, canToggle } = useTheme()
  const osReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const tools = useDataTools()
  const dataPath = useLoaded(useCallback(() => window.api.system.dataPath(), []))

  const toggle = (key: 'behaviour.animations' | 'behaviour.launchAtStartup' | 'behaviour.minimiseToTray') =>
    (checked: boolean) => void update(key, checked).catch(() => undefined)

  return (
    <section
      aria-labelledby={`${ids}-title`}
      className="neon flex min-w-0 flex-1 flex-col gap-4 overflow-auto rounded-[18px] border border-bd bg-sf p-6"
    >
      <h2 id={`${ids}-title`} className="glow font-display text-[22px] font-semibold">
        Settings
      </h2>

      <Section
        title="Colour theme"
        aside={
          <Segmented<ThemeMode>
            value={mode}
            onChange={(next, target) => void setMode(next, centreOf(target))}
            options={MODES}
            label="Theme mode"
            disabled={!canToggle}
            description={canToggle ? undefined : 'Synthwave is dark only'}
            className="h-9 text-[13px]"
          />
        }
      >
        <ThemeCards />
      </Section>

      <Section title="Behaviour">
        <div className="flex flex-col gap-1.5">
          <Switch
            label="Animations"
            description="Off follows Windows’ reduce-motion setting"
            checked={settings['behaviour.animations'] && !osReducedMotion}
            disabled={osReducedMotion}
            onChange={toggle('behaviour.animations')}
          />
          <Switch
            label="Launch at Windows startup"
            description="Opens minimised to the system tray"
            checked={settings['behaviour.launchAtStartup']}
            onChange={toggle('behaviour.launchAtStartup')}
          />
          <Switch
            label="Minimise to tray on close"
            description="Keeps TaskTracker running in the system tray"
            checked={settings['behaviour.minimiseToTray']}
            onChange={toggle('behaviour.minimiseToTray')}
          />
        </div>
      </Section>

      <Section title="Your data">
        <div className="grid grid-cols-3 gap-3">
          {DATA_TOOLS.map(({ tool, label }) => (
            <button
              key={tool}
              type="button"
              {...tools.buttonProps(tool)}
              onClick={() => void tools.run(tool)}
              className="flex h-11 items-center justify-center gap-2 rounded-xl border border-bd bg-sf2 text-[14px] font-semibold text-tx transition-[transform,border-color] duration-200 hover:-translate-y-px hover:border-ac active:scale-[0.97] disabled:translate-y-0 disabled:scale-100 disabled:opacity-60"
            >
              {tools.busy === tool && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
              {label}
            </button>
          ))}
        </div>
        {dataPath && <p className="text-[12px] text-mt">Saved offline in {dataPath}</p>}
      </Section>
    </section>
  )
}
