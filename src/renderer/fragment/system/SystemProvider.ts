import * as vue from "@vue/runtime-dom"

import * as Conf from "@/app/Conf"

type Reactive = {
	app: {
		ready: boolean
		active: boolean
		background: string
	}
	overlay: {
		version: boolean
	}
	style: {
		rootBorderWidth: number
		rootNavbarHeight: number
		fontFamily: string
		fontSize: number
		lineHeight: number
	}
}

const KEY: vue.InjectionKey<ReturnType<typeof _create>> = Symbol("SystemProvider")

function _create() {
	const reactive = vue.reactive<Reactive>({
		app: {
			ready: false,
			active: false,
			background: Conf.NAVBAR_INACTIVE.BACKGROUND,
		},
		overlay: {
			version: false,
		},
		style: {
			rootBorderWidth: -1,
			rootNavbarHeight: -1,
			fontFamily: "",
			fontSize: 0,
			lineHeight: 0,
		},
	})

	const update = () => {
		document.documentElement.style.setProperty(Conf.STYLE_ROOT_BORDER_WIDTH, `${reactive.style.rootBorderWidth}px`)
		document.documentElement.style.setProperty(Conf.STYLE_ROOT_NAVBAR_HEIGHT, `${reactive.style.rootNavbarHeight}px`)
		document.documentElement.style.setProperty(Conf.STYLE_FONT_FAMILY, reactive.style.fontFamily)
		document.documentElement.style.setProperty(Conf.STYLE_FONT_SIZE, `${reactive.style.fontSize}px`)
		document.documentElement.style.setProperty(Conf.STYLE_LINE_HEIGHT, `${reactive.style.lineHeight}px`)
	}

	return {
		reactive,
		update,
	}
}

export function create(app: vue.App<Element>): void {
	app.provide(KEY, _create())
}

export function inject(): ReturnType<typeof _create> {
	return vue.inject(KEY)!
}
