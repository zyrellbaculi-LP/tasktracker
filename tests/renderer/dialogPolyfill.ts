/**
 * jsdom has no HTMLDialogElement.showModal/close. This mimics what Chromium does
 * for the parts the app relies on: `open`, the `close` event, and Esc firing a
 * cancellable `cancel` event that closes the dialog unless prevented.
 */
export function installDialogPolyfill(): void {
  const proto = HTMLDialogElement.prototype
  if (typeof proto.showModal === 'function') return

  proto.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  proto.show = proto.showModal
  proto.close = function close(this: HTMLDialogElement) {
    if (!this.open) return
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return
    const open = [...document.querySelectorAll('dialog[open]')].at(-1) as HTMLDialogElement | undefined
    if (!open) return
    const cancel = new Event('cancel', { cancelable: true })
    if (open.dispatchEvent(cancel)) open.close()
  })
}
