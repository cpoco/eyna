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

const outdir = path.join(__build, "extension")
const conf = path.join(__top, "extension/tsconfig.json")
const base = path.join(__top, "extension")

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
	console.log(`ext.check ${(perf_hooks.performance.now() - _time).toFixed(0)}ms`)
}

export async function Build() {
	let _time = perf_hooks.performance.now()
	return esbuild.build({
		entryPoints: await Array.fromAsync(fs.glob(path.join(base, "src", "*.cts"))),
		packages: "bundle",
		bundle: true,
		minify: false,
		format: "cjs",
		platform: "node",
		target: ["es2020"],
		outdir: outdir,
		outExtension: {
			".js": ".cjs",
		},
	})
		.then(() => {
			console.log(`ext.build ${(perf_hooks.performance.now() - _time).toFixed(0)}ms`)
			return Promise.resolve()
		})
}
