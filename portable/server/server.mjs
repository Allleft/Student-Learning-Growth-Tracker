import { createServer } from 'node:http'
import net from 'node:net'
import { createHash, randomUUID } from 'node:crypto'
import { readFileSync, realpathSync, lstatSync, mkdirSync, unlinkSync } from 'node:fs'
import { join, extname, sep } from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'

const root = realpathSync(join(import.meta.dirname, '..'))
const read = (name) => readFileSync(join(root, name))
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
const build = JSON.parse(read('VERSION.json'))
const host = '127.0.0.1'
const port = 8159
const url = 'http://' + host + ':' + port
const mac = process.platform === 'darwin'
// A directory's device and inode survive a rename on the same volume.
function location() {
  if (!mac) return root.toLowerCase()
  const { dev, ino } = lstatSync(root, { bigint: true })
  return String(dev) + '-' + ino
}
const identity = sha(JSON.stringify([location(), build.version, build.commit]))
const controlDir = mac ? '/tmp/stacker-' + process.getuid() : ''
const pipe = mac ? join(controlDir, identity + '.sock') : '\\\\.\\pipe\\Stacker-' + identity

function privateDirectory() {
  mkdirSync(controlDir, { recursive: true, mode: 0o700 })
  const dir = lstatSync(controlDir)
  if (!dir.isDirectory() || dir.uid !== process.getuid() || (dir.mode & 0o077) !== 0)
    throw Error('Unsafe Stacker control directory. Ask for help.')
}

// Only the process that already owns 8159 can replace a stale socket.
function clearStaleSocket() {
  const old = lstatSync(pipe, { throwIfNoEntry: false })
  if (!old) return
  if (!old.isSocket() || old.uid !== process.getuid()) throw Error('Invalid control socket.')
  unlinkSync(pipe)
}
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
      !realpathSync(file).startsWith(app + sep)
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
  if (mac) {
    process.send({ ready: true })
    process.disconnect()
    return
  }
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
// Finder runs .command in Terminal. The detached server has no terminal descriptors.
async function launchMac() {
  const child = spawn(process.execPath, [process.argv[1], 'serve'], {
    detached: true,
    stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    cwd: '/',
  })
  const message = await new Promise((resolve, reject) => {
    child.once('error', reject)
    child.once('message', resolve)
    child.once('exit', () => reject(Error('Stacker could not start. Check the extracted folder.')))
  })
  child.unref()
  if (!message.ready) throw Error(message.error)
  console.log('Stacker is ready at ' + url + '. You can close Terminal.')
  if (!process.env.STACKER_TEST && spawnSync('/usr/bin/open', [url]).status !== 0)
    console.log('Open the address above in your browser.')
}
async function main() {
  const runtime = mac ? join('darwin-' + process.arch, 'bin', 'node') : 'node.exe'
  if (
    realpathSync(process.execPath) !== realpathSync(join(root, 'runtime', runtime)) ||
    process.version !== build.runtime ||
    !(mac ? ['arm64', 'x64'] : ['x64']).includes(process.arch) ||
    build.origin !== url
  )
    throw Error('Wrong runtime or package version.')
  if (mac) {
    privateDirectory()
    if (process.argv[2] === 'start') return launchMac()
    if (process.argv[2] !== 'stop' && !process.send) throw Error('Use Start Stacker.command.')
  }
  const prefix = 'Stacker/' + build.version + '/' + identity + '/'
  if (process.argv[2] === 'stop') {
    let id
    try {
      id = await control('status')
    } catch (e) {
      if (e.code !== 'ENOENT' && !(mac && e.code === 'ECONNREFUSED')) throw e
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
    if (mac) clearStaleSocket()
    local.listen(pipe)
    await once(local, 'listening')
    await verify(id)
  } catch (e) {
    http.close()
    if (local.listening) local.close()
    throw e
  }
  open()
  if (!mac) console.log('Keep this window open. Double-click Stop Stacker to finish.')
}
main().catch((e) => {
  const error =
    e.code === 'ENOENT' ? 'Missing files. Extract the complete Stacker ZIP again.' : e.message
  if (mac && process.send && process.connected) process.send({ error })
  else console.error(error)
  process.exitCode = 1
})
