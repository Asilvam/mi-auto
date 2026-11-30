import Swal from 'sweetalert2'

export function notify(message: string, icon: 'info' | 'success' | 'error' | 'warning' = 'info') {
  const error = icon === 'error'
  void Swal.fire({
    titleText: message,
    icon,
    toast: !error,
    position: error ? 'center' : 'top-end',
    showConfirmButton: error,
    confirmButtonText: 'Entendido',
    confirmButtonColor: '#38765f',
    background: '#fcfdfa',
    color: '#345346',
    timer: error ? undefined : 4500,
    timerProgressBar: !error,
    heightAuto: false,
    returnFocus: false,
    customClass: { container: 'mi-auto-alerts' },
  })
}
