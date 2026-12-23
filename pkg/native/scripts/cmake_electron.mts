import { build, configure, setVsCmdEnv } from "./_cmake.mts"

const { default: electron } = await import("../../../node_modules/electron/package.json", { with: { type: "json" } })

try {
	await setVsCmdEnv()
	await configure("electron", electron.version, "inherit")
	await build("inherit")
}
catch (err) {
	console.error(err)
	process.exit(1)
}
