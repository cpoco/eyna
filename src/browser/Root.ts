import * as electron from "electron"
import * as child_process from "node:child_process"
import * as fs from "node:fs"
import * as module from "node:module"
import * as vm from "node:vm"

import * as Common from "@eyna/common"
import * as Native from "@eyna/native/lib/browser"

import * as Conf from "@/app/Conf"
import * as Bridge from "@/bridge/Bridge"
import { AppConfig } from "@/browser/conf/AppConfig"
import { Command, KeyConfig } from "@/browser/conf/KeyConfig"
import { SysConfig } from "@/browser/conf/SysConfig"
import { Color, log } from "@/browser/core/Log"
import { Path } from "@/browser/core/Path"
import { Platform } from "@/browser/core/Platform"
import { AbstractFragment } from "@/browser/fragment/AbstractFragment"
import { FilerFragment } from "@/browser/fragment/filer/FilerFragment"
import { ModalFragment } from "@/browser/fragment/modal/ModalFragment"
import { NavbarFragment } from "@/browser/fragment/navbar/NavbarFragment"
import { SystemFragment } from "@/browser/fragment/system/SystemFragment"
import { ViewerFragment } from "@/browser/fragment/viewer/ViewerFragment"
import { Protocol } from "@/browser/Protocol"

import drugBase64 from "@/app/asset/drug.png"
const drug = electron.nativeImage.createFromDataURL(`data:image/png;base64,${drugBase64}`)

type Option = {
	active: {
		wd: string
		cursor: Native.Attributes | null
		select: Native.Attributes[]
	} | null
	target: {
		wd: string
		cursor: Native.Attributes | null
		select: Native.Attributes[]
	} | null
}

enum Index {
	System = 0,
	Navbar = 1,
	Filer = 2,
	Modal = 3,
	Viewer = 4,
}

class Root {
	private path: string = ""
	private fragment!: [SystemFragment, NavbarFragment, FilerFragment, ModalFragment, ViewerFragment]
	private browser!: electron.BrowserWindow

	private active: boolean = false
	private background: string = Conf.NAVBAR_INACTIVE.BACKGROUND

	create(path: string) {
		this.path = path
		this.fragment = [
			new SystemFragment(),
			new NavbarFragment(),
			new FilerFragment(),
			new ModalFragment(),
			new ViewerFragment(),
		]
		Protocol.register()
		electron.app
			.on("ready", this._ready)
			.on("window-all-closed", this._window_all_closed)
		electron.Menu.setApplicationMenu(null)
	}

	private _ready = (_event: electron.Event, _launchInfo: (Record<string, any>) | (electron.NotificationResponse)) => {
		const active: Electron.TitleBarOverlay = {
			color: Conf.NAVBAR_ACTIVE.BACKGROUND,
			symbolColor: Conf.NAVBAR_ACTIVE.SYMBOL,
			height: Conf.NAVBAR_HEIGHT,
		}
		const inactive: Electron.TitleBarOverlay = {
			color: Conf.NAVBAR_INACTIVE.BACKGROUND,
			symbolColor: Conf.NAVBAR_INACTIVE.SYMBOL,
			height: Conf.NAVBAR_HEIGHT,
		}
		const op: Electron.BrowserWindowConstructorOptions = {
			frame: false,
			titleBarStyle: "hidden",
			titleBarOverlay: active,
			minWidth: 400,
			minHeight: 200,
			webPreferences: {
				preload: Path.app("app", "preload.cjs"),
				sandbox: true,
				spellcheck: false,
			},
			backgroundColor: Conf.NAVBAR_ACTIVE.BACKGROUND,
		}
		Common.merge(op, AppConfig.data.window)
		this.browser = new electron.BrowserWindow(op)
		this.browser.loadFile(this.path)
		this.browser.on("focus", () => {
			this.active = true
			this.background = Conf.NAVBAR_ACTIVE.BACKGROUND
			if (Platform.win) {
				this.browser.setTitleBarOverlay(active)
			}
			this.send(Bridge.System.Active.CH, -1, {
				active: this.active,
				background: this.background,
			})
		})
		this.browser.on("blur", () => {
			this.active = false
			this.background = Conf.NAVBAR_INACTIVE.BACKGROUND
			if (Platform.win) {
				this.browser.setTitleBarOverlay(inactive)
			}
			this.send(Bridge.System.Active.CH, -1, {
				active: this.active,
				background: this.background,
			})
		})
		this.browser.on("close", (_event: electron.Event) => {
			AppConfig.data.window = this.browser.getNormalBounds()
			AppConfig.data.wd = this.fragment[Index.Filer].exit()
			AppConfig.save()
		})
		this.browser.webContents.on("before-input-event", async (event: electron.Event, input: electron.Input) => {
			if (input.type === "keyDown") {
				const kb = KeyConfig.get(input)
				if (kb === null) {
					return
				}
				if (kb.prm.includes("prevent")) {
					event.preventDefault()
				}
				await this.command(kb)
			}
		})

		Protocol.handle()

		process.on("SIGINT", () => {
			this.quit()
		})
	}

	private _window_all_closed = () => {
		this.quit()
	}

	async command(kb: Command.KeyBind): Promise<void> {
		let f: AbstractFragment | null = null
		switch (kb.when) {
			case Command.When.Always:
				f = this.fragment[Index.System]
				break
			case Command.When.Filer:
				f = this.fragment[Index.Filer]
				break
			case Command.When.Modal:
				f = this.fragment[Index.Modal]
				break
			case Command.When.Viewer:
				f = this.fragment[Index.Viewer]
				break
			default:
				return
		}
		for (const c of kb.cmd) {
			try {
				await f.emit(c, ...kb.prm)
			}
			catch (err) {
				if (err === "stop chain") {
					break
				}
				console.error("\u001b[33m[cmd]\u001b[0m", c, err)
				break
			}
		}
	}

	isActive(): boolean {
		return this.active
	}

	getBackground(): string {
		return this.background
	}

	getBorderWidth(): number {
		return Platform.win ? 0 : 1
	}

	getNavbarHeight(): number {
		return Conf.NAVBAR_HEIGHT - this.getBorderWidth()
	}

	cut() {
		this.browser.webContents.cut()
	}

	copy() {
		this.browser.webContents.copy()
	}

	paste() {
		this.browser.webContents.paste()
	}

	quit() {
		electron.app.quit()
	}

	reload() {
		SysConfig.reload()
		KeyConfig.reload()
		this.browser.reload()
	}

	devTools() {
		if (this.browser.webContents.isDevToolsOpened()) {
			this.browser.webContents.closeDevTools()
		}
		else {
			this.browser.webContents.openDevTools()
		}
	}

	drag(full: string) {
		this.browser.webContents.startDrag({
			file: full,
			icon: drug,
		})
	}

	on<T extends keyof Bridge.RendererToBrowser>(
		ch: T,
		listener: (
			i: Bridge.RendererToBrowser[T][0],
			data: Bridge.RendererToBrowser[T][1],
		) => void,
	): Root {
		electron.ipcMain.on(ch, (
			_event: electron.IpcMainInvokeEvent,
			i: Bridge.RendererToBrowser[T][0],
			data: Bridge.RendererToBrowser[T][1],
		) => {
			log(Color.green, "ipc.on", ch, i, data)
			listener(i, data)
		})
		return this
	}

	handle<T extends keyof Bridge.Invoke>(
		ch: T,
		listener: (
			i: Bridge.Invoke[T][0],
			data: Bridge.Invoke[T][1],
		) => Bridge.Invoke[T][2],
	): Root {
		electron.ipcMain.handle(ch, (_event: electron.IpcMainInvokeEvent, i, data) => {
			log(Color.green, "ipc.handle", ch, i, data)
			const ret = listener(i, data)
			log(Color.green, "ipc.handle.result", ret)
			return ret
		})
		return this
	}

	send<T extends keyof Bridge.BrowserToRenderer>(
		ch: T,
		i: Bridge.BrowserToRenderer[T][0],
		data: Bridge.BrowserToRenderer[T][1],
	) {
		log(Color.green, "ipc.send", ch, i /*, data*/)
		this.browser.webContents.send(ch, i, data)
	}

	find(option: Bridge.Modal.Open.DataFind): Promise<Bridge.Modal.Event.ResultFind | null> {
		return this.fragment[Index.Modal].open(option) as Promise<Bridge.Modal.Event.ResultFind | null>
	}

	viewer(option: Bridge.Viewer.Open.Data) {
		this.fragment[Index.Viewer].open(option)
	}

	async runExtension(file: string, option: Option) {
		console.log("\u001b[35m")
		console.log("run extension ----------------------------------------------")
		console.log("\u001b[0m")

		try {
			const code = fs.readFileSync(Path.app("extension", `${file}.cjs`), "utf8")
			const sbox = {
				module: {},
				require: module.createRequire(import.meta.url),
				log: (...args: any[]) => {
					log(Color.magenta, file, ...args)
				},
			}
			const args = {
				active: option.active,
				target: option.target,
				filer: {
					exists: (full: string): Promise<boolean> => {
						sbox.log("filer.exists", { full })
						return Native.exists(full)
					},
					trash: (full: string): Promise<void> => {
						sbox.log("filer.trash", { full })
						return Native.moveToTrash(full)
					},
					mkdir: (full: string): Promise<void> => {
						sbox.log("filer.mkdir", { full })
						return Native.createDirectory(full)
					},
					mkfile: (full: string): Promise<void> => {
						sbox.log("filer.mkfile", { full })
						return Native.createFile(full)
					},
					mkslink: (full_link: string, full_trgt: string): Promise<void> => {
						sbox.log("filer.mkslink", { full_link, full_trgt })
						return Native.createSymlink(full_link, full_trgt)
					},
					copy: (full_src: string, full_dst: string): Promise<void> => {
						sbox.log("filer.copy", { src: full_src, dst: full_dst })
						return Native.copy(full_src, full_dst)
					},
					move: (full_src: string, full_dst: string): Promise<void> => {
						sbox.log("filer.move", { src: full_src, dst: full_dst })
						return Native.move(full_src, full_dst)
					},
				},
				dialog: {
					open: (
						option: Bridge.Modal.Open.DataAlert | Bridge.Modal.Open.DataPrompt,
					): Promise<Bridge.Modal.Event.ResultAlert | Bridge.Modal.Event.ResultPrompt | null> => {
						sbox.log("dialog.open", option)
						return this.fragment[Index.Modal].open(option) as Promise<
							Bridge.Modal.Event.ResultAlert | Bridge.Modal.Event.ResultPrompt | null
						>
					},
					cancel: () => {
						sbox.log("dialog.cancel")
						this.fragment[Index.Modal].cancel()
					},
				},
				util: {
					spawn: (name: string): void => {
						sbox.log("util.spawn", { name })
						const entry = name.startsWith("extension.")
							? SysConfig.data[name as `extension.${string}`]
							: undefined
						const conf = Platform.win ? entry?.win : Platform.mac ? entry?.mac : undefined
						if (!conf) {
							sbox.log("util.spawn", "no config")
							return
						}
						const vars: { full: string | undefined; wd: string | undefined } = {
							full: option.active?.cursor?.[0]?.full,
							wd: option.active?.wd,
						}
						const cmdArgs: string[] = []
						for (const a of conf.args) {
							const unknown = (a.match(/\{\w+\}/g) ?? []).find((p) => p !== "{full}" && p !== "{wd}")
							if (unknown) {
								sbox.log("util.spawn", "unknown placeholder", unknown)
								return
							}
							let ok = true
							cmdArgs.push(a.replace(/\{(full|wd)\}/g, (m, k: "full" | "wd") => {
								const v = vars[k]
								if (v === undefined) {
									ok = false
									return m
								}
								return v
							}))
							if (!ok) {
								sbox.log("util.spawn", "unresolved placeholder", a)
								return
							}
						}
						sbox.log("util.spawn", { command: conf.command, args: cmdArgs })
						child_process.spawn(conf.command, cmdArgs, { detached: true })
							.on("error", (err) => {
								console.error(err)
							})
					},
				},
			}

			const func: (_: typeof args) => Promise<void> = vm.runInNewContext(code, sbox)

			await func(args)
		}
		catch (err) {
			console.error(err)
		}

		console.log("\u001b[35m")
		console.log("end extension ----------------------------------------------")
		console.log("\u001b[0m")
	}
}

export default new Root()
