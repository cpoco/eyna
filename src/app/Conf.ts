export const LIST_COUNT = 3 // 2 〜 any

export const NAVBAR_ACTIVE = {
	BACKGROUND: "hsla(0,0%,10%,1.00)", // _1_settings.styl#_background
	SYMBOL: "hsla(0,0%,80%,1.00)",
}
export const NAVBAR_INACTIVE = {
	BACKGROUND: "hsla(0,0%,15%,1.00)",
	SYMBOL: "hsla(0,0%,65%,1.00)",
}
export const NAVBAR_HEIGHT = 32

export const STYLE_ROOT_BORDER_WIDTH = "--dynamic-root-border-width"
export const STYLE_ROOT_NAVBAR_HEIGHT = "--dynamic-root-navbar-height"

export const STYLE_FONT_FAMILY = "--dynamic-font-family"
export const STYLE_FONT_SIZE = "--dynamic-font-size"
export const STYLE_LINE_HEIGHT = "--dynamic-line-height"

export const MULTI_EXTE = [
	".tar.gz",
	".tar.xz",
	".tar.zst",
]

export const ARCHIVE_EXTE = /^\.(7z|rar|tar|tar.gz|tgz|tar.xz|txz|tzst|tar.zst|zip)$/i

export const VIEWER_SIZE_LIMIT = 100_000_000n
export const VIEWER_MEDIA_EXTE = /^\.(avif|gif|jpe?g|png|webp|mp3|m4a|ogg|wave?|mp4|webm)$/i
export const VIEWER_IMAGE_EXTE = /^\.(avif|gif|jpe?g|png|webp)$/i
export const VIEWER_AUDIO_EXTE = /^\.(mp3|m4a|ogg|wave?)$/i
export const VIEWER_VIDEO_EXTE = /^\.(mp4|webm)$/i
export const VIEWER_PDF_EXTE = /^\.pdf$/i
