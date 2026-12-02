// 找這台機器上的外部程式(yt-dlp / ffmpeg / node),並跑指令、逐行讀輸出。
// 從 dukReel/src/tools.js 搬來。dukRead 的「從 YouTube 匯入」只用到 yt-dlp(+ 沒字幕時 python)。

import { spawn } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join, delimiter } from 'node:path'
import { createInterface } from 'node:readline'

const HOME = process.env.USERPROFILE || process.env.HOME || ''
const LOCAL = process.env.LOCALAPPDATA || join(HOME, 'AppData', 'Local')

function onPath(names) {
  const dirs = (process.env.PATH || '').split(delimiter)
  for (const dir of dirs) {
    for (const name of names) {
      const full = join(dir, name)
      if (existsSync(full)) return full
    }
  }
  return null
}

/** winget 裝的 Gyan.FFmpeg 不一定在 PATH 上 */
function wingetFfmpegDir() {
  const root = join(LOCAL, 'Microsoft', 'WinGet', 'Packages')
  if (!existsSync(root)) return null
  for (const pkg of readdirSync(root).filter((d) => d.startsWith('Gyan.FFmpeg'))) {
    for (const build of readdirSync(join(root, pkg))) {
      const bin = join(root, pkg, build, 'bin')
      if (existsSync(join(bin, 'ffmpeg.exe'))) return bin
    }
  }
  return null
}

export function ffmpegDir() {
  const found = onPath(['ffmpeg.exe', 'ffmpeg'])
  return found ? join(found, '..') : wingetFfmpegDir()
}

export const python = () => process.env.PYTHON || 'python'
export const ytDlp = () => onPath(['yt-dlp.exe', 'yt-dlp'])
// yt-dlp 的 --js-runtimes 要「真 node」。Electron 的 process.execPath 是 electron.exe,不能當 node,
// 所以從 PATH 找 node;找不到就不帶那個參數(見 ytArgs)。
export const nodeExe = () => onPath(['node.exe', 'node']) || process.execPath

/** yt-dlp 共用參數:關 playlist、utf-8、有真 node 就給它解 YouTube 的 JS、找得到 ffmpeg 就指路 */
export function ytArgs() {
  const args = ['--no-playlist', '--encoding', 'utf-8']
  const node = nodeExe()
  if (/node(\.exe)?$/i.test(node)) args.push('--js-runtimes', `node:${node}`)
  const ff = ffmpegDir()
  if (ff) args.push('--ffmpeg-location', ff)
  return args
}

/** 跑指令,每行 stdout 交給 onLine;回傳 { code, stdout, stderr }。超過 timeoutMs 砍掉(0 = 不限)。 */
export function run(cmd, args, { onLine, stdin, timeoutMs = 0, cwd, env } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8', ...env },
      windowsHide: true,
      shell: /\.cmd$/i.test(cmd),
    })
    const out = []
    let stderr = ''
    createInterface({ input: child.stdout }).on('line', (line) => {
      out.push(line)
      if (onLine) onLine(line)
    })
    child.stderr.on('data', (d) => {
      stderr = (stderr + d).slice(-8000)
    })
    const timer = timeoutMs
      ? setTimeout(() => {
          child.kill()
          reject(new Error(`${cmd} 超過 ${Math.round(timeoutMs / 1000)} 秒沒做完`))
        }, timeoutMs)
      : null
    child.on('error', (e) => {
      if (timer) clearTimeout(timer)
      reject(new Error(`叫不起 ${cmd}:${e.message}`))
    })
    child.on('close', (code) => {
      if (timer) clearTimeout(timer)
      resolve({ code, stdout: out.join('\n'), stderr })
    })
    if (stdin != null) child.stdin.end(stdin)
    else child.stdin.end()
  })
}
