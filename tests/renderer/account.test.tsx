// @vitest-environment jsdom
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '@renderer/app/App'
import type { Settings } from '@shared/types'
import { installFakeApi, type FakeApi } from './fakeApi'
import { setReducedMotion, setSystemDark } from './matchMedia'

// jsdom has no canvas or image decoding: fake the two browser pieces the cropper uses.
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

async function renderAccount(initial: Partial<Settings> = {}) {
  api = installFakeApi({ 'profile.username': 'Zyzy', ...initial })
  render(<App />)
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: 'Zyzy, open Account' }))
  await screen.findByRole('heading', { name: 'Your profile' })
  return user
}

const header = () => screen.getByRole('banner')

describe('Your profile', () => {
  it('saves the username; the header follows', async () => {
    const user = await renderAccount()
    const name = screen.getByRole('textbox', { name: 'Username' })
    expect(name).toHaveValue('Zyzy')
    expect(name).toHaveAttribute('maxlength', '40')
    await user.clear(name)
    await user.type(name, 'Zyrell')
    await user.click(screen.getByRole('button', { name: 'Save profile' }))

    await waitFor(() => expect(api.stored['profile.username']).toBe('Zyrell'))
    expect(within(header()).getByRole('button', { name: 'Zyrell, open Account' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Profile saved')
  })

  it('a blank username is refused', async () => {
    const user = await renderAccount()
    const name = screen.getByRole('textbox', { name: 'Username' })
    await user.clear(name)
    await user.type(name, '   ')
    await user.click(screen.getByRole('button', { name: 'Save profile' }))
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Username is required')).toBeInTheDocument()
    expect(api.stored['profile.username']).toBe('Zyzy')
  })

  it('Enter in the username field saves it', async () => {
    const user = await renderAccount()
    const name = screen.getByRole('textbox', { name: 'Username' })
    await user.clear(name)
    await user.type(name, 'Zy{Enter}')
    await waitFor(() => expect(api.stored['profile.username']).toBe('Zy'))
  })

  it('the camera opens Change picture; an animal is saved and the header follows', async () => {
    const user = await renderAccount()
    const camera = screen.getByRole('button', { name: 'Change picture' })
    await user.click(camera)
    const popover = screen.getByRole('dialog', { name: 'Change picture' })
    expect(within(popover).getAllByRole('button', { pressed: false })).toHaveLength(6)
    expect(within(popover).getByRole('button', { name: 'Cat avatar' })).toHaveFocus()
    expect(within(popover).queryByRole('button', { name: 'Remove picture' })).not.toBeInTheDocument()

    await user.click(within(popover).getByRole('button', { name: 'Panda avatar' }))
    await waitFor(() => expect(api.stored['profile.avatar']).toEqual({ kind: 'animal', id: 'panda' }))
    expect(screen.queryByRole('dialog', { name: 'Change picture' })).not.toBeInTheDocument()
    expect(camera).toHaveFocus()
    expect(screen.getByRole('img', { name: 'Panda avatar' })).toBeInTheDocument()
    expect(header().querySelector('img')?.getAttribute('src')).toMatch(/aria-label='Panda'/)
  })

  it('Upload photo goes through the crop dialog and becomes the avatar', async () => {
    const user = await renderAccount()
    api.pickImageAnswer = 'data:image/jpeg;base64,/9j/4AAQ'
    await user.click(screen.getByRole('button', { name: 'Change picture' }))
    await user.click(screen.getByRole('button', { name: 'Upload your own photo' }))

    const dialog = await screen.findByRole('dialog', { name: 'Crop your photo' })
    expect(within(dialog).getByRole('slider', { name: 'Zoom' })).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Use photo' }))

    await waitFor(() => expect(api.stored['profile.avatar']).toEqual({ kind: 'image', dataUrl: PNG }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    // The pill's avatar is decorative (the button is named by the username): check the element itself.
    expect(header().querySelector('img')).toHaveAttribute('src', PNG)
  })

  it('cancelling the crop keeps the old avatar and the popover', async () => {
    const user = await renderAccount({ 'profile.avatar': { kind: 'animal', id: 'fox' } })
    api.pickImageAnswer = PNG
    await user.click(screen.getByRole('button', { name: 'Change picture' }))
    await user.click(screen.getByRole('button', { name: 'Upload your own photo' }))
    const dialog = await screen.findByRole('dialog', { name: 'Crop your photo' })
    await user.keyboard('{Escape}')
    expect(dialog).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Change picture' })).toBeInTheDocument()
    expect(api.stored['profile.avatar']).toEqual({ kind: 'animal', id: 'fox' })
  })

  it('an image that cannot be opened says so', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => Promise.reject(new Error('decode'))))
    const user = await renderAccount()
    api.pickImageAnswer = PNG
    await user.click(screen.getByRole('button', { name: 'Change picture' }))
    await user.click(screen.getByRole('button', { name: 'Upload your own photo' }))
    expect(await screen.findByText('That image couldn’t be opened')).toBeInTheDocument()
  })

  it('Esc closes the popover and returns focus to the camera', async () => {
    const user = await renderAccount()
    const camera = screen.getByRole('button', { name: 'Change picture' })
    await user.click(camera)
    expect(camera).toHaveAttribute('aria-expanded', 'true')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Change picture' })).not.toBeInTheDocument()
    expect(camera).toHaveFocus()
  })

  it('Remove picture goes back to the initial', async () => {
    const user = await renderAccount({ 'profile.avatar': { kind: 'image', dataUrl: PNG } })
    await user.click(screen.getByRole('button', { name: 'Change picture' }))
    expect(screen.getByRole('button', { name: 'Upload your own photo' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Remove picture' }))
    await waitFor(() => expect(api.stored['profile.avatar']).toBeNull())
    expect(within(header()).getByText('Z')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Initial Z' })).toBeInTheDocument()
  })
})

describe('Colour theme', () => {
  const card = (name: string) => screen.getByRole('radio', { name: new RegExp(`^${name}`) })

  it('picking a palette applies it at once and saves it', async () => {
    const user = await renderAccount()
    expect(card('Indigo')).toHaveAttribute('aria-checked', 'true')
    await user.click(card('Kyoto'))
    expect(document.documentElement).toHaveClass('kyoto-d')
    expect(card('Kyoto')).toHaveAttribute('aria-checked', 'true')
    await waitFor(() => expect(api.stored['theme.palette']).toBe('kyoto'))
  })

  it('the mode control switches light and dark, and Match Windows follows Windows', async () => {
    const user = await renderAccount()
    const modes = screen.getByRole('radiogroup', { name: 'Theme mode' })
    await user.click(within(modes).getByRole('radio', { name: 'Light' }))
    expect(document.documentElement).toHaveClass('indigo-l')
    await user.click(within(modes).getByRole('radio', { name: 'Match Windows' }))
    act(() => setSystemDark(true))
    expect(document.documentElement).toHaveClass('indigo-d')
    act(() => setSystemDark(false))
    expect(document.documentElement).toHaveClass('indigo-l')
    await waitFor(() => expect(api.stored['theme.mode']).toBe('system'))
  })

  it('Synthwave is dark only: the mode control is disabled', async () => {
    const user = await renderAccount()
    await user.click(card('Synthwave 01'))
    expect(document.documentElement).toHaveClass('synth')
    const modes = screen.getByRole('radiogroup', { name: 'Theme mode' })
    for (const radio of within(modes).getAllByRole('radio')) expect(radio).toBeDisabled()
    expect(modes).toHaveAccessibleDescription('Synthwave is dark only')
  })

  it('the cards describe themselves', async () => {
    await renderAccount()
    expect(card('Indigo')).toHaveAccessibleName(/Default · light & dark/)
    expect(card('Kyoto')).toHaveAccessibleName(/Cherry blossom · light & dark/)
    expect(card('Synthwave 01')).toHaveAccessibleName(/Neon glow · dark only/)
  })

  it('arrow keys move between the theme cards', async () => {
    const user = await renderAccount()
    card('Indigo').focus()
    await user.keyboard('{ArrowRight}')
    expect(card('Kyoto')).toHaveFocus()
    expect(document.documentElement).toHaveClass('kyoto-d')
  })
})

describe('Behaviour', () => {
  const sw = (name: string) => screen.getByRole('switch', { name: new RegExp(`^${name}`) })

  it('each switch saves its setting', async () => {
    const user = await renderAccount()
    expect(sw('Animations')).toBeChecked()
    expect(sw('Launch at Windows startup')).not.toBeChecked()
    expect(sw('Minimise to tray on close')).toBeChecked()

    await user.click(sw('Animations'))
    await user.click(sw('Launch at Windows startup'))
    await user.click(sw('Minimise to tray on close'))
    await waitFor(() =>
      expect(api.stored).toMatchObject({
        'behaviour.animations': false,
        'behaviour.launchAtStartup': true,
        'behaviour.minimiseToTray': false
      })
    )
    expect(sw('Animations')).not.toBeChecked()
  })

  it('with Windows reduce-motion on, Animations shows off and cannot be changed', async () => {
    setReducedMotion(true)
    await renderAccount()
    expect(sw('Animations')).not.toBeChecked()
    expect(sw('Animations')).toBeDisabled()
    expect(api.stored['behaviour.animations']).toBe(true)
  })

  it('switches carry their explanations', async () => {
    await renderAccount()
    expect(sw('Animations')).toHaveAccessibleDescription('Off follows Windows’ reduce-motion setting')
    expect(sw('Launch at Windows startup')).toHaveAccessibleDescription('Opens minimised to the system tray')
    expect(sw('Minimise to tray on close')).toHaveAccessibleDescription('Keeps TaskTracker running in the system tray')
  })
})

describe('Your data', () => {
  it('shows where the data is saved, and the tools', async () => {
    await renderAccount()
    expect(await screen.findByText('Saved offline in %AppData%\\TaskTracker\\tasktracker.db')).toBeInTheDocument()
    for (const name of ['Back up now', 'Restore from backup', 'Export all (.xlsx)']) {
      expect(screen.getByRole('button', { name })).toBeEnabled()
    }
  })
})
