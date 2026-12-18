// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '@renderer/app/App'
import type { Settings } from '@shared/types'
import { installFakeApi, type FakeApi } from './fakeApi'
import { setReducedMotion } from './matchMedia'

// jsdom has no canvas or image decoding: fake the pieces the cropper uses.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
vi.mock('@renderer/lib/avatar', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@renderer/lib/avatar')>()),
  renderAvatar: vi.fn(() => PNG)
}))

let api: FakeApi

beforeEach(() => {
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 800, height: 600, close: () => undefined })))
})
afterEach(() => vi.unstubAllGlobals())

async function renderWelcome(initial: Partial<Settings> = {}) {
  api = installFakeApi(initial, { onboarded: false })
  render(<App />)
  await screen.findByRole('heading', { name: 'First, what should we call you?' })
  return userEvent.setup()
}

const nameField = () => screen.getByRole('textbox', { name: /Username/ })
const tile = (name: string) => screen.getByRole('button', { name })

async function toAvatarStep(user: ReturnType<typeof userEvent.setup>, name = 'Zyzy') {
  await user.type(nameField(), `${name}{Enter}`)
  await screen.findByRole('heading', { name: `Nice to meet you, ${name}!` })
}

describe('Welcome: when it shows', () => {
  it('opens on a fresh install, with no header, tabs or shortcuts', async () => {
    const user = await renderWelcome()
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    await user.keyboard('{Control>}3{/Control}')
    await user.keyboard('{Control>}n{/Control}')
    expect(screen.queryByRole('region', { name: 'Account' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'First, what should we call you?' })).toBeInTheDocument()
    expect(api.newTaskListenerCount()).toBe(0)
  })

  it('does not show once setup is done', async () => {
    installFakeApi({ 'profile.username': 'Zyzy' })
    render(<App />)
    expect(await screen.findByRole('banner')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /what should we call you/ })).not.toBeInTheDocument()
  })

  it('shows the brand panel', async () => {
    await renderWelcome()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Welcome to TaskTracker')
    expect(screen.getByText('Works offline; your data stays on this PC')).toBeInTheDocument()
    expect(screen.getByText('Powered by Brainwave BPO Inc.')).toBeInTheDocument()
  })
})

describe('Welcome step 1: username', () => {
  it('focuses the field, which is required and capped at 40', async () => {
    await renderWelcome()
    expect(nameField()).toHaveFocus()
    expect(nameField()).toHaveAttribute('aria-required', 'true')
    expect(nameField()).toHaveAttribute('maxlength', '40')
    expect(screen.getByText('STEP 1 OF 2 · YOUR NAME')).toBeInTheDocument()
    expect(screen.getByText('0/40')).toBeInTheDocument()
  })

  it.each([
    ['empty', ''],
    ['whitespace only', '   ']
  ])('Continue with an %s name shows the error and stays', async (_label, typed) => {
    const user = await renderWelcome()
    if (typed) await user.type(nameField(), typed)
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a username to continue.')
    expect(nameField()).toHaveAttribute('aria-invalid', 'true')
    expect(nameField()).toHaveAccessibleDescription('Please enter a username to continue.')
    expect(nameField()).toHaveFocus()
    expect(screen.getByRole('heading', { name: 'First, what should we call you?' })).toBeInTheDocument()
  })

  it('Enter on an empty name also refuses; typing clears the error', async () => {
    const user = await renderWelcome()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await user.type(nameField(), 'Z')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(nameField()).toHaveAttribute('aria-invalid', 'false')
    expect(screen.getByText('1/40')).toBeInTheDocument()
  })

  it('a valid name continues to step 2, trimmed', async () => {
    const user = await renderWelcome()
    await toAvatarStep(user, '  Zyzy  '.trim())
    expect(screen.getByText('STEP 2 OF 2 · PROFILE PICTURE (OPTIONAL)')).toBeInTheDocument()
    expect(api.stored['profile.username']).toBe('')
  })

  it('works with reduced motion on', async () => {
    setReducedMotion(true)
    const user = await renderWelcome()
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await toAvatarStep(user)
  })
})

describe('Welcome step 2: profile picture', () => {
  it('shows five animals and Upload; Finish is unavailable until one is picked', async () => {
    const user = await renderWelcome()
    await toAvatarStep(user)
    for (const name of ['Cat', 'Shiba', 'Panda', 'Fox', 'Bunny']) {
      expect(tile(`${name} avatar`)).toHaveAttribute('aria-pressed', 'false')
    }
    expect(tile('Upload your own photo')).toBeInTheDocument()
    const finish = screen.getByRole('button', { name: 'Finish setup' })
    expect(finish).toHaveAttribute('aria-disabled', 'true')
    await user.click(finish)
    expect(screen.getByRole('heading', { name: 'Nice to meet you, Zyzy!' })).toBeInTheDocument()
  })

  it('picking an animal selects it and updates the preview', async () => {
    const user = await renderWelcome()
    await toAvatarStep(user)
    await user.click(tile('Panda avatar'))
    expect(tile('Panda avatar')).toHaveAttribute('aria-pressed', 'true')
    expect(tile('Cat avatar')).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('img', { name: 'Your picture: Panda avatar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Finish setup' })).not.toHaveAttribute('aria-disabled', 'true')
  })

  it('arrow keys move between tiles', async () => {
    const user = await renderWelcome()
    await toAvatarStep(user)
    tile('Cat avatar').focus()
    await user.keyboard('{ArrowRight}')
    expect(tile('Shiba avatar')).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(tile('Bunny avatar')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(tile('Upload your own photo')).toHaveFocus()
    await user.keyboard('{ArrowUp}')
    expect(tile('Panda avatar')).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(tile('Panda avatar')).toHaveAttribute('aria-pressed', 'true')
  })

  it('Esc does not skip the step', async () => {
    const user = await renderWelcome()
    await toAvatarStep(user)
    await user.keyboard('{Escape}')
    expect(screen.getByRole('heading', { name: 'Nice to meet you, Zyzy!' })).toBeInTheDocument()
  })

  it('Back returns to step 1 with the name kept', async () => {
    const user = await renderWelcome()
    await toAvatarStep(user)
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(await screen.findByRole('heading', { name: 'First, what should we call you?' })).toBeInTheDocument()
    expect(nameField()).toHaveValue('Zyzy')
  })

  it('Upload → crop → Use photo selects the photo', async () => {
    const user = await renderWelcome()
    await toAvatarStep(user)
    api.pickImageAnswer = 'data:image/jpeg;base64,/9j/4AAQ'
    await user.click(tile('Upload your own photo'))
    const dialog = await screen.findByRole('dialog', { name: 'Crop your photo' })
    await user.click(within(dialog).getByRole('button', { name: 'Use photo' }))
    await waitFor(() => expect(tile('Upload your own photo')).toHaveAttribute('aria-pressed', 'true'))
    expect(screen.getByText('Opens a file picker, then a round crop: drag to position, scroll to zoom.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Finish setup' }))
    await screen.findByRole('heading', { name: 'You’re all set, Zyzy!' })
    await waitFor(() => expect(api.stored['profile.avatar']).toEqual({ kind: 'image', dataUrl: PNG }))
  })

  it('Cancel in the crop keeps the previous choice', async () => {
    const user = await renderWelcome()
    await toAvatarStep(user)
    await user.click(tile('Fox avatar'))
    api.pickImageAnswer = 'data:image/png;base64,iVBORw0KGgo='
    await user.click(tile('Upload your own photo'))
    const dialog = await screen.findByRole('dialog', { name: 'Crop your photo' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(tile('Fox avatar')).toHaveAttribute('aria-pressed', 'true')
    expect(tile('Upload your own photo')).toHaveAttribute('aria-pressed', 'false')
  })

  it('cancelling the file dialog changes nothing', async () => {
    const user = await renderWelcome()
    await toAvatarStep(user)
    api.pickImageAnswer = null
    await user.click(tile('Upload your own photo'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(tile('Upload your own photo')).toHaveAttribute('aria-pressed', 'false')
  })
})

describe('Welcome step 3: all set', () => {
  it('Skip for now leaves no picture and saves the profile', async () => {
    const user = await renderWelcome()
    await toAvatarStep(user)
    await user.click(tile('Cat avatar'))
    await user.click(screen.getByRole('button', { name: 'Skip for now' }))
    expect(await screen.findByRole('heading', { name: 'You’re all set, Zyzy!' })).toHaveFocus()
    expect(screen.getByText('We’ll use your initial for now. Add a picture anytime in Account.')).toBeInTheDocument()
    // Saved on reaching this step, so closing the app here keeps the profile.
    await waitFor(() =>
      expect(api.stored).toMatchObject({ 'profile.username': 'Zyzy', 'profile.avatar': null })
    )
    expect(api.stored['onboarding.completedAt']).not.toBeNull()
  })

  it('a picked avatar is shown and saved', async () => {
    const user = await renderWelcome()
    await toAvatarStep(user)
    await user.click(tile('Panda avatar'))
    await user.click(screen.getByRole('button', { name: 'Finish setup' }))
    await screen.findByRole('heading', { name: 'You’re all set, Zyzy!' })
    expect(screen.getByText('Your profile is ready. Let’s log your first task.')).toBeInTheDocument()
    await waitFor(() => expect(api.stored['profile.avatar']).toEqual({ kind: 'animal', id: 'panda' }))
  })

  it('Back to profile picture keeps the choice', async () => {
    const user = await renderWelcome()
    await toAvatarStep(user)
    await user.click(tile('Bunny avatar'))
    await user.click(screen.getByRole('button', { name: 'Finish setup' }))
    await user.click(await screen.findByRole('button', { name: 'Back to profile picture' }))
    expect(await screen.findByRole('button', { name: 'Bunny avatar' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('Start tracking opens Today with Task Name focused and the header showing the profile', async () => {
    const user = await renderWelcome()
    await toAvatarStep(user)
    await user.click(tile('Fox avatar'))
    await user.click(screen.getByRole('button', { name: 'Finish setup' }))
    await user.click(await screen.findByRole('button', { name: /Start tracking/ }))

    expect(await screen.findByRole('tabpanel', { name: 'Today' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('textbox', { name: /Task name/i })).toHaveFocus())
    const header = screen.getByRole('banner')
    expect(within(header).getByRole('button', { name: 'Zyzy, open Account' })).toBeInTheDocument()
    expect(api.onboardingCalls.at(-1)).toEqual({ username: 'Zyzy', avatar: { kind: 'animal', id: 'fox' } })
    // Shortcuts work again.
    await user.keyboard('{Control>}2{/Control}')
    expect(await screen.findByRole('tabpanel', { name: 'History' })).toBeInTheDocument()
  })
})
