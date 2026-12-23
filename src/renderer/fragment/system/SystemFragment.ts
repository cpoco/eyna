import * as vue from "@vue/runtime-dom"

import * as Bridge from "@/bridge/Bridge"
import * as SystemProvider from "@/renderer/fragment/system/SystemProvider"
import root from "@/renderer/Root"

const TAG = "system"

const SF = "sf"

export const V = vue.defineComponent({
	setup() {
		const sys = SystemProvider.inject()
		const sf = vue.useTemplateRef<HTMLElement>(SF)

		root
			.on(Bridge.System.Active.CH, (_i, data) => {
				sys.reactive.app.active = data.active
				sys.reactive.app.background = data.background
			})
			.on(Bridge.System.Version.CH, (_i, data) => {
				sys.reactive.overlay.version = data
			})

		const _mounted = () => {
			const r: DOMRect = sf.value!.getBoundingClientRect()
			root
				.invoke(
					Bridge.System.Dom.CH,
					-1,
					{
						event: "mounted",
						root: {
							x: r.x,
							y: r.y,
							w: r.width,
							h: r.height,
						},
					},
				)
				.then((data) => {
					root.log("ipc.invoke.result", data)
					sys.reactive.app = data.app
					sys.reactive.overlay = data.overlay
					sys.reactive.style = data.style
					sys.update()
				})
		}

		vue.onMounted(() => {
			_mounted()
		})

		return {
			sys: sys.reactive,
		}
	},

	render() {
		return vue.h(
			TAG,
			{ ref: SF, class: { "system-fragment": true } },
			this.sys.overlay.version ? vue.h(overlay) : undefined,
		)
	},
})

const overlay = vue.defineComponent({
	setup() {
		const ver = vue.ref<string>("")
		const met = vue.ref<string>("")

		let id: NodeJS.Timeout

		vue.onMounted(() => {
			fetch("eyna://versions/")
				.then((res) => {
					return res.json() as Promise<Versions>
				})
				.then((json) => {
					ver.value = [
						` version: ${json.app.version}`,
						`electron: ${json.system.electron}`,
						`    node: ${json.system.node}`,
						`  chrome: ${json.system.chrome}`,
						`      v8: ${json.system.v8}`,
					].join("\n")
				})

			id = setInterval(() => {
				fetch("eyna://metrics/")
					.then((res) => {
						return res.json() as Promise<Metrics>
					})
					.then((json) => {
						const line: string[] = []
						for (const m of json.metrics) {
							line.push(`${m.type.padStart(7, " ")}:${m.memory.workingSetSize.toLocaleString().padStart(10, " ")} KB`)
						}
						met.value = line.join("\n")
					})
			}, 1000)
		})

		vue.onBeforeUnmount(() => {
			clearInterval(id)
		})

		return {
			ver,
			met,
		}
	},

	render() {
		return vue.h(
			"overlay",
			{
				class: { "system-overlay": true },
			},
			[
				vue.h("pre", { class: { "system-overlay-item": true } }, this.ver),
				vue.h("pre", { class: { "system-overlay-item": true } }, this.met),
			],
		)
	},
})

type Versions = {
	app: {
		version: string
		admin: boolean
	}
	system: {
		electron: string
		node: string
		chrome: string
		v8: string
	}
}

type Metrics = {
	metrics: {
		type: string
		pid: number
		memory: {
			workingSetSize: number
			peakWorkingSetSize: number
		}
	}[]
}
