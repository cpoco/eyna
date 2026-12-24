// node --import tsx --test pkg/native/test/test_git.mts

import assert from "node:assert/strict"
import child_process from "node:child_process"
import fs from "node:fs/promises"
import path from "node:path/posix"
import { before, describe, it } from "node:test"

import * as native from "@eyna/native/lib/browser.ts"

import { ERROR, TEST } from "./_util.mts"

const git = (cwd: string, ...args: string[]) => {
	child_process.execFileSync(
		"git",
		[
			"-c",
			"user.name=eyna",
			"-c",
			"user.email=eyna@example.com",
			"-c",
			"commit.gpgsign=false",
			"-c",
			"protocol.file.allow=always",
			...args,
		],
		{ cwd, stdio: "pipe" },
	)
}

const has = (flags: number, flag: number) => (flags & flag) !== 0

describe("getGit", () => {
	const SRC = path.join(TEST, "git_src")
	const DIR = path.join(TEST, "git")

	before(async () => {
		await fs.rm(SRC, { recursive: true, force: true })
		await fs.rm(DIR, { recursive: true, force: true })

		await native.createDirectory(SRC)
		await native.createFile(path.join(SRC, "readme.txt"))
		git(SRC, "init", "-q")
		git(SRC, "add", "-A")
		git(SRC, "commit", "-q", "-m", "init")

		await native.createDirectory(DIR)
		await native.createDirectory(path.join(DIR, "sub"))
		await fs.writeFile(path.join(DIR, ".gitignore"), "ignored.txt\nignored_dir/\n")
		await fs.writeFile(path.join(DIR, "tracked.txt"), "a")
		await fs.writeFile(path.join(DIR, "modified.txt"), "a")
		await fs.writeFile(path.join(DIR, "sub", "inner.txt"), "a")
		git(DIR, "init", "-q")
		git(DIR, "submodule", "add", "-q", SRC, "sub_module")
		git(DIR, "add", "-A")
		git(DIR, "commit", "-q", "-m", "init")

		await fs.writeFile(path.join(DIR, "modified.txt"), "b")
		await fs.writeFile(path.join(DIR, "staged_new.txt"), "a")
		git(DIR, "add", "staged_new.txt")
		await fs.writeFile(path.join(DIR, "untracked.txt"), "a")
		await fs.writeFile(path.join(DIR, "ignored.txt"), "a")
		await native.createDirectory(path.join(DIR, "ignored_dir"))
		await fs.writeFile(path.join(DIR, "ignored_dir", "child.txt"), "a")
		await native.createDirectory(path.join(DIR, "new_dir"))
		await fs.writeFile(path.join(DIR, "new_dir", "child.txt"), "a")
		await native.createDirectory(path.join(DIR, "empty_dir"))
	})

	it("getDirectory の結果には git プロパティが含まれない", async () => {
		const d = await native.getDirectory(DIR, "", native.Sort.DepthFirst, 0)
		assert(!("git" in d))
		for (const item of d.list) {
			assert(!("git" in item))
		}
	})

	it("depth=0 でリポジトリ直下の各種 Git ステータスを取得できる", async () => {
		const info = await native.getGit(DIR)
		assert.equal(info.wdir, DIR)
		assert(info.brch.startsWith("refs/heads/"))
		const g = info.status
		assert.equal(g[path.join(DIR, "tracked.txt")], 0)
		assert.equal(g[path.join(DIR, ".gitignore")], 0)
		assert.equal(g[path.join(DIR, "sub")], 0)
		assert(has(g[path.join(DIR, "modified.txt")]!, native.Git.WT_MODIFIED))
		assert(has(g[path.join(DIR, "staged_new.txt")]!, native.Git.IX_NEW))
		assert(has(g[path.join(DIR, "untracked.txt")]!, native.Git.WT_NEW))
		assert(has(g[path.join(DIR, "new_dir")]!, native.Git.WT_NEW))
		assert(has(g[path.join(DIR, "ignored.txt")]!, native.Git.IGNORED))
		assert(has(g[path.join(DIR, "ignored_dir")]!, native.Git.IGNORED))
		assert(has(g[path.join(DIR, "empty_dir")]!, native.Git.PHANTOM))
		assert(has(g[path.join(DIR, "sub_module")]!, native.Git.SUBMODULE))
		assert.equal(g[path.join(DIR, ".git")], native.Git.INTERNAL)
		assert.equal(g[path.join(DIR, "sub", "inner.txt")], undefined)
	})

	it("depth=1 でサブディレクトリ配下のステータスも取得できる", async () => {
		const g = (await native.getGit(DIR, "", 1)).status
		assert.equal(g[path.join(DIR, "sub", "inner.txt")], 0)
		assert(has(g[path.join(DIR, "new_dir", "child.txt")]!, native.Git.WT_NEW))
		assert(has(g[path.join(DIR, "ignored_dir", "child.txt")]!, native.Git.IGNORED))
		assert(has(g[path.join(DIR, ".git", "HEAD")]!, native.Git.INTERNAL))
		assert.equal(g[path.join(DIR, "sub_module", "readme.txt")], 0)
	})

	it("regexp 指定で対象エントリを絞り込める", async () => {
		const g = (await native.getGit(DIR, "", 1, /\.txt$/)).status
		assert.equal(g[path.join(DIR, "sub", "inner.txt")], 0)
		assert.equal(g[path.join(DIR, "sub")], undefined)
		assert.equal(g[path.join(DIR, ".git")], undefined)
	})

	it("getDirectory のエントリ一覧と status のキーが一致する", async () => {
		for (const base of ["", DIR]) {
			const d = await native.getDirectory(DIR, base, native.Sort.DepthFirst, 1)
			const g = (await native.getGit(DIR, base, 1)).status
			assert.deepEqual(Object.keys(g).sort(), d.list.map((v) => v.rltv).sort())
		}
	})

	it("base 指定時は相対パスをキーにステータスを取得できる", async () => {
		const g = (await native.getGit(DIR, DIR, 0)).status
		assert.equal(g["tracked.txt"], 0)
		assert(has(g["modified.txt"]!, native.Git.WT_MODIFIED))
	})

	it("サブディレクトリ・ignored ディレクトリ・.git ディレクトリを直接指定できる", async () => {
		{
			const g = (await native.getGit(path.join(DIR, "sub"), "", 0)).status
			assert.deepEqual(Object.keys(g), [path.join(DIR, "sub", "inner.txt")])
			assert.equal(g[path.join(DIR, "sub", "inner.txt")], 0)
		}

		{
			const g = (await native.getGit(path.join(DIR, "ignored_dir"), "", 0)).status
			assert(has(g[path.join(DIR, "ignored_dir", "child.txt")]!, native.Git.IGNORED))
		}

		{
			const g = (await native.getGit(path.join(DIR, ".git"), "", 0)).status
			assert(0 < Object.keys(g).length)
			for (const v of Object.values(g)) {
				assert.equal(v, native.Git.INTERNAL)
			}
		}
	})

	it("非 ASCII パスのリポジトリでもステータスを取得できる", async () => {
		const UTF8_DIR = path.join(TEST, "git_日本語")
		await fs.rm(UTF8_DIR, { recursive: true, force: true })
		try {
			await native.createDirectory(UTF8_DIR)
			await fs.writeFile(path.join(UTF8_DIR, "tracked.txt"), "a")
			git(UTF8_DIR, "init", "-q")
			git(UTF8_DIR, "add", "-A")
			git(UTF8_DIR, "commit", "-q", "-m", "init")
			await fs.writeFile(path.join(UTF8_DIR, "tracked.txt"), "b")

			const info = await native.getGit(UTF8_DIR, UTF8_DIR, 0)
			assert.equal(info.wdir, UTF8_DIR)
			assert(info.brch.startsWith("refs/heads/"))
			assert(has(info.status["tracked.txt"]!, native.Git.WT_MODIFIED))
		}
		finally {
			await fs.rm(UTF8_DIR, { recursive: true, force: true })
		}
	})

	it("Git 管理外のディレクトリでは空の情報を返す", async () => {
		const info = await native.getGit(TEST)
		assert.equal(info.wdir, "")
		assert.equal(info.brch, "")
		assert.deepEqual(Object.keys(info.status), [])
	})

	it("不正なパス・不正な depth はエラーになる", async () => {
		for (const error_path of ["", ".", "./", "..", "../"]) {
			await assert.rejects(
				async () => await native.getGit(error_path),
				(err) => err === ERROR.INVALID_PATH,
			)
		}
		await assert.rejects(
			async () => await native.getGit(DIR, "", 101),
			(err) => err === ERROR.INVALID_ARGUMENT,
		)
	})
})
