import { StringDecoder } from 'node:string_decoder'

function readSecret(prompt, input = process.stdin, output = process.stdout) {
  if (!input.isTTY || typeof input.setRawMode !== 'function') {
    throw new Error('Password reset requires an interactive terminal so the password is not echoed.')
  }

  output.write(prompt)
  input.setRawMode(true)
  input.resume()

  return new Promise((resolve, reject) => {
    const decoder = new StringDecoder('utf8')
    let value = ''
    let finished = false

    const finish = (callback, result) => {
      if (finished) return
      finished = true
      try {
        input.setRawMode(false)
      } finally {
        input.pause()
        input.removeListener('data', onData)
        input.removeListener('error', onError)
        output.write('\n')
        callback(result)
      }
    }

    const onData = chunk => {
      for (const character of decoder.write(chunk)) {
        if (character === '\u0003' || character === '\u0004') {
          finish(reject, new Error('Password reset cancelled.'))
          return
        }
        if (character === '\r' || character === '\n') {
          finish(resolve, value)
          return
        }
        if (character === '\u007f' || character === '\b') {
          value = Array.from(value).slice(0, -1).join('')
          continue
        }
        if (character >= ' ') value += character
      }
    }

    const onError = error => finish(reject, error)
    input.on('data', onData)
    input.once('error', onError)
  })
}

export async function promptNewPassword(employeeId) {
  const password = await readSecret(`New password for Employee ID "${employeeId}": `)
  const confirmation = await readSecret('Confirm new password: ')

  return validatePassword(password, confirmation)
}

export function validatePassword(password, confirmation) {
  if (password.length < 8 || password.length > 4096) {
    throw new Error('Password must be between 8 and 4096 characters.')
  }
  if (password !== confirmation) throw new Error('The passwords do not match. No password was changed.')
  return password
}
