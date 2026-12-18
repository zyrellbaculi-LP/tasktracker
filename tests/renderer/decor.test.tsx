// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from '@renderer/app/App'
import type { Settings } from '@shared/types'
import { installFakeApi } from './fakeApi'
import { setReducedMotion } from './matchMedia'

async function renderApp(settings: Partial<Settings> = {}, taskNames: string[] = []) {
  const api = installFakeApi(settings)
  for (const taskName of taskNames) await api.tasks.create({ taskName, type: 'course', title: '', notes: '' })
  render(<App />)
  await screen.findByRole('tabpanel', { name: 'Today' })
  await screen.findByRole('heading', { name: 'Log a task' })
  return api
}

const decor = (name: string) => document.querySelector(`[data-decor="${name}"]`)

describe('Kyoto decoration (PLAN 8.4)', () => {
  it('shows a header blossom, a corner blossom and falling petals', async () => {
    await renderApp({ 'theme.palette': 'kyoto', 'theme.mode': 'light' })
    const layer = decor('kyoto')
    expect(layer).not.toBeNull()
    expect(layer).toHaveAttribute('aria-hidden', 'true')
    expect(layer!.querySelectorAll('[data-petal]')).toHaveLength(8)
    expect(layer!.querySelector('[data-blossom="corner"]')).not.toBeNull()
    expect(document.querySelector('header [data-blossom="header"]')).not.toBeNull()
  })

  it('keeps the blossoms but drops the falling petals under reduced motion', async () => {
    setReducedMotion(true)
    await renderApp({ 'theme.palette': 'kyoto', 'theme.mode': 'dark' })
    expect(decor('kyoto')!.querySelectorAll('[data-petal]')).toHaveLength(0)
    expect(decor('kyoto')!.querySelector('[data-blossom="corner"]')).not.toBeNull()
  })

  it('is not there in other themes', async () => {
    await renderApp({ 'theme.palette': 'indigo' })
    expect(decor('kyoto')).toBeNull()
    expect(decor('synth')).toBeNull()
    expect(document.querySelector('header [data-blossom]')).toBeNull()
  })
})

describe('Synthwave decoration (PLAN 8.4)', () => {
  it('shows the scrolling perspective grid', async () => {
    await renderApp({ 'theme.palette': 'synth' })
    const grid = decor('synth')!.querySelector('[data-grid]')
    expect(grid).toHaveAttribute('data-moving', 'true')
  })

  it('stops the grid when Settings → Animations is off', async () => {
    await renderApp({ 'theme.palette': 'synth', 'behaviour.animations': false })
    expect(decor('synth')!.querySelector('[data-grid]')).toHaveAttribute('data-moving', 'false')
  })

  it('marks panels, cards and the week strip neon, primary buttons and the logo gold, headings glowing', async () => {
    await renderApp({ 'theme.palette': 'synth' }, ['Neon card'])
    expect(screen.getByRole('heading', { name: 'Log a task' })).toHaveClass('glow')
    expect(screen.getByRole('heading', { name: 'Completed today' })).toHaveClass('glow')
    expect(screen.getByRole('button', { name: /save task/i })).toHaveClass('gold')
    expect(screen.getByRole('heading', { name: 'Log a task' }).closest('form, section')).toHaveClass('neon')
    expect(screen.getByText('Neon card').closest('.neon')).not.toBeNull()
    expect(screen.getByText(/^THIS WEEK/).closest('section')).toHaveClass('neon')
    expect(document.querySelector('header .gold')).not.toBeNull()
  })
})

describe('Splash (PLAN 7.5)', () => {
  it('plays a short intro, then gets out of the way within 600ms', async () => {
    await renderApp()
    const splash = document.querySelector('[data-splash]')
    expect(splash).not.toBeNull()
    expect(splash).toHaveAttribute('aria-hidden', 'true')
    await waitFor(() => expect(document.querySelector('[data-splash]')).toBeNull(), { timeout: 900 })
  })

  it('is skipped entirely with Windows animations off', async () => {
    setReducedMotion(true)
    await renderApp()
    expect(document.querySelector('[data-splash]')).toBeNull()
  })

  it('is skipped entirely with Settings → Animations off', async () => {
    await renderApp({ 'behaviour.animations': false })
    expect(document.querySelector('[data-splash]')).toBeNull()
  })
})

describe('Reduced motion', () => {
  it('marks the document so CSS transitions and loops stop too', async () => {
    await renderApp({ 'behaviour.animations': false })
    expect(document.documentElement).toHaveClass('reduce-motion')
  })

  it('leaves CSS motion on otherwise', async () => {
    await renderApp()
    expect(document.documentElement).not.toHaveClass('reduce-motion')
    expect(within(document.body).queryByText('Nothing logged yet today. Your first task will land here.')).toBeInTheDocument()
  })
})
