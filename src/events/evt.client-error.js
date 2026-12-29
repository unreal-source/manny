import { log } from 'evlog'

export default {
  event: 'error',
  emitter: 'client',
  execute (error) {
    return log.error('client', `${error.name}: ${error.message}`)
  }
}
