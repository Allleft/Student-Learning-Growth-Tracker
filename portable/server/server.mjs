import { createServer } from 'node:http'
import net from 'node:net'
import { createHash, randomUUID } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { join, extname } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const root = realpathSync(join(import.meta.dirname, '..'))
const read = (name) => readFileSync(join(root, name))
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
const build = JSON.parse(read('VERSION.json'))
const host = '127.0.0.1'
const port = 8159
const url = 'http://' + host + ':' + port
const identity = sha(JSON.stringify([root.toLowerCase(), build.version, build.commit]))
// Only a local process can talk to this package's control pipe. HTTP has no stop operation.
const pipe = '\\\\.\\pipe\\Stacker-' + identity
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}
function assets() {
  const files = new Map()
  const app = join(root, 'app')
  for (const { path, size, sha256 } of JSON.parse(read('checksums/MANIFEST.json')).files) {
    if (!path.startsWith('app/')) continue
    const mime = types[extname(path)]
    const file = join(root, path)
    if (
      !mime ||
      !/^app\/(?:assets\/)?[\w.-]+$/.test(path) ||
      !realpathSync(file).startsWith(app + '\\')
    )
      throw Error('Invalid application file.')
    const bytes = readFileSync(file)
    if (bytes.length !== size || sha(bytes) !== sha256) throw Error('Damaged application file.')
    files.set(path.slice(3), { mime, bytes })
  }
  if (!files.has('/index.html') || ![...files.keys()].some((k) => k.endsWith('.js')))
    throw Error('Incomplete application.')
  files.set('/', files.get('/index.html'))
  return files
}
function control(command) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(pipe, () => socket.write(command))
    let message = ''
    socket.setTimeout(2500, () => socket.destroy(Error('Stacker did not respond.')))
    socket
      .on('error', reject)
      .on('data', (chunk) => (message += chunk))
      .on('end', () => resolve(message))
  })
}
async function verify(id) {
  const res = await fetch(url + '/health', { redirect: 'error', signal: AbortSignal.timeout(2500) })
  if (!res.ok || (await res.text()) !== id) throw Error('Stacker identity check failed.')
}
function open() {
  console.log('Stacker v' + build.version + ' is ready at ' + url)
  if (!process.env.STACKER_TEST) {
    const child = spawn(
      join(process.env.SystemRoot, 'System32', 'rundll32.exe'),
      ['url.dll,FileProtocolHandler', url],
      { stdio: 'ignore', windowsHide: true },
    )
    child.on('error', () => console.log('Open the address above in Edge or Chrome.'))
    child.unref()
  }
}
async function main() {
  if (
    realpathSync(process.execPath) !== realpathSync(join(root, 'runtime', 'node.exe')) ||
    process.version !== build.runtime ||
    process.arch !== 'x64' ||
    build.origin !== url
  )
    throw Error('Wrong runtime or package version.')
  const prefix = 'Stacker/' + build.version + '/' + identity + '/'
  if (process.argv[2] === 'stop') {
    let id
    try {
      id = await control('status')
    } catch (e) {
      if (e.code !== 'ENOENT') throw e
      console.log('This copy of Stacker is already stopped.')
      return
    }
    if (!id.startsWith(prefix)) throw Error('Different instance. Nothing stopped.')
    await verify(id)
    if ((await control('stop ' + id)) !== 'stopped') throw Error('Stop not confirmed.')
    console.log('Stacker stopped. Browser records are unchanged.')
    return
  }
  const files = assets()
  const id = prefix + randomUUID()
  const http = createServer((req, res) => {
    res.setHeader('Cache-Control', req.url === '/health' ? 'no-store' : 'no-cache')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    )
    const name = req.url.split('?')[0]
    if (
      req.headers.host === host + ':' + port &&
      name === '/favicon.ico' &&
      ['GET', 'HEAD'].includes(req.method)
    ) {
      res.writeHead(204).end()
      return
    }
    const asset = files.get(name)
    if (
      req.headers.host !== host + ':' + port ||
      !['GET', 'HEAD'].includes(req.method) ||
      (!asset && name !== '/health')
    ) {
      res.writeHead(404).end()
      return
    }
    res.setHeader('Content-Type', asset?.mime ?? 'text/plain')
    res.end(asset?.bytes ?? id)
  })
  try {
    http.listen(port, host)
    await once(http, 'listening')
  } catch (e) {
    if (e.code !== 'EADDRINUSE') throw e
    try {
      const other = await control('status')
      if (!other.startsWith(prefix)) throw e
      await verify(other)
    } catch {
      throw Error(
        'Port 8159 is being used by another application. Close it or ask for help. No other service was stopped.',
      )
    }
    console.log('Using the existing Stacker window.')
    open()
    return
  }
  const local = net.createServer((socket) => {
    socket.on('error', () => {})
    socket.setTimeout(3000, () => socket.destroy())
    let request = ''
    socket.on('data', (part) => {
      request += part
      if (request === 'status') socket.end(id)
      else if (request === 'stop ' + id) {
        local.close()
        http.close(() => socket.end('stopped'))
        http.closeAllConnections()
      } else if (!('stop ' + id).startsWith(request) && !'status'.startsWith(request))
        socket.destroy()
    })
  })
  try {
    local.listen(pipe)
    await once(local, 'listening')
    await verify(id)
  } catch (e) {
    http.close()
    if (local.listening) local.close()
    throw e
  }
  open()
  console.log('Keep this window open. Double-click Stop Stacker to finish.')
}
main().catch((e) => {
  console.error(
    e.code === 'ENOENT' ? 'Missing files. Extract the complete Stacker ZIP again.' : e.message,
  )
  process.exitCode = 1
})
