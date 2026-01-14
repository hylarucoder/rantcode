import { execFile } from 'node:child_process'
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { promisify } from 'node:util'
import { resolveVaultRoot } from './vaults'
import { paraConfigService } from './paraConfig'
import { loggerService } from './logger'

const execFileAsync = promisify(execFile)

export interface YouTubeMetadata {
  id: string
  title: string
  description?: string
  uploader?: string
  duration?: number
  uploadDate?: string
  thumbnailUrl?: string
  webpageUrl?: string
}

export class YouTubeService {
  private log = loggerService.child('youtube')

  /**
   * Download YouTube video content
   * Saves to {vaultRoot}/{resourceDir}/youtube/{videoId}/
   * Uses the currently active vault if no vaultId is provided
   */
  async download(input: { url: string }): Promise<{ videoId: string; markdownPath: string }> {
    // Validate URL and extract video ID
    const videoId = this.extractVideoId(input.url)
    if (!videoId) {
      throw new Error('Invalid YouTube URL')
    }

    // Get active vault from context
    const { vaultContextManager } = await import('./vaultContext')
    const vaultId = vaultContextManager.getActiveVault()
    if (!vaultId) {
      throw new Error('No active vault. Please select a vault first.')
    }

    // Get PARA config for resource directory
    const paraConfig = await paraConfigService.getConfig(vaultId)
    const resourceDir = paraConfig.resource

    // Resolve output directory - use vault root and put in {resource}/youtube
    const vaultRoot = await resolveVaultRoot(vaultId)
    const outputDir = path.join(vaultRoot, resourceDir, 'youtube', videoId)

    // Create directory if it doesn't exist
    await fs.mkdir(outputDir, { recursive: true })

    this.log.info('Starting YouTube download', { videoId, url: input.url })

    // Fetch metadata first
    const metadata = await this.fetchMetadata(input.url)
    this.log.debug('Fetched metadata', { videoId, title: metadata.title })

    // Download subtitles and thumbnail
    await this.downloadWithYtDlp(input.url, outputDir)
    this.log.debug('Downloaded content', { videoId })

    // List downloaded files
    const files = await fs.readdir(outputDir)
    const subtitleFiles = files.filter((f) => f.endsWith('.srt') || f.endsWith('.vtt'))
    const thumbnailFile = files.find(
      (f) => f.includes('.webp') || f.includes('.jpg') || f.includes('.png')
    )

    // Generate markdown document with frontmatter
    const markdownPath = await this.generateMarkdown(outputDir, metadata, {
      videoId,
      subtitleFiles,
      thumbnailFile
    })

    this.log.info('Download completed', { videoId, markdownPath })
    return { videoId, markdownPath }
  }

  /**
   * Fetch video info (title, thumbnail, etc.) for preview
   * Does not download any content, just fetches metadata
   */
  async fetchInfo(input: { url: string }): Promise<{
    videoId: string
    title: string
    thumbnailUrl?: string
    uploader?: string
    duration?: number
  }> {
    const videoId = this.extractVideoId(input.url)
    if (!videoId) {
      throw new Error('Invalid YouTube URL')
    }

    const metadata = await this.fetchMetadata(input.url)
    return {
      videoId: metadata.id,
      title: metadata.title,
      thumbnailUrl: metadata.thumbnailUrl,
      uploader: metadata.uploader,
      duration: metadata.duration
    }
  }

  /**
   * Fetch video metadata using yt-dlp --dump-json
   */
  private async fetchMetadata(url: string): Promise<YouTubeMetadata> {
    try {
      const { stdout } = await execFileAsync('yt-dlp', ['--dump-json', '--no-playlist', url], {
        maxBuffer: 10 * 1024 * 1024,
        env: { ...process.env, NO_COLOR: '1' }
      })

      const parsed = JSON.parse(stdout) as unknown
      const data = parsed as Record<string, unknown>
      const readString = (value: unknown): string => (typeof value === 'string' ? value : '')
      const readNumber = (value: unknown): number => (typeof value === 'number' ? value : 0)

      return {
        id: readString(data.id),
        title: readString(data.title),
        description: readString(data.description),
        uploader: readString(data.uploader),
        duration: readNumber(data.duration),
        uploadDate: readString(data.upload_date),
        thumbnailUrl: readString(data.thumbnail),
        webpageUrl: readString(data.webpage_url)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      this.log.error('Failed to fetch metadata', { url, error: msg })
      throw new Error(`Failed to fetch metadata: ${msg}`)
    }
  }

  /**
   * Download subtitles and thumbnail using yt-dlp
   * Only downloads English subtitles to avoid 429 rate limiting on auto-translated subs
   */
  private async downloadWithYtDlp(url: string, outputDir: string): Promise<void> {
    const template = path.join(outputDir, '%(title)s.%(ext)s')

    // Only download English subtitles (en-orig preferred, fallback to en)
    // Chinese auto-translated subs often trigger 429 rate limiting
    const subLangs = 'en-orig,en'

    this.log.info('Downloading with subtitle languages', { subLangs })

    try {
      await execFileAsync(
        'yt-dlp',
        [
          '--write-auto-subs',
          '--sub-langs',
          subLangs,
          '--sub-format',
          'vtt',
          '--convert-subs',
          'srt',
          '--write-thumbnail',
          '--convert-thumbnails',
          'jpg',
          '--skip-download', // Skip video download, only subs and thumbnail
          '--output',
          template,
          '--no-playlist',
          '--no-color',
          url
        ],
        {
          maxBuffer: 50 * 1024 * 1024,
          env: { ...process.env, NO_COLOR: '1' }
        }
      )
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      this.log.error('yt-dlp failed', { url, error: msg })
      throw new Error(`yt-dlp download failed: ${msg}`)
    }
  }

  /**
   * Generate markdown document with frontmatter
   */
  private async generateMarkdown(
    outputDir: string,
    metadata: YouTubeMetadata,
    assets: {
      videoId: string
      subtitleFiles: string[]
      thumbnailFile?: string
    }
  ): Promise<string> {
    const fileName = this.sanitizeFileName(metadata.title)
    const markdownPath = path.join(outputDir, `${fileName}.md`)

    const content = this.buildMarkdownContent(metadata, assets)

    await fs.writeFile(markdownPath, content, 'utf8')
    return markdownPath
  }

  /**
   * Build markdown content with YAML frontmatter
   */
  private buildMarkdownContent(
    metadata: YouTubeMetadata,
    assets: {
      videoId: string
      subtitleFiles: string[]
      thumbnailFile?: string
    }
  ): string {
    const lines: string[] = []

    // YAML Frontmatter
    lines.push('---')
    lines.push(`title: "${this.escapeYaml(metadata.title)}"`)
    lines.push(`youtube_id: "${metadata.id}"`)
    lines.push(`youtube_url: "${metadata.webpageUrl}"`)
    if (metadata.uploader) {
      lines.push(`uploader: "${this.escapeYaml(metadata.uploader)}"`)
    }
    if (metadata.duration) {
      lines.push(`duration: ${metadata.duration}`)
    }
    if (metadata.uploadDate) {
      lines.push(`upload_date: "${this.formatDate(metadata.uploadDate)}"`)
    }
    if (assets.thumbnailFile) {
      lines.push(`thumbnail: "${assets.thumbnailFile}"`)
    }
    if (assets.subtitleFiles.length > 0) {
      lines.push('subtitles:')
      assets.subtitleFiles.forEach((f) => {
        lines.push(`  - "${f}"`)
      })
    }
    lines.push(`created_at: "${new Date().toISOString()}"`)
    lines.push('tags: [youtube, video]')
    lines.push('---')
    lines.push('')

    // Main content
    lines.push(`# ${metadata.title}`)
    lines.push('')

    // Source info
    lines.push(`> **来源**: [YouTube](https://www.youtube.com/watch?v=${assets.videoId})`)
    if (metadata.uploader) {
      lines.push(`> **作者**: ${metadata.uploader}`)
    }
    if (metadata.duration) {
      lines.push(`> **时长**: ${this.formatDuration(metadata.duration)}`)
    }
    if (metadata.uploadDate) {
      lines.push(`> **上传日期**: ${this.formatDate(metadata.uploadDate)}`)
    }
    lines.push('')

    // Thumbnail
    if (assets.thumbnailFile) {
      lines.push('## 封面')
      lines.push('')
      lines.push(`![](${assets.thumbnailFile})`)
      lines.push('')
    }

    // Subtitles
    if (assets.subtitleFiles.length > 0) {
      lines.push('## 字幕')
      lines.push('')
      lines.push('可用的字幕文件:')
      lines.push('')
      assets.subtitleFiles.forEach((file) => {
        lines.push(`- \`${file}\``)
      })
      lines.push('')
    }

    // Description
    if (metadata.description) {
      lines.push('---')
      lines.push('')
      lines.push('## 描述')
      lines.push('')
      lines.push(metadata.description)
      lines.push('')
    }

    return lines.join('\n')
  }

  /**
   * Extract video ID from YouTube URL
   */
  extractVideoId(url: string): string | null {
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
      /^([a-zA-Z0-9_-]{11})$/
    ]

    for (const pattern of patterns) {
      const match = url.match(pattern)
      if (match) return match[1]
    }

    return null
  }

  /**
   * Sanitize filename by removing/replacing invalid characters
   */
  private sanitizeFileName(name: string): string {
    return name
      .replace(/[<>:"/\\|?*]/g, '-')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 200)
  }

  /**
   * Escape special characters in YAML strings
   */
  private escapeYaml(str: string): string {
    return str.replace(/"/g, '\\"').replace(/\n/g, '\\n')
  }

  /**
   * Format duration in seconds to HH:MM:SS or MM:SS
   */
  private formatDuration(seconds: number): string {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = Math.floor(seconds % 60)

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`
  }

  /**
   * Format YYYYMMDD date to YYYY-MM-DD
   */
  private formatDate(yyyymmdd: string): string {
    if (yyyymmdd.length !== 8) return yyyymmdd
    const year = yyyymmdd.slice(0, 4)
    const month = yyyymmdd.slice(4, 6)
    const day = yyyymmdd.slice(6, 8)
    return `${year}-${month}-${day}`
  }
}
