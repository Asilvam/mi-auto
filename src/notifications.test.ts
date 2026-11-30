import { beforeEach, describe, expect, it, vi } from 'vitest'
import Swal from 'sweetalert2'
import { notify } from './notifications'

vi.mock('sweetalert2', () => ({ default: { fire: vi.fn().mockResolvedValue({}) } }))

describe('notifications', () => {
  beforeEach(() => vi.clearAllMocks())

  it('confirms a saved rate through SweetAlert without interpreting the message as HTML', () => {
    notify('Valor modificado', 'success')
    expect(Swal.fire).toHaveBeenCalledWith(expect.objectContaining({
      titleText: 'Valor modificado', icon: 'success', toast: true,
    }))
    expect(vi.mocked(Swal.fire).mock.calls[0][0]).not.toHaveProperty('html')
  })

  it('keeps an error visible until the user acknowledges it', () => {
    notify('No se pudieron guardar las tarifas', 'error')
    expect(Swal.fire).toHaveBeenCalledWith(expect.objectContaining({
      icon: 'error', toast: false, showConfirmButton: true, timer: undefined,
    }))
  })
})
