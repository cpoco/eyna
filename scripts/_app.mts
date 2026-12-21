import fs from "node:fs/promises"
import path from "node:path"
import perf_hooks from "node:perf_hooks"

import esbuild from "esbuild"
import {
	API,
	DiagnosticCategory,
	formatDiagnosticsWithColorAndContext,
	sortAndDeduplicateDiagnostics,
} from "typescript/async"

const __top = path.join(import.meta.dirname, "..")
const __build = path.join(__top, "build")

const outdir = path.join(__build, "app")
const conf = path.join(__top, "tsconfig.json")
const base = __top

export async function Node() {
	const { default: eyna } = await import("../package.json", { with: { type: "json" } })
	return fs.writeFile(
		path.join(__build, "package.json"),
		JSON.stringify({
			name: eyna.name,
			version: eyna.version,
			type: eyna.type,
			main: eyna.main,
		}),
	)
}

export async function Conf() {
	return fs.cp(path.join(__top, "config"), path.join(__build, "config"), { recursive: true })
}

export async function Check() {
	let _time = perf_hooks.performance.now()
	const api = new API({ cwd: base })
	try {
		const snapshot = await api.createSnapshot({
			openProjects: [conf],
		})
		try {
			const project = snapshot.getConfiguredProject(conf)
			if (!project) {
				throw new Error(`project not found: ${conf}`)
			}
			const program = project.program
			const diagnostics = sortAndDeduplicateDiagnostics(
				(await Promise.all([
					program.getConfigFileParsingDiagnostics(),
					program.getProgramDiagnostics(),
					program.getSyntacticDiagnostics(),
					program.getBindDiagnostics(),
					program.getSemanticDiagnostics(),
					program.getGlobalDiagnostics(),
				])).flat(),
			)
			if (0 < diagnostics.length) {
				console.error(formatDiagnosticsWithColorAndContext(diagnostics, program))
				if (diagnostics.some((d) => d.category === DiagnosticCategory.Error)) {
					throw new Error("type check failed")
				}
			}
		}
		finally {
			await snapshot.dispose()
		}
	}
	finally {
		await api.close()
	}
	console.log(`app.check ${(perf_hooks.performance.now() - _time).toFixed(0)}ms`)
}

export async function Build() {
	let _time = perf_hooks.performance.now()
	await fs.cp(
		path.join(__top, "node_modules/monaco-editor/min/vs"),
		path.join(outdir, "vs"),
		{ recursive: true },
	)
	await fs.cp(
		path.join(__top, "node_modules/monaco-editor/esm/vs/base/browser/ui/codicons/codicon/codicon.ttf"),
		path.join(outdir, "vs/base/browser/ui/codicons/codicon/codicon.ttf"),
		{ recursive: true },
	)

	const common: esbuild.BuildOptions = {
		// define: {
		// 	"process.env.NODE_ENV": JSON.stringify("production"),
		// 	"process.env.NODE_ENV": JSON.stringify("development"),
		// },
		packages: "bundle",
		bundle: true,
		minify: true,
		target: ["es2020"],
		external: [
			"electron",
			"monaco-editor",
			"*.node",
		],
		loader: {
			".png": "base64",
		},
		outdir: outdir,
	}

	const preload = esbuild.build(Object.assign(common, {
		entryPoints: {
			preload: path.join(__top, "src/browser/Preload.ts"),
		},
		format: "cjs",
		platform: "node",
		outExtension: {
			".js": ".cjs",
		},
	}))

	const browser = esbuild.build(Object.assign(common, {
		entryPoints: {
			browser: path.join(__top, "src/browser/Main.ts"),
		},
		format: "esm",
		platform: "node",
		outExtension: {
			".js": ".mjs",
		},
	}))

	const renderer = esbuild.build(Object.assign(common, {
		define: {
			"__VUE_OPTIONS_API__": JSON.stringify(false),
			"__VUE_PROD_DEVTOOLS__": JSON.stringify(false),
			"__VUE_PROD_HYDRATION_MISMATCH_DETAILS__": JSON.stringify(false),
		},
		entryPoints: {
			renderer: path.join(__top, "src/renderer/Main.ts"),
		},
		format: "esm",
		platform: "browser",
		outExtension: {
			".js": ".mjs",
		},
	}))

	return Promise.all([preload, browser, renderer])
		.then(() => {
			console.log(`app.build ${(perf_hooks.performance.now() - _time).toFixed(0)}ms`)
			return Promise.resolve()
		})
}
