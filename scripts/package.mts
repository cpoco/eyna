import fs from "node:fs"
import path from "node:path"

import * as el from "./_electron.mts"
import * as pk from "./_package.mts"

const __top = path.join(import.meta.dirname, "..")

console.log(`package (${process.arch})\n`)

try {
	const { default: electron } = await import("../node_modules/electron/package.json", { with: { type: "json" } })
	await fs.promises.rm(path.join(__top, "dist"), { recursive: true, force: true })
	await el.Download(electron.version)
	await pk.Package()
}
catch (err) {
	console.error(err)
	process.exit(1)
}
