import * as Bridge from "@/bridge/Bridge"
import { SysConfig } from "@/browser/conf/SysConfig"
import { AbstractFragment } from "@/browser/fragment/AbstractFragment"
import root from "@/browser/Root"

export class SystemFragment extends AbstractFragment {
	private overlay = {
		version: false,
	}

	constructor() {
		super()

		this.ipc()
		this.command()
	}

	private ipc() {
		root
			.handle(Bridge.System.Dom.CH, (_i, _data) => {
				return {
					app: {
						ready: true,
						active: root.isActive(),
						background: root.getBackground(),
					},
					overlay: this.overlay,
					style: {
						rootBorderWidth: root.getBorderWidth(),
						rootNavbarHeight: root.getNavbarHeight(),
						fontFamily: SysConfig.data.styleFontFamily,
						fontSize: SysConfig.data.styleFontSize,
						lineHeight: SysConfig.data.styleLineHeight,
					},
				}
			})
	}

	private command() {
		this
			.on("system.cut", () => {
				root.cut()
				return Promise.resolve()
			})
			.on("system.copy", () => {
				root.copy()
				return Promise.resolve()
			})
			.on("system.paste", () => {
				root.paste()
				return Promise.resolve()
			})
			.on("system.exit", () => {
				root.quit()
				return Promise.resolve()
			})
			.on("system.reload", () => {
				root.reload()
				return Promise.resolve()
			})
			.on("system.version", () => {
				this.overlay.version = !this.overlay.version
				root.send(Bridge.System.Version.CH, -1, this.overlay.version)
				return Promise.resolve()
			})
			.on("system.devtool", () => {
				root.devTools()
				return Promise.resolve()
			})
	}
}
