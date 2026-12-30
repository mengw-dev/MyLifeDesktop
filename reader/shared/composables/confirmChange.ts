import { ElMessageBox, type ElMessageBoxOptions } from 'element-plus'

/** Destructive actions require an explicit selection, even on repeated Enter. */
export function confirmChange(message: string, title: string, options: ElMessageBoxOptions) {
  const decision = ElMessageBox.confirm(message, title, {
    ...options,
    autofocus: false,
    closeOnClickModal: false,
    cancelButtonClass: 'keep-current',
  })
  // Wait for the focus trap and never override a user's own choice.
  requestAnimationFrame(() => {
    const buttons = document.querySelectorAll<HTMLButtonElement>('.el-message-box button.keep-current')
    const keep = buttons[buttons.length - 1]
    const box = keep?.closest('.el-message-box')
    if (box && box.getClientRects().length && (document.activeElement === box || document.activeElement === document.body))
      keep.focus({ preventScroll: true })
  })
  return decision
}
