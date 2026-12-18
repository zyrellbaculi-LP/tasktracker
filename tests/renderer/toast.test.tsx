// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react'
import { useEffect } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider, useToast } from '@renderer/components/Toast'

const toasts: { show: ReturnType<typeof useToast>['show'] } = { show: () => undefined }
const show: ReturnType<typeof useToast>['show'] = (options) => toasts.show(options)
function Grab() {
  const { show: provided } = useToast()
  useEffect(() => {
    toasts.show = provided
  }, [provided])
  return null
}

beforeEach(() => {
  vi.useFakeTimers()
  render(
    <ToastProvider>
      <Grab />
    </ToastProvider>
  )
})
afterEach(() => vi.useRealTimers())

describe('Toast', () => {
  it('shows a message and closes itself after about 3.2s', () => {
    act(() => show({ message: 'Task saved to Week 51' }))
    expect(screen.getByRole('status')).toHaveTextContent('Task saved to Week 51')
    act(() => vi.advanceTimersByTime(3000))
    expect(screen.getByRole('status')).toHaveTextContent('Task saved')
    act(() => vi.advanceTimersByTime(400))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('a toast with an action stays about 5s', () => {
    act(() => show({ message: 'Task deleted', action: { label: 'Undo', onClick: () => undefined } }))
    act(() => vi.advanceTimersByTime(4000))
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(1200))
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
  })

  it('the action runs once and closes the toast', () => {
    const onClick = vi.fn()
    act(() => show({ message: 'Task deleted', action: { label: 'Undo', onClick } }))
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
  })

  it('does not close while the mouse is over it', () => {
    act(() => show({ message: 'Hold on' }))
    fireEvent.mouseEnter(screen.getByText('Hold on'))
    act(() => vi.advanceTimersByTime(10_000))
    expect(screen.getByRole('status')).toHaveTextContent('Hold on')
    fireEvent.mouseLeave(screen.getByText('Hold on'))
    act(() => vi.advanceTimersByTime(3300))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('does not close while keyboard focus is inside it', () => {
    act(() => show({ message: 'Task deleted', action: { label: 'Undo', onClick: () => undefined } }))
    act(() => screen.getByRole('button', { name: 'Undo' }).focus())
    act(() => vi.advanceTimersByTime(10_000))
    expect(screen.getByRole('status')).toHaveTextContent('Task deleted')
    act(() => screen.getByRole('button', { name: 'Undo' }).blur())
    act(() => vi.advanceTimersByTime(5100))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('a new toast replaces the current one', () => {
    act(() => show({ message: 'First' }))
    act(() => show({ message: 'Second' }))
    expect(screen.getByRole('status')).toHaveTextContent('Second')
    expect(screen.getByRole('status')).not.toHaveTextContent('First')
  })
})
