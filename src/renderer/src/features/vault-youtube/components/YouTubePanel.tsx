/**
 * YouTube Panel - YouTube 内容下载面板
 *
 * 提供视频字幕、封面和元数据下载功能
 */

import { useState } from 'react'
import { Youtube, Download, Loader2, Clock, User, FileText, Image, Captions } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useYouTubeDownloadMutation, useYouTubeFetchInfoMutation } from '../api/youtubeHooks'
import { getErrorMessage } from '@shared/utils/errorLike'

interface VideoInfo {
  videoId: string
  title: string
  thumbnailUrl?: string
  uploader?: string
  duration?: number
}

// Fallback thumbnail URL using YouTube's standard pattern
function getThumbnailUrl(videoId: string, providedUrl?: string): string {
  // Try provided URL first, fallback to standard YouTube thumbnail
  return providedUrl || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
}

function formatDuration(seconds?: number): string {
  if (!seconds) return ''
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function YouTubePanel() {
  const [url, setUrl] = useState('')
  const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null)

  const fetchInfoMutation = useYouTubeFetchInfoMutation()
  const downloadMutation = useYouTubeDownloadMutation()

  // Fetch video info on Enter
  const fetchVideoInfo = () => {
    if (!url.trim() || fetchInfoMutation.isPending) return

    fetchInfoMutation.mutate(
      { url },
      {
        onSuccess: (data) => {
          console.log('[YouTube] Fetched info:', data)
          setVideoInfo(data)
        },
        onError: (error) => {
          console.error('[YouTube] Fetch error:', error)
          setVideoInfo(null)
          const msg = error instanceof Error ? error.message : '未知错误'
          if (msg.includes('yt-dlp') || msg.includes('command not found')) {
            toast.error('未找到 yt-dlp，请运行: pip install yt-dlp')
          } else {
            toast.error(`获取视频信息失败: ${msg}`)
          }
        }
      }
    )
  }

  // Handle Enter key
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter') return

    if (videoInfo) {
      // Already have info, trigger download
      void handleDownload()
    } else if (url.trim()) {
      // No info yet, fetch it
      fetchVideoInfo()
    }
  }

  const handleDownload = async () => {
    if (!videoInfo) {
      toast.error('请输入有效的 YouTube URL')
      return
    }

    try {
      const result = await downloadMutation.mutateAsync({ url })
      toast.success(`下载成功！已保存到 .rantnote/youtube/${result.videoId}/`)
      setUrl('')
      setVideoInfo(null)
    } catch (err) {
      const msg = getErrorMessage(err) || '下载失败'
      if (msg.includes('yt-dlp') || msg.includes('command not found')) {
        toast.error('未找到 yt-dlp，请运行: pip install yt-dlp')
      } else {
        toast.error(`下载失败: ${msg}`)
      }
    }
  }

  const isDownloading = downloadMutation.isPending
  const isFetching = fetchInfoMutation.isPending

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border/40 px-4">
        <Youtube className="h-4 w-4 text-red-500" />
        <span className="text-sm font-medium">YouTube 下载</span>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 flex-col items-center justify-center p-6">
        <div className="w-full max-w-md space-y-6">
          {/* URL Input */}
          <div className="relative">
            <Input
              type="url"
              placeholder="粘贴 YouTube 链接..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isDownloading}
              className={cn(
                'h-12 pl-4 pr-12 text-base transition-all',
                videoInfo && 'ring-2 ring-primary/20'
              )}
            />
            <div className="absolute right-4 top-1/2 -translate-y-1/2">
              {isFetching ? (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              ) : (
                <Youtube className="h-4 w-4 text-muted-foreground/50" />
              )}
            </div>
          </div>

          {/* Video Preview Card */}
          {videoInfo && (
            <div className="animate-in fade-in slide-in-from-bottom-2 duration-200">
              <div className="overflow-hidden rounded-xl border border-border/50 bg-card shadow-sm">
                {/* Thumbnail */}
                <div className="relative aspect-video w-full overflow-hidden bg-muted">
                  <img
                    src={getThumbnailUrl(videoInfo.videoId, videoInfo.thumbnailUrl)}
                    alt={videoInfo.title}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      // If provided URL fails, try fallback
                      const fallback = `https://i.ytimg.com/vi/${videoInfo.videoId}/hqdefault.jpg`
                      if (e.currentTarget.src !== fallback) {
                        console.log('[YouTube] Trying fallback thumbnail')
                        e.currentTarget.src = fallback
                      }
                    }}
                  />
                  {videoInfo.duration && (
                    <div className="absolute bottom-2 right-2 flex items-center gap-1 rounded-md bg-black/80 px-2 py-1 text-xs font-medium text-white">
                      <Clock className="h-3 w-3" />
                      {formatDuration(videoInfo.duration)}
                    </div>
                  )}
                </div>

                {/* Video Info */}
                <div className="space-y-3 p-4">
                  <h3 className="line-clamp-2 font-medium leading-snug">{videoInfo.title}</h3>

                  {videoInfo.uploader && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <User className="h-3.5 w-3.5" />
                      {videoInfo.uploader}
                    </div>
                  )}

                  {/* What will be downloaded */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                      <Captions className="h-3 w-3" />
                      字幕
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                      <Image className="h-3 w-3" />
                      封面
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                      <FileText className="h-3 w-3" />
                      元数据
                    </span>
                  </div>

                  {/* Download Button */}
                  <Button
                    className="w-full"
                    size="lg"
                    onClick={() => void handleDownload()}
                    disabled={isDownloading}
                  >
                    {isDownloading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        下载中...
                      </>
                    ) : (
                      <>
                        <Download className="mr-2 h-4 w-4" />
                        保存到本地
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Empty State Hint */}
          {!videoInfo && !isFetching && (
            <p className="text-center text-sm text-muted-foreground">
              支持 youtube.com 和 youtu.be 链接
            </p>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="shrink-0 border-t border-border/40 px-4 py-2">
        <p className="text-center text-[10px] text-muted-foreground/60">
          需要安装{' '}
          <a
            href="https://github.com/yt-dlp/yt-dlp"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-muted-foreground"
          >
            yt-dlp
          </a>
          {' · '}
          <code className="rounded bg-muted px-1">pip install yt-dlp</code>
        </p>
      </div>
    </div>
  )
}
